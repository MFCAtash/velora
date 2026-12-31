// Static CI/CD workflow guardrails (CI Guardian).
//
// Text-level checks over .github/workflows/{ci,nightly,cd,infra-deploy}.yml and Dependabot config.
// No GitHub API, workflow runner or credentials are needed. These checks cannot prove a
// workflow executes on GitHub; they protect the release invariants that are easy to break
// silently (pinned actions, job timeouts, least-privilege tokens, migration ordering,
// staging-only manual gate, digest-based signing/scanning/SBOM attestations, rollback).

const SHA_PINNED = /^[0-9a-f]{40}$/;
const USES_LINE = /^\s*(?:-\s+)?uses:\s*([^\s#]+)(?:\s*#\s*(\S.*?))?\s*$/;

function fail(failures, message) {
  failures.push(message);
}

function topLevelBlock(yaml, key) {
  const lines = yaml.split(/\r?\n/);
  const header = new RegExp(`^${key}:\\s*$`);
  const start = lines.findIndex((line) => header.test(line));
  if (start === -1) return null;
  const body = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() === '') {
      body.push(line);
      continue;
    }
    if (!/^\s/.test(line)) break;
    body.push(line);
  }
  return body.join('\n');
}

export function parseJobs(yaml) {
  const lines = yaml.split(/\r?\n/);
  const jobsIndex = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (jobsIndex === -1) return {};
  const jobs = {};
  let current = null;
  for (let index = jobsIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^[A-Za-z0-9_]/.test(line)) break; // next top-level key
    if (/^  [A-Za-z0-9_-]+:\s*$/.test(line)) {
      current = line.trim().slice(0, -1);
      jobs[current] = [];
      continue;
    }
    if (current) jobs[current].push(line);
  }
  return Object.fromEntries(
    Object.entries(jobs).map(([name, body]) => [name, body.join('\n')]),
  );
}

function jobNeeds(jobBlock) {
  const inline = /^ {4}needs:\s*\[([^\]]*)\]/m.exec(jobBlock);
  if (inline) return inline[1].split(',').map((value) => value.trim()).filter(Boolean);
  const scalar = /^ {4}needs:\s*([A-Za-z0-9_-]+)\s*$/m.exec(jobBlock);
  if (scalar) return [scalar[1]];
  const multiline = /^ {4}needs:\s*\n((?: {6}- .+\n?)+)/m.exec(jobBlock);
  if (multiline) {
    return [...multiline[1].matchAll(/- ([A-Za-z0-9_-]+)/g)].map((match) => match[1]);
  }
  return [];
}

