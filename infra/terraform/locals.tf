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

  # .NET Linux container images ship a non-root `app` user with UID/GID 1654 (APP_UID).
  # The EFS access point maps mounts to this identity so the API can read/write its key ring.
  dp_container_uid = 1654
  dp_container_gid = 1654
}
