// Static guardrails for the optional AWS cost budget / alarm wiring.
//
// Text-level check (no Terraform CLI, no cloud credentials). It asserts the opt-in budget
// stays disabled at 0 by default, is validated, sends 80% actual and 100% forecasted
// notifications to the alerts SNS topic, and that AWS Budgets is explicitly allowed to
// publish to that topic for the current account only.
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

function requireNotification(failures, budget, type, threshold) {
  const notifications = budget.match(/notification\s*\{[\s\S]*?\n[ \t]*\}/g) ?? [];
  const match = notifications.find(
    (block) =>
      new RegExp(`notification_type\\s*=\\s*"${type}"`).test(block) &&
      new RegExp(`threshold\\s*=\\s*${threshold}\\b`).test(block),
  );
  if (!match) {
    failures.push(
      `alarms.tf: aws_budgets_budget.monthly_cost: missing ${type} notification at ${threshold}%`,
    );
    return;
  }
  requirePattern(
    failures,
    'alarms.tf',
    match,
    /\bcomparison_operator\s*=\s*"GREATER_THAN"/,
    `${type} notification must use GREATER_THAN`,
  );
  requirePattern(
    failures,
    'alarms.tf',
    match,
    /\bthreshold_type\s*=\s*"PERCENTAGE"/,
    `${type} notification must use PERCENTAGE thresholds`,
  );
  requirePattern(
    failures,
    'alarms.tf',
    match,
    /\bsubscriber_sns_topic_arns\s*=\s*\[aws_sns_topic\.alerts\.arn\]/,
    `${type} notification must publish to aws_sns_topic.alerts`,
  );
}

export function budgetFailures(files) {
  const failures = [];
  const { alarms = '', variables = '', outputs = '', envExamples = {} } = files;

  // 1. Opt-in variable: 0 disables, positive USD amount enables; validated.
  const variable = requireBlock(failures, 'variables.tf', variables, 'variable "monthly_budget_limit_usd"', {
    patterns: [
      [/\bdefault\s*=\s*0\b/, 'default must be 0 (budget disabled unless explicitly configured)'],
      [/\bvalidation\s*\{/, 'variable must be validated'],
      [/\bcondition\s*=\s*var\.monthly_budget_limit_usd\s*>=\s*0\b/, 'validation must reject negative budgets'],
    ],
  });
  if (variable !== null) {
    requirePattern(failures, 'variables.tf', variable, /\btype\s*=\s*number\b/, 'variable must be a number');
  }

  // 2. SNS topic policy allows AWS Budgets to publish for this account only.
  requireBlock(failures, 'alarms.tf', alarms, 'data "aws_iam_policy_document" "alerts_budgets"', {
    patterns: [
      [/"budgets\.amazonaws\.com"/, 'principal must be budgets.amazonaws.com'],
      [/\bactions\s*=\s*\["sns:Publish"\]/, 'actions must be sns:Publish only'],
      [/\bresources\s*=\s*\[aws_sns_topic\.alerts\.arn\]/, 'resource must be the alerts SNS topic'],
      [/\bvariable\s*=\s*"aws:SourceAccount"/, 'SourceAccount condition is missing'],
      [/\bvalues\s*=\s*\[data\.aws_caller_identity\.current\.account_id\]/, 'SourceAccount must be the current account'],
    ],
    absent: [[/\bsns:\*/, 'SNS topic policy must not use wildcard actions']],
  });

  requireBlock(failures, 'alarms.tf', alarms, 'resource "aws_sns_topic_policy" "alerts_budgets"', {
    patterns: [
      [/\bcount\s*=\s*var\.monthly_budget_limit_usd\s*>\s*0\s*\?\s*1\s*:\s*0/, 'topic policy must be conditional on an enabled budget'],
      [/\barn\s*=\s*aws_sns_topic\.alerts\.arn/, 'topic policy must target aws_sns_topic.alerts'],
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.alerts_budgets\.json/, 'topic policy must use alerts_budgets document'],
    ],
  });

  // 3. Budget resource is opt-in, monthly COST in USD, alerts 80% actual and 100% forecasted.
  const budget = requireBlock(failures, 'alarms.tf', alarms, 'resource "aws_budgets_budget" "monthly_cost"', {
    patterns: [
      [/\bcount\s*=\s*var\.monthly_budget_limit_usd\s*>\s*0\s*\?\s*1\s*:\s*0/, 'budget must be conditional on monthly_budget_limit_usd > 0'],
      [/\bname\s*=\s*"\$\{local\.name\}-monthly-cost"/, 'budget name must be scoped to the environment'],
      [/\bbudget_type\s*=\s*"COST"/, 'budget_type must be COST'],
      [/\blimit_amount\s*=\s*format\("%\.2f",\s*var\.monthly_budget_limit_usd\)/, 'limit_amount must derive from monthly_budget_limit_usd'],
      [/\blimit_unit\s*=\s*"USD"/, 'limit_unit must be USD'],
      [/\btime_unit\s*=\s*"MONTHLY"/, 'time_unit must be MONTHLY'],
      [/\bdepends_on\s*=\s*\[aws_sns_topic_policy\.alerts_budgets\]/, 'budget must depend on the SNS topic policy'],
    ],
    absent: [[/"sns:\*"|\*\s*\*\s*;/, 'budget must not contain inline policy wildcards']],
  });
  if (budget !== null) {
    requireNotification(failures, budget, 'ACTUAL', 80);
    requireNotification(failures, budget, 'FORECASTED', 100);
  }

  // 4. Output exposes the active budget name without failing when disabled.
  requirePattern(
    failures,
    'outputs.tf',
    outputs,
    /output "monthly_cost_budget_name"[\s\S]*?aws_budgets_budget\.monthly_cost\[0\]\.name/,
    'monthly_cost_budget_name output must reference aws_budgets_budget.monthly_cost[0]',
  );
  requirePattern(
    failures,
    'outputs.tf',
    outputs,
    /var\.monthly_budget_limit_usd\s*>\s*0\s*\?\s*aws_budgets_budget\.monthly_cost\[0\]\.name/,
    'monthly_cost_budget_name output must be conditional on an enabled budget',
  );

  // 5. Every tfvars example sets a non-negative numeric budget value.
  for (const [name, text] of Object.entries(envExamples)) {
    requirePattern(
      failures,
      name,
      text,
      /^monthly_budget_limit_usd\s*=\s*\d+(?:\.\d+)?\s*(?:#.*)?$/m,
      'must set a non-negative numeric monthly_budget_limit_usd',
    );
  }

  return failures;
}
