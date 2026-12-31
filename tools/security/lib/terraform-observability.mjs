// Static guardrails for the cloud observability Terraform wiring.
//
// Text-level checks (no Terraform CLI, no AWS credentials). Asserts the AMP workspace,
// alert manager definition (SNS receiver, page/ticket routing, inhibition), committed
// alert-rules rule namespace, SNS topic policy scoped to aps.amazonaws.com + workspace
// ARN, scoped aps:RemoteWrite IAM policy, outputs, tfvars examples and the new ECS/ALB
// CloudWatch alarms. Apply and runtime ingestion/delivery remain unverified.
import { hclBlock } from './hcl.mjs';

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || text === undefined || !pattern.test(text)) {
    failures.push(`${label}: ${message}`);
  }
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && text !== undefined && pattern.test(text)) {
    failures.push(`${label}: ${message}`);
  }
}

function requireBlock(failures, label, text, header, messages = {}) {
  const block = hclBlock(text, header);
  if (block === null) {
    failures.push(`${label}: block ${header} is missing`);
    return null;
  }
  for (const [pattern, message] of messages.patterns ?? []) {
    requirePattern(failures, label, block, pattern, `${header}: ${message}`);
  }
  for (const [pattern, message] of messages.absent ?? []) {
    requireAbsent(failures, label, block, pattern, `${header}: ${message}`);
  }
  return block;
}

const CONDITIONAL = /\bcount\s*=\s*var\.enable_cloud_observability\s*\?\s*1\s*:\s*0/;

