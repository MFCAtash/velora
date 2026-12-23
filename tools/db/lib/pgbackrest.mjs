// Pure command builders for self-managed PostgreSQL pgBackRest backups/restores.
// RDS uses automated backups/PITR (tools/db/restore-pitr.mjs); this path is for a
// self-managed host using infra/backup/pgbackrest.conf.example. No credentials here.

const STANZA = /^[a-z][a-z0-9_-]{0,63}$/;
const ACTIONS = new Set(['backup', 'restore', 'info', 'check', 'stanza-create']);
const BACKUP_TYPES = new Set(['full', 'incr', 'diff']);
const TARGET_ACTIONS = new Set(['pause', 'promote', 'shutdown']);
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

export function validateStanza(value) {
  if (typeof value !== 'string' || !STANZA.test(value)) {
    throw new Error('stanza must start with a lowercase letter and use only letters, digits, "_" or "-" (max 64 chars).');
  }
  return value;
}

export function buildPgBackRestArgs(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('pgBackRest command input is required.');
  }
  if (typeof input.configPath !== 'string' || input.configPath.trim() === '') {
    throw new Error('configPath is required (for example infra/backup/pgbackrest.conf).');
  }
  const stanza = validateStanza(input.stanza);
  const action = input.action ?? 'info';
  if (!ACTIONS.has(action)) {
    throw new Error(`action must be one of: ${[...ACTIONS].join(', ')}.`);
  }

  const args = ['--config', input.configPath, `--stanza=${stanza}`, action];

  if (action === 'backup') {
    const type = input.backupType ?? 'full';
    if (!BACKUP_TYPES.has(type)) {
      throw new Error('backupType must be full, incr or diff.');
    }
    args.push(`--type=${type}`);
  }

  if (action === 'restore') {
    if (input.targetTime) {
      if (typeof input.targetTime !== 'string' || !ISO_WITH_ZONE.test(input.targetTime.trim())) {
        throw new Error('targetTime must be an ISO-8601 timestamp with an explicit timezone.');
      }
      const targetAction = input.targetAction ?? 'promote';
      if (!TARGET_ACTIONS.has(targetAction)) {
        throw new Error('targetAction must be pause, promote or shutdown.');
      }
      args.push('--type=time', `--target=${input.targetTime.trim()}`, `--target-action=${targetAction}`);
    }
  }

  return args;
}

export function formatCommand(args, executable = 'pgbackrest') {
  const quote = (token) => (/^[A-Za-z0-9_./:@=+,-]+$/.test(token) ? token : `'${String(token).replace(/'/g, "'\\''")}'`);
  return [executable, ...args].map(quote).join(' ');
}
