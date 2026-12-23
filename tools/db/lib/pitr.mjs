// Pure planning/validation helpers for RDS point-in-time restore drills.
// No AWS calls, no credentials, no secrets: the CLI prints a command by default
// and only invokes the AWS CLI when --execute is passed explicitly.

const RDS_IDENTIFIER = /^[a-z][a-z0-9-]{0,62}$/;
const ISO_TIMESTAMP_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const INSTANCE_CLASS = /^db\.[a-z0-9]+\.[a-z0-9]+$/;
const SUBNET_GROUP = /^[A-Za-z0-9][A-Za-z0-9_-]{0,254}$/;
const SECURITY_GROUP = /^sg-[A-Za-z0-9]+$/;
const PROD_TOKEN = /(^|[^a-z])prod([^a-z]|$)/i;

export function validateRdsIdentifier(value, label = 'identifier') {
  if (typeof value !== 'string' || !RDS_IDENTIFIER.test(value) || value.endsWith('-') || value.includes('--')) {
    throw new Error(`${label} must be a valid RDS identifier (lowercase letter, then letters/digits/hyphens, max 63 chars).`);
  }
  return value;
}

export function looksLikeProduction(value) {
  return typeof value === 'string' && PROD_TOKEN.test(value);
}

/**
 * Validates an explicit PITR timestamp with a timezone and returns canonical UTC ISO.
 * Rejects future timestamps (beyond 5 minutes of clock skew) and times older than the
 * configured retention window.
 */
export function parseTargetTime(value, options = {}) {
  const retentionDays = options.retentionDays ?? 14;
  const now = options.now instanceof Date ? options.now : new Date();
  if (typeof value !== 'string' || !ISO_TIMESTAMP_WITH_ZONE.test(value.trim())) {
    throw new Error('--at must be an ISO-8601 timestamp with an explicit timezone, for example 2026-12-23T10:15:00Z.');
  }
  const parsed = Date.parse(value.trim());
  if (Number.isNaN(parsed)) {
    throw new Error(`--at is not a valid timestamp: ${value}`);
  }
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 35) {
    throw new Error('retentionDays must be between 1 and 35.');
  }
  if (parsed > now.getTime() + 5 * 60 * 1000) {
    throw new Error('--at is in the future; choose a time before now.');
  }
  const earliest = now.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  if (parsed < earliest) {
    throw new Error(`--at is older than the ${retentionDays}-day retention window; choose a more recent restorable time.`);
  }
  return new Date(parsed).toISOString();
}

export function buildRdsPitrRestoreArgs(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('restore plan input is required.');
  }
  const source = validateRdsIdentifier(input.sourceIdentifier, 'source identifier');
  const target = validateRdsIdentifier(input.targetIdentifier, 'target identifier');
  if (source === target) {
    throw new Error('target identifier must differ from the source instance; restore to a new scratch instance.');
  }
  if (looksLikeProduction(target)) {
    throw new Error('refusing a target identifier that looks like production; use a scratch name such as velora-pitr-drill.');
  }

  const hasAt = typeof input.restoreToTime === 'string' && input.restoreToTime.trim() !== '';
  if (input.latestRestorable && hasAt) {
    throw new Error('choose either an explicit restoreToTime or latestRestorable, not both.');
  }
  if (!input.latestRestorable && !hasAt) {
    throw new Error('an explicit restoreToTime or latestRestorable=true is required.');
  }
  if (hasAt && !ISO_TIMESTAMP_WITH_ZONE.test(input.restoreToTime.trim())) {
    throw new Error('restoreToTime must be an ISO-8601 timestamp with an explicit timezone.');
  }

  const instanceClass = input.instanceClass ?? 'db.t4g.micro';
  if (typeof instanceClass !== 'string' || !INSTANCE_CLASS.test(instanceClass)) {
    throw new Error('instanceClass must look like db.t4g.micro.');
  }

  const args = [
    'rds',
    'restore-db-instance-to-point-in-time',
    '--source-db-instance-identifier',
    source,
    '--target-db-instance-identifier',
    target,
    '--db-instance-class',
    instanceClass,
    '--no-publicly-accessible',
    '--no-multi-az',
  ];

  if (input.latestRestorable) {
    args.push('--use-latest-restorable-time');
  } else {
    args.push('--restore-to-time', input.restoreToTime.trim());
  }

  if (input.subnetGroup) {
    if (typeof input.subnetGroup !== 'string' || !SUBNET_GROUP.test(input.subnetGroup)) {
      throw new Error('subnetGroup is not a valid RDS DB subnet group name.');
    }
    args.push('--db-subnet-group-name', input.subnetGroup);
  }

  const securityGroups = input.securityGroupIds ?? [];
  if (!Array.isArray(securityGroups)) {
    throw new Error('securityGroupIds must be an array.');
  }
  for (const group of securityGroups) {
    if (typeof group !== 'string' || !SECURITY_GROUP.test(group)) {
      throw new Error(`security group id is not valid: ${group}`);
    }
  }
  if (securityGroups.length > 0) {
    args.push('--vpc-security-group-ids', ...securityGroups);
  }

  return args;
}

export function formatCommand(args, executable = 'aws') {
  const quote = (token) => (/^[A-Za-z0-9_./:@=+,-]+$/.test(token) ? token : `'${String(token).replace(/'/g, "'\\''")}'`);
  return [executable, ...args].map(quote).join(' ');
}