export function terraformObservabilityFailures(files) {
  const failures = [];
  const {
    observability = '',
    compute = '',
    alarms = '',
    variables = '',
    outputs = '',
    envExamples = {},
    alertRules = '',
    observabilityDoc = '',
    infraReadme = '',
  } = files;

  // 1. Opt-in variable: disabled by default and validated as bool.
  const variable = requireBlock(failures, 'variables.tf', variables, 'variable "enable_cloud_observability"', {
    patterns: [
      [/\btype\s*=\s*bool\b/, 'variable must be a bool'],
      [/\bdefault\s*=\s*false\b/, 'default must be false (cloud observability is opt-in)'],
      [/Prometheus|AMP/, 'description must mention Prometheus/AMP'],
    ],
  });
  if (variable !== null) {
    requirePattern(failures, 'variables.tf', variable, /\bdescription\s*=/, 'description is missing');
  }

  const adotImage = requireBlock(failures, 'variables.tf', variables, 'variable "adot_collector_image"', {
    patterns: [
      [/\btype\s*=\s*string\b/, 'ADOT collector image variable must be a string'],
      [/public\.ecr\.aws\/aws-observability\/aws-otel-collector:v\d/, 'default must pin an explicit ADOT collector version'],
      [/!endswith\(var\.adot_collector_image,\s*":latest"\)/, 'validation must reject :latest'],
      [/\bvalidation\s*\{/, 'validation block is missing'],
    ],
    absent: [[/default\s*=\s*"[^"]*:latest"/, 'default image must not use :latest']],
  });
  if (adotImage !== null) {
    requireAbsent(failures, 'variables.tf', adotImage, /default\s*=\s*"[^"]*:latest"/, 'default image must not be :latest');
  }

  requireBlock(failures, 'variables.tf', variables, 'variable "enable_cloud_grafana"', {
    patterns: [
      [/\btype\s*=\s*bool\b/, 'Grafana opt-in variable must be a bool'],
      [/\bdefault\s*=\s*false\b/, 'default must be false (Managed Grafana requires Identity Center and adds per-user cost)'],
      [/Identity Center|IAM Identity Center/, 'description must mention the IAM Identity Center prerequisite'],
    ],
  });

  // 2. AMP workspace + rule namespace load the committed alert rules.
  const workspace = requireBlock(
    failures,
    'observability.tf',
    observability,
    'resource "aws_prometheus_workspace" "this"',
    {
      patterns: [
        [CONDITIONAL, 'workspace must be conditional on enable_cloud_observability'],
        [/\balias\s*=\s*"\$\{local\.name\}-prometheus"/, 'workspace alias must be scoped to local.name'],
        [/\bPurpose\s*=\s*"velora-slo-metrics"/, 'workspace tags must include the SLO metrics purpose'],
      ],
      absent: [[/kms_key_arn\s*=\s*"\*"/, 'workspace must not use a wildcard KMS key']],
    },
  );
  if (workspace !== null) {
    requireAbsent(failures, 'observability.tf', workspace, /\bpublic/, 'workspace must not be public');
  }

  const ruleNamespace = requireBlock(
    failures,
    'observability.tf',
    observability,
    'resource "aws_prometheus_rule_group_namespace" "this"',
    {
      patterns: [
        [CONDITIONAL, 'rule group namespace must be conditional on enable_cloud_observability'],
        [/\bname\s*=\s*"\$\{local\.name\}-velora-slo"/, 'rule namespace name must be scoped to local.name'],
        [/\bworkspace_id\s*=\s*aws_prometheus_workspace\.this\[0\]\.id/, 'rule namespace must target the AMP workspace'],
        [
          /\bdata\s*=\s*file\("\$\{path\.module\}\/\.\.\/observability\/alert-rules\.yaml"\)/,
          'rule namespace must load infra/observability/alert-rules.yaml via file()',
        ],
      ],
    },
  );
  if (ruleNamespace !== null) {
    requirePattern(
      failures,
      'infra/observability/alert-rules.yaml',
      alertRules,
      /^groups:/m,
      'committed alert rules must contain groups for the AMP rule namespace',
    );
    requirePattern(
      failures,
      'infra/observability/alert-rules.yaml',
      alertRules,
      /alert:\s*VeloraApiFastBurnRate/,
      'committed alert rules must include VeloraApiFastBurnRate',
    );
    requirePattern(
      failures,
      'infra/observability/alert-rules.yaml',
      alertRules,
      /alert:\s*VeloraOutboxBacklogOld/,
      'committed alert rules must include VeloraOutboxBacklogOld',
    );
  }

  // 3. AMP Alertmanager definition: SNS receiver, page/ticket routing and inhibition.
  const alertmanager = requireBlock(
    failures,
    'observability.tf',
    observability,
    'resource "aws_prometheus_alert_manager_definition" "this"',
    {
      patterns: [
        [CONDITIONAL, 'alert manager definition must be conditional on enable_cloud_observability'],
        [/\bworkspace_id\s*=\s*aws_prometheus_workspace\.this\[0\]\.id/, 'alert manager must target the AMP workspace'],
        [/alertmanager_config:\s*\|/, 'definition must wrap alertmanager_config'],
        [/\bsns_configs:/, 'receiver must use the AMP sns_configs receiver'],
        [
          /topic_arn:\s*\$\{aws_sns_topic\.prometheus_alerts\[0\]\.arn\}/,
          'SNS receiver must target aws_sns_topic.prometheus_alerts',
        ],
        [/\bsigv4:/, 'SNS receiver must use SigV4 authentication'],
        [/region:\s*\$\{var\.aws_region\}/, 'SigV4 region must use var.aws_region'],
        [/\bsend_resolved:\s*true/, 'receiver must send resolved notifications'],
        [/severity="page"/, 'page route matcher is missing'],
        [/severity="ticket"/, 'ticket route matcher is missing'],
        [/repeat_interval:\s*1h/, 'page repeat interval must be 1h'],
        [/repeat_interval:\s*12h/, 'ticket repeat interval must be 12h'],
        [/\binhibit_rules:/, 'inhibit_rules must mirror the local Alertmanager'],
        [/alertname\s*=\s*"VeloraReadinessUnhealthy"/, 'readiness inhibition source is missing'],
        [/alertname\s*=\s*"VeloraTelemetryPipelineDown"/, 'telemetry inhibition source is missing'],
      ],
      absent: [
        [/https?:\/\//, 'no external webhook URL may be committed in the alert manager definition'],
        [/\bBearer\s+[A-Za-z0-9._-]+|\btoken:\s*\S+/i, 'no credential/token may be committed in the alert manager definition'],
      ],
    },
  );
  if (alertmanager !== null) {
    requirePattern(
      failures,
      'observability.tf',
      alertmanager,
      /name:\s*velora-sns/,
      'SNS receiver must be named velora-sns',
    );
  }

  // 4. Dedicated AMP SNS topic + least-privilege policy scoped to aps + workspace ARN.
  const topic = requireBlock(failures, 'observability.tf', observability, 'resource "aws_sns_topic" "prometheus_alerts"', {
    patterns: [
      [CONDITIONAL, 'prometheus alerts topic must be conditional on enable_cloud_observability'],
      [/\bname\s*=\s*"\$\{local\.name\}-prometheus-alerts"/, 'topic name must be scoped to local.name'],
    ],
  });
  if (topic !== null) {
    requireAbsent(failures, 'observability.tf', topic, /\bkms_master_key_id\s*=\s*"alias\/aws\/sns"/, 'topic must not rely on an unmanaged KMS alias');
  }

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_sns_topic_subscription" "prometheus_email"', {
    patterns: [
      [
        /\bcount\s*=\s*var\.enable_cloud_observability\s*&&\s*var\.alarm_email\s*!=\s*""\s*\?\s*1\s*:\s*0/,
        'email subscription must require enable_cloud_observability and a non-empty alarm_email',
      ],
      [/\btopic_arn\s*=\s*aws_sns_topic\.prometheus_alerts\[0\]\.arn/, 'subscription must target the AMP alerts topic'],
      [/\bprotocol\s*=\s*"email"/, 'subscription protocol must be email'],
      [/\bendpoint\s*=\s*var\.alarm_email/, 'subscription endpoint must use var.alarm_email'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'data "aws_iam_policy_document" "prometheus_alerts"', {
    patterns: [
      [CONDITIONAL, 'SNS policy document must be conditional on enable_cloud_observability'],
      [/identifiers\s*=\s*\["aps\.amazonaws\.com"\]/, 'principal must be aps.amazonaws.com'],
      [/\bactions\s*=\s*\["sns:Publish"\]/, 'actions must be sns:Publish only'],
      [/\bresources\s*=\s*\[aws_sns_topic\.prometheus_alerts\[0\]\.arn\]/, 'resource must be the AMP alerts topic'],
      [/\bvariable\s*=\s*"aws:SourceAccount"/, 'SourceAccount condition is missing'],
      [/\bvalues\s*=\s*\[data\.aws_caller_identity\.current\.account_id\]/, 'SourceAccount must be the current account'],
      [/\bvariable\s*=\s*"aws:SourceArn"/, 'SourceArn condition is missing'],
      [/\bvalues\s*=\s*\[aws_prometheus_workspace\.this\[0\]\.arn\]/, 'SourceArn must be the AMP workspace ARN'],
    ],
    absent: [
      [/"sns:\*"/, 'SNS policy must not use wildcard actions'],
      [/identifiers\s*=\s*\["\*"\]/, 'SNS policy must not use a wildcard principal'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_sns_topic_policy" "prometheus_alerts"', {
    patterns: [
      [CONDITIONAL, 'SNS topic policy must be conditional on enable_cloud_observability'],
      [/\barn\s*=\s*aws_sns_topic\.prometheus_alerts\[0\]\.arn/, 'topic policy must target aws_sns_topic.prometheus_alerts'],
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.prometheus_alerts\[0\]\.json/, 'topic policy must use the prometheus_alerts document'],
    ],
  });

  // 5. Scoped remote-write IAM policy on the API task role.
  requireBlock(failures, 'observability.tf', observability, 'data "aws_iam_policy_document" "task_amp_remote_write"', {
    patterns: [
      [CONDITIONAL, 'remote-write policy document must be conditional on enable_cloud_observability'],
      [/\bactions\s*=\s*\["aps:RemoteWrite"\]/, 'remote-write actions must be aps:RemoteWrite only'],
      [/\bresources\s*=\s*\[aws_prometheus_workspace\.this\[0\]\.arn\]/, 'remote-write resource must be the AMP workspace ARN'],
    ],
    absent: [
      [/aps:\*/, 'remote-write policy must not use wildcard actions'],
      [/resources\s*=\s*\["\*"\]/, 'remote-write policy must not target a wildcard resource'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_iam_role_policy" "task_amp_remote_write"', {
    patterns: [
      [CONDITIONAL, 'remote-write role policy must be conditional on enable_cloud_observability'],
      [/\brole\s*=\s*aws_iam_role\.task\.id/, 'remote-write policy must attach to the API task role'],
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.task_amp_remote_write\[0\]\.json/, 'remote-write policy must use the task_amp_remote_write document'],
    ],
  });

  // 5b. ADOT collector sidecar: conditional in the API task definition, OTLP receiver ->
  // AMP remote write with SigV4 and scoped loopback OTel endpoint wiring.
  requireBlock(failures, 'compute.tf', compute, 'locals', {
    patterns: [
      [
        /otel_endpoint_effective\s*=\s*var\.otel_endpoint\s*!=\s*""\s*\?\s*var\.otel_endpoint\s*:\s*\(var\.enable_cloud_observability\s*\?\s*"http:\/\/127\.0\.0\.1:4317"\s*:\s*""\)/,
        'effective OTel endpoint must fall back to the ADOT sidecar when cloud observability is enabled',
      ],
      [
        /\{\s*name\s*=\s*"Otel__Enabled",\s*value\s*=\s*local\.otel_endpoint_effective\s*==\s*""\s*\?\s*"false"\s*:\s*"true"\s*\}/,
        'Otel__Enabled must be derived from the effective endpoint',
      ],
      [
        /local\.otel_endpoint_effective\s*==\s*""\s*\?\s*\[\]\s*:\s*\[\{\s*name\s*=\s*"Otel__Endpoint",\s*value\s*=\s*local\.otel_endpoint_effective\s*\}\]/,
        'Otel__Endpoint must be injected from the effective endpoint',
      ],
      [
        /adot_collector_config\s*=\s*<<-YAML/,
        'ADOT collector config heredoc is missing',
      ],
      [
        /\bsigv4auth:\s*\n\s*region:\s*\$\{var\.aws_region\}\s*\n\s*service:\s*aps/,
        'sigv4auth extension must target aps with var.aws_region',
      ],
      [
        /\botlp:\s*\n\s*protocols:\s*\n\s*grpc:\s*\n\s*endpoint:\s*0\.0\.0\.0:4317/,
        'OTLP gRPC receiver on 4317 is missing',
      ],
      [
        /prometheusremotewrite:\s*\n\s*endpoint:\s*"\$\{join\("",\s*aws_prometheus_workspace\.this\[\*\]\.prometheus_endpoint\)\}api\/v1\/remote_write"/,
        'prometheusremotewrite exporter must target the AMP workspace endpoint',
      ],
      [
        /auth:\s*\n\s*authenticator:\s*sigv4auth/,
        'prometheusremotewrite exporter must use sigv4auth',
      ],
      [
        /pipelines:\s*\n\s*metrics:\s*\n\s*receivers:\s*\[otlp\]\s*\n\s*processors:\s*\[batch\]\s*\n\s*exporters:\s*\[prometheusremotewrite\]/,
        'metrics pipeline must route otlp -> batch -> prometheusremotewrite',
      ],
      [
        /adot_collector_container\s*=\s*\{[\s\S]*?\bname\s*=\s*"adot-collector"[\s\S]*?\bessential\s*=\s*false/,
        'ADOT sidecar container must be named adot-collector and non-essential',
      ],
      [
        /\{ name = "AOT_CONFIG_CONTENT", value = local\.adot_collector_config \}/,
        'ADOT sidecar must inject AOT_CONFIG_CONTENT',
      ],
      [
        /awslogs-group\s*=\s*join\("", aws_cloudwatch_log_group\.adot_collector\[\*\]\.name\)/,
        'ADOT sidecar logs must target the adot_collector log group',
      ],
    ],
    absent: [
      [/\bAOT_CONFIG_CONTENT[\s\S]*?\b(?:token|password|secret)\s*=/i, 'ADOT config must not contain credentials'],
      [/prometheusremotewrite:\s*\n\s*endpoint:\s*"https?:\/\/(?!\$\{)/, 'ADOT exporter must not hardcode an external endpoint URL'],
    ],
  });

  requireBlock(failures, 'compute.tf', compute, 'resource "aws_ecs_task_definition" "api"', {
    patterns: [
      [
        /container_definitions\s*=\s*jsonencode\(concat\(\s*\[local\.api_container\],\s*var\.enable_cloud_observability\s*\?\s*\[local\.adot_collector_container\]\s*:\s*\[\],\s*\)\)/,
        'API task definition must include the ADOT sidecar only when enable_cloud_observability is true',
      ],
    ],
  });

  requireBlock(failures, 'compute.tf', compute, 'resource "aws_ecs_service" "api"', {
    patterns: [
      [/aws_iam_role_policy\.task_amp_remote_write/, 'API service must wait for the scoped AMP remote-write policy'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_cloudwatch_log_group" "adot_collector"', {
    patterns: [
      [CONDITIONAL, 'ADOT collector log group must be conditional on enable_cloud_observability'],
      [/\/ecs\/\$\{local\.name\}\/adot-collector/, 'log group name must be scoped to local.name'],
      [/retention_in_days\s*=\s*var\.log_retention_days/, 'log group must honor var.log_retention_days'],
    ],
  });

  // 5c. CloudWatch operations dashboard: alarm widget + native AWS signal widgets.
  requireBlock(failures, 'observability.tf', observability, 'resource "aws_cloudwatch_dashboard" "operations"', {
    patterns: [
      [CONDITIONAL, 'operations dashboard must be conditional on enable_cloud_observability'],
      [/dashboard_name\s*=\s*"\$\{local\.name\}-operations"/, 'dashboard name must be scoped to local.name'],
      [/dashboard_body\s*=\s*jsonencode\(/, 'dashboard body must be JSON-encoded'],
      [/type\s*=\s*"alarm"/, 'dashboard must include an alarm status widget'],
      [/sns_prometheus_alerts_delivery_failed\[\*\]\.arn/, 'alarm widget must include the AMP SNS delivery alarm'],
      [/"AWS\/ECS",\s*"CPUUtilization"/, 'dashboard must chart ECS CPUUtilization'],
      [/"AWS\/ECS",\s*"MemoryUtilization"/, 'dashboard must chart ECS MemoryUtilization'],
      [/"AWS\/ApplicationELB",\s*"TargetResponseTime"/, 'dashboard must chart ALB TargetResponseTime'],
      [/"AWS\/RDS",\s*"CPUUtilization"/, 'dashboard must chart RDS CPUUtilization'],
      [/"AWS\/ElastiCache",\s*"CPUUtilization"/, 'dashboard must chart Redis CPUUtilization'],
    ],
  });

  // 5d. SNS delivery-failure alarms cover both alert topics.
  requireBlock(failures, 'alarms.tf', alarms, 'resource "aws_cloudwatch_metric_alarm" "sns_alerts_delivery_failed"', {
    patterns: [
      [/\bnamespace\s*=\s*"AWS\/SNS"/, 'namespace must be AWS/SNS'],
      [/\bmetric_name\s*=\s*"NumberOfNotificationsFailed"/, 'metric must be NumberOfNotificationsFailed'],
      [/\bstatistic\s*=\s*"Sum"/, 'statistic must be Sum'],
      [/\bthreshold\s*=\s*1\b/, 'threshold must be 1'],
      [/\bTopicName\s*=\s*aws_sns_topic\.alerts\.name/, 'dimension must target aws_sns_topic.alerts'],
      [/\balarm_actions\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'alarm_actions must target aws_sns_topic.alerts'],
      [/\btreat_missing_data\s*=\s*"notBreaching"/, 'treat_missing_data must be notBreaching'],
    ],
  });

  requireBlock(failures, 'alarms.tf', alarms, 'resource "aws_cloudwatch_metric_alarm" "sns_prometheus_alerts_delivery_failed"', {
    patterns: [
      [CONDITIONAL, 'AMP SNS delivery alarm must be conditional on enable_cloud_observability'],
      [/\bnamespace\s*=\s*"AWS\/SNS"/, 'namespace must be AWS/SNS'],
      [/\bmetric_name\s*=\s*"NumberOfNotificationsFailed"/, 'metric must be NumberOfNotificationsFailed'],
      [/\bTopicName\s*=\s*aws_sns_topic\.prometheus_alerts\[0\]\.name/, 'dimension must target aws_sns_topic.prometheus_alerts'],
      [/\balarm_actions\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'alarm_actions must target aws_sns_topic.alerts'],
      [/\btreat_missing_data\s*=\s*"notBreaching"/, 'treat_missing_data must be notBreaching'],
    ],
  });

  // 5e. Optional Amazon Managed Grafana workspace with least-privilege AMP query role.
  requireBlock(failures, 'observability.tf', observability, 'locals', {
    patterns: [
      [
        /cloud_grafana_enabled\s*=\s*var\.enable_cloud_observability\s*&&\s*var\.enable_cloud_grafana/,
        'cloud_grafana_enabled must require both enable_cloud_observability and enable_cloud_grafana',
      ],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'data "aws_iam_policy_document" "grafana_assume"', {
    patterns: [
      [/\bcount\s*=\s*local\.cloud_grafana_enabled\s*\?\s*1\s*:\s*0/, 'Grafana assume-role policy must be gated on cloud_grafana_enabled'],
      [/identifiers\s*=\s*\["grafana\.amazonaws\.com"\]/, 'principal must be grafana.amazonaws.com'],
      [/actions\s*=\s*\["sts:AssumeRole"\]/, 'actions must be sts:AssumeRole only'],
    ],
    absent: [[/identifiers\s*=\s*\["\*"\]/, 'Grafana trust policy must not use a wildcard principal']],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_iam_role" "grafana"', {
    patterns: [
      [/\bcount\s*=\s*local\.cloud_grafana_enabled\s*\?\s*1\s*:\s*0/, 'Grafana role must be gated on cloud_grafana_enabled'],
      [/\bname\s*=\s*"\$\{local\.name\}-grafana"/, 'role name must be scoped to local.name'],
      [/assume_role_policy\s*=\s*data\.aws_iam_policy_document\.grafana_assume\[0\]\.json/, 'role must use grafana_assume policy document'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'data "aws_iam_policy_document" "grafana_amp_query"', {
    patterns: [
      [/\bcount\s*=\s*local\.cloud_grafana_enabled\s*\?\s*1\s*:\s*0/, 'Grafana AMP query policy must be gated on cloud_grafana_enabled'],
      [/"aps:QueryMetrics"/, 'must allow aps:QueryMetrics'],
      [/"aps:GetSeries"/, 'must allow aps:GetSeries'],
      [/"aps:GetLabels"/, 'must allow aps:GetLabels'],
      [/"aps:GetMetricMetadata"/, 'must allow aps:GetMetricMetadata'],
      [/resources\s*=\s*\[aws_prometheus_workspace\.this\[0\]\.arn\]/, 'query statement must be scoped to the AMP workspace ARN'],
      [/actions\s*=\s*\["aps:ListWorkspaces"\]/, 'workspace discovery statement must allow only aps:ListWorkspaces'],
    ],
    absent: [[/aps:\*/, 'Grafana policy must not use wildcard aps actions']],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_iam_role_policy" "grafana_amp_query"', {
    patterns: [
      [/\bcount\s*=\s*local\.cloud_grafana_enabled\s*\?\s*1\s*:\s*0/, 'Grafana AMP policy attachment must be gated on cloud_grafana_enabled'],
      [/\brole\s*=\s*aws_iam_role\.grafana\[0\]\.id/, 'policy must attach to aws_iam_role.grafana'],
      [/policy\s*=\s*data\.aws_iam_policy_document\.grafana_amp_query\[0\]\.json/, 'policy must use grafana_amp_query document'],
    ],
  });

  requireBlock(failures, 'observability.tf', observability, 'resource "aws_grafana_workspace" "this"', {
    patterns: [
      [/\bcount\s*=\s*local\.cloud_grafana_enabled\s*\?\s*1\s*:\s*0/, 'Grafana workspace must be gated on cloud_grafana_enabled'],
      [/\bname\s*=\s*"\$\{local\.name\}-grafana"/, 'workspace name must be scoped to local.name'],
      [/account_access_type\s*=\s*"CURRENT_ACCOUNT"/, 'account_access_type must be CURRENT_ACCOUNT'],
      [/authentication_providers\s*=\s*\["AWS_SSO"\]/, 'authentication_providers must be AWS_SSO'],
      [/permission_type\s*=\s*"SERVICE_MANAGED"/, 'permission_type must be SERVICE_MANAGED'],
      [/\brole_arn\s*=\s*aws_iam_role\.grafana\[0\]\.arn/, 'workspace must use the scoped grafana role'],
      [/data_sources\s*=\s*\["PROMETHEUS"\]/, 'workspace data source must be PROMETHEUS (AMP)'],
    ],
  });

  // 6. Outputs expose endpoints only when enabled.
  for (const [name, pattern, message] of [
    ['cloud_observability_enabled', /var\.enable_cloud_observability/, 'must expose var.enable_cloud_observability'],
    ['prometheus_workspace_id', /aws_prometheus_workspace\.this\[0\]\.id/, 'must reference aws_prometheus_workspace.this[0].id'],
    ['prometheus_workspace_arn', /aws_prometheus_workspace\.this\[0\]\.arn/, 'must reference aws_prometheus_workspace.this[0].arn'],
    ['prometheus_remote_write_endpoint', /api\/v1\/remote_write/, 'must expose the AMP remote-write endpoint'],
    ['prometheus_alerts_topic_arn', /aws_sns_topic\.prometheus_alerts\[0\]\.arn/, 'must reference aws_sns_topic.prometheus_alerts[0].arn'],
    ['adot_collector_log_group_name', /aws_cloudwatch_log_group\.adot_collector\[0\]\.name/, 'must reference aws_cloudwatch_log_group.adot_collector[0].name'],
    ['cloudwatch_operations_dashboard_name', /aws_cloudwatch_dashboard\.operations\[0\]\.dashboard_name/, 'must reference aws_cloudwatch_dashboard.operations[0].dashboard_name'],
    ['grafana_workspace_endpoint', /aws_grafana_workspace\.this\[0\]\.endpoint/, 'must reference aws_grafana_workspace.this[0].endpoint'],
    ['grafana_workspace_id', /aws_grafana_workspace\.this\[0\]\.id/, 'must reference aws_grafana_workspace.this[0].id'],
  ]) {
    requireBlock(failures, 'outputs.tf', outputs, `output "${name}"`, {
      patterns: [[pattern, message]],
    });
  }

  // 7. Every tfvars example sets the flag; dev stays false, staging/prod true.
  for (const [name, text] of Object.entries(envExamples)) {
    requirePattern(
      failures,
      name,
      text,
      /^enable_cloud_observability\s*=\s*(?:true|false)\s*(?:#.*)?$/m,
      'must set a boolean enable_cloud_observability',
    );
    if (name.endsWith('dev.tfvars.example')) {
      requirePattern(failures, name, text, /^enable_cloud_observability\s*=\s*false\b/m, 'dev example must keep cloud observability disabled');
    }
    if (name.endsWith('staging.tfvars.example') || name.endsWith('prod.tfvars.example')) {
      requirePattern(failures, name, text, /^enable_cloud_observability\s*=\s*true\b/m, 'staging/prod example must enable cloud observability');
    }
    requirePattern(
      failures,
      name,
      text,
      /^enable_cloud_grafana\s*=\s*false\b/m,
      'tfvars examples must keep Managed Grafana disabled until Identity Center and per-user cost are approved',
    );
  }

  // 8. New ECS/ALB CloudWatch alarms wired to the alerts SNS topic.
  for (const [header, namespace, metric, service] of [
    ['resource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high"', 'AWS/ECS', 'CPUUtilization', 'aws_ecs_service.api.name'],
    ['resource "aws_cloudwatch_metric_alarm" "ecs_api_memory_high"', 'AWS/ECS', 'MemoryUtilization', 'aws_ecs_service.api.name'],
    ['resource "aws_cloudwatch_metric_alarm" "ecs_web_cpu_high"', 'AWS/ECS', 'CPUUtilization', 'aws_ecs_service.web.name'],
    ['resource "aws_cloudwatch_metric_alarm" "ecs_web_memory_high"', 'AWS/ECS', 'MemoryUtilization', 'aws_ecs_service.web.name'],
  ]) {
    requireBlock(failures, 'alarms.tf', alarms, header, {
      patterns: [
        [new RegExp(`\\bnamespace\\s*=\\s*"${namespace}"`), `namespace must be ${namespace}`],
        [new RegExp(`\\bmetric_name\\s*=\\s*"${metric}"`), `metric_name must be ${metric}`],
        [/\bClusterName\s*=\s*aws_ecs_cluster\.this\.name/, 'ClusterName dimension must reference the ECS cluster'],
        [new RegExp(`\\bServiceName\\s*=\\s*${service.replace('.', '\\.')}`), `ServiceName dimension must reference ${service}`],
        [/\balarm_actions\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'alarm_actions must target aws_sns_topic.alerts'],
        [/\bok_actions\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'ok_actions must target aws_sns_topic.alerts'],
        [/\btreat_missing_data\s*=\s*"notBreaching"/, 'treat_missing_data must be notBreaching'],
      ],
    });
  }

  requireBlock(failures, 'alarms.tf', alarms, 'resource "aws_cloudwatch_metric_alarm" "alb_target_response_time_high"', {
    patterns: [
      [/\bnamespace\s*=\s*"AWS\/ApplicationELB"/, 'namespace must be AWS/ApplicationELB'],
      [/\bmetric_name\s*=\s*"TargetResponseTime"/, 'metric_name must be TargetResponseTime'],
      [/\bextended_statistic\s*=\s*"p95"/, 'extended_statistic must be p95'],
      [/\bthreshold\s*=\s*1\b/, 'threshold must be 1 second'],
      [/\bLoadBalancer\s*=\s*aws_lb\.this\.arn_suffix/, 'LoadBalancer dimension must reference the ALB'],
      [/\bTargetGroup\s*=\s*aws_lb_target_group\.api\.arn_suffix/, 'TargetGroup dimension must reference the API target group'],
      [/\balarm_actions\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'alarm_actions must target aws_sns_topic.alerts'],
    ],
  });

  // 9. Docs describe the cloud opt-in and keep the honest "not applied" status.
  if (observabilityDoc) {
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /enable_cloud_observability/,
      'cloud observability opt-in variable is not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /Amazon Managed Service for Prometheus/,
      'AMP backend is not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /adot-collector|ADOT collector/,
      'ADOT collector sidecar is not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /aws_cloudwatch_dashboard\.operations|CloudWatch operations dashboard/,
      'CloudWatch operations dashboard is not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /sns_alerts_delivery_failed|SNS delivery-failure alarms|NumberOfNotificationsFailed/,
      'SNS delivery-failure alarms are not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /enable_cloud_grafana/,
      'Managed Grafana opt-in variable is not documented',
    );
    requirePattern(
      failures,
      'docs/operations/observability.md',
      observabilityDoc,
      /Amazon Managed Grafana/,
      'Amazon Managed Grafana path is not documented',
    );
  }
  if (infraReadme) {
    requirePattern(
      failures,
      'infra/README.md',
      infraReadme,
      /observability\.tf/,
      'observability.tf must be listed in the Terraform structure',
    );
    requirePattern(
      failures,
      'infra/README.md',
      infraReadme,
      /enable_cloud_observability/,
      'cloud observability opt-in variable is not documented',
    );
    requirePattern(
      failures,
      'infra/README.md',
      infraReadme,
      /adot-collector|ADOT/,
      'ADOT collector sidecar is not documented',
    );
    requirePattern(
      failures,
      'infra/README.md',
      infraReadme,
      /enable_cloud_grafana/,
      'Managed Grafana opt-in is not documented',
    );
  }

  return failures;
}
