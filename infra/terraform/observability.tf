# Cloud observability backend (opt-in via enable_cloud_observability = true).
#
# Provisions Amazon Managed Service for Prometheus (AMP):
# - workspace for metrics;
# - alert manager definition routing page/ticket to a dedicated SNS topic
#   (amp uses the sns_configs receiver; no webhook URL/token lives in Terraform);
# - rule group namespace loading the committed infra/observability/alert-rules.yaml;
# - scoped aps:RemoteWrite permission on the API task role for an ADOT/OTel collector
#   sidecar or service (the collector runtime itself is still a P5/staging deployment step).
#
# Honest status: Terraform fmt/validate and static guardrails only; no plan/apply has run
# (no AWS account/credentials/budget approval). The probe-based rules in alert-rules.yaml
# (up{job=...}, probe_success) only fire when a scraper/prober exports those series; the
# AMP path currently receives application metrics via remote write once a collector is
# deployed. See docs/operations/observability.md and infra/README.md.

resource "aws_prometheus_workspace" "this" {
  count = var.enable_cloud_observability ? 1 : 0

  alias = "${local.name}-prometheus"
  tags  = { Name = "${local.name}-prometheus", Purpose = "velora-slo-metrics" }
}

# Dedicated SNS topic for AMP Alertmanager notifications so its topic policy can be
# scoped to aps.amazonaws.com + this workspace ARN without touching the CloudWatch
# alerts/budget topic policy.
resource "aws_sns_topic" "prometheus_alerts" {
  count = var.enable_cloud_observability ? 1 : 0

  name = "${local.name}-prometheus-alerts"
  tags = { Name = "${local.name}-prometheus-alerts", Purpose = "prometheus-alertmanager" }
}

resource "aws_sns_topic_subscription" "prometheus_email" {
  count = var.enable_cloud_observability && var.alarm_email != "" ? 1 : 0

  topic_arn = aws_sns_topic.prometheus_alerts[0].arn
  protocol  = "email"
  endpoint  = var.alarm_email
}

data "aws_iam_policy_document" "prometheus_alerts" {
  count = var.enable_cloud_observability ? 1 : 0

  statement {
    sid    = "AllowAmpAlertmanagerPublish"
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["aps.amazonaws.com"]
    }

    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.prometheus_alerts[0].arn]

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }

    condition {
      test     = "ArnLike"
      variable = "aws:SourceArn"
      values   = [aws_prometheus_workspace.this[0].arn]
    }
  }
}

resource "aws_sns_topic_policy" "prometheus_alerts" {
  count = var.enable_cloud_observability ? 1 : 0

  arn    = aws_sns_topic.prometheus_alerts[0].arn
  policy = data.aws_iam_policy_document.prometheus_alerts[0].json
}

resource "aws_prometheus_alert_manager_definition" "this" {
  count = var.enable_cloud_observability ? 1 : 0

  workspace_id = aws_prometheus_workspace.this[0].id

  definition = <<-YAML
    alertmanager_config: |
      route:
        receiver: velora-sns
        group_by: ["alertname", "severity", "slo"]
        group_wait: 10s
        group_interval: 1m
        repeat_interval: 4h
        routes:
          - matchers:
              - severity="page"
            receiver: velora-sns
            repeat_interval: 1h
          - matchers:
              - severity="ticket"
            receiver: velora-sns
            repeat_interval: 12h
      inhibit_rules:
        - source_matchers:
            - alertname = "VeloraReadinessUnhealthy"
          target_matchers:
            - alertname =~ "VeloraApiLatencyP95High|VeloraSearchLatencyP95High|VeloraOutboxFailureRateHigh|VeloraOutboxBatchDurationHigh|VeloraOutboxBacklogOld"
        - source_matchers:
            - alertname = "VeloraTelemetryPipelineDown"
          target_matchers:
            - alertname =~ "VeloraApiFastBurnRate|VeloraApiSlowBurnRate|VeloraApiBudgetBurnTicket|VeloraApiLatencyP95High|VeloraSearchLatencyP95High|VeloraOutboxDeadLettered|VeloraOutboxFailureRateHigh|VeloraOutboxBatchDurationHigh|VeloraOutboxBacklogOld|VeloraEmailOutboxDeadLettered|VeloraEmailOutboxFailureRateHigh|VeloraEmailOutboxNotConfigured|VeloraEmailOutboxBacklogOld|VeloraCartRedisFallback"
      receivers:
        - name: velora-sns
          sns_configs:
            - topic_arn: ${aws_sns_topic.prometheus_alerts[0].arn}
              sigv4:
                region: ${var.aws_region}
              send_resolved: true
  YAML
}

