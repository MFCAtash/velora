#!/usr/bin/env node
// Cross-cutting static Terraform policy guardrails (production data stores, edge TLS/WAF,
// private ECS services, immutable scanned ECR, one-off migrate task, log retention,
// autoscaling, secret containers and prod tfvars defaults). No Terraform CLI or AWS
// credentials are required; see tools/security/lib/terraform-policy.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { terraformPolicyFailures } from './lib/terraform-policy.mjs';

const root = resolve(process.argv[2] ?? '.');
const tfDir = join(root, 'infra', 'terraform');
const read = (name) => readFileSync(join(tfDir, name), 'utf8');
const envDir = join(tfDir, 'envs');
const envExamples = Object.fromEntries(
  readdirSync(envDir)
    .filter((name) => name.endsWith('.tfvars.example'))
    .sort()
    .map((name) => [`infra/terraform/envs/${name}`, read(join('envs', name))]),
);

const failures = terraformPolicyFailures({
  database: read('database.tf'),
  cache: read('cache.tf'),
  storage: read('storage.tf'),
  ecr: read('ecr.tf'),
  compute: read('compute.tf'),
  waf: read('waf.tf'),
  autoscaling: read('autoscaling.tf'),
  migrate: read('migrate.tf'),
  secrets: read('secrets.tf'),
  variables: read('variables.tf'),
  network: read('network.tf'),
  envExamples,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-terraform-policy: FAIL ${failure}`);
  console.error(`security-terraform-policy: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(
  `security-terraform-policy: OK (data stores, buckets, ECR, edge TLS/WAF, ECS services, migrate task, secrets, autoscaling, ${Object.keys(envExamples).length} tfvars examples)`,
);
