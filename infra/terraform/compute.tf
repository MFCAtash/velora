resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${local.name}/api"
  retention_in_days = var.log_retention_days

  tags = { Name = "${local.name}-api-logs" }
}

resource "aws_cloudwatch_log_group" "web" {
  name              = "/ecs/${local.name}/web"
  retention_in_days = var.log_retention_days

  tags = { Name = "${local.name}-web-logs" }
}

data "aws_iam_policy_document" "ecs_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "execution" {
  name               = "${local.name}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume_role.json

  tags = { Name = "${local.name}-ecs-execution" }
}

resource "aws_iam_role_policy_attachment" "execution_managed" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

data "aws_iam_policy_document" "execution_secrets" {
  statement {
    sid     = "ReadOnlyRuntimeSecrets"
    actions = ["secretsmanager:GetSecretValue"]
    resources = [
      aws_secretsmanager_secret.db_url.arn,
      aws_secretsmanager_secret.smtp_password.arn,
      aws_secretsmanager_secret.redis_url.arn,
    ]
  }
}

resource "aws_iam_role_policy" "execution_secrets" {
  name   = "${local.name}-ecs-secrets"
  role   = aws_iam_role.execution.id
  policy = data.aws_iam_policy_document.execution_secrets.json
}

# The task role has the EFS client permissions needed to mount the Data Protection key ring
# access point over IAM-authorized TLS, plus a scoped S3 policy for the media bucket
# (quarantine stays private; processed is read through the CloudFront distribution).
resource "aws_iam_role" "task" {
  name               = "${local.name}-ecs-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume_role.json

  tags = { Name = "${local.name}-ecs-task" }
}

data "aws_iam_policy_document" "task_data_protection" {
  statement {
    sid     = "MountDataProtectionKeyRing"
    actions = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
    resources = [
      aws_efs_file_system.data_protection.arn,
      aws_efs_access_point.data_protection.arn,
    ]
  }
}

resource "aws_iam_role_policy" "task_data_protection" {
  name   = "${local.name}-ecs-task-dp-keys"
  role   = aws_iam_role.task.id
  policy = data.aws_iam_policy_document.task_data_protection.json
}

# S3 media access: the API task reads quarantine objects (process/delete flows), writes
# quarantine uploads and processed WebP derivatives. The prefix is scoped by the static
# media guardrail check; no bucket-wide or wildcard permissions.
data "aws_iam_policy_document" "task_media" {
  statement {
    sid     = "ReadWriteMediaObjects"
    actions = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = [
      "${aws_s3_bucket.media.arn}/${var.media_key_prefix}/quarantine/*",
      "${aws_s3_bucket.media.arn}/${var.media_key_prefix}/processed/*",
    ]
  }
}

resource "aws_iam_role_policy" "task_media" {
  name   = "${local.name}-ecs-task-media"
  role   = aws_iam_role.task.id
  policy = data.aws_iam_policy_document.task_media.json
}

# Private seller photos (I-20): the API task role gets scoped Get/Put/Delete on
# <seller_photos_key_prefix>/* in the dedicated private bucket plus the KMS permissions
# S3 needs for the customer-managed key. No ListBucket, no bucket-wide ARN, no wildcard.
data "aws_iam_policy_document" "task_seller_photos" {
  statement {
    sid     = "ReadWriteSellerPhotoObjects"
    actions = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = [
      "${aws_s3_bucket.seller_photos.arn}/${var.seller_photos_key_prefix}/*",
    ]
  }

  statement {
    sid       = "UseSellerPhotosKmsKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = [aws_kms_key.seller_photos.arn]
  }
}

resource "aws_iam_role_policy" "task_seller_photos" {
  name   = "${local.name}-ecs-task-seller-photos"
  role   = aws_iam_role.task.id
  policy = data.aws_iam_policy_document.task_seller_photos.json
}

resource "aws_ecs_cluster" "this" {
  name = local.name

  setting {
    name  = "containerInsights"
    value = "enabled"
  }

  tags = { Name = local.name }
}

resource "aws_ecs_cluster_capacity_providers" "this" {
  cluster_name = aws_ecs_cluster.this.name

  capacity_providers = ["FARGATE", "FARGATE_SPOT"]

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    base              = 1
    weight            = 1
  }
}

