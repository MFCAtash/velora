import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildRdsPitrRestoreArgs,
  formatCommand,
  parseTargetTime,
  validateRdsIdentifier,
} from './pitr.mjs';
import { buildPgBackRestArgs, formatCommand as formatPgBackRest, validateStanza } from './pgbackrest.mjs';

const NOW = new Date('2026-12-23T12:00:00Z');

test('RDS PITR plan builds a restore command to a new scratch instance', () => {
  const args = buildRdsPitrRestoreArgs({
    sourceIdentifier: 'velora-staging-postgres',
    targetIdentifier: 'velora-pitr-drill',
    restoreToTime: '2026-12-23T10:15:00.000Z',
    instanceClass: 'db.t4g.micro',
    subnetGroup: 'velora-staging-postgres',
    securityGroupIds: ['sg-0123abcd'],
  });

  assert.deepEqual(args.slice(0, 4), ['rds', 'restore-db-instance-to-point-in-time', '--source-db-instance-identifier', 'velora-staging-postgres']);
  assert.ok(args.includes('--restore-to-time'));
  assert.ok(args.includes('2026-12-23T10:15:00.000Z'));
  assert.ok(args.includes('--no-publicly-accessible'));
  assert.ok(args.includes('--db-subnet-group-name'));
  assert.ok(args.includes('--vpc-security-group-ids'));
  assert.match(formatCommand(args), /^aws rds restore-db-instance-to-point-in-time /);
});

test('RDS PITR supports latest restorable and rejects conflicting time inputs', () => {
  const latest = buildRdsPitrRestoreArgs({
    sourceIdentifier: 'velora-staging-postgres',
    targetIdentifier: 'velora-pitr-drill',
    latestRestorable: true,
  });
  assert.ok(latest.includes('--use-latest-restorable-time'));
  assert.ok(!latest.includes('--restore-to-time'));

  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-staging-postgres',
      targetIdentifier: 'velora-pitr-drill',
      latestRestorable: true,
      restoreToTime: '2026-12-23T10:15:00Z',
    }),
    /not both/);
  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-staging-postgres',
      targetIdentifier: 'velora-pitr-drill',
    }),
    /explicit restoreToTime or latestRestorable/);
  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-staging-postgres',
      targetIdentifier: 'velora-pitr-drill',
      restoreToTime: '2026-12-23 10:15:00',
    }),
    /explicit timezone/);
});

test('RDS PITR refuses prod-looking targets and invalid identifiers', () => {
  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-prod-postgres',
      targetIdentifier: 'velora-prod-restore',
      latestRestorable: true,
    }),
    /looks like production/);
  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-staging-postgres',
      targetIdentifier: 'velora-staging-postgres',
      latestRestorable: true,
    }),
    /must differ/);
  assert.throws(() => validateRdsIdentifier('1bad', 'target'), /valid RDS identifier/);
  assert.throws(
    () => buildRdsPitrRestoreArgs({
      sourceIdentifier: 'velora-staging-postgres',
      targetIdentifier: 'velora-pitr-drill',
      latestRestorable: true,
      securityGroupIds: ['not-a-sg'],
    }),
    /security group/);
});

test('target time validation enforces timezone, future and retention windows', () => {
  assert.equal(parseTargetTime('2026-12-23T10:15:00+00:00', { now: NOW, retentionDays: 14 }), '2026-12-23T10:15:00.000Z');
  assert.throws(() => parseTargetTime('2026-12-23 10:15:00', { now: NOW }), /explicit timezone/);
  assert.throws(() => parseTargetTime('2026-12-24T10:15:00Z', { now: NOW }), /future/);
  assert.throws(() => parseTargetTime('2026-11-01T10:15:00Z', { now: NOW, retentionDays: 14 }), /retention window/);
  assert.throws(() => parseTargetTime('2026-12-23T10:15:00Z', { now: NOW, retentionDays: 40 }), /between 1 and 35/);
});

test('pgBackRest command builder covers backup, restore and validation', () => {
  assert.deepEqual(
    buildPgBackRestArgs({ configPath: '/etc/velora/pgbackrest.conf', stanza: 'velora', action: 'backup', backupType: 'incr' }),
    ['--config', '/etc/velora/pgbackrest.conf', '--stanza=velora', 'backup', '--type=incr']);

  const restore = buildPgBackRestArgs({
    configPath: '/etc/velora/pgbackrest.conf',
    stanza: 'velora',
    action: 'restore',
    targetTime: '2026-12-23T10:15:00Z',
  });
  assert.deepEqual(restore.slice(-3), ['--type=time', '--target=2026-12-23T10:15:00Z', '--target-action=promote']);
  assert.match(formatPgBackRest(restore), /^pgbackrest --config/);

  assert.throws(() => validateStanza('BAD'), /stanza/);
  assert.throws(() => buildPgBackRestArgs({ configPath: '', stanza: 'velora', action: 'info' }), /configPath/);
  assert.throws(() => buildPgBackRestArgs({ configPath: 'x', stanza: 'velora', action: 'drop' }), /action must be one of/);
  assert.throws(() => buildPgBackRestArgs({ configPath: 'x', stanza: 'velora', action: 'backup', backupType: 'weekly' }), /backupType/);
  assert.throws(() => buildPgBackRestArgs({ configPath: 'x', stanza: 'velora', action: 'restore', targetTime: '2026-12-23' }), /explicit timezone/);
});
