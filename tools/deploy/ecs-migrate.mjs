#!/usr/bin/env node
// One-off ECS migration task runner for VELORA (staging/production).
//
// RDS is private (publicly_accessible = false), so the GitHub-hosted runner cannot connect
// to PostgreSQL directly. This script copies the API service's private-subnet network
// configuration, runs the `<project>-<env>-migrate` task definition with
// `Velora__MigrateOnly=true` (migrations in order + idempotent reference seed; no port
// binding), waits for the task to stop and fails unless the migrate container exited 0.
//
// No AWS SDK dependency (AWS CLI argument arrays only). Requires AWS credentials with
// ecs:DescribeServices, ecs:DescribeTaskDefinition, ecs:RunTask and ecs:DescribeTasks plus
// iam:PassRole on the task's execution/task roles (see docs/operations/runbooks/ci-cd.md).
// Not yet executed against a real AWS account.
import { mkdirSync, writeFileSync } from 'node:fs';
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

export function networkConfigurationFromService(service) {
  const config = service?.networkConfiguration?.awsvpcConfiguration;
  if (!config || !Array.isArray(config.subnets) || config.subnets.length === 0) {
    throw new Error('API service has no awsvpc network configuration to copy for the migration task');
  }
  return {
    awsvpcConfiguration: {
      subnets: config.subnets,
      securityGroups: config.securityGroups ?? [],
      assignPublicIp: config.assignPublicIp ?? 'DISABLED',
    },
  };
}

export function migrateOverrides(image) {
  const container = {
    name: 'migrate',
    environment: [{ name: 'Velora__MigrateOnly', value: 'true' }],
  };
  // Override the task definition's baked image with the just-built release digest so the
  // migration runs the exact same code that is about to be deployed (expand/contract safe).
  if (image !== undefined && image !== '') container.image = validateDigestImage(image, 'image');
  return { containerOverrides: [container] };
}

export function exitCodeFromTask(task) {
  const containers = Array.isArray(task?.containers) ? task.containers : [];
  const migrate = containers.find((container) => container.name === 'migrate') ?? containers[0];
  return {
    containerName: migrate?.name ?? 'unknown',
    exitCode: migrate?.exitCode,
    reason: migrate?.reason ?? task?.stoppedReason ?? '',
  };
}

export async function runMigration({
  run,
  names,
  region,
  image,
  timeoutSeconds = 900,
  pollSeconds = 10,
  dryRun = false,
  sleep = defaultSleep,
  now = () => Date.now(),
  log = () => {},
}) {
  const services = parseJson(
    run(['ecs', 'describe-services', '--cluster', names.cluster, '--services', names.apiService, '--output', 'json']),
    `describe-services ${names.apiService}`,
  );
  const service = services.services?.[0];
  if (!service) throw new Error(`ECS service not found: ${names.cluster}/${names.apiService}`);
  const networkConfiguration = networkConfigurationFromService(service);

  const described = parseJson(
    // Without an explicit revision ECS returns the latest ACTIVE revision of the family.
    run([
      'ecs',
      'describe-task-definition',
      '--task-definition',
      names.migrateFamily,
      '--output',
      'json',
    ]),
    `describe-task-definition ${names.migrateFamily}`,
  ).taskDefinition;
  if (!described?.taskDefinitionArn) {
    throw new Error(`no ACTIVE task definition found for family ${names.migrateFamily}`);
  }
  const containerNames = (described.containerDefinitions ?? []).map((container) => container.name);
  if (!containerNames.includes('migrate')) {
    throw new Error(`task definition ${described.taskDefinitionArn} has no "migrate" container (found: ${containerNames.join(', ')})`);
  }
  const overrides = migrateOverrides(image);

  const plan = {
    environment: names.environment,
    cluster: names.cluster,
    service: names.apiService,
    taskDefinition: described.taskDefinitionArn,
    networkConfiguration,
    overrides,
  };
  if (dryRun) return { status: 'dry-run', ...plan };

  const started = parseJson(
    run([
      'ecs',
      'run-task',
      '--cluster',
      names.cluster,
      '--task-definition',
      described.taskDefinitionArn,
      '--launch-type',
      'FARGATE',
      '--network-configuration',
      JSON.stringify(networkConfiguration),
      '--overrides',
      JSON.stringify(overrides),
      '--started-by',
      `velora-migrate-${names.environment}`,
      '--output',
      'json',
    ]),
    'run-task',
  );
  const taskArn = started.tasks?.[0]?.taskArn;
  if (!taskArn) {
    const reasons = (started.failures ?? []).map((failure) => `${failure.arn ?? failure.reason}: ${failure.reason ?? ''}`).join('; ');
    throw new Error(`run-task returned no task ARN${reasons ? ` (${reasons})` : ''}`);
  }
  log(`ecs-migrate: started ${taskArn}`);

  const deadline = now() + timeoutSeconds * 1000;
  for (;;) {
    const describedTasks = parseJson(
      run(['ecs', 'describe-tasks', '--cluster', names.cluster, '--tasks', taskArn, '--output', 'json']),
      'describe-tasks',
    );
    const task = describedTasks.tasks?.[0];
    if (!task) throw new Error(`describe-tasks returned no task for ${taskArn}`);
    if (task.lastStatus === 'STOPPED') {
      const { containerName, exitCode, reason } = exitCodeFromTask(task);
      const ok = exitCode === 0;
      return {
        status: ok ? 'succeeded' : 'failed',
        environment: names.environment,
        cluster: names.cluster,
        taskArn,
        taskDefinition: described.taskDefinitionArn,
        containerName,
        exitCode,
        stopCode: task.stopCode ?? '',
        stoppedReason: task.stoppedReason ?? '',
        reason,
        logGroup: `/ecs/${names.cluster}/migrate`,
      };
    }
    if (now() >= deadline) {
      return {
        status: 'timeout',
        environment: names.environment,
        cluster: names.cluster,
        taskArn,
        taskDefinition: described.taskDefinitionArn,
        lastStatus: task.lastStatus ?? 'UNKNOWN',
        logGroup: `/ecs/${names.cluster}/migrate`,
      };
    }
    log(`ecs-migrate: ${task.lastStatus ?? 'UNKNOWN'} (waiting)`);
    await sleep(pollSeconds * 1000);
  }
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
      'service',
      'task-definition',
      'image',
      'region',
      'timeout-seconds',
      'poll-seconds',
      'out',
    ],
    booleanFlags: ['dry-run'],
  });
  const environment = normaliseEnvironment(flags.environment ?? 'staging');
  const names = deriveNames({
    project: flags.project ?? 'velora',
    environment,
    cluster: flags.cluster,
    apiService: flags.service,
    migrateFamily: flags['task-definition'],
  });
  const out = flags.out ?? `artifacts/ecs-migrate-${environment}.json`;
  const run = createAwsRunner({ region: flags.region });
  const result = await runMigration({
    run,
    names,
    image: flags.image,
    timeoutSeconds: Number(flags['timeout-seconds'] ?? 900),
    pollSeconds: Number(flags['poll-seconds'] ?? 10),
    dryRun: flags['dry-run'] === true,
    log: (line) => console.log(line),
  });
  writeState(out, result);
  if (result.status !== 'succeeded' && result.status !== 'dry-run') process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(`ecs-migrate: ${error.message}`);
    process.exitCode = 1;
  });
}
