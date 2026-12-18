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

  # ALB health checks send the target's private IP as the Host header. The API keeps a
  # restricted AllowedHosts value and the target-group matcher accepts 400 as "process
  # reachable" until the dedicated health-probe exemption lands (see docs/operations/
  # runbooks/cloud-deploy.md, known limitations). This is explicit, not hidden.
  api_health_check_success_codes = "200-499"
}