function jobEnvironment(jobBlock) {
  const match = /^ {4}environment:\s*([^\s#]+)/m.exec(jobBlock);
  return match ? match[1] : null;
}

function requireText(failures, label, text, token, message) {
  if (!text.includes(token)) fail(failures, `${label}: ${message ?? `missing ${token}`}`);
}

function requirePattern(failures, label, text, pattern, message) {
  if (!pattern.test(text)) fail(failures, `${label}: ${message}`);
}

function forbidPattern(failures, label, text, pattern, message) {
  if (pattern.test(text)) fail(failures, `${label}: ${message}`);
}

function pinnedActionFailures(file, yaml, failures) {
  for (const line of yaml.split(/\r?\n/)) {
    const match = USES_LINE.exec(line);
    if (!match) continue;
    const ref = match[1];
    if (ref.startsWith('docker://') || ref.startsWith('./')) continue;
    const at = ref.lastIndexOf('@');
    if (at === -1) {
      fail(failures, `${file}: action use must include an @ref: ${ref}`);
      continue;
    }
    const spec = ref.slice(0, at);
    const sha = ref.slice(at + 1);
    const comment = (match[2] ?? '').trim();
    if (!SHA_PINNED.test(sha)) {
      fail(failures, `${file}: action must be pinned to a 40-char commit SHA: ${ref}`);
    }
    if (!/^v?\d/.test(comment)) {
      fail(failures, `${file}: pinned action must keep a version comment (e.g. # v4): ${ref}`);
    }
  }
}

export function playwrightQualitySpecs(yaml) {
  const lines = yaml.split(/\r?\n/);
  const markerIndex = lines.findIndex((line) => line.includes('playwright test -c playwright.quality.config.ts'));
  if (markerIndex === -1) return [];
  const specs = [];
  for (let index = markerIndex + 1; index < lines.length; index += 1) {
    const raw = lines[index];
    const trimmed = raw.trim();
    if (trimmed === '') break;
    if (trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('- name:') || trimmed.startsWith('- uses:') || trimmed.startsWith('- run:')) break;
    const continues = trimmed.endsWith('\\');
    const body = continues ? trimmed.slice(0, -1) : trimmed;
    for (const token of body.split(/\s+/)) {
      if (/^[a-z0-9-]+$/.test(token)) specs.push(token);
    }
    if (!continues) break;
  }
  return specs.sort();
}

function requiredCiGates(ci, failures) {
  for (const token of [
    'dotnet build Velora.slnx --no-restore --configuration Release',
    'dotnet test tests/Velora.UnitTests',
    'dotnet test tests/Velora.Architecture.Tests',
    'dotnet test tests/Velora.IntegrationTests',
    'XPlat Code Coverage',
    'tools/quality/coverage-gate.mjs',
    'dotnet format Velora.slnx --verify-no-changes',
    'pnpm run quality:test',
    'pnpm run security:ci',
    'pnpm run lint:i18n',
    'pnpm run lint:forbidden',
    'pnpm --dir src/Clients/web run lint',
    'pnpm --dir src/Clients/web run lint:css',
    'pnpm --dir src/Clients/web run typecheck',
    'pnpm --dir src/Clients/web run build',
    'pnpm run web:size',
    'pnpm --dir src/Clients/web run test:cross-browser',
    'pnpm --dir src/Clients/web run test:storybook',
    'pnpm --dir src/Clients/web run test:pwa',
    'pnpm --dir src/Clients/web run test:e2e',
    'gitleaks/gitleaks-action@',
    'GITLEAKS_ENABLE_COMMENTS: "false"',
    'anchore/sbom-action@',
    'dotnet list Velora.slnx package --vulnerable --include-transitive',
    'tools/security/dast-lite.mjs',
    'tools/security/check-headers.mjs',
    'tools/openapi/export.mjs --check',
    'tools/db/check-sql.mjs',
    'tools/db/check-migration-safety.mjs',
    'node --test "tools/db/lib/*.test.mjs"',
    'node tools/db/backup.mjs',
    'node tools/db/restore.mjs',
    'node tools/db/verify.mjs --strict',
    'docker compose config -q',
    'docker/nginx/nginx.conf',
    'terraform fmt -check -recursive infra/terraform',
    'terraform init -backend=false -input=false -no-color',
    'terraform validate -no-color',
    'check-terraform-data-protection.mjs',
    'check-terraform-media.mjs',
    'check-terraform-seller-photos.mjs',
    'check-terraform-budget.mjs',
    'check-terraform-observability.mjs',
    'check-terraform-policy.mjs',
    'check-runtime-wiring.mjs',
    'check-observability-wiring.mjs',
    'check-ci-workflows.mjs',
    'tools/perf/k6/smoke.js',
    '--lc-ctype=C.UTF-8 --lc-collate=C.UTF-8',
  ]) {
    requireText(failures, 'ci.yml', ci, token, `missing required CI gate: ${token}`);
  }
  forbidPattern(
    failures,
    'ci.yml',
    ci,
    /\bVELORA_STAGING_URL\b/,
    'perf-smoke must use the shared vars.STAGING_BASE_URL naming (not VELORA_STAGING_URL)',
  );
}

function verifyJobChecks(ci, cd, failures) {
  const ciJobs = parseJobs(ci);
  const cdJobs = parseJobs(cd);
  const ciBackend = ciJobs.backend ?? '';
  const cdVerify = cdJobs.verify ?? '';
  for (const suite of ['UnitTests', 'Architecture.Tests', 'IntegrationTests']) {
    requireText(failures, 'cd.yml', cdVerify, `dotnet test tests/Velora.${suite}`, `verify job must run tests/Velora.${suite}`);
  }
  requireText(failures, 'cd.yml', cdVerify, 'VELORA_TEST_DB', 'verify job must wire the disposable test database for integration tests');
  requireText(failures, 'cd.yml', cdVerify, 'XPlat Code Coverage', 'verify job must collect coverage');
  requireText(failures, 'cd.yml', cdVerify, 'tools/quality/coverage-gate.mjs --root artifacts/coverage', 'verify job must enforce the coverage gate');
  requireText(failures, 'cd.yml', cdVerify, 'dotnet list Velora.slnx package --vulnerable --include-transitive');
  requireText(failures, 'cd.yml', cdVerify, 'gitleaks/gitleaks-action@');
  requireText(failures, 'cd.yml', cdVerify, 'anchore/sbom-action@');
  requireText(failures, 'cd.yml', cdVerify, 'tools/security/check-ci-workflows.mjs');
  requireText(failures, 'cd.yml', cdVerify, 'tools/security/check-observability-wiring.mjs');
  requireText(failures, 'cd.yml', cdVerify, 'tools/security/check-terraform-observability.mjs');
  requireText(failures, 'cd.yml', cdVerify, 'GITLEAKS_ENABLE_COMMENTS: "false"');
  for (const [label, block] of [
    ['ci.yml backend service', ciBackend],
    ['cd.yml verify service', cdVerify],
  ]) {
    requireText(failures, label, block, '--lc-ctype=C.UTF-8 --lc-collate=C.UTF-8', 'PostgreSQL locale flags must match CI');
    requireText(failures, label, block, '--data-checksums', 'PostgreSQL data checksums flag must match CI');
  }
}

function migrationJobChecks(cd, cdJobs, failures) {
  for (const [name, secret, env] of [
    ['migrate', 'secrets.STAGING_DB', 'ASPNETCORE_ENVIRONMENT: Staging'],
    ['migrate-production', 'secrets.PRODUCTION_DB', 'ASPNETCORE_ENVIRONMENT: Production'],
  ]) {
    const job = cdJobs[name] ?? '';
    requireText(failures, `cd.yml ${name}`, job, 'node --test "tools/db/lib/*.test.mjs"', 'offline migration tooling tests must run before applying');
    requireText(failures, `cd.yml ${name}`, job, 'node tools/db/check-sql.mjs');
    requireText(failures, `cd.yml ${name}`, job, 'node tools/db/check-migration-safety.mjs');
    requireText(failures, `cd.yml ${name}`, job, 'bash tools/db/apply-migrations.sh --seed');
    requireText(failures, `cd.yml ${name}`, job, secret);
    requireText(failures, `cd.yml ${name}`, job, env);
    requireText(failures, `cd.yml ${name}`, job, 'artifacts/db-apply.json');
    const order = [
      'node --test "tools/db/lib/*.test.mjs"',
      'node tools/db/check-sql.mjs',
      'node tools/db/check-migration-safety.mjs',
      'bash tools/db/apply-migrations.sh --seed',
    ].map((token) => job.indexOf(token));
    if (order.some((index) => index < 0) || order.some((index, i) => i > 0 && index <= order[i - 1])) {
      fail(failures, `cd.yml ${name}: gates must run in order offline tests -> check-sql -> migration-safety -> apply`);
    }
  }
}

function dockerJobChecks(cdJobs, failures) {
  const docker = cdJobs.docker ?? '';
  for (const permission of ['packages: write', 'id-token: write', 'attestations: write', 'contents: read']) {
    requirePattern(
      failures,
      'cd.yml docker',
      docker,
      new RegExp(`^\\s+${permission.replace(':', '\\s*:')}\\s*$`, 'm'),
      `docker job must grant ${permission}`,
    );
  }
  requireText(failures, 'cd.yml docker', docker, 'api_digest: ${{ steps.push_api.outputs.digest }}');
  requireText(failures, 'cd.yml docker', docker, 'web_digest: ${{ steps.push_web.outputs.digest }}');
  const buildPushes = [...docker.matchAll(/uses:\s*docker\/build-push-action@/g)].length;
  if (buildPushes < 2) fail(failures, 'cd.yml docker: expected API and web build-push-action steps');
  if ([...docker.matchAll(/^\s+push:\s*true\s*$/gm)].length < 2) {
    fail(failures, 'cd.yml docker: both image builds must push');
  }
  const scans = [...docker.matchAll(/severity:\s*CRITICAL,HIGH/g)].length;
  if (scans < 2) fail(failures, 'cd.yml docker: Critical/High Trivy gate must run for both images');
  if ([...docker.matchAll(/exit-code:\s*"1"/g)].length < 2) {
    fail(failures, 'cd.yml docker: Trivy scan gate must fail the build (exit-code 1) for both images');
  }
  if ([...docker.matchAll(/ignore-unfixed:\s*true/g)].length < 2) {
    fail(failures, 'cd.yml docker: Trivy scans must set ignore-unfixed for both images');
  }
  const sbomFormats = [...docker.matchAll(/format:\s*cyclonedx/g)].length;
  if (sbomFormats < 2) fail(failures, 'cd.yml docker: image SBOMs (CycloneDX) must be generated for both images');
  requireText(failures, 'cd.yml docker', docker, 'output: api-sbom.cdx.json');
  requireText(failures, 'cd.yml docker', docker, 'output: web-sbom.cdx.json');
  if ([...docker.matchAll(/actions\/attest-build-provenance@/g)].length < 2) {
    fail(failures, 'cd.yml docker: build provenance attestation must cover both images');
  }
  if ([...docker.matchAll(/actions\/attest-sbom@/g)].length < 2) {
    fail(failures, 'cd.yml docker: SBOM attestation must cover both API and web images');
  }
  requireText(failures, 'cd.yml docker', docker, 'sbom-path: api-sbom.cdx.json');
  requireText(failures, 'cd.yml docker', docker, 'sbom-path: web-sbom.cdx.json');
  if ([...docker.matchAll(/push-to-registry:\s*true/g)].length < 4) {
    fail(failures, 'cd.yml docker: provenance and SBOM attestations must push to the registry');
  }
  for (const [image, step] of [
    ['velora-api', 'push_api'],
    ['velora-web', 'push_web'],
  ]) {
    const digest = `\\$\\{\\{ steps\\.${step}\\.outputs\\.digest \\}\\}`;
    requirePattern(
      failures,
      'cd.yml docker',
      docker,
      new RegExp(`image-ref:\\s*\\$\\{\\{ env\\.REGISTRY \\}\\}/\\$\\{\\{ github\\.repository_owner \\}\\}/${image}@${digest}`),
      `${image} Trivy scan/SBOM must reference the pushed digest of ${step}`,
    );
    requirePattern(
      failures,
      'cd.yml docker',
      docker,
      new RegExp(`subject-name:\\s*\\$\\{\\{ env\\.REGISTRY \\}\\}/\\$\\{\\{ github\\.repository_owner \\}\\}/${image}\\n\\s+subject-digest:\\s*${digest}`),
      `${image} attestation subject-name/digest mismatch`,
    );
    requirePattern(
      failures,
      'cd.yml docker',
      docker,
      new RegExp(`IMAGE:\\s*\\$\\{\\{ env\\.REGISTRY \\}\\}/\\$\\{\\{ github\\.repository_owner \\}\\}/${image}@${digest}`),
      `${image} cosign sign must target the pushed digest`,
    );
  }
  if ([...docker.matchAll(/cosign sign --yes "\$IMAGE"/g)].length < 2) {
    fail(failures, 'cd.yml docker: both images must be signed keylessly by digest');
  }
  requireText(failures, 'cd.yml docker', docker, 'name: image-sboms');
  requireText(failures, 'cd.yml docker', docker, 'api-sbom.cdx.json');
  requireText(failures, 'cd.yml docker', docker, 'web-sbom.cdx.json');
}

function deployAndRollbackChecks(cdJobs, failures) {
  for (const [jobName, baseVar, envName, goodVar] of [
    ['deploy-staging', 'vars.STAGING_BASE_URL', 'staging', 'STAGING_LAST_GOOD_SHA'],
    ['deploy-production', 'vars.PRODUCTION_BASE_URL', 'production', 'PRODUCTION_LAST_GOOD_SHA'],
  ]) {
    const job = cdJobs[jobName] ?? '';
    requireText(failures, `cd.yml ${jobName}`, job, 'bash tools/deploy/smoke.sh');
    requireText(failures, `cd.yml ${jobName}`, job, `SMOKE_BASE: \${{ ${baseVar} }}`, 'smoke step must use SMOKE_BASE with the environment base URL');
    requireText(failures, `cd.yml ${jobName}`, job, `VELORA_BASE_URL: \${{ ${baseVar} }}`, 'k6 step must use VELORA_BASE_URL with the environment base URL');
    requireText(failures, `cd.yml ${jobName}`, job, 'k6 run tools/perf/k6/smoke.js');
    requireText(failures, `cd.yml ${jobName}`, job, `gh variable set ${goodVar}`);
    requireText(failures, `cd.yml ${jobName}`, job, 'needs.docker.outputs.api_digest', 'deploy payload must pass the API digest');
    requireText(failures, `cd.yml ${jobName}`, job, 'needs.docker.outputs.web_digest', 'deploy payload must pass the web digest');
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      new RegExp(`DEPLOY_HOOK:\\s*\\$\\{\\{ secrets\\.[A-Z_]+_DEPLOY_HOOK \\}\\}`),
      'deploy hook secret is missing',
    );
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      new RegExp(`environment:\\s*${envName}\\b`),
      `job must use the ${envName} GitHub environment`,
    );
  }
  for (const [jobName, dependency, baseVar, envName] of [
    ['rollback-staging', 'deploy-staging', 'vars.STAGING_BASE_URL', 'staging'],
    ['rollback-production', 'deploy-production', 'vars.PRODUCTION_BASE_URL', 'production'],
  ]) {
    const job = cdJobs[jobName] ?? '';
    requireText(failures, `cd.yml ${jobName}`, job, 'bash tools/deploy/rollback.sh');
    requireText(failures, `cd.yml ${jobName}`, job, 'bash tools/deploy/smoke.sh');
    requireText(failures, `cd.yml ${jobName}`, job, `SMOKE_BASE: \${{ ${baseVar} }}`);
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      new RegExp(`failure\\(\\)\\s*&&\\s*needs\\.${dependency}\\.result\\s*==\\s*'failure'`),
      'rollback must run only when the deploy job failed',
    );
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      new RegExp(`environment:\\s*${envName}\\b`),
      `rollback must use the ${envName} GitHub environment`,
    );
  }
  forbidPattern(
    failures,
    'cd.yml',
    Object.values(cdJobs).join('\n'),
    /^\s*STAGING_BASE:\s/m,
    'smoke steps must use SMOKE_BASE (legacy STAGING_BASE env is not allowed)',
  );
}

