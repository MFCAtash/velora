// Static guardrails for the Terraform-provisioned Data Protection key ring.
//
// This is intentionally a text-level check (no Terraform CLI, no cloud credentials):
// it catches accidental removal of the EFS/KMS/IAM/ECS wiring and the environment
// injection that StartupConfigurationGuard requires in Production. Runtime mount
// behavior and AWS apply still have to be verified on a real account.

function matchBrace(text, openIndex) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (inLineComment) {
      if (char === '\n') inLineComment = false;
      continue;
    }
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '#') {
      inLineComment = true;
      continue;
    }
    if (char === '/' && next === '/') {
      inLineComment = true;
      index += 1;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex + 1, index);
    }
  }
  return null;
}

function blockAfter(text, needle) {
  const index = text.indexOf(needle);
  if (index === -1) return null;
  const openIndex = text.indexOf('{', index + needle.length);
  if (openIndex === -1) return null;
  return matchBrace(text, openIndex);
}

function allBlocks(text, pattern) {
  const blocks = [];
  const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let match;
  while ((match = regex.exec(text)) !== null) {
    const openIndex = text.indexOf('{', match.index + match[0].length - 1);
    if (openIndex === -1) continue;
    const body = matchBrace(text, openIndex);
    if (body !== null) blocks.push(body);
  }
  return blocks;
}

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || !pattern.test(text)) failures.push(`${label}: ${message}`);
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && pattern.test(text)) failures.push(`${label}: ${message}`);
}

