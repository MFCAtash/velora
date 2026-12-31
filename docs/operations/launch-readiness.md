# Soft-launch readiness (Phase 10) — Go/No-Go checklist

Owner: product + engineering + finance + legal. Status values are **evidence-based**: an item is
only checked when it has run against the target environment, not merely because code/config exists.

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
- [x] Local read-load probe (`pnpm perf:probe`, see `docs/operations/load-testing.md`) against the
      local API for tooling sanity only — not a capacity baseline.
- [x] Payments MVP-0 + MVP-1 seam tests (`Phase6Mvp0SalesTests`, `Phase7PaymentsTests`,
      `PaymentIntentTests`, `StripeCheckoutPaymentMethodTests`); no card data stored. The `stripe`
      adapter (hosted checkout, webhook signature `t=...,v1=...`, full refund via provider, payment
      invoice PDF) is sandbox-ready in code, but no real Stripe sandbox/contract test has run.
- [x] Catalog media presigned upload backend (`/media/presign` + `/media/complete`, direct PUT to
      quarantine, Local returns explicit `409 media.presign.unavailable` with multipart fallback)
      covered by `CatalogVehicleMediaApiTests` and `CatalogVehicleMediaS3ApiTests` against fake S3;
      real S3/MinIO runtime and a web UI client for presign remain unverified.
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
- [ ] RDS PostgreSQL 17 with PITR retention ≥ 14 days, encryption, deletion protection; a timed
      restore drill with recorded evidence (RPO ≤ 15m / RTO ≤ 60m target; see
      `runbooks/database-restore.md`).
- [ ] Migration job run separately from app startup; marker `artifacts/db-apply.json` verified;
      rollback/forward-fix procedure rehearsed.
- [ ] Staging deploy hook (`STAGING_DEPLOY_HOOK`/`STAGING_ROLLBACK_HOOK`), `tools/deploy/smoke.sh`
      passing, rollback to `vars.STAGING_LAST_GOOD_SHA` proven. `cd.yml` now also defines the
      production gated path (`production` environment/manual approval, `migrate-production`,
      deploy + smoke/k6, rollback to `vars.PRODUCTION_LAST_GOOD_SHA`) and orders
      `migrate -> prerender/web image -> deploy`; workflow YAML is validated statically only, no
      GitHub Actions run has executed it on HEAD.
- [ ] Images signed keyless by digest (cosign), provenance attested, Trivy Critical/High gate
      clean; registry immutability enabled.
- [ ] Prometheus targets healthy; `infra/observability/alert-rules.yaml` loaded; alert firing and
      Alertmanager on-call delivery tested; Grafana provisioning (`infra/observability/grafana`)
      shows the SLO overview dashboard from real scrapes. The wiring now includes the
      `alert-forwarder` sidecar (`tools/ops/alert-forwarder.mjs`) behind Alertmanager's
      `oncall-webhook` receiver, forwarding to `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` from the
      deployment secret store (unit-tested locally, `local-sink` without a URL); real firing and
      delivery to the configured pager/chat/email still require the target environment and a
      synthetic-alert test.
- [ ] Backups + object-storage lifecycle/immutability; Redis/ElastiCache TLS; S3/CloudFront media
      wiring verified at runtime (not only static checks).
- [ ] `Velora.Finance` staff training for MVP-0 bank-transfer verification, MVP-1 sandbox
      reconciliation, refunds/disputes, and CSV export handling.

## Payments / legal / content

- [ ] Real PSP chosen (ADR-007 two-provider weighted evaluation + Sandbox + contract); real
      `IPaymentMethod` adapter + webhook secret in secret manager; Production refuses `demo-hosted`
      (already enforced at startup). A `stripe` adapter is implemented and unit-tested as
      sandbox-ready (not a signed contract), but it has not run against Stripe sandbox; webhook
      secret/keys must be injected via secret manager.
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
- [ ] Runbooks linked from alerts verified: SLO/incident, deploy/rollback, database restore,
      outbox relay/replay, email delivery, payment reconciliation, audit log query.
- [ ] KPI dashboard live (search-to-lead, quotation→payment→order conversion, outbox lag, error
      budget burn); weekly review owner named.
- [ ] Feature flags / kill switches for payments and public listing publication exercised in
      staging.
- [ ] Go/No-Go meeting with product, engineering, finance, security, legal signed off; rollback
      decision maker and launch window agreed.

## Known local environment limits

Docker/WSL daemon, cloud Terraform apply, real PSP sandbox, staging DNS/TLS, DAST/pen-test,
GitHub Actions execution on HEAD, a true PITR drill (the drill procedure/evidence template is in
`runbooks/database-restore.md`), and real S3/MinIO presigned-upload runtime cannot be executed in
this workspace. AVIF encoding is unavailable in the current dependency set and tiles/360 are
deferred. Everything marked `[ ]` above is an external verification or decision, not hidden by
code/tests.