locals {
  # When cloud observability is enabled without an explicit external OTel endpoint,
  # the API exports OTLP to the ADOT collector sidecar in the same Fargate task.
  otel_endpoint_effective = var.otel_endpoint != "" ? var.otel_endpoint : (var.enable_cloud_observability ? "http://127.0.0.1:4317" : "")

  api_environment = [
    { name = "ASPNETCORE_ENVIRONMENT", value = "Production" },
    { name = "ASPNETCORE_URLS", value = "http://+:8080" },
    # Keep the ALB DNS name allowed so the stack is testable before Route 53/ACM is wired.
    { name = "HostAllowlist__AllowedHosts", value = "${var.app_domain};localhost;${aws_lb.this.dns_name}" },
    { name = "Cors__AllowedOrigins__0", value = local.app_url },
    { name = "Seo__BaseUrl", value = local.app_url },
    { name = "Catalog__Visibility__RequirePublishedForPublicReads", value = tostring(var.require_published_for_public_reads) },
    { name = "Commerce__DatabaseApplied", value = tostring(var.database_applied) },
    { name = "Otel__Enabled", value = local.otel_endpoint_effective == "" ? "false" : "true" },
    { name = "Otel__ServiceName", value = "velora-api" },
    { name = "Outbox__Enabled", value = "true" },
    # Hangfire schedules only the single recurring outbox dispatcher (PostgreSQL `hangfire` schema).
    { name = "Outbox__RelayMode", value = "Hangfire" },
    # Transactional email (registration verification + password reset). Non-secret relay
    # settings come from tfvars; the password is a Secrets Manager reference below and is
    # never a Terraform variable. The production startup guard fails fast until a real relay,
    # sender and public https origin are set.
    { name = "Email__FromAddress", value = var.email_from_address },
    { name = "Email__Smtp__Host", value = var.smtp_host },
    { name = "Email__Smtp__Port", value = var.smtp_port },
    { name = "Email__Smtp__UseStartTls", value = tostring(var.smtp_use_start_tls) },
    { name = "Email__Smtp__UserName", value = var.smtp_username },
    { name = "Email__PublicBaseUrl", value = var.email_public_base_url },
    # Shared Data Protection key ring: the EFS access point is mounted at this absolute
    # path and the same application name is injected into every API task. Both are
    # required by StartupConfigurationGuard in Production.
    { name = "DataProtection__KeysPath", value = var.data_protection_keys_path },
    { name = "DataProtection__ApplicationName", value = var.data_protection_application_name },
    # S3 media backend (ADR-028): the API task writes/reads media objects with its task
    # role; processed media is served by the CloudFront distribution at the configured
    # public origin. The public origin is derived from the media CloudFront distribution.
    { name = "Media__Provider", value = "S3" },
    { name = "Media__S3__Bucket", value = aws_s3_bucket.media.bucket },
    { name = "Media__S3__Region", value = var.aws_region },
    { name = "Media__S3__Prefix", value = var.media_key_prefix },
    { name = "Media__S3__PublicBaseUrl", value = "https://${aws_cloudfront_distribution.media.domain_name}" },
    # Private seller-photo storage (I-20): processed seller photos are stored in a separate
    # private KMS-encrypted bucket; only owner endpoints read them through the task role.
    { name = "Storage__SellerPhotosProvider", value = "S3" },
    { name = "Storage__SellerPhotosS3__Bucket", value = aws_s3_bucket.seller_photos.bucket },
    { name = "Storage__SellerPhotosS3__Region", value = var.aws_region },
    { name = "Storage__SellerPhotosS3__Prefix", value = var.seller_photos_key_prefix },
    # Session carts are shared through ElastiCache Redis (TLS + AUTH token). The connection
    # string is injected from Secrets Manager below so the token never appears in plain env.
    # StartupConfigurationGuard rejects the in-process store in Production.
    { name = "Cart__Provider", value = "Redis" },
  ]

  api_environment_with_otel = concat(
    local.api_environment,
    local.otel_endpoint_effective == "" ? [] : [{ name = "Otel__Endpoint", value = local.otel_endpoint_effective }],
  )

  api_container = {
    name      = "api"
    image     = var.api_image
    essential = true

    portMappings = [{
      containerPort = 8080
      hostPort      = 8080
      protocol      = "tcp"
    }]

    environment = local.api_environment_with_otel
    secrets = concat(
      [{
        name      = "VELORA_DB_URL"
        valueFrom = aws_secretsmanager_secret.db_url.arn
        },
        {
          name      = "Cart__Redis__ConnectionString"
          valueFrom = aws_secretsmanager_secret.redis_url.arn
      }],
      # Authenticated relays need the password secret; plaintext local sinks do not.
      var.smtp_username == "" ? [] : [{
        name      = "Email__Smtp__Password"
        valueFrom = aws_secretsmanager_secret.smtp_password.arn
      }],
    )

    mountPoints = [{
      sourceVolume  = "dp-keys"
      containerPath = var.data_protection_keys_path
      readOnly      = false
    }]

    healthCheck = {
      command     = ["CMD-SHELL", "curl -fsS http://localhost:8080/health/ready || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 60
    }

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.api.name
        awslogs-region        = var.aws_region
        awslogs-stream-prefix = "api"
      }
    }
  }

  # ADOT collector sidecar (only when enable_cloud_observability is true). It receives
  # OTLP from the API on loopback and remote-writes metrics to the AMP workspace with
  # SigV4 using the API task role (scoped aps:RemoteWrite in observability.tf).
  adot_collector_config = <<-YAML
    extensions:
      health_check:
        endpoint: 0.0.0.0:13133
      sigv4auth:
        region: ${var.aws_region}
        service: aps
    receivers:
      otlp:
        protocols:
          grpc:
            endpoint: 0.0.0.0:4317
          http:
            endpoint: 0.0.0.0:4318
    processors:
      batch: {}
    exporters:
      prometheusremotewrite:
        endpoint: "${join("", aws_prometheus_workspace.this[*].prometheus_endpoint)}api/v1/remote_write"
        auth:
          authenticator: sigv4auth
        resource_to_telemetry_conversion:
          enabled: true
    service:
      extensions: [health_check, sigv4auth]
      pipelines:
        metrics:
          receivers: [otlp]
          processors: [batch]
          exporters: [prometheusremotewrite]
  YAML

  adot_collector_container = {
    name      = "adot-collector"
    image     = var.adot_collector_image
    essential = false

    environment = [
      { name = "AOT_CONFIG_CONTENT", value = local.adot_collector_config },
    ]

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = join("", aws_cloudwatch_log_group.adot_collector[*].name)
        awslogs-region        = var.aws_region
        awslogs-stream-prefix = "adot-collector"
      }
    }
  }

  web_container = {
    name      = "web"
    image     = var.web_image
    essential = true

    portMappings = [{
      containerPort = 80
      hostPort      = 80
      protocol      = "tcp"
    }]

    healthCheck = {
      command     = ["CMD-SHELL", "wget -q -O /dev/null http://localhost/ || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 30
    }

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.web.name
        awslogs-region        = var.aws_region
        awslogs-stream-prefix = "web"
      }
    }
  }
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.name}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(var.api_cpu)
  memory                   = tostring(var.api_memory)
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode(concat(
    [local.api_container],
    var.enable_cloud_observability ? [local.adot_collector_container] : [],
  ))

  volume {
    name = "dp-keys"

    efs_volume_configuration {
      file_system_id     = aws_efs_file_system.data_protection.id
      transit_encryption = "ENABLED"

      authorization_config {
        access_point_id = aws_efs_access_point.data_protection.id
        iam             = "ENABLED"
      }
    }
  }

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  tags = { Name = "${local.name}-api" }
}