resource "aws_prometheus_rule_group_namespace" "this" {
  count = var.enable_cloud_observability ? 1 : 0

  name         = "${local.name}-velora-slo"
  workspace_id = aws_prometheus_workspace.this[0].id
  data         = file("${path.module}/../observability/alert-rules.yaml")
}

resource "aws_cloudwatch_log_group" "adot_collector" {
  count = var.enable_cloud_observability ? 1 : 0

  name              = "/ecs/${local.name}/adot-collector"
  retention_in_days = var.log_retention_days

  tags = { Name = "${local.name}-adot-collector-logs" }
}

# Optional Amazon Managed Grafana workspace (requires enable_cloud_observability +
# enable_cloud_grafana and IAM Identity Center enabled in the account). Dashboards are
# imported from the committed Grafana JSON via the Grafana API/UI because the Grafana
# Terraform provider would need an API token in state; none is stored here.
locals {
  cloud_grafana_enabled = var.enable_cloud_observability && var.enable_cloud_grafana
}

data "aws_iam_policy_document" "grafana_assume" {
  count = local.cloud_grafana_enabled ? 1 : 0

  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["grafana.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "grafana" {
  count = local.cloud_grafana_enabled ? 1 : 0

  name               = "${local.name}-grafana"
  assume_role_policy = data.aws_iam_policy_document.grafana_assume[0].json

  tags = { Name = "${local.name}-grafana", Purpose = "velora-slo-dashboards" }
}

data "aws_iam_policy_document" "grafana_amp_query" {
  count = local.cloud_grafana_enabled ? 1 : 0

  statement {
    sid    = "QueryAmpWorkspace"
    effect = "Allow"
    actions = [
      "aps:QueryMetrics",
      "aps:GetLabels",
      "aps:GetSeries",
      "aps:GetMetricMetadata",
      "aps:DescribeWorkspace",
    ]
    resources = [aws_prometheus_workspace.this[0].arn]
  }

  statement {
    sid       = "ListAmpWorkspaces"
    effect    = "Allow"
    actions   = ["aps:ListWorkspaces"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "grafana_amp_query" {
  count = local.cloud_grafana_enabled ? 1 : 0

  name   = "${local.name}-grafana-amp-query"
  role   = aws_iam_role.grafana[0].id
  policy = data.aws_iam_policy_document.grafana_amp_query[0].json
}

resource "aws_grafana_workspace" "this" {
  count = local.cloud_grafana_enabled ? 1 : 0

  name                     = "${local.name}-grafana"
  description              = "VELORA SLO dashboards backed by the AMP workspace."
  account_access_type      = "CURRENT_ACCOUNT"
  authentication_providers = ["AWS_SSO"]
  permission_type          = "SERVICE_MANAGED"
  role_arn                 = aws_iam_role.grafana[0].arn
  data_sources             = ["PROMETHEUS"]

  tags = { Name = "${local.name}-grafana", Purpose = "velora-slo-dashboards" }
}

# CloudWatch operations dashboard for native AWS signals and alarm state. Application
# SLO metrics live in AMP and are viewed in Grafana (local provisioning or a future
# Amazon Managed Grafana workspace); this dashboard makes the AWS-side alarms and
# infrastructure health visible during the first staging apply.
resource "aws_cloudwatch_dashboard" "operations" {
  count = var.enable_cloud_observability ? 1 : 0

  dashboard_name = "${local.name}-operations"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "alarm"
        x      = 0
        y      = 0
        width  = 24
        height = 6
        properties = {
          title = "VELORA CloudWatch alarms"
          alarms = concat([
            aws_cloudwatch_metric_alarm.rds_cpu_high.arn,
            aws_cloudwatch_metric_alarm.rds_free_storage_low.arn,
            aws_cloudwatch_metric_alarm.rds_connections_high.arn,
            aws_cloudwatch_metric_alarm.alb_5xx_high.arn,
            aws_cloudwatch_metric_alarm.alb_unhealthy_targets.arn,
            aws_cloudwatch_metric_alarm.alb_target_response_time_high.arn,
            aws_cloudwatch_metric_alarm.redis_cpu_high.arn,
            aws_cloudwatch_metric_alarm.ecs_api_cpu_high.arn,
            aws_cloudwatch_metric_alarm.ecs_api_memory_high.arn,
            aws_cloudwatch_metric_alarm.ecs_web_cpu_high.arn,
            aws_cloudwatch_metric_alarm.ecs_web_memory_high.arn,
            aws_cloudwatch_metric_alarm.sns_alerts_delivery_failed.arn,
          ], aws_cloudwatch_metric_alarm.sns_prometheus_alerts_delivery_failed[*].arn)
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "ECS API/Web CPU and Memory (%)"
          region = var.aws_region
          view   = "timeSeries"
          stat   = "Average"
          period = 300
          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", aws_ecs_cluster.this.name, "ServiceName", aws_ecs_service.api.name],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", aws_ecs_cluster.this.name, "ServiceName", aws_ecs_service.api.name],
            ["AWS/ECS", "CPUUtilization", "ClusterName", aws_ecs_cluster.this.name, "ServiceName", aws_ecs_service.web.name],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", aws_ecs_cluster.this.name, "ServiceName", aws_ecs_service.web.name],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "ALB API 5xx, target p95 latency and unhealthy targets"
          region = var.aws_region
          view   = "timeSeries"
          stat   = "Average"
          period = 300
          metrics = [
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", aws_lb.this.arn_suffix, "TargetGroup", aws_lb_target_group.api.arn_suffix],
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.this.arn_suffix, "TargetGroup", aws_lb_target_group.api.arn_suffix],
            ["AWS/ApplicationELB", "UnHealthyHostCount", "LoadBalancer", aws_lb.this.arn_suffix, "TargetGroup", aws_lb_target_group.api.arn_suffix],
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 12
        width  = 12
        height = 6
        properties = {
          title  = "RDS PostgreSQL CPU, connections and free storage"
          region = var.aws_region
          view   = "timeSeries"
          stat   = "Average"
          period = 300
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", aws_db_instance.this.identifier],
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", aws_db_instance.this.identifier],
            ["AWS/RDS", "FreeStorageSpace", "DBInstanceIdentifier", aws_db_instance.this.identifier],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 12
        width  = 12
        height = 6
        properties = {
          title  = "ElastiCache Redis CPU and connections"
          region = var.aws_region
          view   = "timeSeries"
          stat   = "Average"
          period = 300
          metrics = [
            ["AWS/ElastiCache", "CPUUtilization", "ReplicationGroupId", aws_elasticache_replication_group.this.id],
            ["AWS/ElastiCache", "CurrConnections", "ReplicationGroupId", aws_elasticache_replication_group.this.id],
          ]
        }
      },
    ]
  })
}

# The API task role receives scoped remote-write permission for a collector sidecar/service
# that ships OTLP metrics to the AMP workspace. No wildcard action or resource is allowed.
data "aws_iam_policy_document" "task_amp_remote_write" {
  count = var.enable_cloud_observability ? 1 : 0

  statement {
    sid       = "RemoteWriteToAmpWorkspace"
    effect    = "Allow"
    actions   = ["aps:RemoteWrite"]
    resources = [aws_prometheus_workspace.this[0].arn]
  }
}

resource "aws_iam_role_policy" "task_amp_remote_write" {
  count = var.enable_cloud_observability ? 1 : 0

  name   = "${local.name}-amp-remote-write"
  role   = aws_iam_role.task.id
  policy = data.aws_iam_policy_document.task_amp_remote_write[0].json
}
