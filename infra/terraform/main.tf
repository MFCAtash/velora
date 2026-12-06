# VELORA P5 — production infrastructure scaffold (NOT applied; no cloud creds in repo).
# Honest scaffold: real apply requires cloud account + remote state + secrets manager.
# Backend: terraform init -backend-config=...; terraform plan; terraform apply (with approval).

terraform {
  required_version = ">= 1.6"
  required_providers {
    # Pick provider in variables; this scaffold is provider-agnostic placeholders.
  }
}

variable "environment" {
  type    = string
  default = "production"
}

variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "db_password_secret_name" {
  type    = string
  description = "Secret Manager key; NOT a literal password in tfvars."
}

# Managed PostgreSQL 17 + PITR + backups + restore drill (see docs/operations/runbooks/database-restore.md).
resource "null_resource" "managed_postgres" {
  triggers = { environment = var.environment }
}

# Redis managed. Redis cache; not authoritative.
resource "null_resource" "managed_redis" {
  triggers = { environment = var.environment }
}

# Object storage + CDN for media (production serves /media from object storage, not baked image).
resource "null_resource" "media_object_storage" {
  triggers = { environment = var.environment }
}

# Container registry + TLS edge + WAF + secrets manager + IAM least privilege.
resource "null_resource" "edge_and_secrets" {
  triggers = { environment = var.environment }
}

output "note" {
  value = "Scaffold only. Replace null_resource with concrete provider resources; never commit secrets."
}
