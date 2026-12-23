import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dataProtectionFailures } from './terraform-data-protection.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tfDir = join(repoRoot, 'infra', 'terraform');
const read = (name) => readFileSync(join(tfDir, name), 'utf8');
const envDir = join(tfDir, 'envs');

function actualFiles() {
  return {
    dataProtection: read('data_protection.tf'),
    compute: read('compute.tf'),
    network: read('network.tf'),
    locals: read('locals.tf'),
    variables: read('variables.tf'),
    outputs: read('outputs.tf'),
    envExamples: Object.fromEntries(
      readdirSync(envDir)
        .filter((name) => name.endsWith('.tfvars.example'))
        .map((name) => [name, readFileSync(join(envDir, name), 'utf8')]),
    ),
  };
}

test('Terraform Data Protection key ring wiring passes static security checks', () => {
  assert.deepEqual(dataProtectionFailures(actualFiles()), []);
});

test('rejects unencrypted EFS, disabled KMS rotation, insecure EFS policy and disabled backups', () => {
  const files = actualFiles();
  files.dataProtection = files.dataProtection
    .replace('encrypted       = true', 'encrypted       = false')
    .replace('enable_key_rotation     = true', 'enable_key_rotation     = false')
    .replace('effect = "Deny"', 'effect = "Allow"')
    .replace('status = "ENABLED"', 'status = "DISABLED"');
  const failures = dataProtectionFailures(files).join('\n');
  assert.match(failures, /encryption at rest must be enabled/);
  assert.match(failures, /key rotation must be enabled/);
  assert.match(failures, /EFS policy must include a deny statement/);
  assert.match(failures, /automatic backups must be enabled/);
});

test('rejects internet-facing NFS and overly broad EFS mount permissions', () => {
  const files = actualFiles();
  files.network = files.network.replace(
    'security_groups = [aws_security_group.app.id]\n  }\n\n  tags = { Name = "${local.name}-efs" }',
    'cidr_blocks = ["0.0.0.0/0"]\n  }\n\n  tags = { Name = "${local.name}-efs" }',
  );
  files.dataProtection = files.dataProtection.replace('permissions = "0700"', 'permissions = "0777"');
  const failures = dataProtectionFailures(files).join('\n');
  assert.match(failures, /must allow NFS from the ECS task SG only/);
  assert.match(failures, /must not use CIDR-based ingress\/egress rules/);
  assert.match(failures, /permissions must be 0700/);
});

test('rejects missing ECS mount/TLS/IAM wiring and environment injection', () => {
  const files = actualFiles();
  files.compute = files.compute
    .replace('{ name = "DataProtection__KeysPath", value = var.data_protection_keys_path },', '')
    .replace('{ name = "DataProtection__ApplicationName", value = var.data_protection_application_name },', '')
    .replace('transit_encryption = "ENABLED"', 'transit_encryption = "DISABLED"')
    .replace('iam             = "ENABLED"', 'iam             = "DISABLED"')
    .replace('sourceVolume  = "dp-keys"', 'sourceVolume  = "other"');
  const failures = dataProtectionFailures(files).join('\n');
  assert.match(failures, /DataProtection__KeysPath from the variable/);
  assert.match(failures, /DataProtection__ApplicationName from the variable/);
  assert.match(failures, /EFS transit encryption/);
  assert.match(failures, /EFS IAM authorization/);
  assert.match(failures, /api container must mount the dp-keys volume/);
});

test('rejects wildcard task-role permissions and unbounded variables', () => {
  const files = actualFiles();
  files.compute = files.compute.replace(
    'actions = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]',
    'actions = ["elasticfilesystem:*"]',
  );
  files.variables = files.variables
    .replace(/variable "data_protection_keys_path" \{[\s\S]*?\n\}/, 'variable "data_protection_keys_path" {\n  type = string\n  default = "relative"\n}')
    .replace(/variable "data_protection_application_name" \{[\s\S]*?\n\}/, 'variable "data_protection_application_name" {\n  type = string\n  default = ""\n}');
  const failures = dataProtectionFailures(files).join('\n');
  assert.match(failures, /must not use wildcard actions\/resources/);
  assert.match(failures, /data_protection_keys_path: must validate the keys path/);
  assert.match(failures, /data_protection_application_name: must validate the application name/);
});
