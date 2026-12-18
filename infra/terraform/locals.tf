locals {
  name = "${var.project}-${var.environment}"
  azs  = slice(data.aws_availability_zones.available.names, 0, var.az_count)
  tags = {
    Project     = var.project
    Environment = var.environment
    ManagedBy   = "terraform"
    Component   = "velora-platform"
  }

  # Non-development configuration requires HTTPS origins (StartupConfigurationGuard).
  # The HTTP-only dev mode is only for throwaway anonymous smoke tests.
  app_url = "https://${var.app_domain}"
}
