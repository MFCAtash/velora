# Soft-launch readiness (Phase 10) — Go/No-Go checklist

Owner: product + engineering + finance + legal. Status values are **evidence-based**: an item is
only checked when it has run against the target environment, not merely because code/config exists.

## Role owners (recorded 2026-12-31)

| Role | Owner | Status |
|---|---|---|
| Product | MFC Atash | assigned |
| Engineering | MFC Atash | assigned |
| Security | — | **unassigned — must be assigned before Production** |
| Legal / Compliance | — | **unassigned — must be assigned before Production** |
| Finance / Payments operations | — | **unassigned — must be assigned before Production** |

Unassigned roles are not treated as approved by default; the Go/No-Go meeting requires all five
roles assigned and signed off.

## Release candidate evidence (2026-12-31)

- **Branch:** `release/2026-12` (not pushed; no remote operations performed).
- **Base candidate commit:** `6dd040de7fa995e7eb8f5aa1ebf2154719a82b0c`.
- **Working-tree follow-up (2026-12-31, uncommitted): P5 delivery round.** Added
  `StartupPlan`/`StartupPlanExecutor` with `StartupPlanTests` **8/8** (MigrateOnly order
  Catalog→Commerce→Inventory→Identity→Platform→Content, SeedOnly scope, Development and
  OpenApiOnly precedence), `infra/terraform/migrate.tf` (`<name>-migrate` task definition),
  `tools/deploy/ecs-deploy.mjs` + `ecs-migrate.mjs` + unit tests
  (`tools/quality/lib/deploy-ecs.test.mjs`), `.github/workflows/infra-deploy.yml` (OIDC
  plan/apply), ECS route in `cd.yml` behind `vars.DEPLOY_TARGET=ecs`, and the admin media upload UI
  (`mediaUploadApi.ts`, `AdminMediaUploadPanel.tsx`, `#admin-media` in `AdminConsolePage.tsx`)
  with MSW handlers and Playwright tests (`admin-cockpit.spec.ts` **9/9**). Evidence in this round
  is local/static only: `dotnet build Velora.slnx --no-restore --configuration Release`
  **0 warnings / 0 errors**, `Velora.UnitTests` **736/736** (Release, no-build),
  `quality:test` **132/132**, `security:ci` OK, `lint:i18n`/`lint:forbidden` OK,
  `terraform fmt -check -recursive` + `init -backend=false` + `validate` OK, `git diff --check` OK.
  No Terraform plan/apply, no AWS/ECS/ECR run, no GitHub Actions run on this working tree, and the
  full web:quality suite was not re-run after the media UI change (only `admin-cockpit.spec.ts`
  and typecheck).
- **Working-tree follow-up (2026-12-31, uncommitted): P0/P1 release-readiness tooling round.**
  Added cross-cutting Terraform policy guardrail (`tools/security/check-terraform-policy.mjs` +
  `tools/security/lib/terraform-policy.mjs`, **5/5** tests; RDS/Redis private+encrypted, S3
  block-public/SSE/logging, ECR IMMUTABLE/scan-on-push, TLS/WAF, private ECS with circuit-breaker
  rollback, one-off migrate task, log retention, autoscaling, secret containers and safe prod
  tfvars defaults), scheduled/manual plan-only drift workflow (`.github/workflows/drift.yml`,
  OIDC, `terraform plan -detailed-exitcode`, artifact `drift-<env>`, no apply; CI Guardian
  **12/12** including negative drift tests), release preflight (`tools/release/preflight.mjs` +
  `tools/release/lib/preflight.mjs`, **6/6** tests; checks required variables/secrets by
  presence/placeholder without printing values, repository files and Go/No-Go owners, with
  `--strict-owners` for the final gate), and wired the policy guard into `security:terraform`,
  the CI `infra` job and CI Guardian. Local evidence after this round: `quality:test`
  **144/144**, `security:terraform` OK (data-protection, media, seller-photos, budget,
  observability, policy), `security:ci` OK, `drift.yml`/preflight static/unit only. No GitHub
  Actions run, Terraform plan/apply, drift run, AWS/AWS-role check or owner sign-off was performed;
  Security/Legal/Finance owners remain unassigned and external infrastructure/payments/legal/DAST/
  data/device verification remains open. All changes remain uncommitted in the working tree.
