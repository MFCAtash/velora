import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { budgetFailures } from './terraform-budget.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tfDir = join(repoRoot, 'infra', 'terraform');
const read = (name) => readFileSync(join(tfDir, name), 'utf8');
const envDir = join(tfDir, 'envs');

function actualFiles() {
  return {
    alarms: read('alarms.tf'),
    variables: read('variables.tf'),
    outputs: read('outputs.tf'),
    envExamples: Object.fromEntries(
      readdirSync(envDir)
        .filter((name) => name.endsWith('.tfvars.example'))
        .map((name) => [name, readFileSync(join(envDir, name), 'utf8')]),
    ),
  };
}

test('Terraform cost budget / alarm wiring passes static checks', () => {
  assert.deepEqual(budgetFailures(actualFiles()), []);
});

test('rejects a budget that is enabled by default or unvalidated', () => {
  const files = actualFiles();
  files.variables = files.variables
    .replace('  default     = 0\n\n  validation {\n    condition     = var.monthly_budget_limit_usd >= 0', '  default     = 100\n\n  validation {\n    condition     = var.monthly_budget_limit_usd >= -1');
  const failures = budgetFailures(files).join('\n');
  assert.match(failures, /default must be 0/);
  assert.match(failures, /validation must reject negative budgets/);
});

test('rejects missing notifications, wrong currency/period and unconditional budget', () => {
  const files = actualFiles();
  files.alarms = files.alarms
    .replace('    threshold                 = 80\n    threshold_type            = "PERCENTAGE"\n    notification_type         = "ACTUAL"', '    threshold                 = 50\n    threshold_type            = "PERCENTAGE"\n    notification_type         = "FORECASTED"')
    .replace('  time_unit    = "MONTHLY"', '  time_unit    = "QUARTERLY"')
    .replace('  count = var.monthly_budget_limit_usd > 0 ? 1 : 0\n\n  name         = "${local.name}-monthly-cost"', '  name         = "${local.name}-monthly-cost"');
  const failures = budgetFailures(files).join('\n');
  assert.match(failures, /missing ACTUAL notification at 80%/);
  assert.match(failures, /time_unit must be MONTHLY/);
  assert.match(failures, /budget must be conditional on monthly_budget_limit_usd > 0/);
});

test('rejects an SNS topic policy without account scoping or wrong principal', () => {
  const files = actualFiles();
  files.alarms = files.alarms
    .replace('identifiers = ["budgets.amazonaws.com"]', 'identifiers = ["*"]')
    .replace('    condition {\n      test     = "StringEquals"\n      variable = "aws:SourceAccount"\n      values   = [data.aws_caller_identity.current.account_id]\n    }\n', '');
  const failures = budgetFailures(files).join('\n');
  assert.match(failures, /principal must be budgets\.amazonaws\.com/);
  assert.match(failures, /SourceAccount condition is missing/);
});

test('rejects missing tfvars entries and missing output', () => {
  const files = actualFiles();
  files.outputs = files.outputs.replace(/output "monthly_cost_budget_name"[\s\S]*?\n}\n/, '');
  for (const [name, text] of Object.entries(files.envExamples)) {
    files.envExamples[name] = text.replace(/monthly_budget_limit_usd = \d+(?:\.\d+)?.*\n/, '');
  }
  const failures = budgetFailures(files).join('\n');
  assert.match(failures, /monthly_cost_budget_name output must reference aws_budgets_budget\.monthly_cost\[0\]/);
  assert.match(failures, /must set a non-negative numeric monthly_budget_limit_usd/);
});
