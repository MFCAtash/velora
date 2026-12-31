// Release preflight (P0): verify the external configuration names required by the release
// workflows, the assigned Go/No-Go role owners and the presence of local runbooks/scripts.
// It never prints or stores secret values; only presence and placeholder-shaped values
// are reported. This cannot replace a real GitHub/AWS run — it fails fast before one.

export const ROLE_NAMES = [
  'Product',
  'Engineering',
  'Security',
  'Legal / Compliance',
  'Finance / Payments operations',
];

export const REQUIRED_REPO_FILES = [
  '.github/workflows/ci.yml',
  '.github/workflows/cd.yml',
  '.github/workflows/infra-deploy.yml',
  '.github/workflows/drift.yml',
  'infra/terraform/migrate.tf',
  'tools/deploy/ecs-deploy.mjs',
  'tools/deploy/ecs-migrate.mjs',
  'tools/security/dast-lite.mjs',
  'tools/security/check-terraform-policy.mjs',
  'tools/release/preflight.mjs',
  'tools/ops/alert-drill.mjs',
  'tools/payments/stripe-sandbox-harness.mjs',
  'tools/db/restore-pitr.mjs',
  'src/Clients/web/src/admin/mediaUploadApi.ts',
  'docs/operations/runbooks/cloud-deploy.md',
  'docs/operations/runbooks/ci-cd.md',
  'docs/operations/runbooks/database-restore.md',
  'docs/operations/launch-readiness.md',
];

const PLACEHOLDER = /(?:REPLACE|CHANGEME|CHANGE_ME|TODO|000000000000|example\.com|velora_dev)/i;

function requiredConfig(environment, deployTarget) {
  const prefix = environment === 'production' ? 'PRODUCTION' : 'STAGING';
  // Shared by both deploy paths: cd.yml prerenders the web image against STAGING_API_ORIGIN
  // and SITE_ORIGIN, records/rolls back via RELEASE_TOKEN, and infra-deploy/drift consume the
  // Terraform state/role configuration.
  const variables = [
    `${prefix}_BASE_URL`,
    'STAGING_API_ORIGIN',
    'SITE_ORIGIN',
    'TF_STATE_BUCKET',
    'TF_LOCK_TABLE',
    'AWS_INFRA_ROLE_ARN',
  ];
  const secrets = ['TF_VARS', 'TF_REDIS_AUTH_TOKEN', 'RELEASE_TOKEN'];

  if (deployTarget === 'ecs') {
    variables.push('DEPLOY_TARGET', 'ECR_REGISTRY', 'AWS_DEPLOY_ROLE_ARN');
  } else {
    secrets.push(
      `${prefix}_DB`,
      `${prefix}_DEPLOY_HOOK`,
      `${prefix}_ROLLBACK_HOOK`,
      `${prefix}_DEPLOY_TOKEN`,
    );
  }

  return {
    variables: [...new Set(variables)].sort(),
    secrets: [...new Set(secrets)].sort(),
    recommended: [`${prefix}_LAST_GOOD_SHA`],
  };
}

export function ownerAssignments(markdown) {
  const result = {};
  const lines = String(markdown ?? '').split(/\r?\n/);
  for (const line of lines) {
    const cells = line.split('|').map((cell) => cell.trim());
    if (cells.length < 4 || cells[0] !== '') continue;
    const role = cells[1];
    if (!ROLE_NAMES.includes(role)) continue;
    const owner = cells[2] ?? '';
    const status = cells[3] ?? '';
    result[role] = {
      owner,
      status,
      assigned: owner !== '' && owner !== '—' && owner !== '-' && /assigned/i.test(status),
    };
  }
  return result;
}

export function ownerFailures(markdown) {
  const assignments = ownerAssignments(markdown);
  const failures = [];
  for (const role of ROLE_NAMES) {
    const entry = assignments[role];
    if (!entry) {
      failures.push(`owner table: missing row for ${role}`);
    } else if (!entry.assigned) {
      failures.push(`owner table: ${role} is unassigned (must be assigned and signed off before Go/No-Go)`);
    }
  }
  return failures;
}