export function dataProtectionFailures(files) {
  const failures = [];
  const {
    dataProtection = '',
    compute = '',
    network = '',
    locals = '',
    variables = '',
    outputs = '',
    envExamples = {},
  } = files;

  // 1. KMS CMK: rotation, deletion window, EFS-only key-policy condition.
  const kmsKey = blockAfter(dataProtection, 'resource "aws_kms_key" "data_protection"');
  if (kmsKey === null) failures.push('data_protection.tf: aws_kms_key.data_protection is missing');
  requirePattern(failures, 'aws_kms_key.data_protection', kmsKey, /\benable_key_rotation\s*=\s*true\b/, 'key rotation must be enabled');
  requirePattern(failures, 'aws_kms_key.data_protection', kmsKey, /\bdeletion_window_in_days\s*=\s*var\.data_protection_kms_deletion_window_days\b/, 'deletion window must use the bounded variable');
  requirePattern(failures, 'aws_kms_key.data_protection', kmsKey, /\bpolicy\s*=\s*data\.aws_iam_policy_document\.data_protection_kms\.json\b/, 'key policy must use the dedicated policy document');
  requirePattern(failures, 'data_protection.tf', dataProtection, /\bkms:ViaService\b[\s\S]*?elasticfilesystem\.\$\{var\.aws_region\}\.amazonaws\.com/, 'KMS policy must restrict EFS usage with kms:ViaService');
  requirePattern(failures, 'data_protection.tf', dataProtection, /\bkms:CallerAccount\b/, 'KMS policy must restrict usage to the current account');

  // 2. Encrypted EFS file system, TLS-only policy, backups.
  const efs = blockAfter(dataProtection, 'resource "aws_efs_file_system" "data_protection"');
  if (efs === null) failures.push('data_protection.tf: aws_efs_file_system.data_protection is missing');
  requirePattern(failures, 'aws_efs_file_system.data_protection', efs, /\bencrypted\s*=\s*true\b/, 'EFS encryption at rest must be enabled');
  requirePattern(failures, 'aws_efs_file_system.data_protection', efs, /\bkms_key_id\s*=\s*aws_kms_key\.data_protection\.arn\b/, 'EFS must use the Data Protection CMK');

  const efsPolicy = blockAfter(dataProtection, 'resource "aws_efs_file_system_policy" "data_protection"');
  if (efsPolicy === null) failures.push('data_protection.tf: aws_efs_file_system_policy.data_protection is missing');
  requirePattern(failures, 'data_protection.tf', dataProtection, /\beffect\s*=\s*"Deny"/, 'EFS policy must include a deny statement');
  requirePattern(failures, 'data_protection.tf', dataProtection, /\bvariable\s*=\s*"aws:SecureTransport"/, 'EFS policy must enforce aws:SecureTransport');
  requirePattern(failures, 'data_protection.tf', dataProtection, /\bactions\s*=\s*\["elasticfilesystem:ClientMount"\]/, 'EFS policy must deny insecure ClientMount');

  const backupPolicy = blockAfter(dataProtection, 'resource "aws_efs_backup_policy" "data_protection"');
  if (backupPolicy === null) failures.push('data_protection.tf: aws_efs_backup_policy.data_protection is missing');
  requirePattern(failures, 'aws_efs_backup_policy.data_protection', backupPolicy, /\bstatus\s*=\s*"ENABLED"/, 'EFS automatic backups must be enabled');

  // 3. Mount targets in private-data subnets with the dedicated EFS SG.
  const mountTargets = blockAfter(dataProtection, 'resource "aws_efs_mount_target" "data_protection"');
  if (mountTargets === null) failures.push('data_protection.tf: aws_efs_mount_target.data_protection is missing');
  requirePattern(failures, 'aws_efs_mount_target.data_protection', mountTargets, /\bcount\s*=\s*var\.az_count\b/, 'mount target must exist per AZ');
  requirePattern(failures, 'aws_efs_mount_target.data_protection', mountTargets, /\bsubnet_id\s*=\s*aws_subnet\.private_data\[count\.index\]\.id\b/, 'mount targets must use private-data subnets');
  requirePattern(failures, 'aws_efs_mount_target.data_protection', mountTargets, /\bsecurity_groups\s*=\s*\[aws_security_group\.efs\.id\]/, 'mount targets must use the dedicated EFS SG');

  // 4. Access point pins the non-root container UID/GID and a private root directory.
  const accessPoint = blockAfter(dataProtection, 'resource "aws_efs_access_point" "data_protection"');
  if (accessPoint === null) failures.push('data_protection.tf: aws_efs_access_point.data_protection is missing');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\buid\s*=\s*local\.dp_container_uid\b/, 'access point uid must use the container UID');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\bgid\s*=\s*local\.dp_container_gid\b/, 'access point gid must use the container GID');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\bpath\s*=\s*"\/dp-keys"/, 'access point root directory must be /dp-keys');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\bpermissions\s*=\s*"0700"/, 'key ring root directory permissions must be 0700');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\bowner_uid\s*=\s*local\.dp_container_uid\b/, 'key ring root owner UID must match the container');
  requirePattern(failures, 'aws_efs_access_point.data_protection', accessPoint, /\bowner_gid\s*=\s*local\.dp_container_gid\b/, 'key ring root owner GID must match the container');
  requirePattern(failures, 'locals.tf', locals, /\bdp_container_uid\s*=\s*1654\b/, 'container UID must be 1654');
  requirePattern(failures, 'locals.tf', locals, /\bdp_container_gid\s*=\s*1654\b/, 'container GID must be 1654');

  // 5. EFS security group allows NFS only from ECS tasks, never from the internet.
  const efsSg = blockAfter(network, 'resource "aws_security_group" "efs"');
  if (efsSg === null) failures.push('network.tf: aws_security_group.efs is missing');
  requirePattern(failures, 'aws_security_group.efs', efsSg, /\bfrom_port\s*=\s*2049\b/, 'must allow NFS port 2049');
  requirePattern(failures, 'aws_security_group.efs', efsSg, /\bto_port\s*=\s*2049\b/, 'must allow NFS port 2049');
  requirePattern(failures, 'aws_security_group.efs', efsSg, /\bprotocol\s*=\s*"tcp"/, 'must use TCP');
  requirePattern(failures, 'aws_security_group.efs', efsSg, /\bsecurity_groups\s*=\s*\[aws_security_group\.app\.id\]/, 'must allow NFS from the ECS task SG only');
  requireAbsent(failures, 'aws_security_group.efs', efsSg, /\bcidr_blocks\b/, 'must not use CIDR-based ingress/egress rules');

  // 6. API task definition mounts the access point over TLS + IAM.
  const apiTask = blockAfter(compute, 'resource "aws_ecs_task_definition" "api"');
  if (apiTask === null) failures.push('compute.tf: aws_ecs_task_definition.api is missing');
  requirePattern(failures, 'aws_ecs_task_definition.api', apiTask, /\bname\s*=\s*"dp-keys"/, 'must define the dp-keys volume');
  requirePattern(failures, 'aws_ecs_task_definition.api', apiTask, /\bfile_system_id\s*=\s*aws_efs_file_system\.data_protection\.id\b/, 'must reference the Data Protection EFS file system');
  requirePattern(failures, 'aws_ecs_task_definition.api', apiTask, /\btransit_encryption\s*=\s*"ENABLED"/, 'must enable EFS transit encryption');
  requirePattern(failures, 'aws_ecs_task_definition.api', apiTask, /\baccess_point_id\s*=\s*aws_efs_access_point\.data_protection\.id\b/, 'must mount through the Data Protection access point');
  requirePattern(failures, 'aws_ecs_task_definition.api', apiTask, /\biam\s*=\s*"ENABLED"/, 'must enable EFS IAM authorization');

  // 7. Container mount + environment injection match the variables.
  const localBlocks = allBlocks(compute, /\blocals\s*\{/);
  const computeLocals = localBlocks.join('\n');
  requirePattern(failures, 'compute.tf locals', computeLocals, /\bname\s*=\s*"DataProtection__KeysPath",\s*value\s*=\s*var\.data_protection_keys_path\b/, 'must inject DataProtection__KeysPath from the variable');
  requirePattern(failures, 'compute.tf locals', computeLocals, /\bname\s*=\s*"DataProtection__ApplicationName",\s*value\s*=\s*var\.data_protection_application_name\b/, 'must inject DataProtection__ApplicationName from the variable');
  requirePattern(failures, 'compute.tf locals', computeLocals, /\bsourceVolume\s*=\s*"dp-keys"/, 'api container must mount the dp-keys volume');
  requirePattern(failures, 'compute.tf locals', computeLocals, /\bcontainerPath\s*=\s*var\.data_protection_keys_path\b/, 'container mount path must equal DataProtection__KeysPath');
  requirePattern(failures, 'compute.tf locals', computeLocals, /\breadOnly\s*=\s*false\b/, 'api container must be able to write key ring files');

  // 8. Task role can only mount/write the key ring (no wildcard AWS access).
  const taskPolicy = blockAfter(compute, 'data "aws_iam_policy_document" "task_data_protection"');
  if (taskPolicy === null) failures.push('compute.tf: aws_iam_policy_document.task_data_protection is missing');
  requirePattern(failures, 'task_data_protection', taskPolicy, /"elasticfilesystem:ClientMount"/, 'task role must allow EFS ClientMount');
  requirePattern(failures, 'task_data_protection', taskPolicy, /"elasticfilesystem:ClientWrite"/, 'task role must allow EFS ClientWrite');
  requirePattern(failures, 'task_data_protection', taskPolicy, /\baws_efs_file_system\.data_protection\.arn\b/, 'task role must scope the file system ARN');
  requirePattern(failures, 'task_data_protection', taskPolicy, /\baws_efs_access_point\.data_protection\.arn\b/, 'task role must scope the access point ARN');
  requireAbsent(failures, 'task_data_protection', taskPolicy, /"\*"|elasticfilesystem:\*/, 'task role policy must not use wildcard actions/resources');
  requireAbsent(failures, 'task_data_protection', taskPolicy, /"secretsmanager:|"s3:|"kms:/, 'task role policy must not grant unrelated AWS services');

  const apiService = blockAfter(compute, 'resource "aws_ecs_service" "api"');
  requirePattern(failures, 'aws_ecs_service.api', apiService, /aws_iam_role_policy\.task_data_protection/, 'api service must wait for the task EFS policy');
  requirePattern(failures, 'aws_ecs_service.api', apiService, /aws_efs_mount_target\.data_protection/, 'api service must wait for EFS mount targets');
  requirePattern(failures, 'aws_ecs_service.api', apiService, /aws_efs_file_system_policy\.data_protection/, 'api service must wait for the EFS TLS policy');

  // 9. Variables constrain non-empty application name, absolute path and KMS window.
  const appNameVar = blockAfter(variables, 'variable "data_protection_application_name"');
  if (appNameVar === null) failures.push('variables.tf: data_protection_application_name is missing');
  requirePattern(failures, 'data_protection_application_name', appNameVar, /\bvalidation\s*\{/, 'must validate the application name');
  requirePattern(failures, 'data_protection_application_name', appNameVar, /\bdefault\s*=\s*"Velora"/, 'default application name must be non-empty and stable');
  const keysPathVar = blockAfter(variables, 'variable "data_protection_keys_path"');
  if (keysPathVar === null) failures.push('variables.tf: data_protection_keys_path is missing');
  requirePattern(failures, 'data_protection_keys_path', keysPathVar, /\bvalidation\s*\{/, 'must validate the keys path');
  requirePattern(failures, 'data_protection_keys_path', keysPathVar, /\^\/\[A-Za-z0-9\._\/-\]\+\$/, 'must require an absolute Linux path');
  requirePattern(failures, 'data_protection_keys_path', keysPathVar, /\bdefault\s*=\s*"\/var\/velora\/dp-keys"/, 'default keys path must be /var/velora/dp-keys');
  const kmsWindowVar = blockAfter(variables, 'variable "data_protection_kms_deletion_window_days"');
  if (kmsWindowVar === null) failures.push('variables.tf: data_protection_kms_deletion_window_days is missing');
  requirePattern(failures, 'data_protection_kms_deletion_window_days', kmsWindowVar, /\bvalidation\s*\{/, 'must bound the KMS deletion window');

  // 10. Outputs expose the key ring identifiers and config.
  for (const output of [
    'data_protection_key_ring_efs_id',
    'data_protection_key_ring_access_point_arn',
    'data_protection_kms_key_arn',
    'data_protection_keys_path',
    'data_protection_application_name',
  ]) {
    requirePattern(failures, 'outputs.tf', outputs, new RegExp(`\\boutput\\s+"${output}"\\s*\\{`), `${output} output is missing`);
  }

  // 11. Every tfvars example documents the non-secret key ring settings.
  for (const [name, text] of Object.entries(envExamples)) {
    requirePattern(failures, name, text, /\bdata_protection_application_name\s*=\s*"Velora"/, 'must set a non-empty data_protection_application_name');
    requirePattern(failures, name, text, /\bdata_protection_keys_path\s*=\s*"\/var\/velora\/dp-keys"/, 'must set an absolute data_protection_keys_path');
  }

  return failures;
}
