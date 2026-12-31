#!/usr/bin/env node
// AWS ECS release deployment for VELORA (staging/production).
//
// Registers a new task-definition revision for the API and web services with the supplied
// digest-pinned images, points the services at that revision, waits for the deployment to
// settle, and automatically rolls each service back to its previous task-definition revision
// when the rollout fails or times out. `--rollback-file` performs the same rollback later
// (used by the CD rollback jobs when a post-deploy smoke test fails).
//
// This script has no AWS SDK dependency; it calls the AWS CLI with argument arrays. It needs
// AWS credentials for a role with ecs:DescribeServices, ecs:DescribeTaskDefinition,
// ecs:RegisterTaskDefinition and ecs:UpdateService on the VELORA cluster (see
// docs/operations/runbooks/ci-cd.md). It has not been run against a real AWS account yet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  createAwsRunner,
  defaultSleep,
  deriveNames,
  normaliseEnvironment,
  parseFlagArgs,
  parseJson,
  validateDigestImage,
} from './lib/ecs.mjs';

const READ_ONLY_TASK_DEFINITION_FIELDS = [
  'taskDefinitionArn',
  'revision',
  'status',
  'requiresAttributes',
  'compatibilities',
  'registeredAt',
  'registeredBy',
  'deregisteredAt',
];

const WRITABLE_TASK_DEFINITION_FIELDS = [
  'family',
  'containerDefinitions',
  'volumes',
  'cpu',
  'memory',
  'executionRoleArn',
  'taskRoleArn',
  'networkMode',
  'requiresCompatibilities',
  'runtimePlatform',
  'placementConstraints',
  'ephemeralStorage',
  'pidMode',
  'ipcMode',
  'proxyConfiguration',
];

/** Strip AWS read-only fields and keep only fields accepted by RegisterTaskDefinition. */
export function taskDefinitionPayload(described) {
  if (!described || typeof described !== 'object') throw new Error('task definition is missing');
  const payload = {};
  for (const field of WRITABLE_TASK_DEFINITION_FIELDS) {
    if (described[field] !== undefined) payload[field] = structuredClone(described[field]);
  }
  for (const field of READ_ONLY_TASK_DEFINITION_FIELDS) delete payload[field];
  if (!Array.isArray(payload.containerDefinitions) || payload.containerDefinitions.length === 0) {
    throw new Error('task definition has no container definitions');
  }
  return payload;
}

/** Return a copy of the payload with the named container's image replaced by `image`. */
export function withContainerImage(payload, containerName, image) {
  const copy = structuredClone(payload);
  const container = copy.containerDefinitions.find((entry) => entry.name === containerName);
  if (!container) {
    throw new Error(`task definition ${payload.family} has no container named "${containerName}"`);
  }
  container.image = image;
  return copy;
}

/** Classify an ECS service's current deployment state. */
export function deploymentStatus(service) {
  if (!service) return 'failed';
  const deployments = Array.isArray(service.deployments) ? service.deployments : [];
  if (deployments.some((entry) => entry.rolloutState === 'FAILED')) return 'failed';
  const primary = deployments.find((entry) => entry.status === 'PRIMARY');
  if (
    service.status === 'ACTIVE' &&
    deployments.length === 1 &&
    primary &&
    primary.rolloutState === 'COMPLETED' &&
    (service.desiredCount ?? 0) === (service.runningCount ?? -1)
  ) {
    return 'complete';
  }
  return 'in-progress';
}

function describeService(run, cluster, serviceName) {
  const output = parseJson(
    run(['ecs', 'describe-services', '--cluster', cluster, '--services', serviceName, '--output', 'json']),
    `describe-services ${serviceName}`,
  );
  const service = output.services?.[0];
  if (!service) throw new Error(`ECS service not found: ${cluster}/${serviceName}`);
  return service;
}

export function planServiceUpdate(run, { cluster, serviceName, containerName, image, dryRun = false }) {
  const service = describeService(run, cluster, serviceName);
  const previousTaskDefinition = service.taskDefinition;
  const described = parseJson(
    run(['ecs', 'describe-task-definition', '--task-definition', previousTaskDefinition, '--output', 'json']),
    `describe-task-definition ${previousTaskDefinition}`,
  ).taskDefinition;
  const payload = withContainerImage(taskDefinitionPayload(described), containerName, image);
  return { service, previousTaskDefinition, payload };
}

