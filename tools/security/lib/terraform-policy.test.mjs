import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { terraformPolicyFailures } from './terraform-policy.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tfDir = join(repoRoot, 'infra', 'terraform');
const read = (name) => readFileSync(join(tfDir, name), 'utf8');

function actualFiles() {
  const envDir = join(tfDir, 'envs');
  const envExamples = Object.fromEntries(
    readdirSync(envDir)
      .filter((name) => name.endsWith('.tfvars.example'))
      .map((name) => [`infra/terraform/envs/${name}`, read(join('envs', name))]),
  );
  return {
    database: read('database.tf'),
    cache: read('cache.tf'),
    storage: read('storage.tf'),
    ecr: read('ecr.tf'),
    compute: read('compute.tf'),
    waf: read('waf.tf'),
    autoscaling: read('autoscaling.tf'),
    migrate: read('migrate.tf'),
    secrets: read('secrets.tf'),
    variables: read('variables.tf'),
    network: read('network.tf'),
    envExamples,
  };
}

test('Terraform cross-cutting policy guardrails pass on the actual stack', () => {
  assert.deepEqual(terraformPolicyFailures(actualFiles()), []);
});

test('rejects public/unencrypted RDS and Redis or missing PITR retention', () => {
  const files = actualFiles();
  files.database = files.database
    .replace('publicly_accessible    = false', 'publicly_accessible    = true')
    .replace('storage_encrypted     = true', 'storage_encrypted     = false')
    .replace('backup_retention_period = var.db_backup_retention_days', 'backup_retention_period = 0');
  files.cache = files.cache.replace('transit_encryption_enabled = true', 'transit_encryption_enabled = false');
  const failures = terraformPolicyFailures(files).join('\n');
  assert.match(failures, /publicly_accessible = false/);
  assert.match(failures, /storage_encrypted = true/);
  assert.match(failures, /backup_retention_period = var\.db_backup_retention_days/);
  assert.match(failures, /transit_encryption_enabled = true/);
});

test('rejects public S3 buckets, mutable ECR and plaintext HTTP edge listeners', () => {
  const files = actualFiles();
  files.storage = files.storage.replace(
    /(resource "aws_s3_bucket_public_access_block" "media" \{[\s\S]*?block_public_acls\s*=\s*)true/,
    '$1false',
  );
  files.ecr = files.ecr.replace('image_tag_mutability = "IMMUTABLE"', 'image_tag_mutability = "MUTABLE"');
  files.compute = files.compute.replace('drop_invalid_header_fields = true', 'drop_invalid_header_fields = false');
  const failures = terraformPolicyFailures(files).join('\n');
  assert.match(failures, /bucket media must set block_public_acls = true/);
  assert.match(failures, /ECR api must be IMMUTABLE/);
  assert.match(failures, /ALB must drop invalid header fields/);
});

test('rejects missing WAF rules, public ECS tasks and migration as a service', () => {
  const files = actualFiles();
  files.waf = files.waf.replaceAll('AWSManagedRulesKnownBadInputsRuleSet', 'RemovedRule');
  files.compute = files.compute.replace('assign_public_ip = false', 'assign_public_ip = true');
  files.migrate = files.migrate.replaceAll('Velora__MigrateOnly', 'RemovedFlag')
    + '\nresource "aws_ecs_service" "migrate" {\n}\n';
  const failures = terraformPolicyFailures(files).join('\n');
  assert.match(failures, /WAF must include managed rule AWSManagedRulesKnownBadInputsRuleSet/);
  assert.match(failures, /ECS service api must not assign public IPs/);
  assert.match(failures, /migrate task must set Velora__MigrateOnly/);
  assert.match(failures, /migration must be a one-off task/);
});

test('rejects unsafe production tfvars and embedded secret values', () => {
  const files = actualFiles();
  const prodPath = 'infra/terraform/envs/prod.tfvars.example';
  files.envExamples = {
    ...files.envExamples,
    [prodPath]: files.envExamples[prodPath]
      .replace('db_backup_retention_days   = 14', 'db_backup_retention_days   = 3')
      .replace('db_deletion_protection     = true', 'db_deletion_protection     = false'),
  };
  files.secrets = files.secrets.replace(
    'recovery_window_in_days = var.secret_recovery_window_days',
    'secret_string = "hardcoded"\n  recovery_window_in_days = var.secret_recovery_window_days',
  );
  const failures = terraformPolicyFailures(files).join('\n');
  assert.match(failures, /prod db_backup_retention_days must be >= 14/);
  assert.match(failures, /prod db_deletion_protection must be true/);
  assert.match(failures, /secret db_url must not embed a value in Terraform/);
});