- **Build on candidate:** `dotnet build Velora.slnx --no-restore --configuration Release` —
  **0 warnings / 0 errors** (re-run after the follow-up test-only change: 0/0).
- **Unit tests:** **719/719** on `6dd040d`; **728/728** after adding the Stripe contract/simulator
  tests (`StripeSandboxContractTests`, test-only change; no production code changed after
  `6dd040d`).
- **Architecture tests:** **15/15** passed.
- **Integration tests:** **182/182 passed** on `6dd040d` (20m29s, Release no-build, `--blame-hang-timeout 5m`,
  `VELORA_TEST_DB` on local PostgreSQL 17 at `127.0.0.1:55432`); 0 failed, 0 skipped.
- **JS / security / DB gates:** `quality:test` **83/83** on `6dd040d` and **88/88** after adding
  the Stripe harness tests; after Phase 2 guardrail tests **97/97**; after Phase 3 CI Guardian
  tests **103/103**; `db:test` **40/40**;
  `db:check-sql` OK; `db:check-migration-safety` OK (41 migrations, 2 grandfathered `CREATE INDEX`
  warnings); `security:terraform` OK (data-protection, media, private seller-photo storage,
  cost-budget and cloud-observability Terraform guardrails across 3 tfvars examples);
  `security:runtime` OK; `security:ci` OK
  (actions pinned to 40-char SHAs resolved from the GitHub API with version comments, per-job
  timeouts, least-privilege permissions, ci/nightly quality-spec parity, migration ordering,
  digest-based signing/SBOM attestations, rollback and Dependabot); `lint:i18n` OK;
  `lint:forbidden` OK; `link-check` OK (135 markdown files).
- **Terraform (Phase 2, 2026-12-31, portable Terraform 1.17.3 matching CI, no credentials):**
  `terraform fmt -check -recursive infra/terraform` exit 0; `terraform init -backend=false` +
  `terraform validate` **Success** for the root module and `infra/terraform/bootstrap`.
  No `terraform plan` or `apply` was run (no AWS account/credentials/budget approval).
- **Cloud observability Terraform (2026-12-31, static only):** opt-in `enable_cloud_observability`
  adds an Amazon Managed Service for Prometheus workspace, Alertmanager definition with SNS
  receiver + page/ticket routing/inhibition, committed `alert-rules.yaml` rule group namespace,
  least-privilege SNS topic policy and scoped `aps:RemoteWrite` IAM policy; an `adot-collector`
  sidecar in the API task definition remote-writes OTLP metrics to AMP via SigV4; a CloudWatch
  operations dashboard charts alarm state plus ECS/ALB/RDS/Redis widgets; `alarms.tf` adds ECS
  CPU/memory, ALB target p95 and SNS delivery-failure alarms to the `alerts` SNS topic. An optional
  `enable_cloud_grafana` path (default false) defines an Amazon Managed Grafana workspace with
  AWS_SSO/SERVICE_MANAGED/PROMETHEUS data source and a least-privilege AMP query role (requires
  IAM Identity Center and per-user cost approval). Guarded by
  `check-terraform-observability.mjs` (unit-tested, wired into CI/CD + CI Guardian);
  `fmt`/`validate` green locally. **Not applied:** no AMP/SNS/ECS/dashboard/Grafana resources
  exist, no collector remote-writes metrics, probe-based rules require a cloud scraper, Grafana
  login/dashboard import is unverified, and alert delivery to a real pager/email is unverified.
- **CI/CD workflow hardening (Phase 3, 2026-12-31, static only):** `ci.yml`/`nightly.yml`/`cd.yml`
  and `.github/dependabot.yml` parse cleanly with PyYAML; action pins resolve via GitHub API;
  `security:ci` passes; `cd.yml` now gates `verify` on the merged coverage gate, runs offline DB
  tests before both migration jobs, uses `SMOKE_BASE` consistently, produces per-image CycloneDX
  SBOMs plus provenance/SBOM attestations for both images, fixes the verify PostgreSQL locale,
  and adds `timeout-minutes`/least-privilege tokens. Runbook:
  [`runbooks/ci-cd.md`](runbooks/ci-cd.md). No GitHub Actions run has executed these changes on
  HEAD; branch protection, environments/required reviewers, secrets/vars, GHCR/ECR immutability
  and registry attestations remain manual external configuration.
- **Web gates:** `typecheck`, `lint`, `lint:css`, `build`, `web:size` all OK (JS 349.4/380 kB,
  CSS 42.2/60 kB, largest asset 115.8/220 kB).