export function registerRevision(run, payload, { workDir = '.', label = 'task' } = {}) {
  const file = `${workDir}/.ecs-${label}-task-definition.json`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(payload));
  const output = parseJson(
    run(['ecs', 'register-task-definition', '--cli-input-json', `file://${file}`, '--output', 'json']),
    `register-task-definition ${label}`,
  );
  const arn = output.taskDefinition?.taskDefinitionArn;
  if (!arn) throw new Error(`register-task-definition ${label} returned no taskDefinitionArn`);
  return arn;
}

export function updateServiceTo(run, { cluster, serviceName, taskDefinition }) {
  run([
    'ecs',
    'update-service',
    '--cluster',
    cluster,
    '--service',
    serviceName,
    '--task-definition',
    taskDefinition,
    '--output',
    'json',
  ]);
}

export async function waitForServices({
  run,
  cluster,
  services,
  timeoutSeconds = 900,
  pollSeconds = 15,
  sleep = defaultSleep,
  now = () => Date.now(),
  log = () => {},
}) {
  const deadline = now() + timeoutSeconds * 1000;
  for (;;) {
    const states = services.map((serviceName) => {
      const service = describeService(run, cluster, serviceName);
      return { serviceName, status: deploymentStatus(service) };
    });
    log(`ecs-deploy: ${states.map((state) => `${state.serviceName}=${state.status}`).join(' ')}`);
    if (states.some((state) => state.status === 'failed')) return { ok: false, reason: 'failed', states };
    if (states.every((state) => state.status === 'complete')) return { ok: true, reason: 'complete', states };
    if (now() >= deadline) return { ok: false, reason: 'timeout', states };
    await sleep(pollSeconds * 1000);
  }
}

export async function deploy({
  run,
  names,
  apiImage,
  webImage,
  timeoutSeconds = 900,
  pollSeconds = 15,
  rollbackTimeoutSeconds = 600,
  dryRun = false,
  workDir = '.',
  sleep = defaultSleep,
  now = () => Date.now(),
  log = () => {},
}) {
  // Defense in depth: never register a mutable tag, even when called directly from tests.
  validateDigestImage(apiImage, 'api-image');
  validateDigestImage(webImage, 'web-image');
  const targets = [
    { key: 'api', serviceName: names.apiService, containerName: 'api', image: apiImage },
    { key: 'web', serviceName: names.webService, containerName: 'web', image: webImage },
  ];
  const plans = targets.map((target) => ({
    ...target,
    ...planServiceUpdate(run, {
      cluster: names.cluster,
      serviceName: target.serviceName,
      containerName: target.containerName,
      image: target.image,
      dryRun,
    }),
  }));

  if (dryRun) {
    return {
      status: 'dry-run',
      environment: names.environment,
      cluster: names.cluster,
      services: Object.fromEntries(
        plans.map((plan) => [
          plan.key,
          {
            service: plan.serviceName,
            container: plan.containerName,
            image: plan.image,
            previousTaskDefinition: plan.previousTaskDefinition,
            newTaskDefinition: null,
            rolledBack: false,
          },
        ]),
      ),
    };
  }

  const updated = [];
  for (const plan of plans) {
    const newTaskDefinition = registerRevision(run, plan.payload, { workDir, label: plan.key });
    updateServiceTo(run, { cluster: names.cluster, serviceName: plan.serviceName, taskDefinition: newTaskDefinition });
    updated.push({ ...plan, newTaskDefinition, rolledBack: false });
    log(`ecs-deploy: ${plan.serviceName} -> ${newTaskDefinition} (${plan.image})`);
  }

  const settled = await waitForServices({
    run,
    cluster: names.cluster,
    services: targets.map((target) => target.serviceName),
    timeoutSeconds,
    pollSeconds,
    sleep,
    now,
    log,
  });

  let status = 'deployed';
  if (!settled.ok) {
    status = 'rolled-back';
    log(`ecs-deploy: deployment ${settled.reason}; rolling back to previous task definitions`);
    for (const entry of updated) {
      updateServiceTo(run, {
        cluster: names.cluster,
        serviceName: entry.serviceName,
        taskDefinition: entry.previousTaskDefinition,
      });
      entry.rolledBack = true;
    }
    await waitForServices({
      run,
      cluster: names.cluster,
      services: updated.map((entry) => entry.serviceName),
      timeoutSeconds: rollbackTimeoutSeconds,
      pollSeconds,
      sleep,
      now,
      log,
    });
  }

  return {
    status,
    reason: settled.ok ? undefined : settled.reason,
    environment: names.environment,
    cluster: names.cluster,
    services: Object.fromEntries(
      updated.map((entry) => [
        entry.key,
        {
          service: entry.serviceName,
          container: entry.containerName,
          image: entry.image,
          previousTaskDefinition: entry.previousTaskDefinition,
          newTaskDefinition: entry.newTaskDefinition,
          rolledBack: entry.rolledBack,
        },
      ]),
    ),
  };
}

