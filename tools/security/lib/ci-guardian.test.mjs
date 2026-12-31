import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ciGuardianFailures, playwrightQualitySpecs } from './ci-guardian.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (relativePath) => readFileSync(join(repoRoot, relativePath), 'utf8');

function actualFiles() {
  return {
    ci: read('.github/workflows/ci.yml'),
    nightly: read('.github/workflows/nightly.yml'),
    cd: read('.github/workflows/cd.yml'),
    infraDeploy: read('.github/workflows/infra-deploy.yml'),
    drift: read('.github/workflows/drift.yml'),
    dependabot: read('.github/dependabot.yml'),
  };
}

test('CI, nightly, CD, infra-deploy and drift workflows pass static CI Guardian checks', () => {
  assert.deepEqual(ciGuardianFailures(actualFiles()), []);
});

test('CI and nightly run the same Playwright quality specs including phase2', () => {
  const files = actualFiles();
  const ciSpecs = playwrightQualitySpecs(files.ci);
  const nightlySpecs = playwrightQualitySpecs(files.nightly);
  assert.ok(ciSpecs.includes('phase2-payments'));
  assert.deepEqual(ciSpecs, nightlySpecs);
});

test('rejects unpinned actions and pinned actions without a version comment', () => {
  const files = actualFiles();
  files.ci = files.ci.replace(
    /uses: actions\/checkout@[0-9a-f]{40} # v4/,
    'uses: actions/checkout@v4',
  );
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /ci\.yml: action must be pinned to a 40-char commit SHA: actions\/checkout@v4/);

  const versionless = actualFiles();
  versionless.cd = versionless.cd.replace(
    /(uses: actions\/checkout@[0-9a-f]{40}) # v4/,
    '$1',
  );
  assert.match(
    ciGuardianFailures(versionless).join('\n'),
    /cd\.yml: pinned action must keep a version comment/,
  );
});

test('rejects write-all permissions and missing job timeouts', () => {
  const files = actualFiles();
  files.nightly = files.nightly.replace(
    'permissions:\n  contents: read',
    'permissions: write-all',
  );
  files.ci = files.ci.replace('  web:\n    name: Build (web)\n    runs-on: ubuntu-latest\n    timeout-minutes: 20\n', '  web:\n    name: Build (web)\n    runs-on: ubuntu-latest\n');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /nightly\.yml: top-level permissions must be read-only/);
  assert.match(failures, /ci\.yml: job web is missing timeout-minutes/);
  assert.match(failures, /write-all token permissions are not allowed/);
});

test('rejects the stale VELORA_STAGING_URL variable and legacy STAGING_BASE smoke env', () => {
  const files = actualFiles();
  files.ci = files.ci.replace('vars.STAGING_BASE_URL', 'vars.VELORA_STAGING_URL');
  files.cd = files.cd.replace(
    'SMOKE_BASE: ${{ vars.STAGING_BASE_URL }}',
    'STAGING_BASE: ${{ vars.STAGING_BASE_URL }}',
  );
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /VELORA_STAGING_URL/);
  assert.match(failures, /smoke step must use SMOKE_BASE|legacy STAGING_BASE env is not allowed/);
});

test('rejects nightly quality-spec drift from CI', () => {
  const files = actualFiles();
  files.nightly = files.nightly.replace('phase2-account ', '');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /nightly\.yml cross-browser quality specs: missing phase2-account/);
});

test('rejects CD pipelines that skip migration safety, offline tests or production approval gates', () => {
  const files = actualFiles();
  files.cd = files.cd
    .replace('      - name: Offline migration tooling tests\n        run: node --test "tools/db/lib/*.test.mjs"\n', '')
    .replace('needs: [docker, deploy-staging, migrate-production]', 'needs: [docker, deploy-staging]')
    .replace(/(  deploy-production:[\s\S]*?    environment: )production/, '$1staging');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /offline migration tooling tests must run before applying/);
  assert.match(failures, /deploy-production: must need migrate-production/);
  assert.match(failures, /deploy-production:.*production/);
});

test('rejects missing image SBOM/provenance attestations and digest-pinned scanning', () => {
  const files = actualFiles();
  files.cd = files.cd
    .replace(/^      - uses: actions\/attest-sbom@[0-9a-f]{40} # v2\n/gm, '')
    .replaceAll('          subject-digest: ${{ steps.push_api.outputs.digest }}', '          subject-digest: latest');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /SBOM attestation must cover both API and web images/);
  assert.match(failures, /velora-api attestation subject-name\/digest mismatch/);
});

test('rejects rollback jobs without failure-only conditions and missing dependabot ecosystems', () => {
  const files = actualFiles();
  files.cd = files.cd.replace(
    "if: failure() && needs.deploy-staging.result == 'failure'",
    'if: always()',
  );
  files.dependabot = files.dependabot.replace(/package-ecosystem: "nuget"/, 'package-ecosystem: "maven"');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /rollback-staging:.*rollback must run only when the deploy job failed/);
  assert.match(failures, /must update nuget dependencies/);
});

test('rejects infra-deploy runs that skip the saved plan, production mapping or OIDC', () => {
  const files = actualFiles();
  files.infraDeploy = files.infraDeploy
    .replace("if: inputs.action == 'apply'", 'if: always()')
    .replace(
      'terraform apply -input=false -no-color -lock-timeout=60s tfplan',
      'terraform apply -auto-approve -var-file=envs/prod.tfvars',
    )
    .replaceAll("inputs.environment == 'prod' && 'production' || 'staging'", 'staging');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /apply must run only when inputs\.action == 'apply'/);
  assert.match(failures, /apply must apply the saved plan only/);
  assert.match(failures, /apply must map inputs\.environment 'prod' to the production GitHub environment/);
});

test('rejects drift workflows that can apply, skip the detailed plan exit code or use static AWS keys', () => {
  const files = actualFiles();
  files.drift = files.drift
    .replace('terraform plan -input=false -no-color -lock-timeout=60s -detailed-exitcode', 'terraform apply -auto-approve')
    .replace('role-to-assume: ${{ vars.AWS_INFRA_ROLE_ARN }}', 'aws-access-key-id: AKIAFAKE')
    .replace("== 'prod' && 'production' || 'staging'", "== 'prod' && 'staging' || 'staging'");
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /drift\.yml drift: drift plan must use -detailed-exitcode/);
  assert.match(failures, /drift detection must be plan-only/);
  assert.match(failures, /long-lived AWS access keys are not allowed/);
  assert.match(failures, /drift job must map prod to the production GitHub environment/);
});

test('rejects ECS release paths without OIDC role, digest-pinned images or rollback state', () => {
  const files = actualFiles();
  files.cd = files.cd
    .replaceAll('role-to-assume: ${{ vars.AWS_DEPLOY_ROLE_ARN }}', 'role-to-assume: arn:aws:iam::000000000000:role/static')
    .replaceAll('node tools/deploy/ecs-deploy.mjs', 'node tools/deploy/hook.mjs')
    .replaceAll('name: ecs-deploy-production', 'name: wrong-state');
  const failures = ciGuardianFailures(files).join('\n');
  assert.match(failures, /deploy-staging: missing tools\/deploy\/ecs-deploy\.mjs/);
  assert.match(failures, /deploy-staging: missing role-to-assume: \$\{\{ vars\.AWS_DEPLOY_ROLE_ARN \}\}/);
  assert.match(failures, /deploy-production: missing tools\/deploy\/ecs-deploy\.mjs/);
  assert.match(failures, /deploy-production: missing name: ecs-deploy-production/);
  assert.match(failures, /rollback-production: missing name: ecs-deploy-production/);
});
