#!/usr/bin/env node
// Release preflight: validates the GitHub environment variables/secrets needed by
// cd.yml / infra-deploy.yml / drift.yml, the Go/No-Go role owners and required repo
// files before a real deployment. Pass values through the environment (or --config-json
// for a local dry-run manifest). Values are never printed; only names and failures.
//
// Usage:
//   node tools/release/preflight.mjs --environment staging --deploy-target ecs
//   node tools/release/preflight.mjs --environment production --deploy-target hook --strict-owners
//   node tools/release/preflight.mjs --environment staging --config-json preflight.json --json
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPreflight } from './lib/preflight.mjs';

function parseArgs(argv) {
  const args = {
    environment: 'staging',
    deployTarget: process.env.DEPLOY_TARGET === 'ecs' ? 'ecs' : 'hook',
    strictOwners: false,
    json: false,
    configJson: '',
    root: resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--environment') args.environment = argv[++index];
    else if (arg === '--deploy-target') args.deployTarget = argv[++index];
    else if (arg === '--config-json') args.configJson = argv[++index];
    else if (arg === '--root') args.root = resolve(argv[++index]);
    else if (arg === '--strict-owners') args.strictOwners = true;
    else if (arg === '--json') args.json = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return args;
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`release-preflight: ${error.message}`);
    process.exit(2);
  }
  if (args.help) {
    console.log('Usage: node tools/release/preflight.mjs [--environment staging|production] [--deploy-target ecs|hook] [--config-json FILE] [--strict-owners] [--json]');
    return;
  }
  if (args.environment !== 'staging' && args.environment !== 'production') {
    console.error('release-preflight: --environment must be staging or production');
    process.exit(2);
  }
  const config = args.configJson
    ? JSON.parse(readFileSync(args.configJson, 'utf8'))
    : process.env;
  const ownersPath = join(args.root, 'docs', 'operations', 'launch-readiness.md');
  const ownersMarkdown = existsSync(ownersPath) ? readFileSync(ownersPath, 'utf8') : '';
  const result = runPreflight({
    environment: args.environment,
    deployTarget: args.deployTarget,
    config,
    ownersMarkdown,
    existsSync,
    root: args.root,
    strictOwners: args.strictOwners,
  });

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`release-preflight: environment=${result.environment} deployTarget=${result.deployTarget}`);
    console.log(`required variables: ${result.required.variables.join(', ')}`);
    console.log(`required secrets: ${result.required.secrets.join(', ')}`);
    console.log(`recommended variables: ${result.required.recommended.join(', ')}`);
    for (const [role, entry] of Object.entries(result.owners)) {
      console.log(`owner ${role}: ${entry.owner} (${entry.status})`);
    }
    for (const warning of result.warnings) console.warn(`WARN ${warning}`);
    for (const failure of result.failures) console.error(`FAIL ${failure}`);
    if (result.warnings.length > 0 && !args.strictOwners) {
      console.warn('release-preflight: owner warnings exist; rerun with --strict-owners before Go/No-Go.');
    }
  }

  if (result.failures.length > 0) {
    console.error(`release-preflight: FAIL (${result.failures.length} problem(s))`);
    process.exit(1);
  }
  console.log('release-preflight: OK (configuration names, owners, repository files)');
}

main();
