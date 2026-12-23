#!/usr/bin/env node
// Wrapper for self-managed PostgreSQL pgBackRest operations (config template:
// infra/backup/pgbackrest.conf.example). Prints the command by default; pass --execute
// to invoke the pgbackrest binary. Restore requires --yes with --execute.
//
//   node tools/db/pgbackrest.mjs --action info
//   node tools/db/pgbackrest.mjs --action backup --type full
//   node tools/db/pgbackrest.mjs --action restore --target-time 2026-12-23T10:15:00Z --execute --yes
import { spawnSync } from 'node:child_process';
import { buildPgBackRestArgs, formatCommand } from './lib/pgbackrest.mjs';

function parseArguments(argv) {
  const options = {
    configPath: process.env.VELORA_PGBACKREST_CONFIG ?? 'infra/backup/pgbackrest.conf',
    stanza: process.env.VELORA_PGBACKREST_STANZA ?? 'velora',
    action: 'info',
    backupType: 'full',
    targetTime: '',
    targetAction: 'promote',
    execute: false,
    yes: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[++index];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requires a value.`);
      return value;
    };
    if (arg === '--config') options.configPath = next();
    else if (arg === '--stanza') options.stanza = next();
    else if (arg === '--action') options.action = next();
    else if (arg === '--type') options.backupType = next();
    else if (arg === '--target-time') options.targetTime = next();
    else if (arg === '--target-action') options.targetAction = next();
    else if (arg === '--execute') options.execute = true;
    else if (arg === '--yes') options.yes = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(`pgbackrest: ${error.message}`);
    process.exit(2);
  }

  let args;
  try {
    args = buildPgBackRestArgs({
      configPath: options.configPath,
      stanza: options.stanza,
      action: options.action,
      backupType: options.backupType,
      targetTime: options.targetTime || undefined,
      targetAction: options.targetAction,
    });
  } catch (error) {
    console.error(`pgbackrest: ${error.message}`);
    process.exit(2);
  }

  const command = formatCommand(args);
  if (!options.execute) {
    console.log('pgbackrest: dry-run (pass --execute to invoke the pgbackrest binary)');
    console.log(command);
    return;
  }

  if (options.action === 'restore' && !options.yes) {
    console.error('pgbackrest: restore is destructive to the target PGDATA; pass --yes with --execute.');
    process.exit(2);
  }

  console.log(`pgbackrest: ${command}`);
  const result = spawnSync('pgbackrest', args, { stdio: 'inherit', windowsHide: true });
  if (result.error) {
    console.error(`pgbackrest: could not run pgbackrest: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`pgbackrest: pgbackrest exited with ${result.status}.`);
    process.exit(result.status ?? 1);
  }
}

main();
