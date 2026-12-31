// Static guardrails for the Terraform S3 media adapter wiring (ADR-028).
//
// Text-level check (no Terraform CLI, no cloud credentials). It asserts the invariants the
// C# S3MediaFileStore depends on: quarantine objects are private, only processed objects
// are readable through the CloudFront distribution, the task role has scoped S3 permissions,
// and the API task gets the non-secret media configuration.
// Runtime behavior on AWS is still unverified (no apply yet).
import { hclBlock } from './hcl.mjs';

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || !pattern.test(text)) failures.push(`${label}: ${message}`);
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && pattern.test(text)) failures.push(`${label}: ${message}`);
}

export function mediaFailures(files) {
  const failures = [];
  const {
    storage = '',
    compute = '',
    variables = '',
    outputs = '',
    envExamples = {},
  } = files;

  // 1. The media bucket stays private and strongly locked down.
  requirePattern(failures, 'storage.tf', storage, /resource "aws_s3_bucket_public_access_block" "media"/, 'aws_s3_bucket_public_access_block.media is missing');
  requirePattern(failures, 'storage.tf', storage, /\bblock_public_acls\s*=\s*true/, 'block_public_acls must be true');
  requirePattern(failures, 'storage.tf', storage, /\bblock_public_policy\s*=\s*true/, 'block_public_policy must be true');
  requirePattern(failures, 'storage.tf', storage, /\bignore_public_acls\s*=\s*true/, 'ignore_public_acls must be true');
  requirePattern(failures, 'storage.tf', storage, /\brestrict_public_buckets\s*=\s*true/, 'restrict_public_buckets must be true');
  requirePattern(failures, 'storage.tf', storage, /object_ownership\s*=\s*"BucketOwnerEnforced"/, 'bucket ownership must be BucketOwnerEnforced');
  requirePattern(failures, 'storage.tf', storage, /\bstatus\s*=\s*"Enabled"/, 'versioning must be enabled');
  requirePattern(failures, 'storage.tf', storage, /sse_algorithm\s*=\s*"AES256"/, 'SSE-S3 (AES256) must be configured');
  requirePattern(failures, 'storage.tf', storage, /abort_incomplete_multipart_upload/, 'incomplete multipart uploads must be aborted');
  requirePattern(failures, 'storage.tf', storage, /origin_access_control_id\s*=\s*aws_cloudfront_origin_access_control\.media\.id/, 'CloudFront OAC must be attached to the S3 origin');
  requirePattern(failures, 'storage.tf', storage, /allowed_methods\s*=\s*\["GET", "HEAD"\]/, 'CloudFront default behavior must allow only GET and HEAD');

  // 2. The bucket policy grants CloudFront read access to processed objects only.
  requirePattern(failures, 'storage.tf', storage, /AllowCloudFrontServicePrincipalReadProcessedObjectsOnly/, 'CloudFront processed-only statement is missing');
  requirePattern(failures, 'storage.tf', storage, /\$\{aws_s3_bucket\.media\.arn\}\/\$\{var\.media_key_prefix\}\/processed\/\*"/, 'CloudFront must read only <prefix>/processed/*');
  requirePattern(failures, 'storage.tf', storage, /DenyS3WithoutTls/, 'S3 bucket policy must deny non-TLS requests');
  requirePattern(failures, 'storage.tf', storage, /aws:SecureTransport/, 'TLS enforcement must use aws:SecureTransport');
  requireAbsent(failures, 'storage.tf', storage, /resources\s*=\s*\["\\\$\{aws_s3_bucket\.media\.arn\}\/\*"\]/, 'bucket policy must not grant all-object access to CloudFront');

  // 3. The API task role only gets scoped S3 permissions on media object prefixes.
  // Assertions are scoped to the task_media policy block so other S3 policies cannot mask
  // missing media actions or wildcard grants.
  const taskMedia = hclBlock(compute, 'data "aws_iam_policy_document" "task_media"');
  requirePattern(failures, 'compute.tf', compute, /resource "aws_iam_role_policy" "task_media"/, 'task media IAM policy is missing');
  if (taskMedia === null) {
    failures.push('compute.tf: task media policy document is missing');
  } else {
    requirePattern(failures, 'compute.tf', taskMedia, /"s3:GetObject"\s*,\s*"s3:PutObject"\s*,\s*"s3:DeleteObject"/, 'task media policy must allow GetObject, PutObject and DeleteObject only');
    requireAbsent(failures, 'compute.tf', taskMedia, /\bs3:\*/, 'task media policy must not use wildcard actions');
    requirePattern(failures, 'compute.tf', taskMedia, /\$\{aws_s3_bucket\.media\.arn\}\/\$\{var\.media_key_prefix\}\/quarantine\/\*"/, 'task media policy must scope quarantine objects');
    requirePattern(failures, 'compute.tf', taskMedia, /\$\{aws_s3_bucket\.media\.arn\}\/\$\{var\.media_key_prefix\}\/processed\/\*"/, 'task media policy must scope processed objects');
  }
  requireAbsent(failures, 'compute.tf', compute, /resource "aws_lb_listener_rule" "media"/, 'the ALB must not route /media/* to the API (processed media is served by CloudFront)');

  // 4. The API task receives the non-secret media configuration.
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Media__Provider",\s*value\s*=\s*"S3"/, 'Media__Provider=S3 must be injected');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Media__S3__Bucket",\s*value\s*=\s*aws_s3_bucket\.media\.bucket/, 'Media__S3__Bucket must reference the media bucket');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Media__S3__Region",\s*value\s*=\s*var\.aws_region/, 'Media__S3__Region must reference the AWS region');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Media__S3__Prefix",\s*value\s*=\s*var\.media_key_prefix/, 'Media__S3__Prefix must reference the media key prefix');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Media__S3__PublicBaseUrl",\s*value\s*=\s*"https:\/\/\$\{aws_cloudfront_distribution\.media\.domain_name\}"/, 'Media__S3__PublicBaseUrl must reference the media CloudFront origin');

  // 5. The key prefix variable exists, is non-empty, and each tfvars example sets it.
  requirePattern(failures, 'variables.tf', variables, /variable "media_key_prefix"/, 'variable "media_key_prefix" is missing');
  requirePattern(failures, 'variables.tf', variables, /default\s*=\s*"velora-media"/, 'media_key_prefix must default to a concrete prefix');
  requirePattern(failures, 'variables.tf', variables, /validation\s*\{/, 'media_key_prefix must be validated');
  for (const [name, text] of Object.entries(envExamples)) {
    requirePattern(failures, name, text, /media_key_prefix\s*=\s*"velora-media"/, 'must set media_key_prefix = "velora-media"');
  }

  // 6. Outputs expose the public media origin.
  requirePattern(failures, 'outputs.tf', outputs, /output "media_public_base_url"/, 'media_public_base_url output is missing');

  return failures;
}