- **API runtime gates (release build, Development profile, PostgreSQL 55432):**
  `openapi:check` no drift (**172 paths / 176 schemas**); `security:headers` OK for
  `/health/live` and `/api/v1/catalog/vehicles` with `--api-env development --no-web`.
- **Style/format:** `dotnet format Velora.slnx --no-restore --verify-no-changes` exit 0;
  `git diff --check` exit 0.
- **Stripe harness (offline):** `node tools/payments/stripe-sandbox-harness.mjs --simulator`
  **8/8** checks; Node tests for the harness **5/5**.
- **Deliberately not claimed as verified here:** GitHub Actions run on `HEAD`, Docker/compose
  runtime (Prometheus/Grafana/Alertmanager/alert-forwarder firing/delivery), `terraform
  plan/apply` (no AWS account/credentials), real Stripe Sandbox/contract/legal, E2E Playwright
  against staging, k6/Lighthouse on staging, DAST/ZAP/pen-test, PITR drill on RDS, cloud deployment.
  The follow-up commits on `release/2026-12` add docs, the Stripe harness/tests, ADR-007/governance
  updates, Phase 2 Terraform hardening (private seller-photo bucket/KMS/IAM/environment wiring,
  optional AWS Budgets cost alarm, static guardrails) and Phase 3 CI/CD workflow hardening
  (SHA-pinned actions, CI Guardian, SBOM/provenance attestations, Dependabot, CI/CD runbook; no
  production C#/web code changed).

## Automated gates (local/CI runnable)

- [x] `dotnet build Velora.slnx` clean; unit + architecture + integration suites pass (integration
      needs `VELORA_TEST_DB`; per-class disposable DBs; one test class per module store).
- [x] `pnpm --dir src/Clients/web run typecheck`, `lint`, `lint:css`, `build`, `pnpm run web:size`
      (route/chunk gzip budget), `pnpm run lint:i18n`, `pnpm run lint:forbidden`.
- [x] Frontend quality suite (mock MSW): accessibility axe zero serious/critical, keyboard,
      contrast, print, forms, admin, seller, market pulse, plus Phase 2 specs
      (`phase2-account`, `phase2-cart`, `phase2-payments`, `phase2-load-more`, `phase2-sharing`);
      Storybook a11y; PWA shell.
- [x] Cross-browser smoke gate (`pnpm --dir src/Clients/web run test:cross-browser`):
      Chromium + Firefox + WebKit RTL/LTR shell, navigation, skip link.
- [x] `node tools/db/check-sql.mjs` (EF migrations ↔ committed idempotent SQL artifacts) and
      `node tools/db/check-migration-safety.mjs` (destructive-migration gate wired into CI/CD);
      `node tools/security/check-runtime-wiring.mjs`; security header and runtime checks.
- [x] Terraform static gates green locally with portable Terraform 1.17.3 (same version as CI, no
      credentials): `fmt -check -recursive`, `init -backend=false` + `validate` for root and
      `bootstrap`; static guardrails for data protection, media, private seller-photo
      S3/KMS/IAM/compose wiring, optional AWS Budgets cost alarm, opt-in cloud observability
      (AMP/Alertmanager/SNS/IAM, ECS/ALB alarms) and cross-cutting policy
      (`check-terraform-policy.mjs`: private/encrypted data stores, S3/ECR/ALB/WAF, private ECS
      with rollback, one-off migrate task, log retention, autoscaling, secret containers, prod
      tfvars; unit-tested). `drift.yml` (plan-only `-detailed-exitcode`, no apply) and
      `tools/release/preflight.mjs` are static/unit-tested and wired into `security:ci`/
      `quality:test`. No plan/apply or real drift run; cloud account, applied infrastructure and
      remote state remain pending.
- [x] Local read-load probe (`pnpm perf:probe`, see `docs/operations/load-testing.md`) against the
      local API for tooling sanity only — not a capacity baseline.
- [x] Payments MVP-0 + MVP-1 seam tests (`Phase6Mvp0SalesTests`, `Phase7PaymentsTests`,
      `PaymentIntentTests`, `StripeCheckoutPaymentMethodTests`, `StripeSandboxContractTests`) and
      the offline Stripe harness (`tools/payments/stripe-sandbox-harness.mjs --simulator`, Node
      tests in `tools/quality/lib/stripe-sandbox-harness.test.mjs`); no card data stored. The
      `stripe` adapter (hosted checkout, webhook signature `t=...,v1=...`, full refund via provider,
      payment invoice PDF) is sandbox-ready in code, but no real Stripe sandbox/contract test has run.
- [x] ADR-007 PSP decision recorded (desk weighted evaluation 2026-12-31): **Stripe** selected as
      primary PSP (Stripe 4.50 vs Adyen 4.40) conditional on contract, Legal/PCI review and real
      Sandbox proof; MVP-1 scope decisions recorded (full refund only, partial refund / Escrow / LC /
      automated PSP reconciliation / provider-originated charge+refund auto-mapping deferred to C1;
      daily manual reconciliation checklist in `payments-mvp1.md`). Desk scores are not a contract
      or legal approval.
- [x] Catalog media presigned upload backend (`/media/presign` + `/media/complete`, direct PUT to
      quarantine, Local returns explicit `409 media.presign.unavailable` with multipart fallback)
      covered by `CatalogVehicleMediaApiTests` and `CatalogVehicleMediaS3ApiTests` against fake S3;
      admin UI upload panel (`AdminMediaUploadPanel.tsx` + `mediaUploadApi.ts`: role-gated,
      presign→direct PUT→complete, automatic multipart fallback on 409, metadata validation) covered
      by `admin-cockpit.spec.ts` **9/9** against MSW; real S3/MinIO runtime, bucket CORS and the
      real-browser upload against a live backend remain unverified.
- [ ] AVIF encoding, media tiles and 360 views are **explicitly deferred**: no AVIF encoder exists
      in the current SkiaSharp/dependency set, and tiles/360 need a separate product/pipeline
      decision (recorded in `docs/roadmap/reality-matrix.md` row 109).
- [ ] `pnpm run quality:test` and all JS gates on the exact release commit in GitHub CI.
- [ ] Real-API Playwright E2E against staging with seeded data (`VITE_ENABLE_MOCKS=false`).
- [ ] k6 staging smoke + calibrated read-load profile (`tools/perf/k6/load.js`, thresholds and
      baseline procedure in `docs/operations/load-testing.md`) and Lighthouse mobile/desktop
      budgets against the staging build.

## Infrastructure & operations (requires external environment)

- [ ] Cloud account/region per ADR-009; Terraform plan reviewed and applied; remote state locked.
      (Static side is green locally: `fmt`/`validate` root+bootstrap with 1.17.3 and static
      guardrails including private seller-photo storage, optional AWS Budgets cost alarm and the
      cross-cutting policy guard; the manual `infra-deploy.yml` OIDC plan/apply workflow,
      plan-only `drift.yml`, `tools/release/preflight.mjs` and ECS deploy/migrate scripts are
      static/unit-tested only; no plan/apply or real drift run yet.)
- [ ] RDS PostgreSQL 17 with PITR retention ≥ 14 days, encryption, deletion protection; a timed
      restore drill with recorded evidence (RPO ≤ 15m / RTO ≤ 60m target; see
      `runbooks/database-restore.md`).
- [ ] Migration job run separately from app startup; marker `artifacts/db-apply.json` verified;
      rollback/forward-fix procedure rehearsed. P5 path now defined: `infra/terraform/migrate.tf`
      one-off task `<name>-migrate` running `Velora__MigrateOnly=true` in private subnets via
      `tools/deploy/ecs-migrate.mjs` (static/unit-tested only; no AWS/ECS/RDS run yet).
- [ ] Staging deploy hook (`STAGING_DEPLOY_HOOK`/`STAGING_ROLLBACK_HOOK`), `tools/deploy/smoke.sh`
      passing, rollback to `vars.STAGING_LAST_GOOD_SHA` proven. `cd.yml` now also defines the
      production gated path (`production` environment/manual approval, `migrate-production`,
      deploy + smoke/k6, rollback to `vars.PRODUCTION_LAST_GOOD_SHA`) and orders
      `migrate -> prerender/web image -> deploy`; workflow YAML is validated statically only, no
      GitHub Actions run has executed it on HEAD.
- [ ] Images signed keyless by digest (cosign), provenance **and SBOM** attested, Trivy
      Critical/High gate clean; registry immutability enabled. (`cd.yml` now defines digest-pinned
      scan/sign/provenance+SBOM attestation for both API and web images and uploads per-image
      CycloneDX SBOMs, but no live GitHub Actions run has executed them yet.)
- [ ] Prometheus targets healthy; `infra/observability/alert-rules.yaml` loaded; alert firing and
      Alertmanager on-call delivery tested; Grafana provisioning (`infra/observability/grafana`)
      shows the SLO overview dashboard from real scrapes. The wiring now includes the
      `alert-forwarder` sidecar (`tools/ops/alert-forwarder.mjs`) behind Alertmanager's
      `oncall-webhook` receiver, forwarding to `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` from the
      deployment secret store (unit-tested locally, `local-sink` without a URL); real firing and
      delivery to the configured pager/chat/email still require the target environment and a
      synthetic-alert test. The opt-in Terraform cloud path (AMP workspace, SNS receiver, rule
      namespace, ADOT collector sidecar, CloudWatch operations dashboard and ECS/ALB/SNS-delivery
      alarms) is defined and static-checked only; AMP ingestion, SNS delivery, Managed Grafana and
      firing remain unverified until `terraform apply` in a real account.
- [ ] Backups + object-storage lifecycle/immutability; Redis/ElastiCache TLS; S3/CloudFront media
      and private seller-photo S3 bucket/KMS (Terraform-wired, static-checked; runtime pending
      first apply) wiring verified at runtime (not only static checks).
- [ ] `Velora.Finance` staff training for MVP-0 bank-transfer verification, MVP-1 sandbox
      reconciliation, refunds/disputes, and CSV export handling.

## Payments / legal / content

- [ ] Real PSP contract signed and Sandbox-proven: Stripe selected in ADR-007 (2026-12-31), adapter
      implemented and unit/simulator-tested, Production refuses `demo-hosted` (already enforced at
      startup). Still required: signed contract, Legal/PCI review, real test-mode keys + real
      webhook secret only in the secret manager, hosted-checkout completion in the real Sandbox,
      real Stripe webhook delivery/refund runs (`tools/payments/stripe-sandbox-harness.mjs`), and
      switching Production from MVP-0 manual bank transfer to Stripe.
- [ ] Legal/privacy/terms/refund/consent reviewed for target markets; KYC/sanctions decision
      recorded; PCI SAQ-A scope confirmed with the PSP.
- [ ] Public catalog publication gate on (`Catalog:Visibility:RequirePublishedForPublicReads=true`)
      with only reviewed Published vehicles/media; no draft/archived leak; Persian/English content,
      RTL/LTR, pricing and disclosures reviewed.
- [ ] Real data set loaded through approved import/review workflow (no unverified specs or prices);
      operational admin/sales accounts with MFA and least-privilege roles verified.
- [ ] `Payments:WebhookSecret`, database credentials, SMTP/S3 credentials exist only in the secret
      manager; no real secrets in repo/appsettings; gitleaks clean.
- [ ] Security sign-off: DAST/ZAP-lite or external pen-test on staging, ASVS L2 review of payment/
      admin surfaces, CSP/HSTS/headers verified, zero Critical/High at release.

## Soft-launch / incident readiness

- [ ] On-call rotation + escalation contacts + Alertmanager receiver tested (page vs ticket).
- [ ] Runbooks linked from alerts verified: SLO/incident, deploy/rollback, CI/CD release/rollback
      (`runbooks/ci-cd.md`), database restore, outbox relay/replay, email delivery, payment
      reconciliation, audit log query.
- [ ] KPI dashboard live (search-to-lead, quotation→payment→order conversion, outbox lag, error
      budget burn); weekly review owner named.
- [ ] Feature flags / kill switches for payments and public listing publication exercised in
      staging.
- [ ] Go/No-Go meeting with product, engineering, finance, security, legal signed off; rollback
      decision maker and launch window agreed.

## Known local environment limits

Docker/WSL daemon, cloud Terraform apply, real PSP sandbox, staging DNS/TLS, DAST/pen-test,
GitHub Actions execution on HEAD, GitHub branch protection/environments/required reviewers/secrets
configuration, GHCR/ECR push/sign/SBOM attestation, a true PITR drill (the drill procedure/evidence
template is in `runbooks/database-restore.md`), and real S3/MinIO presigned-upload runtime cannot
be executed in this workspace. AVIF encoding is unavailable in the current dependency set and
tiles/360 are deferred. Everything marked `[ ]` above is an external verification or decision, not
hidden by code/tests.
