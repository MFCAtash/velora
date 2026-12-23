import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { mediaFailures } from './terraform-media.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const tfDir = join(repoRoot, 'infra', 'terraform');
const read = (name) => readFileSync(join(tfDir, name), 'utf8');
const envDir = join(tfDir, 'envs');

function actualFiles() {
  return {
    storage: read('storage.tf'),
    compute: read('compute.tf'),
    variables: read('variables.tf'),
    outputs: read('outputs.tf'),
    envExamples: Object.fromEntries(
      readdirSync(envDir)
        .filter((name) => name.endsWith('.tfvars.example'))
        .map((name) => [name, readFileSync(join(envDir, name), 'utf8')]),
    ),
  };
}

test('Terraform S3 media adapter wiring passes static security checks', () => {
  assert.deepEqual(mediaFailures(actualFiles()), []);
});

test('rejects broad bucket access and wildcard task permissions', () => {
  const files = actualFiles();
  files.storage = files.storage
    .replace('resources = ["${aws_s3_bucket.media.arn}/${var.media_key_prefix}/processed/*"]', 'resources = ["${aws_s3_bucket.media.arn}/*"]')
    .replace('AllowCloudFrontServicePrincipalReadProcessedObjectsOnly', 'AllowCloudFrontServicePrincipalReadOnly');
  files.compute = files.compute.replace(
    '"s3:GetObject", "s3:PutObject", "s3:DeleteObject"',
    '"s3:*"',
  );
  const failures = mediaFailures(files).join('\n');
  assert.match(failures, /CloudFront must read only/);
  assert.match(failures, /task media policy must allow GetObject, PutObject and DeleteObject only/);
  assert.match(failures, /must not use wildcard actions/);
});

test('rejects missing Media configuration injection and missing media key prefix in tfvars examples', () => {
  const files = actualFiles();
  files.compute = files.compute
    .replace('    { name = "Media__Provider", value = "S3" },\n', '')
    .replace('    { name = "Media__S3__Bucket", value = aws_s3_bucket.media.bucket },\n', '')
    .replace('    { name = "Media__S3__Prefix", value = var.media_key_prefix },\n', '')
    .replace('    { name = "Media__S3__PublicBaseUrl", value = "https://${aws_cloudfront_distribution.media.domain_name}" },\n', '');
  for (const [name, text] of Object.entries(files.envExamples)) {
    files.envExamples[name] = text.replace(/media_key_prefix = "velora-media"\n/, '');
  }

  const failures = mediaFailures(files).join('\n');
  assert.match(failures, /Media__Provider=S3 must be injected/);
  assert.match(failures, /Media__S3__Bucket must reference the media bucket/);
  assert.match(failures, /Media__S3__Prefix must reference the media key prefix/);
  assert.match(failures, /Media__S3__PublicBaseUrl must reference the media CloudFront origin/);
  assert.match(failures, /must set media_key_prefix = "velora-media"/);
});
