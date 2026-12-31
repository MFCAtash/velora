import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  deploy,
  deploymentStatus,
  planServiceUpdate,
  rollbackFromFile,
  taskDefinitionPayload,
  waitForServices,
  withContainerImage,
} from '../../deploy/ecs-deploy.mjs';
import {
  exitCodeFromTask,
  migrateOverrides,
  networkConfigurationFromService,
  runMigration,
} from '../../deploy/ecs-migrate.mjs';
import { deriveNames, normaliseEnvironment, parseFlagArgs, validateDigestImage } from '../../deploy/lib/ecs.mjs';

const DIGEST_A = `sha256:${'a'.repeat(64)}`;
const DIGEST_B = `sha256:${'b'.repeat(64)}`;
const API_IMAGE = `111122223333.dkr.ecr.eu-central-1.amazonaws.com/velora-staging/api@${DIGEST_A}`;
const WEB_IMAGE = `111122223333.dkr.ecr.eu-central-1.amazonaws.com/velora-staging/web@${DIGEST_B}`;

function describedTaskDefinition(family, containerName, image) {
  return {
    taskDefinitionArn: `arn:aws:ecs:eu-central-1:111122223333:task-definition/${family}:1`,
    family,
    revision: 1,
    status: 'ACTIVE',
    requiresAttributes: [{ name: 'com.amazonaws.ecs.capability.docker-remote-api.1.30' }],
    compatibilities: ['EC2', 'FARGATE'],
    registeredAt: '2026-01-01T00:00:00Z',
    registeredBy: 'arn:aws:iam::111122223333:role/test',
    containerDefinitions: [
      { name: containerName, image, essential: true, environment: [{ name: 'A', value: 'B' }] },
    ],
    volumes: [{ name: 'dp-keys' }],
    cpu: '512',
    memory: '1024',
    executionRoleArn: 'arn:aws:iam::111122223333:role/exec',
    taskRoleArn: 'arn:aws:iam::111122223333:role/task',
    networkMode: 'awsvpc',
    requiresCompatibilities: ['FARGATE'],
    runtimePlatform: { operatingSystemFamily: 'LINUX', cpuArchitecture: 'X86_64' },
  };
}

test('deploy helpers validate environments, digests, flags and names', () => {
  assert.equal(normaliseEnvironment('prod'), 'production');
  assert.throws(() => normaliseEnvironment('dev'), /environment must be one of/);
  assert.equal(validateDigestImage(API_IMAGE, 'api-image'), API_IMAGE);
  assert.equal(validateDigestImage(`repo/api@${DIGEST_A}`, 'api-image'), `repo/api@${DIGEST_A}`);
  assert.throws(() => validateDigestImage('repo/api:latest', 'api-image'), /digest-pinned/);
  assert.throws(() => validateDigestImage('repo/api@sha256:abc', 'api-image'), /digest-pinned/);
  assert.throws(() => validateDigestImage(undefined, 'api-image'), /digest-pinned/);
  assert.deepEqual(parseFlagArgs(['--environment', 'staging', '--dry-run'], {
    valueFlags: ['environment'],
    booleanFlags: ['dry-run'],
  }), { environment: 'staging', 'dry-run': true });
  assert.throws(() => parseFlagArgs(['--unknown'], { valueFlags: [], booleanFlags: [] }), /unknown flag/);
  assert.throws(() => parseFlagArgs(['--out'], { valueFlags: ['out'], booleanFlags: [] }), /requires a value/);
  const names = deriveNames({ environment: 'production' });
  assert.equal(names.cluster, 'velora-prod');
  assert.equal(names.apiService, 'velora-prod-api');
  assert.equal(names.webService, 'velora-prod-web');
  assert.equal(names.migrateFamily, 'velora-prod-migrate');
});

test('task definition payload strips read-only fields and replaces images immutably', () => {
  const described = describedTaskDefinition('velora-staging-api', 'api', 'old:tag');
  const payload = taskDefinitionPayload(described);
  for (const field of ['taskDefinitionArn', 'revision', 'status', 'requiresAttributes', 'compatibilities', 'registeredAt', 'registeredBy']) {
    assert.equal(payload[field], undefined, `${field} must be stripped`);
  }
  assert.equal(payload.family, 'velora-staging-api');
  const updated = withContainerImage(payload, 'api', API_IMAGE);
  assert.equal(updated.containerDefinitions[0].image, API_IMAGE);
  assert.equal(payload.containerDefinitions[0].image, 'old:tag', 'original payload must not be mutated');
  assert.equal(updated.containerDefinitions[0].environment[0].value, 'B');
  assert.throws(() => withContainerImage(payload, 'missing', API_IMAGE), /no container named "missing"/);
});

