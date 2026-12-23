# Shared ASP.NET Core Data Protection key ring for API tasks.
#
# Outbox and MFA payloads are encrypted with keys persisted under
# DataProtection:KeysPath. Every API task must mount this same EFS access point and use
# the same DataProtection__ApplicationName; otherwise tasks cannot decrypt each other's
# rows. The file system is encrypted at rest with a customer-managed KMS key, mounted
# over TLS, and reachable only from ECS tasks on NFS/2049.
#
# Cloud apply remains gated on account access, budget and plan approval; see
# docs/operations/runbooks/cloud-deploy.md.

data "aws_iam_policy_document" "data_protection_kms" {
  statement {
    sid    = "EnableAccountKeyAdministration"
    effect = "Allow"

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }

    actions   = ["kms:*"]
    resources = ["*"]
  }

  # Mirrors the Amazon EFS customer-managed key policy: only EFS calls made through the
  # EFS service in this account may use the key for file-data encryption/decryption.
  statement {
    sid    = "AllowEfsServiceUseOfDataProtectionKey"
    effect = "Allow"

    principals {
      type        = "AWS"
      identifiers = ["*"]
    }

    actions = [
      "kms:Encrypt",
      "kms:Decrypt",
      "kms:ReEncrypt*",
      "kms:GenerateDataKey*",
      "kms:CreateGrant",
      "kms:DescribeKey",
    ]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["elasticfilesystem.${var.aws_region}.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "kms:CallerAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_kms_key" "data_protection" {
  description             = "${local.name} Data Protection key ring encryption (EFS file data)"
  enable_key_rotation     = true
  deletion_window_in_days = var.data_protection_kms_deletion_window_days
  policy                  = data.aws_iam_policy_document.data_protection_kms.json

  tags = { Name = "${local.name}-dp-keys", Purpose = "data-protection-key-ring" }
}

resource "aws_kms_alias" "data_protection" {
  name          = "alias/${local.name}-dp-keys"
  target_key_id = aws_kms_key.data_protection.key_id
}

resource "aws_efs_file_system" "data_protection" {
  creation_token  = "${local.name}-dp-keys"
  encrypted       = true
  kms_key_id      = aws_kms_key.data_protection.arn
  throughput_mode = "elastic"

  tags = { Name = "${local.name}-dp-keys", Purpose = "data-protection-key-ring" }
}

# Deny NFS clients that do not use TLS; the ECS task volume sets transit_encryption=ENABLED.
data "aws_iam_policy_document" "data_protection_efs" {
  statement {
    sid    = "DenyInsecureTransport"
    effect = "Deny"

    principals {
      type        = "AWS"
      identifiers = ["*"]
    }

    actions   = ["elasticfilesystem:ClientMount"]
    resources = ["*"]

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_efs_file_system_policy" "data_protection" {
  file_system_id = aws_efs_file_system.data_protection.id
  policy         = data.aws_iam_policy_document.data_protection_efs.json
}

# Mount targets live in the private-data subnets and accept NFS only from the ECS task SG.
resource "aws_efs_mount_target" "data_protection" {
  count = var.az_count

  file_system_id  = aws_efs_file_system.data_protection.id
  subnet_id       = aws_subnet.private_data[count.index].id
  security_groups = [aws_security_group.efs.id]
}

# The access point enforces the non-root container UID/GID (1654, the .NET Linux image
# `app` user) and a private root directory so the key ring is not shared with other EFS
# clients or mounted paths.
resource "aws_efs_access_point" "data_protection" {
  file_system_id = aws_efs_file_system.data_protection.id

  posix_user {
    uid = local.dp_container_uid
    gid = local.dp_container_gid
  }

  root_directory {
    path = "/dp-keys"

    creation_info {
      owner_uid   = local.dp_container_uid
      owner_gid   = local.dp_container_gid
      permissions = "0700"
    }
  }

  tags = { Name = "${local.name}-dp-keys", Purpose = "data-protection-key-ring" }
}

resource "aws_efs_backup_policy" "data_protection" {
  file_system_id = aws_efs_file_system.data_protection.id

  backup_policy {
    status = "ENABLED"
  }
}
