resource "aws_db_subnet_group" "this" {
  name       = "${local.name}-postgres"
  subnet_ids = aws_subnet.private_data[*].id

  tags = { Name = "${local.name}-postgres" }
}

resource "aws_db_parameter_group" "this" {
  name_prefix = "${local.name}-pg17-"
  family      = "postgres17"
  description = "VELORA PostgreSQL 17 settings (TLS required; slow statements logged)."

  parameter {
    name  = "rds.force_ssl"
    value = "1"
  }

  parameter {
    name  = "log_min_duration_statement"
    value = "500"
  }

  tags = { Name = "${local.name}-pg17" }

  lifecycle {
    create_before_destroy = true
  }
}

# The master password is generated and rotated by RDS and stored in Secrets Manager
# (manage_master_user_password). Terraform state never contains the password.
# The API consumes a separate connection-string secret populated out-of-band because
# the application reads one ADO.NET string (VELORA_DB_URL); see
# docs/operations/runbooks/cloud-deploy.md.
resource "aws_db_instance" "this" {
  identifier = "${local.name}-postgres"

  engine         = "postgres"
  engine_version = "17"
  instance_class = var.db_instance_class

  allocated_storage     = var.db_allocated_storage
  max_allocated_storage = var.db_max_allocated_storage
  storage_type          = "gp3"
  storage_encrypted     = true

  db_name  = "velora"
  username = "velora"

  manage_master_user_password = true

  multi_az               = var.db_multi_az
  publicly_accessible    = false
  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.db.id]
  parameter_group_name   = aws_db_parameter_group.this.name

  # Point-in-time recovery (PITR): RDS continuously archives WAL and keeps automated
  # backups for this retention window; restore to any second in-window with
  # tools/db/restore-pitr.mjs (see docs/operations/runbooks/database-restore.md).
  backup_retention_period = var.db_backup_retention_days
  backup_window           = "02:00-03:00"
  maintenance_window      = "sun:03:00-sun:04:00"
  copy_tags_to_snapshot   = true
  # Keep automated backups/PITR window after an accidental stack deletion in prod.
  delete_automated_backups = var.environment == "prod" ? false : true

  auto_minor_version_upgrade = true
  apply_immediately          = var.environment != "prod"
  deletion_protection        = var.db_deletion_protection
  skip_final_snapshot        = var.db_skip_final_snapshot
  final_snapshot_identifier  = var.db_skip_final_snapshot ? null : "${local.name}-postgres-final"

  enabled_cloudwatch_logs_exports       = ["postgresql", "upgrade"]
  performance_insights_enabled          = true
  performance_insights_retention_period = 7
  monitoring_interval                   = 60
  monitoring_role_arn                   = aws_iam_role.rds_monitoring.arn

  tags = { Name = "${local.name}-postgres" }
}

# Enhanced Monitoring role: RDS assumes it to publish OS-level metrics.
data "aws_iam_policy_document" "rds_monitoring_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["monitoring.rds.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "rds_monitoring" {
  name               = "${local.name}-rds-monitoring"
  assume_role_policy = data.aws_iam_policy_document.rds_monitoring_assume.json

  tags = { Name = "${local.name}-rds-monitoring" }
}

resource "aws_iam_role_policy_attachment" "rds_monitoring" {
  role       = aws_iam_role.rds_monitoring.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}