function cdGraphChecks(cdJobs, failures) {
  const expected = {
    migrate: ['verify'],
    docker: ['verify', 'migrate'],
    'deploy-staging': ['docker', 'migrate'],
    'rollback-staging': ['deploy-staging'],
    'migrate-production': ['deploy-staging'],
    'deploy-production': ['docker', 'deploy-staging', 'migrate-production'],
    'rollback-production': ['deploy-production'],
  };
  for (const [name, requiredNeeds] of Object.entries(expected)) {
    const job = cdJobs[name];
    if (job === undefined) {
      fail(failures, `cd.yml: missing job ${name}`);
      continue;
    }
    const needs = jobNeeds(job);
    for (const dependency of requiredNeeds) {
      if (!needs.includes(dependency)) {
        fail(failures, `cd.yml ${name}: must need ${dependency} (found [${needs.join(', ')}])`);
      }
    }
  }
  for (const [name, env] of [
    ['migrate', 'staging'],
    ['deploy-staging', 'staging'],
    ['rollback-staging', 'staging'],
    ['migrate-production', 'production'],
    ['deploy-production', 'production'],
    ['rollback-production', 'production'],
  ]) {
    const job = cdJobs[name];
    if (job !== undefined && jobEnvironment(job) !== env) {
      fail(failures, `cd.yml ${name}: must use the ${env} GitHub environment`);
    }
  }
}

