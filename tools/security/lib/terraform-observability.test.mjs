import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { terraformObservabilityFailures } from './terraform-observability.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tfDir = join(repoRoot, 'infra', 'terraform');
const read = (relative) => readFileSync(join(tfDir, relative), 'utf8');
const envDir = join(tfDir, 'envs');

function actualFiles() {
  return {
    observability: read('observability.tf'),
    compute: read('compute.tf'),
    alarms: read('alarms.tf'),
    variables: read('variables.tf'),
    outputs: read('outputs.tf'),
    envExamples: Object.fromEntries(
      readdirSync(envDir)
        .filter((name) => name.endsWith('.tfvars.example'))
        .map((name) => [name, readFileSync(join(envDir, name), 'utf8')]),
    ),
    alertRules: readFileSync(join(repoRoot, 'infra', 'observability', 'alert-rules.yaml'), 'utf8'),
    observabilityDoc: readFileSync(join(repoRoot, 'docs', 'operations', 'observability.md'), 'utf8'),
    infraReadme: readFileSync(join(repoRoot, 'infra', 'README.md'), 'utf8'),
  };
}

test('Terraform cloud observability wiring passes static checks', () => {
  assert.deepEqual(terraformObservabilityFailures(actualFiles()), []);
});

test('rejects default-enabled cloud observability and missing conditional resources', () => {
  const files = actualFiles();
  files.variables = files.variables.replace(
    /(variable "enable_cloud_observability"[\s\S]*?default\s*=\s*)false/,
    '$1true',
  );
  files.observability = files.observability
    .replace('  count = var.enable_cloud_observability ? 1 : 0\n\n  alias = "${local.name}-prometheus"', '  alias = "${local.name}-prometheus"');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /default must be false/);
  assert.match(failures, /workspace must be conditional on enable_cloud_observability/);
});

test('rejects wildcard SNS/IAM policies and committed webhook URLs or tokens', () => {
  const files = actualFiles();
  files.observability = files.observability
    .replace('identifiers = ["aps.amazonaws.com"]', 'identifiers = ["*"]')
    .replace('actions   = ["sns:Publish"]', 'actions   = ["sns:*"]')
    .replace('actions   = ["aps:RemoteWrite"]', 'actions   = ["aps:*"]')
    .replace(
      'resources = [aws_prometheus_workspace.this[0].arn]\n  }\n}\n\nresource "aws_iam_role_policy"',
      'resources = ["*"]\n  }\n}\n\nresource "aws_iam_role_policy"',
    )
    .replace('send_resolved: true', 'send_resolved: true\n              webhook_url: "https://hooks.example.com/secret"\n              token: hardcoded');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /SNS policy must not use a wildcard principal/);
  assert.match(failures, /SNS policy must not use wildcard actions/);
  assert.match(failures, /remote-write policy must not use wildcard actions/);
  assert.match(failures, /remote-write policy must not target a wildcard resource/);
  assert.match(failures, /no external webhook URL may be committed/);
  assert.match(failures, /no credential\/token may be committed/);
});

test('rejects missing SNS receiver, inhibition, rule file and outputs', () => {
  const files = actualFiles();
  files.observability = files.observability
    .replace(/\bsns_configs:/, 'webhook_configs:')
    .replace(/\binhibit_rules:/, 'inhibit_unused:')
    .replace('file("${path.module}/../observability/alert-rules.yaml")', 'file("${path.module}/../observability/missing.yaml")');
  files.outputs = files.outputs.replace(/output "prometheus_workspace_id"[\s\S]*?\n}\n/, '');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /receiver must use the AMP sns_configs receiver/);
  assert.match(failures, /inhibit_rules must mirror the local Alertmanager/);
  assert.match(failures, /rule namespace must load infra\/observability\/alert-rules\.yaml via file\(\)/);
  assert.match(failures, /block output "prometheus_workspace_id" is missing/);
});

test('rejects tfvars examples that omit or invert the opt-in flag', () => {
  const files = actualFiles();
  files.envExamples['dev.tfvars.example'] = files.envExamples['dev.tfvars.example'].replace('enable_cloud_observability = false', 'enable_cloud_observability = true');
  files.envExamples['prod.tfvars.example'] = files.envExamples['prod.tfvars.example'].replace(/enable_cloud_observability = true\n/, '');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /dev example must keep cloud observability disabled/);
  assert.match(failures, /prod\.tfvars\.example: must set a boolean enable_cloud_observability/);
});

