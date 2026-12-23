#!/usr/bin/env node
// Plan or run an RDS PostgreSQL point-in-time restore into a NEW scratch instance.
//   VELORA_RDS_SOURCE=velora-staging-postgres \
//     node tools/db/restore-pitr.mjs --target velora-pitr-drill --at 2026-12-23T10:15:00Z
//   ... --execute   # actually calls the AWS CLI (requires configured credentials)
//
// Default is a dry-run that prints the exact `aws rds restore-db-instance-to-point-in-time`
// command. Refuses prod-looking target identifiers and never accepts/prints secrets.
// The restored instance is isolated; verify with tools/db/verify.mjs before promoting.
import { spawnSync } from 'node:child_process';
import { buildRdsPitrRestoreArgs, formatCommand, parseTargetTime } from './lib/pitr.mjs';

function parseArguments(argv) {
  const options = {
    source: process.env.VELORA_RDS_SOURCE ?? '',
    target: '',
    at: '',
    latest: false,
    instanceClass: 'db.t4g.micro',
    subnetGroup: process.env.VELORA_RDS_SUBNET_GROUP ?? '',
    securityGroupIds: [],
    retentionDays: Number(process.env.VELORA_PITR_RETENTION_DAYS ?? '14'),
    execute: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[++index];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requires a value.`);
      return value;
    };
    if (arg === '--source') options.source = next();
    else if (arg === '--target') options.target = next();
    else if (arg === '--at') options.at = next();
    else if (arg === '--latest') options.latest = true;
    else if (arg === '--class') options.instanceClass = next();
    else if (arg === '--subnet-group') options.subnetGroup = next();
    else if (arg === '--security-group') options.securityGroupIds.push(next());
    else if (arg === '--retention-days') options.retentionDays = Number(next());
    else if (arg === '--execute') options.execute = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(`restore-pitr: ${error.message}`);
    process.exit(2);
  }

  if (!options.source) {
    console.error('restore-pitr: pass --source <rds-instance-id> or set VELORA_RDS_SOURCE.');
    process.exit(2);
  }
  if (!options.target) {
    console.error('restore-pitr: pass --target <new-scratch-rds-instance-id>.');
    process.exit(2);
  }
  if (!options.at && !options.latest) {
    console.error('restore-pitr: pass --at <ISO-8601-with-timezone> or --latest.');
    process.exit(2);
  }

  let args;
  try {
    const restoreToTime = options.at
      ? parseTargetTime(options.at, { retentionDays: options.retentionDays })
      : undefined;
    args = buildRdsPitrRestoreArgs({
      sourceIdentifier: options.source,
      targetIdentifier: options.target,
      restoreToTime,
      latestRestorable: options.latest,
      instanceClass: options.instanceClass,
      subnetGroup: options.subnetGroup || undefined,
      securityGroupIds: options.securityGroupIds,
    });
  } catch (error) {
    console.error(`restore-pitr: ${error.message}`);
    process.exit(2);
  }

  const command = formatCommand(args);
  if (!options.execute) {
    console.log('restore-pitr: dry-run (pass --execute to call the AWS CLI)');
    console.log(command);
    console.log('restore-pitr: after restore, run tools/db/verify.mjs against the new instance endpoint, then promote deliberately.');
    return;
  }

  console.log(`restore-pitr: ${command}`);
  const result = spawnSync('aws', args, { stdio: 'inherit', windowsHide: true });
  if (result.error) {
    console.error(`restore-pitr: could not run the AWS CLI: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`restore-pitr: AWS CLI exited with ${result.status}.`);
    process.exit(result.status ?? 1);
  }
  console.log('restore-pitr: restore requested. Wait for the instance to become available, then verify before switching traffic.');
}

main();