function ecsDeployChecks(cdJobs, failures) {
  const docker = cdJobs.docker ?? '';
  requireText(failures, 'cd.yml docker', docker, 'aws-actions/amazon-ecr-login@');
  requireText(failures, 'cd.yml docker', docker, 'vars.ECR_REGISTRY');
  requireText(failures, 'cd.yml docker', docker, '/velora-staging/api:${GITHUB_SHA}');
  requireText(failures, 'cd.yml docker', docker, '/velora-prod/web:${GITHUB_SHA}');
  requirePattern(
    failures,
    'cd.yml docker',
    docker,
    /if:\s*vars\.DEPLOY_TARGET == 'ecs'/,
    'ECR push/login steps must be opt-in via vars.DEPLOY_TARGET == \'ecs\'',
  );

  for (const [jobName, imagePrefix, stateArtifact] of [
    ['deploy-staging', '${ECR_REGISTRY}/velora-staging', 'ecs-deploy-staging'],
    ['deploy-production', '${ECR_REGISTRY}/velora-prod', 'ecs-deploy-production'],
  ]) {
    const job = cdJobs[jobName] ?? '';
    requireText(failures, `cd.yml ${jobName}`, job, 'tools/deploy/ecs-deploy.mjs');
    requireText(failures, `cd.yml ${jobName}`, job, `${imagePrefix}/api@\${API_DIGEST}`);
    requireText(failures, `cd.yml ${jobName}`, job, `${imagePrefix}/web@\${WEB_DIGEST}`);
    requireText(failures, `cd.yml ${jobName}`, job, `name: ${stateArtifact}`);
    requireText(failures, `cd.yml ${jobName}`, job, 'actions/upload-artifact@');
    requireText(failures, `cd.yml ${jobName}`, job, 'aws-actions/configure-aws-credentials@');
    requireText(failures, `cd.yml ${jobName}`, job, 'role-to-assume: ${{ vars.AWS_DEPLOY_ROLE_ARN }}');
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      /^\s+id-token:\s*write\s*$/m,
      'ECS deploy must grant id-token: write for AWS OIDC',
    );
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      /if:\s*vars\.DEPLOY_TARGET != 'ecs'/,
      'legacy hook deploy must be skipped when DEPLOY_TARGET=ecs',
    );
  }

  const stagingDeploy = cdJobs['deploy-staging'] ?? '';
  requireText(failures, 'cd.yml deploy-staging', stagingDeploy, 'tools/deploy/ecs-migrate.mjs');
  requireText(failures, 'cd.yml deploy-staging', stagingDeploy, '--environment staging');
  const productionMigrate = cdJobs['migrate-production'] ?? '';
  requireText(failures, 'cd.yml migrate-production', productionMigrate, 'tools/deploy/ecs-migrate.mjs');
  requireText(failures, 'cd.yml migrate-production', productionMigrate, '--environment production');
  requireText(failures, 'cd.yml migrate-production', productionMigrate, '${ECR_REGISTRY}/velora-prod/api@${API_DIGEST}');

  for (const [jobName, stateArtifact, envName] of [
    ['rollback-staging', 'ecs-deploy-staging', 'staging'],
    ['rollback-production', 'ecs-deploy-production', 'production'],
  ]) {
    const job = cdJobs[jobName] ?? '';
    requireText(failures, `cd.yml ${jobName}`, job, 'actions/download-artifact@');
    requireText(failures, `cd.yml ${jobName}`, job, `name: ${stateArtifact}`);
    requireText(failures, `cd.yml ${jobName}`, job, 'tools/deploy/ecs-deploy.mjs');
    requireText(failures, `cd.yml ${jobName}`, job, '--rollback');
    requireText(failures, `cd.yml ${jobName}`, job, 'aws-actions/configure-aws-credentials@');
    requireText(failures, `cd.yml ${jobName}`, job, 'role-to-assume: ${{ vars.AWS_DEPLOY_ROLE_ARN }}');
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      /^\s+id-token:\s*write\s*$/m,
      'ECS rollback must grant id-token: write for AWS OIDC',
    );
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      /if:\s*vars\.DEPLOY_TARGET != 'ecs'/,
      'legacy hook rollback must be skipped when DEPLOY_TARGET=ecs',
    );
    requirePattern(
      failures,
      `cd.yml ${jobName}`,
      job,
      new RegExp(`--environment ${envName} --rollback`),
      `ECS rollback must target ${envName}`,
    );
  }
  forbidPattern(
    failures,
    'cd.yml',
    docker,
    /aws-access-key-id:|aws-secret-access-key:/,
    'long-lived AWS access keys are not allowed in workflows (use OIDC)',
  );
}