test('rejects unpinned ADOT image, missing sidecar wiring or embedded credentials', () => {
  const files = actualFiles();
  files.variables = files.variables.replace(
    'public.ecr.aws/aws-observability/aws-otel-collector:v0.40.0',
    'public.ecr.aws/aws-observability/aws-otel-collector:latest',
  );
  files.compute = files.compute
    .replace(
      'name      = "adot-collector"\n    image     = var.adot_collector_image\n    essential = false',
      'name      = "adot-collector"\n    image     = var.adot_collector_image\n    essential = true',
    )
    .replace('authenticator: sigv4auth', 'authenticator: none')
    .replace(
      '{ name = "AOT_CONFIG_CONTENT", value = local.adot_collector_config },',
      '{ name = "AOT_CONFIG_CONTENT", value = "token=secret" },',
    )
    .replace(
      'var.enable_cloud_observability ? [local.adot_collector_container] : [],',
      '[local.adot_collector_container],',
    );
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /default image must not use :latest/);
  assert.match(failures, /prometheusremotewrite exporter must use sigv4auth/);
  assert.match(failures, /ADOT config must not contain credentials/);
  assert.match(failures, /ADOT sidecar container must be named adot-collector and non-essential/);
  assert.match(failures, /API task definition must include the ADOT sidecar only when enable_cloud_observability is true/);
});

test('rejects missing dashboard widgets, SNS delivery alarms or sidecar outputs', () => {
  const files = actualFiles();
  files.observability = files.observability
    .replace('["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier"', '["AWS/RDS", "WrongMetric", "DBInstanceIdentifier"')
    .replace(/resource "aws_cloudwatch_log_group" "adot_collector" \{\n  count = var\.enable_cloud_observability \? 1 : 0/, 'resource "aws_cloudwatch_log_group" "adot_collector" {');
  files.alarms = files.alarms.replace(
    'alarm_description   = "SNS Prometheus alerts topic reported failed notification deliveries in the last 5 minutes."\n  comparison_operator = "GreaterThanOrEqualToThreshold"\n  evaluation_periods  = 1\n  metric_name         = "NumberOfNotificationsFailed"',
    'alarm_description   = "SNS Prometheus alerts topic reported failed notification deliveries in the last 5 minutes."\n  comparison_operator = "GreaterThanOrEqualToThreshold"\n  evaluation_periods  = 1\n  metric_name         = "WrongMetric"',
  );
  files.outputs = files.outputs.replace(/output "cloudwatch_operations_dashboard_name"[\s\S]*?\n}\n/, '');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /dashboard must chart RDS CPUUtilization/);
  assert.match(failures, /ADOT collector log group must be conditional on enable_cloud_observability/);
  assert.match(failures, /sns_prometheus_alerts_delivery_failed: NumberOfNotificationsFailed|metric must be NumberOfNotificationsFailed/);
  assert.match(failures, /block output "cloudwatch_operations_dashboard_name" is missing/);
});

test('rejects default-enabled or unsafe Managed Grafana wiring', () => {
  const files = actualFiles();
  files.variables = files.variables.replace(
    /(variable "enable_cloud_grafana"[\s\S]*?default\s*=\s*)false/,
    '$1true',
  );
  files.observability = files.observability
    .replace('"aps:QueryMetrics",', '"aps:*",')
    .replace('data_sources             = ["PROMETHEUS"]', 'data_sources             = ["CLOUDWATCH"]')
    .replace('authentication_providers = ["AWS_SSO"]', 'authentication_providers = ["SAML"]');
  files.envExamples['prod.tfvars.example'] = files.envExamples['prod.tfvars.example'].replace(
    'enable_cloud_grafana = false',
    'enable_cloud_grafana = true',
  );
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /default must be false \(Managed Grafana requires Identity Center/);
  assert.match(failures, /Grafana policy must not use wildcard aps actions/);
  assert.match(failures, /authentication_providers must be AWS_SSO/);
  assert.match(failures, /workspace data source must be PROMETHEUS \(AMP\)/);
  assert.match(failures, /tfvars examples must keep Managed Grafana disabled/);
});

test('rejects missing ECS/ALB alarms or alarms not wired to the alerts topic', () => {
  const files = actualFiles();
  files.alarms = files.alarms
    .replace(/\nresource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high"[\s\S]*?\n}\n/, '\n')
    .replace(
      '  metric_name         = "TargetResponseTime"\n  namespace           = "AWS/ApplicationELB"',
      '  metric_name         = "WrongMetric"\n  namespace           = "AWS/ApplicationELB"',
    )
    .replace('  extended_statistic  = "p95"', '  extended_statistic  = "p99"')
    .replaceAll('alarm_actions       = [aws_sns_topic.alerts.arn]', 'alarm_actions       = []');
  const failures = terraformObservabilityFailures(files).join('\n');
  assert.match(failures, /block resource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high" is missing/);
  assert.match(failures, /metric_name must be TargetResponseTime/);
  assert.match(failures, /extended_statistic must be p95/);
  assert.match(failures, /alarm_actions must target aws_sns_topic\.alerts/);
});
