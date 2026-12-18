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