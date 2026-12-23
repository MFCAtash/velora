#!/usr/bin/env node
// Static security check for the Terraform S3 media adapter wiring (ADR-028).
// No Terraform CLI or AWS credentials are required; see
// tools/security/lib/terraform-media.mjs for the assertions.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mediaFailures } from './lib/terraform-media.mjs';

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

const failures = mediaFailures({
  storage: read(join(tfDir, 'storage.tf')),
  compute: read(join(tfDir, 'compute.tf')),
  variables: read(join(tfDir, 'variables.tf')),
  outputs: read(join(tfDir, 'outputs.tf')),
  envExamples,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform-media: FAIL ${failure}`);
  console.error(`security-terraform-media: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(`security-terraform-media: OK (${Object.keys(envExamples).length} tfvars examples checked)`);