export function configFailures(environment, deployTarget, config = {}) {
  const failures = [];
  const target = deployTarget === 'ecs' ? 'ecs' : 'hook';
  const { variables, secrets } = requiredConfig(environment, target);
  for (const name of variables) {
    const value = config[name];
    if (typeof value !== 'string' || value.trim() === '') {
      failures.push(`variable ${name} is missing or empty`);
      continue;
    }
    if (PLACEHOLDER.test(value)) {
      failures.push(`variable ${name} still contains a placeholder value`);
    }
  }
  for (const name of secrets) {
    const value = config[name];
    if (typeof value !== 'string' || value.trim() === '') {
      failures.push(`secret ${name} is missing or empty`);
      continue;
    }
    if (PLACEHOLDER.test(value)) {
      failures.push(`secret ${name} still contains a placeholder value`);
    }
  }
  if (target === 'ecs' && config.DEPLOY_TARGET !== 'ecs') {
    failures.push("variable DEPLOY_TARGET must be 'ecs' for the ECS release path");
  }
  if (target === 'hook' && typeof config.DEPLOY_TARGET === 'string' && config.DEPLOY_TARGET.trim() !== '' && config.DEPLOY_TARGET !== 'hook') {
    failures.push("variable DEPLOY_TARGET must be empty or 'hook' for the legacy deploy-hook path");
  }
  if (typeof config.TF_VARS === 'string' && config.TF_VARS.trim() !== '') {
    for (const key of ['environment', 'app_domain', 'api_image', 'web_image']) {
      if (!new RegExp(`^\\s*${key}\\s*=`, 'm').test(config.TF_VARS)) {
        failures.push(`secret TF_VARS is missing required key ${key}`);
      }
    }
    const expectedTfEnvironment = environment === 'production' ? 'prod' : 'staging';
    const environmentMatch = /\benvironment\s*=\s*"([^"]*)"/.exec(config.TF_VARS);
    if (environmentMatch && environmentMatch[1] !== expectedTfEnvironment) {
      failures.push(
        `secret TF_VARS sets environment = "${environmentMatch[1]}" for the ${environment} environment (expected "${expectedTfEnvironment}")`,
      );
    }
  }
  if (environment === 'production' && typeof config[`${environment.toUpperCase()}_BASE_URL`] === 'string') {
    const base = config.PRODUCTION_BASE_URL ?? '';
    if (/^http:\/\//i.test(base)) {
      failures.push('variable PRODUCTION_BASE_URL must use HTTPS');
    }
  }
  return failures;
}

export function repoFileFailures(existsSync, root = '.') {
  const failures = [];
  for (const relative of REQUIRED_REPO_FILES) {
    if (!existsSync(`${root}/${relative}`)) {
      failures.push(`required repository file is missing: ${relative}`);
    }
  }
  return failures;
}

export function runPreflight({
  environment = 'staging',
  deployTarget = 'ecs',
  config = {},
  ownersMarkdown = '',
  existsSync,
  root = '.',
  strictOwners = false,
}) {
  if (!['staging', 'production'].includes(environment)) {
    throw new Error(`unsupported environment: ${environment}`);
  }
  const failures = [...configFailures(environment, deployTarget, config)];
  failures.push(...repoFileFailures(existsSync, root));
  const owners = ownerFailures(ownersMarkdown);
  const warnings = strictOwners ? [] : owners;
  if (strictOwners) failures.push(...owners);
  const required = requiredConfig(environment, deployTarget);
  for (const name of required.recommended) {
    const value = config[name];
    if (typeof value !== 'string' || value.trim() === '') {
      warnings.push(`variable ${name} is not set yet; rollback has no recorded last-good SHA`);
    }
  }

  return {
    environment,
    deployTarget: deployTarget === 'ecs' ? 'ecs' : 'hook',
    failures,
    warnings,
    required,
    owners: ownerAssignments(ownersMarkdown),
  };
}