function infraDeployChecks(infraDeploy, failures) {
  const label = 'infra-deploy.yml';
  if (!infraDeploy || infraDeploy.trim() === '') {
    fail(failures, `${label}: file is missing`);
    return;
  }
  const on = topLevelBlock(infraDeploy, 'on');
  if (on === null) {
    fail(failures, `${label}: on: block is missing`);
  } else {
    if (!/^\s+workflow_dispatch:/m.test(on)) fail(failures, `${label}: must be manually dispatched (workflow_dispatch)`);
    for (const trigger of ['push', 'pull_request', 'schedule']) {
      if (new RegExp(`^\\s+${trigger}:`, 'm').test(on)) {
        fail(failures, `${label}: must not trigger automatically on ${trigger}`);
      }
    }
  }
  forbidPattern(failures, label, infraDeploy, /pull_request_target/, 'pull_request_target is not allowed');
  if (!hasReadOnlyTopPermissions(infraDeploy)) {
    fail(failures, `${label}: top-level permissions must be read-only (contents: read)`);
  }
  const concurrency = topLevelBlock(infraDeploy, 'concurrency') ?? '';
  requirePattern(failures, label, concurrency, /cancel-in-progress:\s*false/, 'concurrency must not cancel an in-flight terraform run');
  forbidPattern(
    failures,
    label,
    infraDeploy,
    /aws-access-key-id:|aws-secret-access-key:/,
    'long-lived AWS access keys are not allowed (use OIDC)',
  );

  const jobs = parseJobs(infraDeploy);
  for (const name of ['plan', 'apply']) {
    if (!(name in jobs)) fail(failures, `${label}: missing job ${name}`);
  }
  const plan = jobs.plan ?? '';
  const apply = jobs.apply ?? '';
  const planLabel = `${label} plan`;
  const applyLabel = `${label} apply`;
  requirePattern(
    failures,
    planLabel,
    plan,
    /^\s+id-token:\s*write\s*$/m,
    'plan must grant id-token: write for AWS OIDC',
  );
  requirePattern(
    failures,
    planLabel,
    plan,
    /environment:\s*\$\{\{\s*inputs\.environment == 'prod' && 'production' \|\| 'staging'\s*\}\}/,
    "plan must map inputs.environment 'prod' to the production GitHub environment",
  );
  requireText(failures, planLabel, plan, 'aws-actions/configure-aws-credentials@');
  requireText(failures, planLabel, plan, 'role-to-assume: ${{ vars.AWS_INFRA_ROLE_ARN }}');
  requireText(failures, planLabel, plan, 'terraform fmt -check -recursive infra/terraform');
  requireText(failures, planLabel, plan, 'terraform validate -no-color');
  requireText(failures, planLabel, plan, '-backend-config="bucket=${TF_STATE_BUCKET}"');
  requireText(failures, planLabel, plan, '-backend-config="dynamodb_table=${TF_LOCK_TABLE}"');
  requireText(failures, planLabel, plan, '-backend-config="encrypt=true"');
  requireText(failures, planLabel, plan, 'key=velora/${TF_ENVIRONMENT}/terraform.tfstate');
  requireText(failures, planLabel, plan, 'secrets.TF_VARS');
  requireText(failures, planLabel, plan, 'TF_VAR_redis_auth_token: ${{ secrets.TF_REDIS_AUTH_TOKEN }}');
  requireText(failures, planLabel, plan, 'terraform plan -input=false -no-color');
  requireText(failures, planLabel, plan, 'terraform show -no-color tfplan');
  requireText(failures, planLabel, plan, 'name: tfplan-${{ inputs.environment }}');

  requireText(failures, applyLabel, apply, 'needs: plan');
  requirePattern(failures, applyLabel, apply, /^\s+if:\s*inputs\.action == 'apply'\s*$/m, "apply must run only when inputs.action == 'apply'");
  requirePattern(
    failures,
    applyLabel,
    apply,
    /^\s+id-token:\s*write\s*$/m,
    'apply must grant id-token: write for AWS OIDC',
  );
  requirePattern(
    failures,
    applyLabel,
    apply,
    /environment:\s*\$\{\{\s*inputs\.environment == 'prod' && 'production' \|\| 'staging'\s*\}\}/,
    "apply must map inputs.environment 'prod' to the production GitHub environment",
  );
  requireText(failures, applyLabel, apply, 'aws-actions/configure-aws-credentials@');
  requireText(failures, applyLabel, apply, 'role-to-assume: ${{ vars.AWS_INFRA_ROLE_ARN }}');
  requireText(failures, applyLabel, apply, 'actions/download-artifact@');
  requireText(failures, applyLabel, apply, 'name: tfplan-${{ inputs.environment }}');
  requireText(failures, applyLabel, apply, 'key=velora/${TF_ENVIRONMENT}/terraform.tfstate');
  requireText(failures, applyLabel, apply, 'terraform apply -input=false -no-color -lock-timeout=60s tfplan');
  forbidPattern(
    failures,
    applyLabel,
    apply,
    /terraform apply[^\n]*(?:-auto-approve|-var-file)/,
    'apply must apply the saved plan only (no -auto-approve or -var-file)',
  );
}

