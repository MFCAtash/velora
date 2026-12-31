# One-off migration task definition (NOT an ECS service, NOT app startup).
#
# RDS is private (publicly_accessible = false), so the GitHub-hosted release runner cannot
# reach it directly. The CD pipeline instead calls `aws ecs run-task` on this task definition
# inside the private app subnets (see tools/deploy/ecs-migrate.mjs). The task reuses the API
# image and its full runtime configuration (DB/Redis/SMTP secrets, S3 env, EFS key-ring mount)
# with `Velora__MigrateOnly=true`, which applies the module migrations in order and runs the
# idempotent reference seeders, then exits without binding a port.
resource "aws_cloudwatch_log_group" "migrate" {
  name              = "/ecs/${local.name}/migrate"
  retention_in_days = var.log_retention_days

  tags = { Name = "${local.name}-migrate-logs" }
}

locals {
  migrate_container = {
    name      = "migrate"
    image     = var.api_image
    essential = true

    # `Velora__MigrateOnly=true` switches Program.cs into the one-off migration + reference
    # seed path (same module order as docs/operations/runbooks/migration-job.md).
    command     = ["dotnet", "Velora.Api.dll"]
    environment = concat(local.api_environment_with_otel, [{ name = "Velora__MigrateOnly", value = "true" }])
    secrets     = local.api_container.secrets
    mountPoints = local.api_container.mountPoints

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.migrate.name
        awslogs-region        = var.aws_region
        awslogs-stream-prefix = "migrate"
      }
    }
  }
}

resource "aws_ecs_task_definition" "migrate" {
  family                   = "${local.name}-migrate"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = tostring(var.api_cpu)
  memory                   = tostring(var.api_memory)
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([local.migrate_container])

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

  tags = { Name = "${local.name}-migrate" }
}
