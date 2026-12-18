# Terraform creates the secret *container* only. The value is written by the deployment
# operator (or the CD job) after the database exists:
#   aws secretsmanager put-secret-value \
#     --secret-id <secret-arn> \
#     --secret-string "Host=...;Port=5432;Database=velora;Username=velora;Password=..."
# This keeps the connection string out of Terraform state and git.
resource "aws_secretsmanager_secret" "db_url" {
  name                    = "${local.name}/api/db-url"
  description             = "ADO.NET connection string injected as VELORA_DB_URL; populated out-of-band."
  recovery_window_in_days = var.secret_recovery_window_days

  tags = { Name = "${local.name}-db-url" }
}