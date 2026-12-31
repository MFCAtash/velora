// Static guardrails for private seller-photo storage wiring (I-20).
//
// Text-level check (no Terraform CLI, no cloud credentials). It asserts the Terraform
// seller-photo bucket is private, KMS-encrypted with a dedicated customer-managed key,
// scoped to the API task role only, wired into the API environment, and that compose
// wires the same private-bucket contract to MinIO. Runtime upload/read/delete on AWS or
// MinIO is still unverified (no apply yet).
import { hclBlock } from './hcl.mjs';

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || text === undefined || !pattern.test(text)) {
    failures.push(`${label}: ${message}`);
  }
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && text !== undefined && pattern.test(text)) {
    failures.push(`${label}: ${message}`);
  }
}

function requireBlock(failures, label, text, header, messages = {}) {
  const block = hclBlock(text, header);
  if (block === null) {
    failures.push(`${label}: block ${header} is missing`);
    return null;
  }
  for (const [pattern, message] of messages.patterns ?? []) {
    requirePattern(failures, label, block, pattern, `${header}: ${message}`);
  }
  for (const [pattern, message] of messages.absent ?? []) {
    requireAbsent(failures, label, block, pattern, `${header}: ${message}`);
  }
  return block;
}

export function sellerPhotoFailures(files) {
  const failures = [];
  const {
    storage = '',
    compute = '',
    variables = '',
    outputs = '',
    envExamples = {},
    compose = '',
  } = files;

  // 1. Dedicated private seller-photo bucket with all public access blocked.
  const bucket = requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket" "seller_photos"',
    {
      patterns: [
        [/\$\{local\.name\}-seller-photos-/, 'bucket name must use the seller-photos prefix'],
        [/\bforce_destroy\s*=\s*var\.environment\s*!=\s*"prod"/, 'force_destroy must be disabled in prod'],
      ],
    },
  );
  if (bucket !== null) {
    requireAbsent(
      failures,
      'storage.tf',
      bucket,
      /aws_cloudfront_distribution/,
      'seller-photo bucket must not be exposed through CloudFront',
    );
  }

  requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket_ownership_controls" "seller_photos"',
    {
      patterns: [
        [/\bobject_ownership\s*=\s*"BucketOwnerEnforced"/, 'ownership must be BucketOwnerEnforced'],
      ],
    },
  );

  const publicAccess = requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket_public_access_block" "seller_photos"',
    {
      patterns: [
        [/\bblock_public_acls\s*=\s*true/, 'block_public_acls must be true'],
        [/\bblock_public_policy\s*=\s*true/, 'block_public_policy must be true'],
        [/\bignore_public_acls\s*=\s*true/, 'ignore_public_acls must be true'],
        [/\brestrict_public_buckets\s*=\s*true/, 'restrict_public_buckets must be true'],
      ],
    },
  );
  if (publicAccess !== null) {
    requirePattern(
      failures,
      'storage.tf',
      publicAccess,
      /bucket\s*=\s*aws_s3_bucket\.seller_photos\.id/,
      'public access block must target aws_s3_bucket.seller_photos',
    );
  }

  requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket_versioning" "seller_photos"',
    {
      patterns: [[/\bstatus\s*=\s*"Enabled"/, 'versioning must be enabled']],
    },
  );

  requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket_server_side_encryption_configuration" "seller_photos"',
    {
      patterns: [
        [/\bsse_algorithm\s*=\s*"aws:kms"/, 'SSE must use a customer-managed KMS key (aws:kms)'],
        [/\bkms_master_key_id\s*=\s*aws_kms_key\.seller_photos\.arn/, 'SSE must use aws_kms_key.seller_photos'],
        [/\bbucket_key_enabled\s*=\s*true/, 'S3 Bucket Keys should be enabled'],
      ],
    },
  );

  requireBlock(
    failures,
    'storage.tf',
    storage,
    'resource "aws_s3_bucket_lifecycle_configuration" "seller_photos"',
    {
      patterns: [
        [/abort_incomplete_multipart_upload/, 'incomplete multipart uploads must be aborted'],
        [/noncurrent_version_expiration/, 'old noncurrent versions must expire'],
      ],
      absent: [
        [/\bexpiration\s*\{/, 'current seller-photo objects must not be auto-expired'],
      ],
    },
  );

  // 2. Dedicated KMS key with rotation, S3-service condition and account scoping.
  requireBlock(
    failures,
    'storage.tf',
    storage,
    'data "aws_iam_policy_document" "seller_photos_kms"',
    {
      patterns: [
        [/kms:\*/, 'account key administration statement is missing'],
        [/"kms:Decrypt"/, 'S3 service decrypt permission is missing'],
        [/"kms:GenerateDataKey\*"/, 'S3 service data-key permission is missing'],
        [/\bvariable\s*=\s*"kms:ViaService"/, 'kms:ViaService condition is missing'],
        [/\bs3\.\$\{var\.aws_region\}\.amazonaws\.com/, 'KMS ViaService must be scoped to S3 in the deployment region'],
        [/\bvariable\s*=\s*"kms:CallerAccount"/, 'kms:CallerAccount condition is missing'],
        [/\$\{data\.aws_caller_identity\.current\.account_id\}:root/, 'key administration must be scoped to the current account root'],
      ],
    },
  );

  requireBlock(failures, 'storage.tf', storage, 'resource "aws_kms_key" "seller_photos"', {
    patterns: [
      [/\benable_key_rotation\s*=\s*true/, 'key rotation must be enabled'],
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.seller_photos_kms\.json/, 'key must use seller_photos_kms policy'],
    ],
  });

  requireBlock(failures, 'storage.tf', storage, 'resource "aws_kms_alias" "seller_photos"', {
    patterns: [
      [/\btarget_key_id\s*=\s*aws_kms_key\.seller_photos\.key_id/, 'alias must point at aws_kms_key.seller_photos'],
    ],
  });

  // 3. Bucket policy denies non-TLS access and never grants public/CloudFront reads.
  const bucketPolicy = requireBlock(
    failures,
    'storage.tf',
    storage,
    'data "aws_iam_policy_document" "seller_photos_bucket"',
    {
      patterns: [
        [/DenyS3WithoutTls/, 'explicit non-TLS deny statement is missing'],
        [/\bvariable\s*=\s*"aws:SecureTransport"/, 'TLS deny must use aws:SecureTransport'],
        [/\bvalues\s*=\s*\["false"\]/, 'TLS deny condition must test SecureTransport=false'],
        [/\$\{aws_s3_bucket\.seller_photos\.arn\}\/\*/, 'TLS deny must cover bucket objects'],
      ],
      absent: [
        [/cloudfront\.amazonaws\.com/, 'bucket policy must not grant CloudFront access'],
        [/"s3:GetObject"/, 'bucket policy must not grant public object reads'],
        [/\bcondition\s*\{[^}]*\baws:SecureTransport\b[^}]*\bvalues\s*=\s*\["true"\]/, 'TLS allow condition would expose the bucket'],
      ],
    },
  );
  if (bucketPolicy !== null) {
    requirePattern(failures, 'storage.tf', bucketPolicy, /\beffect\s*=\s*"Deny"/, 'bucket policy must include an explicit Deny');
  }

  requireBlock(failures, 'storage.tf', storage, 'resource "aws_s3_bucket_policy" "seller_photos"', {
    patterns: [
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.seller_photos_bucket\.json/, 'bucket policy must use seller_photos_bucket document'],
      [/depends_on\s*=\s*\[aws_s3_bucket_public_access_block\.seller_photos\]/, 'bucket policy must depend on the public access block'],
    ],
  });

  requireBlock(failures, 'storage.tf', storage, 'resource "aws_s3_bucket_logging" "seller_photos"', {
    patterns: [
      [/\btarget_bucket\s*=\s*aws_s3_bucket\.media_logs\.id/, 'access logs must go to the private media_logs bucket'],
      [/\btarget_prefix\s*=\s*"seller-photos\/"/, 'access log prefix must be seller-photos/'],
    ],
  });

  // media_logs accepts only the media and seller-photo source buckets under their prefixes.
  const logsPolicy = hclBlock(storage, 'data "aws_iam_policy_document" "media_logs"');
  if (logsPolicy === null) {
    failures.push('storage.tf: block data "aws_iam_policy_document" "media_logs" is missing');
  } else {
    requirePattern(failures, 'storage.tf', logsPolicy, /\$\{aws_s3_bucket\.media_logs\.arn\}\/seller-photos\/\*/, 'media_logs policy must allow the seller-photos/ log prefix');
    requirePattern(failures, 'storage.tf', logsPolicy, /aws_s3_bucket\.seller_photos\.arn/, 'media_logs SourceArn condition must include aws_s3_bucket.seller_photos.arn');
  }

  // 4. API task role gets scoped S3 + KMS permissions only.
  const taskPolicy = requireBlock(
    failures,
    'compute.tf',
    compute,
    'data "aws_iam_policy_document" "task_seller_photos"',
    {
      patterns: [
        [/\bactions\s*=\s*\["s3:GetObject", "s3:PutObject", "s3:DeleteObject"\]/, 'task policy must allow only GetObject, PutObject and DeleteObject'],
        [/\$\{aws_s3_bucket\.seller_photos\.arn\}\/\$\{var\.seller_photos_key_prefix\}\/\*/, 'S3 resources must be scoped to <prefix>/*'],
        [/UseSellerPhotosKmsKey/, 'KMS statement is missing'],
        [/"kms:Decrypt", "kms:GenerateDataKey"/, 'KMS statement must allow Decrypt and GenerateDataKey only'],
        [/\bresources\s*=\s*\[aws_kms_key\.seller_photos\.arn\]/, 'KMS statement must target aws_kms_key.seller_photos.arn'],
      ],
      absent: [
        [/\bs3:\*/, 'task seller-photo policy must not use wildcard actions'],
        [/\$\{aws_s3_bucket\.seller_photos\.arn\}\/\*/, 'task seller-photo policy must not grant bucket-wide object access'],
        [/["']\$\{aws_s3_bucket\.seller_photos\.arn\}["']/, 'task seller-photo policy must not grant bucket-level access'],
        [/s3:ListBucket/, 'task seller-photo policy must not grant ListBucket'],
      ],
    },
  );
  if (taskPolicy !== null) {
    requireAbsent(failures, 'compute.tf', taskPolicy, /\bkms:\*/, 'task KMS policy must not use wildcard actions');
  }

  requireBlock(failures, 'compute.tf', compute, 'resource "aws_iam_role_policy" "task_seller_photos"', {
    patterns: [
      [/\brole\s*=\s*aws_iam_role\.task\.id/, 'policy must attach to aws_iam_role.task'],
      [/\bpolicy\s*=\s*data\.aws_iam_policy_document\.task_seller_photos\.json/, 'role policy must use task_seller_photos document'],
    ],
  });

  // 5. API environment receives the non-secret seller-photo configuration.
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Storage__SellerPhotosProvider",\s*value\s*=\s*"S3"/, 'Storage__SellerPhotosProvider=S3 must be injected');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Storage__SellerPhotosS3__Bucket",\s*value\s*=\s*aws_s3_bucket\.seller_photos\.bucket/, 'Storage__SellerPhotosS3__Bucket must reference the seller-photo bucket');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Storage__SellerPhotosS3__Region",\s*value\s*=\s*var\.aws_region/, 'Storage__SellerPhotosS3__Region must reference the AWS region');
  requirePattern(failures, 'compute.tf', compute, /name\s*=\s*"Storage__SellerPhotosS3__Prefix",\s*value\s*=\s*var\.seller_photos_key_prefix/, 'Storage__SellerPhotosS3__Prefix must reference the seller photos key prefix');

  // 6. Variable, validation, examples and output.
  const prefixVariable = requireBlock(failures, 'variables.tf', variables, 'variable "seller_photos_key_prefix"', {
    patterns: [
      [/\bdefault\s*=\s*"seller-photos"/, 'default must be a concrete private prefix'],
      [/\bvalidation\s*\{/, 'variable must be validated'],
    ],
  });
  if (prefixVariable !== null) {
    requirePattern(failures, 'variables.tf', prefixVariable, /length\(var\.seller_photos_key_prefix\)\s*<=\s*128/, 'prefix length must be capped at 128 characters');
  }
  for (const [name, text] of Object.entries(envExamples)) {
    requirePattern(failures, name, text, /seller_photos_key_prefix\s*=\s*"seller-photos"/, 'must set seller_photos_key_prefix = "seller-photos"');
  }
  requirePattern(failures, 'outputs.tf', outputs, /output "seller_photos_bucket_name"/, 'seller_photos_bucket_name output is missing');

  // 7. Compose wires the same private bucket contract to MinIO (no anonymous policy).
  requirePattern(failures, 'compose.yaml', compose, /Storage__SellerPhotosProvider:\s*"S3"/, 'Storage__SellerPhotosProvider=S3 must be wired');
  requirePattern(failures, 'compose.yaml', compose, /Storage__SellerPhotosS3__Bucket:\s*"velora-seller-photos"/, 'compose must use the private velora-seller-photos bucket');
  requirePattern(failures, 'compose.yaml', compose, /Storage__SellerPhotosS3__Prefix:\s*"seller-photos"/, 'compose must set the seller-photos prefix');
  requirePattern(failures, 'compose.yaml', compose, /mc mb --ignore-existing local\/velora-seller-photos/, 'minio-init must create the private velora-seller-photos bucket');
  requireAbsent(failures, 'compose.yaml', compose, /mc anonymous[^\n]*velora-seller-photos/, 'compose must not apply an anonymous policy to velora-seller-photos');

  return failures;
}
