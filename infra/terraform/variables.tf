variable "project" {
  type        = string
  description = "Short project slug used in resource names."
  default     = "velora"
}

variable "environment" {
  type        = string
  description = "Deployment environment: dev, staging or prod."
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "aws_region" {
  type        = string
  description = "Primary AWS region. eu-central-1 keeps EU production data in the EU."
  default     = "eu-central-1"
}

variable "vpc_cidr" {
  type        = string
  description = "VPC CIDR; subnets are carved as /24s from it."
  default     = "10.20.0.0/16"
}

variable "az_count" {
  type        = number
  description = "Number of Availability Zones used by the VPC and services."
  default     = 2
  validation {
    condition     = var.az_count >= 2 && var.az_count <= 3
    error_message = "az_count must be 2 or 3 (RDS and ALB require at least two AZs)."
  }
}

variable "app_domain" {
  type        = string
  description = "Single public hostname served by the ALB (web pages and /api on the same origin), for example www.velora.example."
}

variable "acm_certificate_arn" {
  type        = string
  description = "ACM certificate ARN for app_domain in the same region. Empty keeps the ALB HTTP-only for a throwaway dev environment."
  default     = ""
}

variable "route53_zone_id" {
  type        = string
  description = "Optional Route 53 public hosted zone ID. When set, an alias record for app_domain is created."
  default     = ""
}

variable "api_image" {
  type        = string
  description = "Immutable API image reference, for example <account>.dkr.ecr.eu-central-1.amazonaws.com/velora-api:<git-sha>."
}

variable "web_image" {
  type        = string
  description = "Immutable web image reference containing the prerendered SSG build (ADR-003)."
}

variable "api_cpu" {
  type        = number
  description = "Fargate CPU units for the API task (512 = 0.5 vCPU)."
  default     = 512
}

variable "api_memory" {
  type        = number
  description = "Fargate memory (MiB) for the API task."
  default     = 1024
}

variable "web_cpu" {
  type        = number
  description = "Fargate CPU units for the web task."
  default     = 256
}

variable "web_memory" {
  type        = number
  description = "Fargate memory (MiB) for the web task."
  default     = 512
}

variable "api_desired_count" {
  type        = number
  description = "Desired API task count. Use at least 2 in production for AZ redundancy."
  default     = 1
}

variable "web_desired_count" {
  type        = number
  description = "Desired web task count. Use at least 2 in production for AZ redundancy."
  default     = 1
}

variable "db_instance_class" {
  type        = string
  description = "RDS PostgreSQL instance class."
  default     = "db.t4g.small"
}

variable "db_allocated_storage" {
  type        = number
  description = "RDS allocated storage in GiB (gp3)."
  default     = 20
}

variable "db_max_allocated_storage" {
  type        = number
  description = "Upper bound for RDS storage autoscaling in GiB (0 disables autoscaling; otherwise must be >= db_allocated_storage)."
  default     = 100

  validation {
    condition     = var.db_max_allocated_storage == 0 || var.db_max_allocated_storage >= var.db_allocated_storage
    error_message = "db_max_allocated_storage must be 0 or at least db_allocated_storage."
  }
}

variable "db_backup_retention_days" {
  type        = number
  description = "Automated backup retention. PITR is available within this window (RDS allows 1-35 days; use >=14 for staging/prod)."
  default     = 14

  validation {
    condition     = var.db_backup_retention_days >= 1 && var.db_backup_retention_days <= 35
    error_message = "db_backup_retention_days must be between 1 and 35 (RDS PITR window limits)."
  }
}

variable "db_multi_az" {
  type        = bool
  description = "Enable RDS Multi-AZ. Recommended for production."
  default     = false
}

variable "db_deletion_protection" {
  type        = bool
  description = "Keep RDS deletion protection enabled outside throwaway environments."
  default     = true
}

variable "db_skip_final_snapshot" {
  type        = bool
  description = "Skip the final RDS snapshot on destroy (dev only)."
  default     = false
}

variable "redis_node_type" {
  type        = string
  description = "ElastiCache node type. Redis is reserved for cache/session use and is not authoritative."
  default     = "cache.t4g.micro"
}

variable "redis_num_cache_clusters" {
  type        = number
  description = "ElastiCache replicas count. Use 2 in production for automatic failover."
  default     = 1
}

variable "redis_auth_token" {
  type        = string
  description = "ElastiCache Redis AUTH token (16-128 printable characters, no whitespace). Supply only via TF_VAR_redis_auth_token from the CI secret store; never commit it. The matching connection-string secret (including password) is populated out-of-band into Secrets Manager."
  sensitive   = true

  validation {
    condition     = length(var.redis_auth_token) >= 16 && length(var.redis_auth_token) <= 128 && !can(regex("\\s", var.redis_auth_token))
    error_message = "redis_auth_token must be 16-128 non-whitespace characters."
  }
}

variable "api_max_count" {
  type        = number
  description = "Maximum API task count for ECS target-tracking autoscaling."
  default     = 6

  validation {
    condition     = var.api_max_count >= var.api_desired_count
    error_message = "api_max_count must be at least api_desired_count."
  }
}

variable "web_max_count" {
  type        = number
  description = "Maximum web task count for ECS target-tracking autoscaling."
  default     = 6

  validation {
    condition     = var.web_max_count >= var.web_desired_count
    error_message = "web_max_count must be at least web_desired_count."
  }
}

variable "alarm_email" {
  type        = string
  description = "Optional email address subscribed to the CloudWatch alarm topic and, when cloud observability is enabled, the AMP Prometheus alerts topic. Empty creates the topic(s) without a subscription; wire PagerDuty/on-call via the topics in staging/prod."
  default     = ""
}

variable "enable_cloud_observability" {
  type        = bool
  description = "Enable the Amazon Managed Service for Prometheus (AMP) workspace, alert manager definition (SNS receiver), committed SLO rule group namespace, scoped remote-write IAM policy, AMP alert SNS topic, ADOT collector sidecar in the API task and the CloudWatch operations dashboard. Default false to keep dev/throwaway stacks free; enable in staging/prod once budget/account are approved. Apply and runtime ingestion remain unverified until a real AWS deployment and collector exist."
  default     = false
}

variable "enable_cloud_grafana" {
  type        = bool
  description = "When enable_cloud_observability is also true, provision an Amazon Managed Grafana workspace (AWS_SSO, SERVICE_MANAGED, PROMETHEUS data source) plus a least-privilege AMP query role. Requires IAM Identity Center in the account and adds per-user cost; dashboards are imported via the Grafana API/UI from infra/observability/grafana/dashboards/velora-overview.json. Not applied or verified in this repository."
  default     = false
}

variable "adot_collector_image" {
  type        = string
  description = "AWS Distro for OpenTelemetry (ADOT) collector image used as the API sidecar when enable_cloud_observability=true. Must use an explicit tag or digest, never :latest."
  default     = "public.ecr.aws/aws-observability/aws-otel-collector:v0.40.0"

  validation {
    condition = var.adot_collector_image != "" && !endswith(var.adot_collector_image, ":latest") && (
      can(regex(":[^:/]+$", var.adot_collector_image)) || can(regex("@sha256:[0-9a-f]{64}$", var.adot_collector_image))
    )
    error_message = "adot_collector_image must be an explicit version tag or sha256 digest (never :latest)."
  }
}

variable "monthly_budget_limit_usd" {
  type        = number
  description = "Optional account-wide monthly AWS cost budget in USD. 0 disables the budget resource; a positive value creates an AWS Budgets COST budget with 80% actual and 100% forecasted alerts to the alerts SNS topic. The budget is account-wide (not tag-filtered) unless extended with cost filters."
  default     = 0

  validation {
    condition     = var.monthly_budget_limit_usd >= 0
    error_message = "monthly_budget_limit_usd must be 0 (disabled) or a positive USD amount."
  }
}

variable "log_retention_days" {
  type        = number
  description = "CloudWatch Logs retention for ECS services."
  default     = 30
}

variable "otel_endpoint" {
  type        = string
  description = "OTLP gRPC endpoint reachable from the API task. Empty disables OTel export (honest, not a pretend collector)."
  default     = ""
}

variable "require_published_for_public_reads" {
  type        = bool
  description = "Production publication gate: only Published vehicles/listings reach anonymous reads."
  default     = true
}

variable "database_applied" {
  type        = bool
  description = "Set true only after the migration + seed job succeeded (Commerce publish gate)."
  default     = false
}

variable "secret_recovery_window_days" {
  type        = number
  description = "Secrets Manager recovery window; use 30 for production."
  default     = 7
  validation {
    condition     = var.secret_recovery_window_days == 0 || (var.secret_recovery_window_days >= 7 && var.secret_recovery_window_days <= 30)
    error_message = "secret_recovery_window_days must be 0 (immediate delete) or between 7 and 30."
  }
}

variable "single_nat_gateway" {
  type        = bool
  description = "Use one NAT gateway to reduce cost. Set false for one NAT per AZ in production."
  default     = true
}

variable "email_from_address" {
  type        = string
  description = "Envelope sender for transactional email (e.g. no-reply@velora.example). Empty keeps production email unconfigured; the API startup guard fails fast in that case."
  default     = ""
}

variable "smtp_host" {
  type        = string
  description = "SMTP relay host for transactional email (registration verification + password reset). Empty keeps production email unconfigured; the API startup guard fails fast in that case."
  default     = ""
}

variable "smtp_port" {
  type        = string
  description = "SMTP relay port (587 with STARTTLS in production; 1025 for plaintext dev sinks such as Mailpit)."
  default     = "587"
}

variable "smtp_use_start_tls" {
  type        = bool
  description = "Require STARTTLS on the SMTP relay. Defaults to true; set false only for a plaintext local sink."
  default     = true
}

variable "smtp_username" {
  type        = string
  description = "SMTP username. Non-empty also wires the smtp_password Secrets Manager secret into the task; empty means an anonymous relay."
  default     = ""
}

variable "email_public_base_url" {
  type        = string
  description = "Public SPA origin used to build verification/reset links. Production must be an absolute https origin."
  default     = ""
}

variable "data_protection_application_name" {
  type        = string
  description = "Purpose discriminator injected as DataProtection__ApplicationName. Must stay identical on every API task sharing the key ring; changing it makes existing encrypted outbox/MFA rows unreadable."
  default     = "Velora"
  validation {
    condition     = length(trimspace(var.data_protection_application_name)) > 0 && var.data_protection_application_name == trimspace(var.data_protection_application_name) && length(var.data_protection_application_name) <= 128
    error_message = "data_protection_application_name must be a non-empty, trimmed value of at most 128 characters."
  }
}

variable "data_protection_keys_path" {
  type        = string
  description = "Absolute container path where the shared EFS key ring access point is mounted and injected as DataProtection__KeysPath."
  default     = "/var/velora/dp-keys"
  validation {
    condition     = can(regex("^/[A-Za-z0-9._/-]+$", var.data_protection_keys_path)) && var.data_protection_keys_path != "/"
    error_message = "data_protection_keys_path must be an absolute Linux path other than /."
  }
}

variable "data_protection_kms_deletion_window_days" {
  type        = number
  description = "Waiting period before deletion of the Data Protection key ring KMS customer-managed key."
  default     = 30
  validation {
    condition     = var.data_protection_kms_deletion_window_days >= 7 && var.data_protection_kms_deletion_window_days <= 30
    error_message = "data_protection_kms_deletion_window_days must be between 7 and 30."
  }
}

variable "media_key_prefix" {
  type        = string
  description = "Key prefix under the private media bucket; all Velora media objects (quarantine/ and processed/) are stored under it. Must use non-empty, slash-separated segments without traversal."
  default     = "velora-media"
  validation {
    condition     = can(regex("^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)*$", var.media_key_prefix)) && length(var.media_key_prefix) <= 128
    error_message = "media_key_prefix must be a slash-separated path of safe segments, at most 128 characters."
  }
}

variable "seller_photos_key_prefix" {
  type        = string
  description = "Key prefix under the private seller-photo bucket; every processed seller photo (Storage:SellerPhotosS3:Prefix) is stored under it. Must use non-empty, slash-separated segments without traversal."
  default     = "seller-photos"
  validation {
    condition     = can(regex("^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)*$", var.seller_photos_key_prefix)) && length(var.seller_photos_key_prefix) <= 128
    error_message = "seller_photos_key_prefix must be a slash-separated path of safe segments, at most 128 characters."
  }
}
