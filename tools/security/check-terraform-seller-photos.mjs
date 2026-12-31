#!/usr/bin/env node
// Static security check for private seller-photo storage wiring (I-20).
// No Terraform CLI or AWS credentials are required; see
// tools/security/lib/terraform-seller-photos.mjs for the assertions.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sellerPhotoFailures } from './lib/terraform-seller-photos.mjs';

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

const failures = sellerPhotoFailures({
  storage: read(join(tfDir, 'storage.tf')),
  compute: read(join(tfDir, 'compute.tf')),
  variables: read(join(tfDir, 'variables.tf')),
  outputs: read(join(tfDir, 'outputs.tf')),
  compose: read(join(root, 'compose.yaml')),
  envExamples,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform-seller-photos: FAIL ${failure}`);
  console.error(`security-terraform-seller-photos: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(`security-terraform-seller-photos: OK (${Object.keys(envExamples).length} tfvars examples checked)`);