test('deploymentStatus classifies completed, failed and in-progress services', () => {
  assert.equal(deploymentStatus({ status: 'ACTIVE', desiredCount: 1, runningCount: 1, deployments: [{ status: 'PRIMARY', rolloutState: 'COMPLETED' }] }), 'complete');
  assert.equal(deploymentStatus({ status: 'ACTIVE', desiredCount: 1, runningCount: 1, deployments: [{ status: 'PRIMARY', rolloutState: 'FAILED' }] }), 'failed');
  assert.equal(deploymentStatus({ status: 'ACTIVE', desiredCount: 1, runningCount: 1, deployments: [{ status: 'PRIMARY', rolloutState: 'IN_PROGRESS' }] }), 'in-progress');
  assert.equal(deploymentStatus({ status: 'ACTIVE', desiredCount: 2, runningCount: 1, deployments: [{ status: 'PRIMARY', rolloutState: 'COMPLETED' }] }), 'in-progress');
  assert.equal(deploymentStatus({ status: 'ACTIVE', desiredCount: 1, runningCount: 1, deployments: [{ status: 'PRIMARY', rolloutState: 'COMPLETED' }, { status: 'ACTIVE', rolloutState: 'COMPLETED' }] }), 'in-progress');
});

function fakeEcs({ outcome = 'complete', taskExit = 0, taskRunningPolls = 1 } = {}) {
  const calls = [];
  const serviceTaskDefs = {
    'velora-staging-api': 'arn:aws:ecs:eu-central-1:111122223333:task-definition/velora-staging-api:1',
    'velora-staging-web': 'arn:aws:ecs:eu-central-1:111122223333:task-definition/velora-staging-web:1',
  };
  let pollCount = 0;
  let taskPolls = 0;
  const revisions = {};
  const run = (args) => {
    calls.push(args);
    const command = `${args[0]} ${args[1]}`;
    if (command === 'ecs describe-services') {
      const service = args[args.indexOf('--services') + 1];
      pollCount += 1;
      const rolloutState = pollCount <= 2 ? 'IN_PROGRESS' : (outcome === 'failed' ? 'FAILED' : 'COMPLETED');
      return JSON.stringify({
        services: [{
          status: 'ACTIVE',
          desiredCount: 1,
          runningCount: rolloutState === 'COMPLETED' ? 1 : 0,
          taskDefinition: serviceTaskDefs[service] ?? 'arn:aws:ecs:eu-central-1:111122223333:task-definition/velora-staging-migrate:1',
          networkConfiguration: {
            awsvpcConfiguration: { subnets: ['subnet-a', 'subnet-b'], securityGroups: ['sg-app'], assignPublicIp: 'DISABLED' },
          },
          deployments: [{ status: 'PRIMARY', rolloutState }],
        }],
      });
    }
    if (command === 'ecs describe-task-definition') {
      const family = args[args.indexOf('--task-definition') + 1];
      if (family === 'velora-staging-migrate') {
        return JSON.stringify({
          taskDefinition: {
            taskDefinitionArn: 'arn:aws:ecs:eu-central-1:111122223333:task-definition/velora-staging-migrate:1',
            containerDefinitions: [{ name: 'migrate', image: API_IMAGE }],
          },
        });
      }
      const short = family.split('/').pop().split(':')[0];
      const container = short.endsWith('-web') ? 'web' : 'api';
      const def = describedTaskDefinition(short, container, `${container}:old`);
      def.taskDefinitionArn = family;
      return JSON.stringify({ taskDefinition: def });
    }
    if (command === 'ecs register-task-definition') {
      const file = args[args.indexOf('--cli-input-json') + 1].replace(/^file:\/\//, '');
      const body = JSON.parse(readFileSync(file, 'utf8'));
      assert.ok(body.containerDefinitions.length > 0);
      revisions[body.family] = (revisions[body.family] ?? 1) + 1;
      return JSON.stringify({ taskDefinition: { taskDefinitionArn: `arn:aws:ecs:eu-central-1:111122223333:task-definition/${body.family}:${revisions[body.family]}` } });
    }
    if (command === 'ecs update-service') {
      const service = args[args.indexOf('--service') + 1];
      const taskDefinition = args[args.indexOf('--task-definition') + 1];
      serviceTaskDefs[service] = taskDefinition;
      pollCount = 0;
      return JSON.stringify({ service: {} });
    }
    if (command === 'ecs run-task') {
      return JSON.stringify({ tasks: [{ taskArn: 'arn:aws:ecs:eu-central-1:111122223333:task/abc' }], failures: [] });
    }
    if (command === 'ecs describe-tasks') {
      taskPolls += 1;
      const stopped = taskPolls > taskRunningPolls;
      return JSON.stringify({
        tasks: [{
          lastStatus: stopped ? 'STOPPED' : 'RUNNING',
          stoppedReason: stopped ? 'Essential container in task exited' : '',
          containers: [{ name: 'migrate', exitCode: stopped ? taskExit : undefined }],
        }],
      });
    }
    throw new Error(`unexpected aws call: ${args.join(' ')}`);
  };
  return { run, calls, serviceTaskDefs };
}

test('deploy registers digest-pinned revisions, updates both services and waits for stability', async () => {
  const { run, calls, serviceTaskDefs } = fakeEcs({ outcome: 'complete' });
  const workDir = mkdtempSync(join(tmpdir(), 'velora-ecs-deploy-'));
  try {
    await assert.rejects(
      () => deploy({ run, names: deriveNames({ environment: 'staging' }), apiImage: 'repo/api:latest', webImage: WEB_IMAGE, workDir }),
      /digest-pinned/,
    );
    const result = await deploy({
      run,
      names: deriveNames({ environment: 'staging' }),
      apiImage: API_IMAGE,
      webImage: WEB_IMAGE,
      workDir,
      sleep: async () => {},
      log: () => {},
    });
    assert.equal(result.status, 'deployed');
    assert.equal(result.services.api.rolledBack, false);
    assert.equal(result.services.web.newTaskDefinition, 'arn:aws:ecs:eu-central-1:111122223333:task-definition/velora-staging-web:2');
    const registered = calls.filter((c) => c[1] === 'register-task-definition');
    assert.equal(registered.length, 2);
    const apiPayload = JSON.parse(readFileSync(join(workDir, '.ecs-api-task-definition.json'), 'utf8'));
    assert.equal(apiPayload.containerDefinitions[0].image, API_IMAGE);
    assert.equal(apiPayload.taskDefinitionArn, undefined);
    assert.match(serviceTaskDefs['velora-staging-api'], /:2$/);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('deploy rolls both services back to previous revisions when the rollout fails', async () => {
  const { run, serviceTaskDefs } = fakeEcs({ outcome: 'failed' });
  const workDir = mkdtempSync(join(tmpdir(), 'velora-ecs-deploy-'));
  try {
    const result = await deploy({
      run,
      names: deriveNames({ environment: 'staging' }),
      apiImage: API_IMAGE,
      webImage: WEB_IMAGE,
      workDir,
      sleep: async () => {},
      log: () => {},
    });
    assert.equal(result.status, 'rolled-back');
    assert.equal(result.reason, 'failed');
    assert.equal(result.services.api.rolledBack, true);
    assert.equal(result.services.web.rolledBack, true);
    assert.match(serviceTaskDefs['velora-staging-api'], /:1$/);
    assert.match(serviceTaskDefs['velora-staging-web'], /:1$/);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('deploy dry-run does not register or update anything and waitForServices respects timeout', async () => {
  const { run, calls } = fakeEcs();
  const result = await deploy({
    run,
    names: deriveNames({ environment: 'staging' }),
    apiImage: API_IMAGE,
    webImage: WEB_IMAGE,
    dryRun: true,
  });
  assert.equal(result.status, 'dry-run');
  assert.equal(calls.filter((c) => c[1] === 'register-task-definition' || c[1] === 'update-service').length, 0);
  let clock = 0;
  let polls = 0;
  const stuckRun = (args) => {
    polls += 1;
    return JSON.stringify({
      services: [{
        status: 'ACTIVE',
        desiredCount: 1,
        runningCount: 0,
        taskDefinition: 'arn:old',
        deployments: [{ status: 'PRIMARY', rolloutState: 'IN_PROGRESS' }],
      }],
    });
  };
  const settled = await waitForServices({
    run: stuckRun,
    cluster: 'velora-staging',
    services: ['velora-staging-api'],
    timeoutSeconds: 30,
    pollSeconds: 15,
    sleep: async () => { clock += 15000; },
    now: () => clock,
  });
  assert.equal(settled.ok, false);
  assert.equal(settled.reason, 'timeout');
  assert.equal(polls, 3);
});

test('rollbackFromFile restores previous task definitions recorded by deploy', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'velora-ecs-rollback-'));
  try {
    const file = join(dir, 'state.json');
    writeFileSync(file, JSON.stringify({
      cluster: 'velora-staging',
      services: {
        api: { service: 'velora-staging-api', previousTaskDefinition: 'arn:api:1', newTaskDefinition: 'arn:api:2' },
        web: { service: 'velora-staging-web', previousTaskDefinition: 'arn:web:1', newTaskDefinition: 'arn:web:2' },
      },
    }));
    const updates = [];
    let poll = 0;
    const run = (args) => {
      if (args[1] === 'update-service') {
        updates.push({ service: args[args.indexOf('--service') + 1], taskDefinition: args[args.indexOf('--task-definition') + 1] });
        poll = 0;
        return '{}';
      }
      poll += 1;
      return JSON.stringify({
        services: [{ status: 'ACTIVE', desiredCount: 1, runningCount: poll > 1 ? 1 : 0, deployments: [{ status: 'PRIMARY', rolloutState: poll > 1 ? 'COMPLETED' : 'IN_PROGRESS' }] }],
      });
    };
    const result = await rollbackFromFile({ run, names: deriveNames({ environment: 'staging' }), file, sleep: async () => {}, log: () => {} });
    assert.equal(result.status, 'rolled-back');
    assert.deepEqual(updates, [
      { service: 'velora-staging-api', taskDefinition: 'arn:api:1' },
      { service: 'velora-staging-web', taskDefinition: 'arn:web:1' },
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ecs-migrate copies the private network config and succeeds only on container exit 0', async () => {
  const service = { networkConfiguration: { awsvpcConfiguration: { subnets: ['subnet-a'], securityGroups: ['sg-app'], assignPublicIp: 'DISABLED' } } };
  assert.deepEqual(networkConfigurationFromService(service), service.networkConfiguration);
  assert.throws(() => networkConfigurationFromService({}), /no awsvpc network configuration/);
  assert.deepEqual(migrateOverrides(), {
    containerOverrides: [{ name: 'migrate', environment: [{ name: 'Velora__MigrateOnly', value: 'true' }] }],
  });
  assert.deepEqual(migrateOverrides(API_IMAGE), {
    containerOverrides: [{ name: 'migrate', image: API_IMAGE, environment: [{ name: 'Velora__MigrateOnly', value: 'true' }] }],
  });
  assert.throws(() => migrateOverrides('repo/api:latest'), /digest-pinned/);
  assert.deepEqual(exitCodeFromTask({ containers: [{ name: 'migrate', exitCode: 0 }] }), { containerName: 'migrate', exitCode: 0, reason: '' });

  const names = deriveNames({ environment: 'staging' });
  const okMock = fakeEcs({ taskExit: 0 });
  const ok = await runMigration({ run: okMock.run, names, image: API_IMAGE, sleep: async () => {}, log: () => {} });
  assert.equal(ok.status, 'succeeded');
  assert.equal(ok.exitCode, 0);
  assert.equal(ok.logGroup, '/ecs/velora-staging/migrate');
  const runTaskCall = okMock.calls.find((c) => c[1] === 'run-task');
  const overridesArg = JSON.parse(runTaskCall[runTaskCall.indexOf('--overrides') + 1]);
  assert.equal(overridesArg.containerOverrides[0].image, API_IMAGE);

  const failed = await runMigration({ run: fakeEcs({ taskExit: 3 }).run, names, sleep: async () => {}, log: () => {} });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.exitCode, 3);

  const dry = fakeEcs();
  const dryResult = await runMigration({ run: dry.run, names, dryRun: true });
  assert.equal(dryResult.status, 'dry-run');
  assert.equal(dry.calls.filter((c) => c[1] === 'run-task').length, 0);
});

test('ecs-migrate times out and rejects task definitions without a migrate container', async () => {
  const names = deriveNames({ environment: 'staging' });
  const run = (args) => {
    if (args[1] === 'describe-services') {
      return JSON.stringify({ services: [{ networkConfiguration: { awsvpcConfiguration: { subnets: ['subnet-a'], securityGroups: ['sg-app'], assignPublicIp: 'DISABLED' } } }] });
    }
    if (args[1] === 'describe-task-definition') {
      return JSON.stringify({ taskDefinition: { taskDefinitionArn: 'arn:migrate:1', containerDefinitions: [{ name: 'migrate' }] } });
    }
    if (args[1] === 'run-task') {
      return JSON.stringify({ tasks: [{ taskArn: 'arn:task:1' }], failures: [] });
    }
    if (args[1] === 'describe-tasks') {
      return JSON.stringify({ tasks: [{ lastStatus: 'RUNNING', containers: [{ name: 'migrate' }] }] });
    }
    throw new Error(`unexpected: ${args.join(' ')}`);
  };
  let clock = 0;
  const result = await runMigration({ run, names, timeoutSeconds: 20, pollSeconds: 10, sleep: async () => { clock += 10000; }, now: () => clock });
  assert.equal(result.status, 'timeout');
  assert.equal(result.lastStatus, 'RUNNING');

  const badRun = (args) => {
    if (args[1] === 'describe-services') return JSON.stringify({ services: [{ networkConfiguration: { awsvpcConfiguration: { subnets: ['subnet-a'], securityGroups: [], assignPublicIp: 'DISABLED' } } }] });
    return JSON.stringify({ taskDefinition: { taskDefinitionArn: 'arn:migrate:1', containerDefinitions: [{ name: 'api' }] } });
  };
  await assert.rejects(() => runMigration({ run: badRun, names }), /no "migrate" container/);
});