resource "aws_ecs_task_definition" "web" {
  family                   = "${local.name}-web"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(var.web_cpu)
  memory                   = tostring(var.web_memory)
  execution_role_arn       = aws_iam_role.execution.arn

  container_definitions = jsonencode([local.web_container])

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  tags = { Name = "${local.name}-web" }
}

resource "aws_lb" "this" {
  name               = substr("${local.name}-alb", 0, 32)
  load_balancer_type = "application"
  internal           = false

  security_groups = [aws_security_group.alb.id]
  subnets         = aws_subnet.public[*].id

  enable_deletion_protection = var.environment == "prod"
  drop_invalid_header_fields = true

  access_logs {
    bucket  = aws_s3_bucket.alb_logs.bucket
    prefix  = "alb"
    enabled = true
  }

  tags = { Name = "${local.name}-alb" }

  depends_on = [aws_s3_bucket_policy.alb_logs]
}

resource "aws_lb_target_group" "api" {
  name        = substr("${local.name}-api", 0, 32)
  port        = 8080
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.this.id

  deregistration_delay = 30

  health_check {
    enabled             = true
    path                = "/health/ready"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  tags = { Name = "${local.name}-api" }
}

resource "aws_lb_target_group" "web" {
  name        = substr("${local.name}-web", 0, 32)
  port        = 80
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.this.id

  deregistration_delay = 30

  health_check {
    enabled             = true
    path                = "/"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  tags = { Name = "${local.name}-web" }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.this.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = var.acm_certificate_arn == "" ? "forward" : "redirect"
    target_group_arn = var.acm_certificate_arn == "" ? aws_lb_target_group.web.arn : null

    dynamic "redirect" {
      for_each = var.acm_certificate_arn == "" ? [] : [1]

      content {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }

  tags = { Name = "${local.name}-http" }
}

resource "aws_lb_listener" "https" {
  count = var.acm_certificate_arn == "" ? 0 : 1

  load_balancer_arn = aws_lb.this.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.acm_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }

  tags = { Name = "${local.name}-https" }
}

locals {
  active_listener_arn = coalesce(one(aws_lb_listener.https[*].arn), aws_lb_listener.http.arn)
}

resource "aws_lb_listener_rule" "api" {
  listener_arn = local.active_listener_arn
  priority     = 10

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }

  condition {
    path_pattern {
      values = ["/api/*"]
    }
  }

  tags = { Name = "${local.name}-api-rule" }
}

resource "aws_lb_listener_rule" "health" {
  listener_arn = local.active_listener_arn
  priority     = 20

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }

  condition {
    path_pattern {
      values = ["/health/*"]
    }
  }

  tags = { Name = "${local.name}-health-rule" }
}

