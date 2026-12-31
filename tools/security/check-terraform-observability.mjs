#!/usr/bin/env node
// Static security check for the cloud observability Terraform wiring (AMP workspace,
// alert manager definition, committed SLO rule namespace, SNS policy, scoped remote-write
// IAM, outputs, tfvars examples and ECS/ALB alarms). No Terraform CLI or AWS credentials
// are required; see tools/security/lib/terraform-observability.mjs for the assertions.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { terraformObservabilityFailures } from './lib/terraform-observability.mjs';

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

const failures = terraformObservabilityFailures({
  observability: read(join(tfDir, 'observability.tf')),
  compute: read(join(tfDir, 'compute.tf')),
  alarms: read(join(tfDir, 'alarms.tf')),
  variables: read(join(tfDir, 'variables.tf')),
  outputs: read(join(tfDir, 'outputs.tf')),
  envExamples,
  alertRules: read(join(root, 'infra', 'observability', 'alert-rules.yaml')),
  observabilityDoc: read(join(root, 'docs', 'operations', 'observability.md')),
  infraReadme: read(join(root, 'infra', 'README.md')),
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform-observability: FAIL ${failure}`);
  console.error(`security-terraform-observability: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(
  `security-terraform-observability: OK (AMP workspace/alertmanager/rules/SNS/IAM, ADOT sidecar, dashboard, ECS/ALB/SNS alarms, ${Object.keys(envExamples).length} tfvars examples checked)`,
);