export async function rollbackFromFile({
  run,
  names,
  file,
  rollbackTimeoutSeconds = 600,
  pollSeconds = 15,
  sleep = defaultSleep,
  now = () => Date.now(),
  log = () => {},
}) {
  const state = JSON.parse(readFileSync(file, 'utf8'));
  const targets = ['api', 'web']
    .map((key) => ({ key, entry: state.services?.[key] }))
    .filter(({ entry }) => entry?.service && entry?.previousTaskDefinition);
  if (targets.length === 0) throw new Error(`rollback state ${file} contains no previous task definitions`);
  for (const { entry } of targets) {
    updateServiceTo(run, {
      cluster: state.cluster || names.cluster,
      serviceName: entry.service,
      taskDefinition: entry.previousTaskDefinition,
    });
    log(`ecs-deploy: rollback ${entry.service} -> ${entry.previousTaskDefinition}`);
  }
  const settled = await waitForServices({
    run,
    cluster: state.cluster || names.cluster,
    services: targets.map(({ entry }) => entry.service),
    timeoutSeconds: rollbackTimeoutSeconds,
    pollSeconds,
    sleep,
    now,
    log,
  });
  return { status: settled.ok ? 'rolled-back' : `rollback-${settled.reason}`, cluster: state.cluster || names.cluster };
}

function writeState(out, state) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(state, null, 2)}\n`);
}

async function main() {
  const flags = parseFlagArgs(process.argv.slice(2), {
    valueFlags: [
      'environment',
      'project',
      'cluster',
      'api-service',
      'web-service',
      'api-image',
      'web-image',
      'region',
      'timeout-seconds',
      'poll-seconds',
      'rollback-file',
      'out',
    ],
    booleanFlags: ['dry-run', 'rollback'],
  });

  const environment = normaliseEnvironment(flags.environment ?? 'staging');
  const names = deriveNames({
    project: flags.project ?? 'velora',
    environment,
    cluster: flags.cluster,
    apiService: flags['api-service'],
    webService: flags['web-service'],
  });
  const timeoutSeconds = Number(flags['timeout-seconds'] ?? 900);
  const pollSeconds = Number(flags['poll-seconds'] ?? 15);
  const out = flags.out ?? `artifacts/ecs-deploy-${environment}.json`;
  const run = createAwsRunner({ region: flags.region });

  if (flags.rollback || flags['rollback-file']) {
    if (!flags['rollback-file']) throw new Error('--rollback requires --rollback-file <artifacts/ecs-deploy-*.json>');
    const result = await rollbackFromFile({
      run,
      names,
      file: flags['rollback-file'],
      pollSeconds,
      log: (line) => console.log(line),
    });
    writeState(out, result);
    if (result.status !== 'rolled-back') process.exitCode = 1;
    return;
  }

  const apiImage = validateDigestImage(flags['api-image'], 'api-image');
  const webImage = validateDigestImage(flags['web-image'], 'web-image');
  const result = await deploy({
    run,
    names,
    apiImage,
    webImage,
    timeoutSeconds,
    pollSeconds,
    dryRun: flags['dry-run'] === true,
    workDir: dirname(out) === '.' ? '.' : dirname(out),
    log: (line) => console.log(line),
  });
  writeState(out, result);
  if (result.status !== 'deployed' && result.status !== 'dry-run') process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(`ecs-deploy: ${error.message}`);
    process.exitCode = 1;
  });
}