resource "aws_ecs_service" "api" {
  name                               = "${local.name}-api"
  cluster                            = aws_ecs_cluster.this.id
  task_definition                    = aws_ecs_task_definition.api.arn
  desired_count                      = var.api_desired_count
  launch_type                        = "FARGATE"
  platform_version                   = "LATEST"
  health_check_grace_period_seconds  = 60
  enable_execute_command             = false
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200

  network_configuration {
    subnets          = aws_subnet.private_app[*].id
    security_groups  = [aws_security_group.app.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "api"
    container_port   = 8080
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  # The release pipeline owns which task-definition revision the service runs (image
  # digests are rolled out by tools/deploy/ecs-deploy.mjs with circuit-breaker rollback).
  # Terraform still registers new revisions when env/secrets/CPU change; the next CD
  # deploy picks up the latest ACTIVE revision. desired_count is managed by autoscaling.
  lifecycle {
    ignore_changes = [desired_count, task_definition]
  }

  depends_on = [
    aws_lb_listener_rule.api,
    aws_lb_listener_rule.health,
    aws_iam_role_policy.execution_secrets,
    aws_iam_role_policy.task_data_protection,
    aws_iam_role_policy.task_media,
    aws_iam_role_policy.task_seller_photos,
    aws_iam_role_policy.task_amp_remote_write,
    aws_efs_file_system_policy.data_protection,
    aws_efs_mount_target.data_protection,
    aws_elasticache_replication_group.this,
  ]

  tags = { Name = "${local.name}-api" }
}

resource "aws_ecs_service" "web" {
  name                               = "${local.name}-web"
  cluster                            = aws_ecs_cluster.this.id
  task_definition                    = aws_ecs_task_definition.web.arn
  desired_count                      = var.web_desired_count
  launch_type                        = "FARGATE"
  platform_version                   = "LATEST"
  health_check_grace_period_seconds  = 30
  enable_execute_command             = false
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200

  network_configuration {
    subnets          = aws_subnet.private_app[*].id
    security_groups  = [aws_security_group.app.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.web.arn
    container_name   = "web"
    container_port   = 80
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  # See aws_ecs_service.api: the release pipeline owns the deployed task-definition revision.
  lifecycle {
    ignore_changes = [desired_count, task_definition]
  }

  depends_on = [aws_lb_listener.http]

  tags = { Name = "${local.name}-web" }
}

resource "aws_route53_record" "app" {
  count = var.route53_zone_id == "" ? 0 : 1

  zone_id = var.route53_zone_id
  name    = var.app_domain
  type    = "A"

  alias {
    name                   = aws_lb.this.dns_name
    zone_id                = aws_lb.this.zone_id
    evaluate_target_health = true
  }
}