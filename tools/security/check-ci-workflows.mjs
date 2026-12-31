#!/usr/bin/env node
// Static CI/CD workflow guardrails (CI Guardian).
// No GitHub API, workflow runner or credentials are required; see
// tools/security/lib/ci-guardian.mjs for the assertions.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ciGuardianFailures } from './lib/ci-guardian.mjs';

const root = resolve(process.argv[2] ?? '.');
const readIfExists = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const workflow = (name) => readIfExists(join(root, '.github', 'workflows', name));

const dependabotPath = join(root, '.github', 'dependabot.yml');
const failures = ciGuardianFailures({
  ci: workflow('ci.yml'),
  nightly: workflow('nightly.yml'),
  cd: workflow('cd.yml'),
  infraDeploy: workflow('infra-deploy.yml'),
  drift: workflow('drift.yml'),
  dependabot: readIfExists(dependabotPath),
});
if (existsSync(dependabotPath) === false) {
  failures.push('.github/dependabot.yml: file is missing');
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-ci-workflows: FAIL ${failure}`);
  console.error(`security-ci-workflows: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log('security-ci-workflows: OK (ci/nightly/cd/infra-deploy/drift pinned actions, timeouts, least-privilege tokens, release gates, migration ordering, SBOM/provenance attestations, OIDC ECS/Terraform paths, plan-only drift detection, rollback, Dependabot)');
