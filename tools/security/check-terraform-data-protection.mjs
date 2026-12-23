#!/usr/bin/env node
// Static security check for the Terraform Data Protection key ring wiring.
// No Terraform CLI or AWS credentials are required; see
// tools/security/lib/terraform-data-protection.mjs for the assertions.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dataProtectionFailures } from './lib/terraform-data-protection.mjs';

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

const failures = dataProtectionFailures({
  dataProtection: read(join(tfDir, 'data_protection.tf')),
  compute: read(join(tfDir, 'compute.tf')),
  network: read(join(tfDir, 'network.tf')),
  locals: read(join(tfDir, 'locals.tf')),
  variables: read(join(tfDir, 'variables.tf')),
  outputs: read(join(tfDir, 'outputs.tf')),
  envExamples,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform: FAIL ${failure}`);
  console.error(`security-terraform: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(`security-terraform: OK (${Object.keys(envExamples).length} tfvars examples checked)`);
