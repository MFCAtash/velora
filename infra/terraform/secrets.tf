# Terraform creates the secret *containers* only; values are written out-of-band:
#   aws secretsmanager put-secret-value \
#     --secret-id <db-url-secret-arn> \
#     --secret-string "Host=...;Port=5432;Database=velora;Username=velora;Password=..."
#   aws secretsmanager put-secret-value \
#     --secret-id <smtp-password-secret-arn> \
#     --secret-string "<relay-password>"
# This keeps both values out of Terraform state, tfvars and git.
resource "aws_secretsmanager_secret" "db_url" {
  name                    = "${local.name}/api/db-url"
  description             = "ADO.NET connection string injected as VELORA_DB_URL; populated out-of-band."
  recovery_window_in_days = var.secret_recovery_window_days

  tags = { Name = "${local.name}-db-url" }
}

# Only referenced by the API task definition when var.smtp_username is set (authenticated relay).
# Populate it out-of-band before enabling an authenticated SMTP relay; it is never a tfvars value.
resource "aws_secretsmanager_secret" "smtp_password" {
  name                    = "${local.name}/api/smtp-password"
  description             = "SMTP relay password injected as Email__Smtp__Password when smtp_username is set; populated out-of-band."
  recovery_window_in_days = var.secret_recovery_window_days

  tags = { Name = "${local.name}-smtp-password" }
}

# Redis connection string including the AUTH token: host:6379,ssl=true,password=<token>,abortConnect=false
# Populated out-of-band so the credential never appears in a task-definition environment value.
resource "aws_secretsmanager_secret" "redis_url" {
  name                    = "${local.name}/api/redis-url"
  description             = "StackExchange.Redis connection string injected as Cart__Redis__ConnectionString; populated out-of-band with the same token as TF_VAR_redis_auth_token."
  recovery_window_in_days = var.secret_recovery_window_days

  tags = { Name = "${local.name}-redis-url" }
}