import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sellerPhotoFailures } from './terraform-seller-photos.mjs';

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
    compose: readFileSync(join(repoRoot, 'compose.yaml'), 'utf8'),
    envExamples: Object.fromEntries(
      readdirSync(envDir)
        .filter((name) => name.endsWith('.tfvars.example'))
        .map((name) => [name, readFileSync(join(envDir, name), 'utf8')]),
    ),
  };
}

test('Terraform + compose private seller-photo wiring passes static security checks', () => {
  assert.deepEqual(sellerPhotoFailures(actualFiles()), []);
});

test('rejects a public or unencrypted seller-photo bucket', () => {
  const files = actualFiles();
  const start = files.storage.indexOf('resource "aws_s3_bucket_public_access_block" "seller_photos"');
  const end = files.storage.indexOf('resource "aws_s3_bucket_versioning" "seller_photos"');
  const block = files.storage.slice(start, end);
  files.storage =
    files.storage.slice(0, start) +
    block
      .replace('block_public_acls       = true', 'block_public_acls       = false')
      .replace('block_public_policy     = true', 'block_public_policy     = false')
      .replaceAll('sse_algorithm     = "aws:kms"', 'sse_algorithm     = "AES256"') +
    files.storage.slice(end);
  files.storage = files.storage.replace(
    'sse_algorithm     = "aws:kms"\n      kms_master_key_id = aws_kms_key.seller_photos.arn',
    'sse_algorithm     = "AES256"',
  );

  const failures = sellerPhotoFailures(files).join('\n');
  assert.match(failures, /block_public_acls must be true/);
  assert.match(failures, /block_public_policy must be true/);
  assert.match(failures, /SSE must use a customer-managed KMS key/);
});

test('rejects public/CloudFront grants, wildcard IAM and KMS wildcards', () => {
  const files = actualFiles();
  const policyHeader = 'data "aws_iam_policy_document" "seller_photos_bucket" {';
  files.storage = files.storage.replace(
    policyHeader,
    `${policyHeader}\n  statement {\n    sid = "PublicRead"\n    effect = "Allow"\n    actions = ["s3:GetObject"]\n    principals {\n      type = "Service"\n      identifiers = ["cloudfront.amazonaws.com"]\n    }\n  }`,
  );
  const taskHeader = 'data "aws_iam_policy_document" "task_seller_photos" {';
  const taskPolicy = files.compute.slice(files.compute.indexOf(taskHeader));
  files.compute =
    files.compute.slice(0, files.compute.indexOf(taskHeader)) +
    taskPolicy
      .replace('actions = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]', 'actions = ["s3:*"]')
      .replaceAll(
        '"${aws_s3_bucket.seller_photos.arn}/${var.seller_photos_key_prefix}/*"',
        '"${aws_s3_bucket.seller_photos.arn}/*"',
      )
      .replace('actions   = ["kms:Decrypt", "kms:GenerateDataKey"]', 'actions   = ["kms:*"]');

  const failures = sellerPhotoFailures(files).join('\n');
  assert.match(failures, /bucket policy must not grant CloudFront access/);
  assert.match(failures, /bucket policy must not grant public object reads/);
  assert.match(failures, /task seller-photo policy must not use wildcard actions/);
  assert.match(failures, /must not grant bucket-wide object access/);
  assert.match(failures, /task KMS policy must not use wildcard actions/);
});

test('rejects missing env injection, prefixes and anonymous compose bucket access', () => {
  const files = actualFiles();
  files.compute = files.compute
    .replace('    { name = "Storage__SellerPhotosProvider", value = "S3" },\n', '')
    .replace('    { name = "Storage__SellerPhotosS3__Bucket", value = aws_s3_bucket.seller_photos.bucket },\n', '')
    .replace('    { name = "Storage__SellerPhotosS3__Prefix", value = var.seller_photos_key_prefix },\n', '');
  files.compose = files.compose
    .replace('        mc mb --ignore-existing local/velora-seller-photos\n', '')
    .replace(
      'mc anonymous set-json /config/processed-anonymous.json local/velora-media',
      'mc anonymous set-json /config/processed-anonymous.json local/velora-media\n        mc anonymous set public local/velora-seller-photos',
    );
  for (const [name, text] of Object.entries(files.envExamples)) {
    files.envExamples[name] = text.replace(/seller_photos_key_prefix = "seller-photos"\n/, '');
  }

  const failures = sellerPhotoFailures(files).join('\n');
  assert.match(failures, /Storage__SellerPhotosProvider=S3 must be injected/);
  assert.match(failures, /Storage__SellerPhotosS3__Bucket must reference the seller-photo bucket/);
  assert.match(failures, /Storage__SellerPhotosS3__Prefix must reference the seller photos key prefix/);
  assert.match(failures, /minio-init must create the private velora-seller-photos bucket/);
  assert.match(failures, /compose must not apply an anonymous policy to velora-seller-photos/);
  assert.match(failures, /must set seller_photos_key_prefix = "seller-photos"/);
});
