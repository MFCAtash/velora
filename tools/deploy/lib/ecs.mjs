// Shared helpers for the AWS ECS release tooling (tools/deploy/ecs-deploy.mjs and
// tools/deploy/ecs-migrate.mjs). No AWS SDK dependency: the scripts shell out to the AWS
// CLI with argument arrays (never a shell string), and the orchestration logic is exported
// for unit tests with an injected fake runner.
import { spawnSync } from 'node:child_process';

export const ENVIRONMENT_TF_NAMES = {
  staging: 'staging',
  production: 'prod',
};

export function normaliseEnvironment(value) {
  const environment = value === 'prod' ? 'production' : value;
  if (!(environment in ENVIRONMENT_TF_NAMES)) {
    throw new Error(`environment must be one of: ${Object.keys(ENVIRONMENT_TF_NAMES).join(', ')} (got "${value}")`);
  }
  return environment;
}

export function deriveNames({ project = 'velora', environment, cluster, apiService, webService, migrateFamily }) {
  const env = normaliseEnvironment(environment);
  const prefix = `${project}-${ENVIRONMENT_TF_NAMES[env]}`;
  return {
    environment: env,
    tfEnvironment: ENVIRONMENT_TF_NAMES[env],
    prefix,
    cluster: cluster || prefix,
    apiService: apiService || `${prefix}-api`,
    webService: webService || `${prefix}-web`,
    apiFamily: `${prefix}-api`,
    webFamily: `${prefix}-web`,
    migrateFamily: migrateFamily || `${prefix}-migrate`,
  };
}

const DIGEST_IMAGE = /^[^\s@]+@sha256:[0-9a-f]{64}$/;

/** Images deployed by the release pipeline must be digest-pinned (immutable), never tags. */
export function validateDigestImage(image, label) {
  if (typeof image !== 'string' || !DIGEST_IMAGE.test(image)) {
    throw new Error(`${label} must be a digest-pinned image reference (<repo>@sha256:<64 hex>), got "${image ?? ''}"`);
  }
  return image;
}

export function parseFlagArgs(argv, { valueFlags = [], booleanFlags = [] }) {
  const flags = {};
  const valueSet = new Set(valueFlags);
  const booleanSet = new Set(booleanFlags);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`unexpected positional argument: ${token}`);
    const name = token.slice(2);
    if (booleanSet.has(name)) {
      flags[name] = true;
    } else if (valueSet.has(name)) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) throw new Error(`--${name} requires a value`);
      flags[name] = next;
      i += 1;
    } else {
      throw new Error(`unknown flag: --${name}`);
    }
  }
  return flags;
}

export function createAwsRunner({ region, env = process.env, runner = spawnSync } = {}) {
  return function run(args) {
    const fullArgs = region ? ['--region', region, ...args] : [...args];
    const result = runner('aws', fullArgs, { encoding: 'utf8', env });
    if (result.error) throw new Error(`aws ${args.slice(0, 2).join(' ')} failed to start: ${result.error.message}`);
    if (result.status !== 0) {
      const detail = (result.stderr || result.stdout || '').trim();
      throw new Error(`aws ${args.slice(0, 2).join(' ')} exited with ${result.status}: ${detail}`);
    }
    return (result.stdout ?? '').trim();
  };
}

export function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label}: invalid JSON from AWS CLI: ${error.message}`);
  }
}

export const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
