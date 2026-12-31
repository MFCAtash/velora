import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  REQUIRED_REPO_FILES,
  configFailures,
  ownerAssignments,
  ownerFailures,
  repoFileFailures,
  runPreflight,
} from '../../release/lib/preflight.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ownersMarkdown = readFileSync(join(repoRoot, 'docs', 'operations', 'launch-readiness.md'), 'utf8');

function validConfig(environment = 'staging', target = 'ecs') {
  const prefix = environment === 'production' ? 'PRODUCTION' : 'STAGING';
  return {
    [`${prefix}_BASE_URL`]: `https://${prefix.toLowerCase()}.velora.test`,
    [`${prefix}_LAST_GOOD_SHA`]: '0123456789abcdef0123456789abcdef01234567',
    STAGING_API_ORIGIN: 'https://api.staging.velora.test',
    SITE_ORIGIN: 'https://staging.velora.test',
    TF_STATE_BUCKET: 'velora-terraform-state',
    TF_LOCK_TABLE: 'velora-terraform-locks',
    AWS_INFRA_ROLE_ARN: 'arn:aws:iam::123456789012:role/velora-infra',
    AWS_REGION: 'eu-central-1',
    TF_VARS: 'environment = "staging"\napp_domain = "staging.velora.test"\napi_image = "123456789012.dkr.ecr.eu-central-1.amazonaws.com/velora-staging/api:abc"\nweb_image = "123456789012.dkr.ecr.eu-central-1.amazonaws.com/velora-staging/web:abc"\n',
    TF_REDIS_AUTH_TOKEN: 'redacted-token',
    RELEASE_TOKEN: 'redacted-release-token',
    DEPLOY_TARGET: target,
    ECR_REGISTRY: '123456789012.dkr.ecr.eu-central-1.amazonaws.com',
    AWS_DEPLOY_ROLE_ARN: 'arn:aws:iam::123456789012:role/velora-deploy',
  };
}

test('all required release repository files exist', () => {
  assert.deepEqual(repoFileFailures(existsSync, repoRoot), []);
  assert.ok(REQUIRED_REPO_FILES.includes('.github/workflows/drift.yml'));
  assert.ok(REQUIRED_REPO_FILES.includes('tools/release/preflight.mjs'));
});

test('owners are parsed from launch-readiness and currently report unassigned roles', () => {
  const owners = ownerAssignments(ownersMarkdown);
  assert.equal(owners.Product.assigned, true);
  assert.equal(owners.Engineering.assigned, true);
  assert.equal(owners.Security.assigned, false);
  const failures = ownerFailures(ownersMarkdown).join('\n');
  assert.match(failures, /Security is unassigned/);
  assert.match(failures, /Legal \/ Compliance is unassigned/);
  assert.match(failures, /Finance \/ Payments operations is unassigned/);
});

test('owners fail strict Go/No-Go only after all roles are assigned', () => {
  const complete = ownersMarkdown
    .replace(/\| Security \| — \| \*\*unassigned[^|]*\|/, '| Security | Jane Doe | assigned |')
    .replace(/\| Legal \/ Compliance \| — \| \*\*unassigned[^|]*\|/, '| Legal / Compliance | Jane Roe | assigned |')
    .replace(/\| Finance \/ Payments operations \| — \| \*\*unassigned[^|]*\|/, '| Finance / Payments operations | John Doe | assigned |');
  assert.deepEqual(ownerFailures(complete), []);
});

test('config validation accepts a complete ECS staging/prod setup and rejects placeholders', () => {
  assert.deepEqual(configFailures('staging', 'ecs', validConfig('staging', 'ecs')), []);
  const prod = validConfig('production', 'ecs');
  prod.TF_VARS = prod.TF_VARS.replace('environment = "staging"', 'environment = "prod"').replaceAll('velora-staging', 'velora-prod');
  assert.deepEqual(configFailures('production', 'ecs', prod), []);

  const missing = configFailures('staging', 'ecs', {});
  assert.match(missing.join('\n'), /variable TF_STATE_BUCKET is missing/);
  assert.match(missing.join('\n'), /secret TF_VARS is missing/);

  const placeholder = validConfig('staging', 'ecs');
  placeholder.TF_STATE_BUCKET = 'REPLACE';
  placeholder.TF_VARS = placeholder.TF_VARS.replace('staging.velora.test', 'staging.example.com');
  const failures = configFailures('staging', 'ecs', placeholder).join('\n');
  assert.match(failures, /variable TF_STATE_BUCKET still contains a placeholder/);
  assert.match(failures, /secret TF_VARS still contains a placeholder/);

  const wrongEnv = validConfig('production', 'ecs');
  wrongEnv.TF_VARS = wrongEnv.TF_VARS.replace('environment = "staging"', 'environment = "staging"');
  assert.match(configFailures('production', 'ecs', wrongEnv).join('\n'), /sets environment = "staging" for the production environment/);
});

test('hook path requires deploy hooks and databases; ecs path requires ECR/OIDC', () => {
  const hook = validConfig('staging', 'hook');
  hook.DEPLOY_TARGET = '';
  hook.STAGING_DB = 'Host=db;Database=velora;Username=velora;Password=x';
  hook.STAGING_DEPLOY_HOOK = 'https://deploy.velora.test/hook';
  hook.STAGING_ROLLBACK_HOOK = 'https://deploy.velora.test/rollback';
  hook.STAGING_DEPLOY_TOKEN = 'redacted-token';
  assert.deepEqual(configFailures('staging', 'hook', hook), []);

  const ecs = validConfig('staging', 'ecs');
  delete ecs.ECR_REGISTRY;
  assert.match(configFailures('staging', 'ecs', ecs).join('\n'), /variable ECR_REGISTRY is missing/);
});

test('runPreflight aggregates failures and owner warnings without exposing values', () => {
  const result = runPreflight({
    environment: 'staging',
    deployTarget: 'ecs',
    config: validConfig('staging', 'ecs'),
    ownersMarkdown,
    existsSync,
    root: repoRoot,
    strictOwners: false,
  });
  assert.deepEqual(result.failures, []);
  assert.equal(result.warnings.length, 3);
  assert.ok(!JSON.stringify(result).includes('redacted-token'));

  const withoutLastGood = validConfig('staging', 'ecs');
  delete withoutLastGood.STAGING_LAST_GOOD_SHA;
  const noLastGood = runPreflight({
    environment: 'staging',
    deployTarget: 'ecs',
    config: withoutLastGood,
    ownersMarkdown,
    existsSync,
    root: repoRoot,
    strictOwners: false,
  });
  assert.deepEqual(noLastGood.failures, []);
  assert.match(noLastGood.warnings.join('\n'), /STAGING_LAST_GOOD_SHA is not set yet/);

  const strict = runPreflight({
    environment: 'staging',
    deployTarget: 'ecs',
    config: validConfig('staging', 'ecs'),
    ownersMarkdown,
    existsSync,
    root: repoRoot,
    strictOwners: true,
  });
  assert.equal(strict.failures.length, 3);
});
