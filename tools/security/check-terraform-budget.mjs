#!/usr/bin/env node
// Static security check for the optional AWS cost budget / alarm wiring.
// No Terraform CLI or AWS credentials are required; see
// tools/security/lib/terraform-budget.mjs for the assertions.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { budgetFailures } from './lib/terraform-budget.mjs';

const root = resolve(process.argv[2] ?? '.');
const tfDir = join(root, 'infra', 'terraform');
const read = (path) => readFileSync(path, 'utf8');

const envDir = join(tfDir, 'envs');
const envExamples = Object.fromEntries(
  readdirSync(envDir)
    .filter((name) => name.endsWith('.tfvars.example'))
    .sort()
    .map((name) => [`infra/terraform/envs/${name}`, read(join(envDir, name))]),
);

const failures = budgetFailures({
  alarms: read(join(tfDir, 'alarms.tf')),
  variables: read(join(tfDir, 'variables.tf')),
  outputs: read(join(tfDir, 'outputs.tf')),
  envExamples,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform-budget: FAIL ${failure}`);
  console.error(`security-terraform-budget: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(`security-terraform-budget: OK (${Object.keys(envExamples).length} tfvars examples checked)`);