function driftChecks(drift, failures) {
  const label = 'drift.yml';
  if (!drift || drift.trim() === '') {
    fail(failures, `${label}: file is missing`);
    return;
  }
  const on = topLevelBlock(drift, 'on');
  if (on === null) {
    fail(failures, `${label}: on: block is missing`);
  } else {
    requirePattern(failures, label, on, /^\s+schedule:/m, 'must be scheduled for drift detection');
    requirePattern(failures, label, drift, /- cron:/, 'schedule must define a cron entry');
    requirePattern(failures, label, on, /^\s+workflow_dispatch:/m, 'must expose workflow_dispatch');
  }
  forbidPattern(failures, label, drift, /pull_request_target/, 'pull_request_target is not allowed');
  if (!hasReadOnlyTopPermissions(drift)) {
    fail(failures, `${label}: top-level permissions must be read-only (contents: read)`);
  }
  forbidPattern(
    failures,
    label,
    drift,
    /aws-access-key-id:|aws-secret-access-key:/,
    'long-lived AWS access keys are not allowed (use OIDC)',
  );
  const jobs = parseJobs(drift);
  const job = jobs.drift ?? '';
  if (!job) fail(failures, `${label}: missing job drift`);
  const jobLabel = `${label} drift`;
  requirePattern(
    failures,
    jobLabel,
    job,
    /^\s+id-token:\s*write\s*$/m,
    'drift job must grant id-token: write for AWS OIDC',
  );
  requirePattern(
    failures,
    jobLabel,
    job,
    /environment:\s*\$\{\{\s*\(github\.event\.inputs\.environment \|\| 'staging'\) == 'prod' && 'production' \|\| 'staging'\s*\}\}/,
    "drift job must map prod to the production GitHub environment",
  );
  requireText(failures, jobLabel, job, 'aws-actions/configure-aws-credentials@');
  requireText(failures, jobLabel, job, 'role-to-assume: ${{ vars.AWS_INFRA_ROLE_ARN }}');
  requireText(failures, jobLabel, job, 'key=velora/${TF_ENVIRONMENT}/terraform.tfstate');
  requireText(failures, jobLabel, job, 'secrets.TF_VARS');
  requireText(failures, jobLabel, job, 'TF_VAR_redis_auth_token: ${{ secrets.TF_REDIS_AUTH_TOKEN }}');
  requireText(failures, jobLabel, job, '-detailed-exitcode', 'drift plan must use -detailed-exitcode');
  requireText(failures, jobLabel, job, 'actions/upload-artifact@');
  requireText(failures, jobLabel, job, 'if: always()', 'drift report must upload even when drift is detected');
  forbidPattern(
    failures,
    jobLabel,
    drift,
    /\bterraform\s+(?:apply|destroy|import|taint|state)\b/,
    'drift detection must be plan-only (no apply/destroy/state mutation)',
  );
}

