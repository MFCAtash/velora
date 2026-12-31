output "app_url" {
  description = "Public URL for the single-origin web + /api entry point."
  value       = local.app_url
}

output "alb_dns_name" {
  description = "ALB DNS name (use until app_domain DNS/certificate is wired)."
  value       = aws_lb.this.dns_name
}

output "ecs_cluster_name" {
  value = aws_ecs_cluster.this.name
}

output "api_service_name" {
  value = aws_ecs_service.api.name
}

output "web_service_name" {
  value = aws_ecs_service.web.name
}

output "api_ecr_repository_url" {
  value = aws_ecr_repository.api.repository_url
}

output "web_ecr_repository_url" {
  value = aws_ecr_repository.web.repository_url
}

output "db_endpoint" {
  value = aws_db_instance.this.endpoint
}

output "db_master_secret_arn" {
  description = "RDS-managed master user secret ARN; used only to build the connection-string secret out-of-band."
  value       = aws_db_instance.this.master_user_secret[0].secret_arn
}

output "db_backup_retention_days" {
  description = "RDS automated backup retention window in days (PITR range)."
  value       = var.db_backup_retention_days
}

output "db_url_secret_arn" {
  description = "Secret container for VELORA_DB_URL; populate out-of-band before starting the API service."
  value       = aws_secretsmanager_secret.db_url.arn
}

output "smtp_password_secret_arn" {
  description = "Secret container for the SMTP relay password (referenced only when smtp_username is set); populate out-of-band before enabling an authenticated relay."
  value       = aws_secretsmanager_secret.smtp_password.arn
}

output "redis_primary_endpoint" {
  value = aws_elasticache_replication_group.this.primary_endpoint_address
}

output "media_bucket_name" {
  value = aws_s3_bucket.media.bucket
}

output "media_cdn_domain" {
  value = aws_cloudfront_distribution.media.domain_name
}

output "media_public_base_url" {
  description = "Public HTTPS origin that serves processed media objects (CloudFront)."
  value       = "https://${aws_cloudfront_distribution.media.domain_name}"
}

output "data_protection_key_ring_efs_id" {
  description = "EFS file system ID backing the shared Data Protection key ring."
  value       = aws_efs_file_system.data_protection.id
}

output "data_protection_key_ring_access_point_arn" {
  description = "EFS access point ARN mounted by the API task at DataProtection__KeysPath."
  value       = aws_efs_access_point.data_protection.arn
}

output "data_protection_kms_key_arn" {
  description = "Customer-managed KMS key ARN encrypting the Data Protection key ring at rest."
  value       = aws_kms_key.data_protection.arn
}

output "data_protection_keys_path" {
  value = var.data_protection_keys_path
}

output "data_protection_application_name" {
  value = var.data_protection_application_name
}

output "seller_photos_bucket_name" {
  description = "Private S3 bucket storing processed seller photos (no public or CDN access)."
  value       = aws_s3_bucket.seller_photos.bucket
}

output "monthly_cost_budget_name" {
  description = "Account-wide monthly AWS cost budget name when monthly_budget_limit_usd > 0; empty when the budget is disabled."
  value       = var.monthly_budget_limit_usd > 0 ? aws_budgets_budget.monthly_cost[0].name : ""
}
