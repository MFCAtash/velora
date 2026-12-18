terraform {
  required_version = ">= 1.9.0"

  required_providers {
    aws = {
      source = "hashicorp/aws"
      # Pinned so the version validated locally (6.75.0) is the one CI installs;
      # the lock file is intentionally not committed because the team runs Windows
      # locally and Linux in CI.
      version = "6.75.0"
    }
  }

  # Remote state is mandatory for real use; never commit state or tfstate backups.
  # The S3 bucket + DynamoDB lock table are created by ./bootstrap and passed in:
  #   terraform init \
  #     -backend-config="bucket=velora-terraform-state-<account-id>" \
  #     -backend-config="key=velora/prod/terraform.tfstate" \
  #     -backend-config="region=eu-central-1" \
  #     -backend-config="dynamodb_table=velora-terraform-locks" \
  #     -backend-config="encrypt=true"
  backend "s3" {}
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = local.tags
  }
}