function hasReadOnlyTopPermissions(yaml) {
  const block = topLevelBlock(yaml, 'permissions');
  if (block === null) return false;
  return /^[ \t]+contents:\s*read\s*$/m.test(block) && !/\bwrite\b/.test(block);
}

export function ciGuardianFailures(files) {
  const failures = [];
  const { ci = '', nightly = '', cd = '', infraDeploy = '', drift = '', dependabot = '' } = files ?? {};

  // ---- CI ----
  const ciOn = topLevelBlock(ci, 'on') ?? '';
  requirePattern(failures, 'ci.yml', ciOn, /^\s+pull_request:/m, 'must run on pull_request');
  requirePattern(failures, 'ci.yml', ciOn, /^\s+workflow_dispatch:/m, 'must expose workflow_dispatch');
  requirePattern(failures, 'ci.yml', ciOn, /^\s+push:\s*\n[ \t]+branches:\s*\[main\]/m, 'push trigger must be limited to main');
  forbidPattern(failures, 'ci.yml', ci, /pull_request_target/, 'pull_request_target is not allowed');
  if (!hasReadOnlyTopPermissions(ci)) {
    fail(failures, 'ci.yml: top-level permissions must be read-only (contents: read)');
  }
  const codeqlJob = parseJobs(ci).codeql ?? '';
  requirePattern(failures, 'ci.yml', codeqlJob, /^\s+security-events:\s*write\s*$/m, 'CodeQL job must keep security-events: write');
  requiredCiGates(ci, failures);

  // ---- Nightly ----
  const nightlyOn = topLevelBlock(nightly, 'on') ?? '';
  requirePattern(failures, 'nightly.yml', nightlyOn, /^\s+schedule:/m, 'must be scheduled');
  requirePattern(failures, 'nightly.yml', nightly, /- cron:/, 'schedule must define a cron entry');
  requirePattern(failures, 'nightly.yml', nightlyOn, /^\s+workflow_dispatch:/m, 'must expose workflow_dispatch');
  if (!hasReadOnlyTopPermissions(nightly)) {
    fail(failures, 'nightly.yml: top-level permissions must be read-only (contents: read)');
  }
  for (const token of ['test:e2e', 'build:ssg', 'verify-ssr.mjs', 'dast-lite.mjs', 'check-headers.mjs', 'tools/perf/k6/smoke.js', 'test:cross-browser', 'gitleaks/gitleaks-action@', 'anchore/sbom-action@']) {
    requireText(failures, 'nightly.yml', nightly, token, 'nightly is missing required deep check');
  }
  requirePattern(failures, 'nightly.yml', nightly, /name:\s*Cross-browser smoke/, 'cross-browser nightly job is missing');
  requirePattern(failures, 'nightly.yml', nightly, /name:\s*Quality specs \(mock data\)/, 'nightly quality specs job is missing');

  // Quality spec parity between PR CI and nightly cross-browser runs.
  const ciSpecs = playwrightQualitySpecs(ci);
  const nightlySpecs = playwrightQualitySpecs(nightly);
  if (ciSpecs.length === 0) fail(failures, 'ci.yml: no quality spec list found after playwright.quality.config.ts');
  if (nightlySpecs.length === 0) fail(failures, 'nightly.yml: no quality spec list found after playwright.quality.config.ts');
  for (const phase2 of ['phase2-account', 'phase2-cart', 'phase2-payments', 'phase2-load-more', 'phase2-sharing']) {
    if (!ciSpecs.includes(phase2)) fail(failures, `ci.yml quality specs: missing ${phase2}`);
    if (!nightlySpecs.includes(phase2)) fail(failures, `nightly.yml cross-browser quality specs: missing ${phase2}`);
  }
  const missingInNightly = ciSpecs.filter((spec) => !nightlySpecs.includes(spec));
  const extraInNightly = nightlySpecs.filter((spec) => !ciSpecs.includes(spec));
  if (missingInNightly.length > 0) {
    fail(failures, `nightly.yml cross-browser quality specs missing: ${missingInNightly.join(', ')}`);
  }
  if (extraInNightly.length > 0) {
    fail(failures, `nightly.yml cross-browser quality specs not in ci.yml: ${extraInNightly.join(', ')}`);
  }

  // ---- CD ----
  const cdOn = topLevelBlock(cd, 'on');
  if (cdOn === null) {
    fail(failures, 'cd.yml: on: block is missing');
  } else {
    if (!/^\s+workflow_dispatch:/m.test(cdOn)) fail(failures, 'cd.yml: must be manually dispatched (workflow_dispatch)');
    for (const trigger of ['push', 'pull_request', 'schedule']) {
      if (new RegExp(`^\\s+${trigger}:`, 'm').test(cdOn)) {
        fail(failures, `cd.yml: cd must not trigger automatically on ${trigger}`);
      }
    }
  }
  if (!hasReadOnlyTopPermissions(cd)) {
    fail(failures, 'cd.yml: top-level permissions must be read-only (contents: read)');
  }

  const cdJobs = parseJobs(cd);
  for (const name of [
    'verify', 'migrate', 'docker', 'deploy-staging', 'rollback-staging',
    'migrate-production', 'deploy-production', 'rollback-production',
  ]) {
    if (!(name in cdJobs)) fail(failures, `cd.yml: missing job ${name}`);
  }
  cdGraphChecks(cdJobs, failures);
  verifyJobChecks(ci, cd, failures);
  migrationJobChecks(cd, cdJobs, failures);
  dockerJobChecks(cdJobs, failures);
  deployAndRollbackChecks(cdJobs, failures);
  ecsDeployChecks(cdJobs, failures);

  // ---- Terraform plan/apply workflow (real cloud deploy path) ----
  infraDeployChecks(infraDeploy, failures);

  // ---- Scheduled drift detection (plan only; never apply) ----
  driftChecks(drift, failures);

  // ---- All workflows: pinned actions, job timeouts, least privilege ----
  const parsed = [
    ['ci.yml', ci],
    ['nightly.yml', nightly],
    ['cd.yml', cd],
    ['infra-deploy.yml', infraDeploy],
    ['drift.yml', drift],
  ];
  for (const [file, yaml] of parsed) {
    if (!yaml) continue;
    pinnedActionFailures(file, yaml, failures);
    forbidPattern(failures, file, yaml, /\bwrite-all\b/, 'write-all token permissions are not allowed');
    const jobs = parseJobs(yaml);
    if (Object.keys(jobs).length === 0) fail(failures, `${file}: no jobs found`);
    for (const [name, block] of Object.entries(jobs)) {
      if (!/^ {4}timeout-minutes:\s*\d+\s*$/m.test(block)) {
        fail(failures, `${file}: job ${name} is missing timeout-minutes`);
      }
    }
  }

  // ---- Dependabot ----
  if (dependabot && dependabot.trim() !== '') {
    requirePattern(failures, '.github/dependabot.yml', dependabot, /^version:\s*2\s*$/m, 'must declare version: 2');
    for (const ecosystem of ['github-actions', 'nuget', 'npm', 'docker']) {
      requirePattern(
        failures,
        '.github/dependabot.yml',
        dependabot,
        new RegExp(`package-ecosystem:\\s*"?${ecosystem}"?`),
        `must update ${ecosystem} dependencies`,
      );
    }
    requirePattern(failures, '.github/dependabot.yml', dependabot, /interval:\s*"?weekly"?/, 'updates must be scheduled weekly');
  }

  return failures;
}
