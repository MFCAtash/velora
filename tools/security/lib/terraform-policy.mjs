// Cross-cutting static policy checks for the Terraform root module.
//
// Existing guardrails cover data protection, media, seller photos, budget and cloud
// observability individually. This module checks the remaining production-risk invariants
// that span modules: private/encrypted data stores, immutable scanned images, WAF and TLS
// in front of the ALB, private ECS networking with circuit-breaker rollback, a one-off
// (never service) migration task, log retention, autoscaling, secret containers and safe
// prod tfvars defaults. Text-level only; see docs/security/quality-gates.md.

import { hclBlock } from './hcl.mjs';

function fail(failures, message) {
  failures.push(message);
}

function requireBlock(failures, label, text, header) {
  const block = hclBlock(text, header);
  if (!block) {
    fail(failures, `${label}: missing ${header}`);
    return '';
  }
  return block;
}

function requireText(failures, label, text, token, message) {
  if (!text.includes(token)) fail(failures, `${label}: ${message ?? `missing ${token}`}`);
}

function forbidPattern(failures, label, text, pattern, message) {
  if (pattern.test(text)) fail(failures, `${label}: ${message}`);
}

function requirePattern(failures, label, text, pattern, message) {
  if (!pattern.test(text)) fail(failures, `${label}: ${message}`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function publicAccessBlockChecks(failures, label, storage, bucketName) {
  const block = requireBlock(
    failures,
    label,
    storage,
    `resource "aws_s3_bucket_public_access_block" "${bucketName}"`,
  );
  if (!block) return;
  for (const attr of [
    'block_public_acls',
    'block_public_policy',
    'ignore_public_acls',
    'restrict_public_buckets',
  ]) {
    requirePattern(
      failures,
      label,
      block,
      new RegExp(`^\\s*${attr}\\s*=\\s*true\\s*$`, 'm'),
      `bucket ${bucketName} must set ${attr} = true`,
    );
  }
}

function parsedVarDefault(tfvars, name) {
  const match = new RegExp(`^\\s*${name}\\s*=\\s*(.+?)\\s*(?:#.*)?$`, 'm').exec(tfvars);
  return match ? match[1].trim() : null;
}

export function terraformPolicyFailures(files) {
  const failures = [];
  const {
    database = '',
    cache = '',
    storage = '',
    ecr = '',
    compute = '',
    waf = '',
    autoscaling = '',
    migrate = '',
    secrets = '',
    variables = '',
    envExamples = {},
  } = files ?? {};

  // ---- Data stores: private, encrypted, PITR-capable, TLS ----
  const db = requireBlock(failures, 'database.tf', database, 'resource "aws_db_instance" "this"');
  if (db) {
    for (const [attr, value] of [
      ['engine_version', '"17"'],
      ['storage_encrypted', 'true'],
      ['publicly_accessible', 'false'],
      ['manage_master_user_password', 'true'],
      ['backup_retention_period', 'var.db_backup_retention_days'],
      ['deletion_protection', 'var.db_deletion_protection'],
      ['skip_final_snapshot', 'var.db_skip_final_snapshot'],
      ['vpc_security_group_ids', '[aws_security_group.db.id]'],
      ['db_subnet_group_name', 'aws_db_subnet_group.this.name'],
    ]) {
      requirePattern(
        failures,
        'database.tf',
        db,
        new RegExp(`^\\s*${attr}\\s*=\\s*${escapeRegExp(value)}\\s*$`, 'm'),
        `aws_db_instance.this must set ${attr} = ${value}`,
      );
    }
  }
  const dbSubnets = requireBlock(
    failures,
    'database.tf',
    database,
    'resource "aws_db_subnet_group" "this"',
  );
  requirePattern(
    failures,
    'database.tf',
    dbSubnets,
    /^\s*subnet_ids\s*=\s*aws_subnet\.private_data\[\*\]\.id\s*$/m,
    'RDS subnet group must use private_data subnets',
  );
  requireText(failures, 'database.tf', database, 'rds.force_ssl', 'PostgreSQL parameter group must force TLS');

  const redis = requireBlock(failures, 'cache.tf', cache, 'resource "aws_elasticache_replication_group" "this"');
  if (redis) {
    for (const attr of ['at_rest_encryption_enabled', 'transit_encryption_enabled']) {
      requirePattern(
        failures,
        'cache.tf',
        redis,
        new RegExp(`^\\s*${attr}\\s*=\\s*true\\s*$`, 'm'),
        `Redis must set ${attr} = true`,
      );
    }
    requirePattern(
      failures,
      'cache.tf',
      redis,
      /^\s*auth_token\s*=\s*var\.redis_auth_token\s*$/m,
      'Redis must use the sensitive var.redis_auth_token',
    );
  }
  const redisSubnets = requireBlock(failures, 'cache.tf', cache, 'resource "aws_elasticache_subnet_group" "this"');
  requirePattern(
    failures,
    'cache.tf',
    redisSubnets,
    /^\s*subnet_ids\s*=\s*aws_subnet\.private_data\[\*\]\.id\s*$/m,
    'Redis subnet group must use private_data subnets',
  );

  // ---- Object storage: all buckets block public access and encrypt at rest ----
  for (const bucket of ['media', 'media_logs', 'alb_logs', 'seller_photos']) {
    publicAccessBlockChecks(failures, 'storage.tf', storage, bucket);
    const encryption = requireBlock(
      failures,
      'storage.tf',
      storage,
      `resource "aws_s3_bucket_server_side_encryption_configuration" "${bucket}"`,
    );
    if (encryption) {
      requireText(
        failures,
        'storage.tf',
        encryption,
        'apply_server_side_encryption_by_default',
        `bucket ${bucket} must set default server-side encryption`,
      );
    }
  }
  requireText(failures, 'storage.tf', storage, 'aws_s3_bucket_logging', 'buckets must enable access logging');
  const mediaCdn = requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_cloudfront_distribution" "media"',
  );
  if (mediaCdn) {
    requireText(failures, 'storage.tf', mediaCdn, 'redirect-to-https', 'media CDN must redirect viewers to HTTPS');
  }

  // ---- ECR: immutable, scan on push ----
  for (const repo of ['api', 'web']) {
    const block = requireBlock(failures, 'ecr.tf', ecr, `resource "aws_ecr_repository" "${repo}"`);
    if (!block) continue;
    requirePattern(
      failures,
      'ecr.tf',
      block,
      /^\s*image_tag_mutability\s*=\s*"IMMUTABLE"\s*$/m,
      `ECR ${repo} must be IMMUTABLE`,
    );
    requirePattern(
      failures,
      'ecr.tf',
      block,
      /^\s*scan_on_push\s*=\s*true\s*$/m,
      `ECR ${repo} must scan on push`,
    );
  }

  // ---- Edge: TLS listener + HTTP redirect, WAF attached to the ALB ----
  const alb = requireBlock(failures, 'compute.tf', compute, 'resource "aws_lb" "this"');
  if (alb) {
    requirePattern(
      failures,
      'compute.tf',
      alb,
      /^\s*drop_invalid_header_fields\s*=\s*true\s*$/m,
      'ALB must drop invalid header fields',
    );
    requireText(failures, 'compute.tf', alb, 'access_logs', 'ALB must enable access logs');
  }
  const httpListener = requireBlock(failures, 'compute.tf', compute, 'resource "aws_lb_listener" "http"');
  if (httpListener) {
    requireText(failures, 'compute.tf', httpListener, 'HTTP_301', 'HTTP listener must redirect to HTTPS (301) when a certificate is configured');
    requireText(failures, 'compute.tf', httpListener, 'protocol    = "HTTPS"', 'HTTP redirect target must be HTTPS');
  }
  const httpsListener = requireBlock(failures, 'compute.tf', compute, 'resource "aws_lb_listener" "https"');
  if (httpsListener) {
    requireText(
      failures,
      'compute.tf',
      httpsListener,
      'ELBSecurityPolicy-TLS13-1-2-2021-06',
      'HTTPS listener must use the TLS 1.2+ policy',
    );
  }
  const wafAcl = requireBlock(failures, 'waf.tf', waf, 'resource "aws_wafv2_web_acl" "this"');
  if (wafAcl) {
    for (const rule of [
      'AWSManagedRulesCommonRuleSet',
      'AWSManagedRulesKnownBadInputsRuleSet',
      'AWSManagedRulesAmazonIpReputationList',
    ]) {
      requireText(failures, 'waf.tf', wafAcl, rule, `WAF must include managed rule ${rule}`);
    }
  }
  const wafAssociation = requireBlock(failures, 'waf.tf', waf, 'resource "aws_wafv2_web_acl_association" "alb"');
  if (wafAssociation) {
    requireText(failures, 'waf.tf', wafAssociation, 'resource_arn = aws_lb.this.arn', 'WAF must be associated with the ALB');
  }

  // ---- ECS services: private subnets, no public IP, circuit-breaker rollback, lifecycle ----
  for (const service of ['api', 'web']) {
    const block = requireBlock(failures, 'compute.tf', compute, `resource "aws_ecs_service" "${service}"`);
    if (!block) continue;
    requirePattern(
      failures,
      'compute.tf',
      block,
      /^\s*subnets\s*=\s*aws_subnet\.private_app\[\*\]\.id\s*$/m,
      `ECS service ${service} must run in private_app subnets`,
    );
    requirePattern(
      failures,
      'compute.tf',
      block,
      /^\s*assign_public_ip\s*=\s*false\s*$/m,
      `ECS service ${service} must not assign public IPs`,
    );
    requirePattern(
      failures,
      'compute.tf',
      block,
      /deployment_circuit_breaker\s*\{[^}]*enable\s*=\s*true[^}]*rollback\s*=\s*true/s,
      `ECS service ${service} must enable circuit-breaker rollback`,
    );
    requirePattern(
      failures,
      'compute.tf',
      block,
      /ignore_changes\s*=\s*\[desired_count,\s*task_definition\]/,
      `ECS service ${service} must ignore desired_count/task_definition drift`,
    );
  }

  // ---- Logs: retention on every service log group, including the migrate task ----
  for (const [file, label, text, resource] of [
    ['compute.tf', 'compute.tf', compute, 'api'],
    ['compute.tf', 'compute.tf', compute, 'web'],
    ['migrate.tf', 'migrate.tf', migrate, 'migrate'],
    ['network.tf', 'network.tf', files?.network ?? '', 'vpc_flow'],
  ]) {
    if (!text) continue;
    const block = requireBlock(failures, label, text, `resource "aws_cloudwatch_log_group" "${resource}"`);
    if (!block) continue;
    requirePattern(
      failures,
      label,
      block,
      /^\s*retention_in_days\s*=\s*var\.log_retention_days\s*$/m,
      `log group ${resource} must use var.log_retention_days`,
    );
  }

  // ---- Migration task: exists, MigrateOnly, private/EFS, never an ECS service ----
  const migrateTask = requireBlock(failures, 'migrate.tf', migrate, 'resource "aws_ecs_task_definition" "migrate"');
  if (migrateTask) {
    requireText(failures, 'migrate.tf', migrate, 'Velora__MigrateOnly', 'migrate task must set Velora__MigrateOnly');
    requireText(failures, 'migrate.tf', migrate, 'transit_encryption = "ENABLED"', 'migrate task must mount EFS over TLS');
    requireText(failures, 'migrate.tf', migrate, 'secrets     = local.api_container.secrets', 'migrate task must reuse API secrets');
    requireText(failures, 'migrate.tf', migrate, 'image     = var.api_image', 'migrate task must reuse the API image');
  }
  forbidPattern(
    failures,
    'migrate.tf',
    migrate,
    /resource\s+"aws_ecs_service"\s+"migrate"/,
    'migration must be a one-off task, never an ECS service or startup concern',
  );

  // ---- Secrets: containers only (values populated out-of-band) ----
  for (const secret of ['db_url', 'smtp_password', 'redis_url']) {
    const block = requireBlock(failures, 'secrets.tf', secrets, `resource "aws_secretsmanager_secret" "${secret}"`);
    if (!block) continue;
    forbidPattern(
      failures,
      'secrets.tf',
      block,
      /\b(?:secret_string|value)\s*=/,
      `secret ${secret} must not embed a value in Terraform`,
    );
  }

  // ---- Autoscaling targets for both ECS services ----
  for (const service of ['api', 'web']) {
    requireBlock(failures, 'autoscaling.tf', autoscaling, `resource "aws_appautoscaling_target" "${service}"`);
  }

  // ---- Variables / env examples: production-safe defaults ----
  requirePattern(
    failures,
    'variables.tf',
    variables,
    /variable\s+"db_backup_retention_days"[\s\S]*?condition\s*=\s*var\.db_backup_retention_days\s*>=\s*1\s*&&\s*var\.db_backup_retention_days\s*<=\s*35/,
    'db_backup_retention_days must validate the RDS PITR 1-35 day window',
  );
  requirePattern(
    failures,
    'variables.tf',
    variables,
    /variable\s+"redis_auth_token"[\s\S]*?sensitive\s*=\s*true/,
    'redis_auth_token must be marked sensitive',
  );
  requirePattern(
    failures,
    'variables.tf',
    variables,
    /variable\s+"adot_collector_image"[\s\S]*?:latest/,
    'adot_collector_image must reject :latest tags',
  );
  for (const [path, tfvars] of Object.entries(envExamples)) {
    if (!path.endsWith('prod.tfvars.example')) continue;
    const retention = parsedVarDefault(tfvars, 'db_backup_retention_days');
    if (!/^\d+$/.test(retention ?? '') || Number(retention) < 14) {
      fail(failures, `${path}: prod db_backup_retention_days must be >= 14 for PITR`);
    }
    if (parsedVarDefault(tfvars, 'db_deletion_protection') !== 'true') {
      fail(failures, `${path}: prod db_deletion_protection must be true`);
    }
    if (parsedVarDefault(tfvars, 'db_skip_final_snapshot') !== 'false') {
      fail(failures, `${path}: prod db_skip_final_snapshot must be false`);
    }
    if (parsedVarDefault(tfvars, 'db_multi_az') !== 'true') {
      fail(failures, `${path}: prod db_multi_az must be true`);
    }
    if (parsedVarDefault(tfvars, 'require_published_for_public_reads') !== 'true') {
      fail(failures, `${path}: prod require_published_for_public_reads must be true`);
    }
  }

  return failures;
}
