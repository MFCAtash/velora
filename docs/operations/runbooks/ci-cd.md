# Runbook — CI/CD، انتشار و Rollback

- **Severity:** عملیاتی/انتشار · **Owner:** Engineering / Release · **On-call:** طبق `on-call.md`
- **Workflowها:** [`ci.yml`](../../../.github/workflows/ci.yml)، [`nightly.yml`](../../../.github/workflows/nightly.yml)، [`cd.yml`](../../../.github/workflows/cd.yml)
- **گارد ایستا:** `pnpm run security:ci` (`tools/security/check-ci-workflows.mjs` + `tools/security/lib/ci-guardian.mjs`)
- **مستندات مرتبط:** [`quality-gates.md`](../../security/quality-gates.md) · [`launch-readiness.md`](../launch-readiness.md) · [`cloud-deploy.md`](cloud-deploy.md) · [`migration-job.md`](migration-job.md) · [`database-restore.md`](database-restore.md)

> **وضعیت صادقانه (۲۰۲۶-۱۲-۳۱):** همهٔ ویرایش‌های این فاز static هستند: YAML با PyYAML parse شد،
> `security:ci` و تست‌های Node پاس شدند و SHA اکشن‌ها از GitHub API گرفته شد. **هیچ اجرای واقعی
> GitHub Actions روی HEAD، build/push ایمیج در GHCR، publish به registry، اسکن Trivy روی ایمیج
> واقعی، cosign/attestation واقعی، branch protection یا محیط‌های GitHub تأیید نشده‌اند.**
> پیکربندی‌های Settings/environments/secrets در GitHub UI انجام می‌شوند و در repo قابل تأیید نیستند.

## ۱) نقشهٔ workflowها

### `ci.yml` — گیت‌های PR

Triggerها: `pull_request`، `push` روی `main`، `workflow_dispatch` · concurrency با cancel · دسترسی
پیش‌فرض `permissions: contents: read` (فقط jobهای CodeQL و Docker دسترسی محدود اضافه دارند) ·
همهٔ jobها `timeout-minutes` دارند · همهٔ `uses:` به SHA کامل ۴۰ رقمی با کامنت نسخه پین شده‌اند.

| Job ID | نام نمایشی (required check پیشنهادی) | نکته |
|---|---|---|
| `backend` | Build & test (.NET) | PG 17 با `--data-checksums` و locale `C.UTF-8`؛ unit + architecture + integration؛ `coverage-gate` (line ≥81٪ / branch ≥62٪)؛ آرتیفکت `test-results` |
| `web` | Build (web) | `pnpm quality:test`، `security:ci`، lint/lint:css/lint:i18n/lint:forbidden/typecheck/build/web:size |
| `web-quality` | Frontend quality (Quality Suite, Storybook, PWA) | Quality specs (شامل `phase2-*`)، cross-browser smoke، Storybook a11y، PWA |
| `e2e` | E2E (Playwright, live API) | API زنده + PostgreSQL؛ آرتیفکت `e2e-artifacts` |
| `security` | Security (vuln + secret + sbom) | `dotnet list package --vulnerable`، gitleaks با `GITLEAKS_ENABLE_COMMENTS: "false"`، SBOM CycloneDX |
| `codeql` | SAST (CodeQL) | فقط وقتی `github.event.repository.visibility == 'public'`؛ `security-events: write` |
| `format` | Format & analyzers | `dotnet format --verify-no-changes` |
| `data` | Vehicle data validation | `pnpm data:validate` |
| `link-check` | Markdown link check (§43.7) | لینک‌های Markdown |
| `migrations` | Migration job (PostgreSQL 17) | تست‌های آفلاین DB، `check-sql`، `check-migration-safety`، apply+seed+verify، backup/restore drill |
| `docker` | Docker artifacts (config + nginx) | `docker compose config -q`، `nginx -t`، build ایمیج API |
| `openapi` | OpenAPI contract artifact | export و `--check` بدون drift |
| `lighthouse` | Lighthouse (preview) | headers/DAST-lite، `build:ssg`، `verify-ssr`، Lighthouse، build web image |
| `infra` | Infra (terraform fmt + validate + static security checks) | Terraform 1.17.3 (root + bootstrap)، گاردهای data-protection/media/seller-photos/budget/runtime/CI |
| `perf-smoke` | Perf smoke (k6, manual) | فقط `workflow_dispatch`؛ از `vars.STAGING_BASE_URL` استفاده می‌کند (نه `VELORA_STAGING_URL`) |

### `nightly.yml` — بررسی‌های عمیق شبانه

Triggerها: `schedule` (cron) + `workflow_dispatch` · `permissions: contents: read` ·
jobهای `e2e-dast-ssr`، `perf`، `cross-browser`، `security-audit` · همه timeout دارند.
لیست Quality specs در `cross-browser` با `ci.yml` هم‌تراز است (هر پنج spec فاز ۲:
`phase2-account`، `phase2-cart`، `phase2-payments`، `phase2-load-more`، `phase2-sharing`).

### `cd.yml` — انتشار دستی با تأیید Production

فقط `workflow_dispatch` · `permissions: contents: read` در سطح workflow · همهٔ jobها timeout دارند.
گراف وابستگی‌ها:

```text
verify
  → migrate (staging)
      → docker (needs: verify, migrate)
          → deploy-staging (needs: docker, migrate)
              ├─ rollback-staging (فقط اگر deploy-staging fail شود)
              └─ migrate-production (environment: production)
                   → deploy-production (environment: production; needs: docker, deploy-staging, migrate-production)
                       └─ rollback-production (فقط اگر deploy-production fail شود)
```

- `verify`: build + تست‌های Unit/Architecture/Integration با PG 17 هم‌locale CI، coverage gate،
  vulnerable packages، gitleaks، SBOM سطح repo، و گارد `check-ci-workflows.mjs`.
- `migrate` / `migrate-production`: **جدا از app startup**؛ به‌ترتیب تست‌های آفلاین DB →
  `check-sql` → `check-migration-safety` → `apply-migrations.sh --seed` (backup، migration، seed،
  verify strict، marker `artifacts/db-apply.json`) → آپلود marker. `velora_dev` در Staging/Production
  رد می‌شود.
- `docker`: build/push ایمیج‌های `velora-api` و `velora-web` با تگ `github.sha`؛ Trivy scan
  Critical/High با `ignore-unfixed: true` و `exit-code: "1"` روی **digest**؛ تولید SBOM
  CycloneDX برای هر ایمیج؛ `cosign sign --yes` keyless روی digest؛
  `actions/attest-build-provenance` و `actions/attest-sbom` با `push-to-registry: true` برای هر
  دو ایمیج؛ آپلود `image-sboms` (`api-sbom.cdx.json`، `web-sbom.cdx.json`). payload استقرار
  (`apiDigest`/`webDigest`) از outputهای digest می‌آید، نه tag.
- `deploy-staging`: `STAGING_DEPLOY_HOOK`/`STAGING_DEPLOY_TOKEN` → smoke (`SMOKE_BASE` =
  `vars.STAGING_BASE_URL`) → k6 (`VELORA_BASE_URL`) → ثبت `vars.STAGING_LAST_GOOD_SHA` با
  `RELEASE_TOKEN`.
- `deploy-production`: همان مسیر با `PRODUCTION_*` و `vars.PRODUCTION_BASE_URL`؛ نیازمند تأیید
  محیط `production` و موفقیت `migrate-production`.
- rollbackها فقط با شرط `failure() && needs.<deploy>.result == 'failure'` اجرا می‌شوند؛
  `tools/deploy/rollback.sh` به `ROLLBACK_HOOK`، `DEPLOY_TOKEN` و `LAST_GOOD_SHA` (باید SHA معتبر
  و متفاوت از SHA فعلی باشد) نیاز دارد و سپس smoke سلامت را چک می‌کند.

### `dependabot.yml`

به‌روزرسانی هفتگی (دوشنبه) برای `github-actions`، `nuget`، `npm` و `docker` با گروه‌بندی
minor/patch. Dependabot کامنت نسخهٔ کنار SHA پین‌شده را هم به‌روز می‌کند؛ بازبینی PRهای آن
دستی است و تا میزبانی repo روی GitHub اجرای آن تأیید نشده است.

## ۲) پیکربندی لازم در GitHub (دستی — هنوز انجام/تأیید نشده)

### Branch protection / ruleset

برای `main` (و شاخهٔ انتشار مثل `release/2026-12` در صورت استفاده):

1. Require pull request + حداقل یک review تأییدشده؛ dismiss stale approvals؛ require conversation
   resolution؛ جلوگیری از force-push و deletion.
2. Required status checks: همهٔ jobهای غیرشرطی `ci.yml` (به نام نمایشی یا job ID که GitHub نشان
   می‌دهد): `Build & test (.NET)`، `Build (web)`، `Frontend quality (Quality Suite, Storybook, PWA)`،
   `E2E (Playwright, live API)`، `Security (vuln + secret + sbom)`، `Format & analyzers`،
   `Vehicle data validation`، `Markdown link check (§43.7)`، `Migration job (PostgreSQL 17)`،
   `Docker artifacts (config + nginx)`، `OpenAPI contract artifact`، `Lighthouse (preview)`،
   `Infra (terraform fmt + validate + static security checks)`.
   `SAST (CodeQL)` را در repo عمومی اضافه کنید؛ `Perf smoke (k6, manual)` شرطی/دستی است و نباید
   required باشد. `nightly.yml` required نیست.
3. Require branches up to date before merge (اختیاری اما توصیه‌شده) و require status checks
   برای administrators یا حداقل محدودکردن bypass.

### GitHub Environments

| Environment | Deployment branches | Protection |
|---|---|---|
| `staging` | شاخهٔ انتشار/main | تأییدکننده اجباری توصیه‌شود؛ دسترسی secrets فقط برای همین محیط |
| `production` | شاخهٔ انتشار/main | **Required reviewers اجباری** (حداقل یک نفر، ترجیحاً دو نفر و جلوگیری از self-review)؛ wait timer اختیاری؛ secrets فقط برای همین محیط |

اگر `production` لازم‌التأیید نباشد، `migrate-production` و `deploy-production` بلافاصله پس از
موفقیت staging اجرا می‌شوند. این تنظیم در repo نیست و باید در Settings → Environments بررسی شود.

### Secrets / Variables

| نام | نوع | مصرف‌کننده | توضیح |
|---|---|---|---|
| `STAGING_DB` / `PRODUCTION_DB` | Secret | `migrate` / `migrate-production` | connection string واقعی؛ `velora_dev` رد می‌شود |
| `STAGING_DEPLOY_HOOK` / `STAGING_ROLLBACK_HOOK` / `STAGING_DEPLOY_TOKEN` | Secret | `deploy-staging` / `rollback-staging` | هوک provider؛ token اختیاری/مطابق provider |
| `PRODUCTION_DEPLOY_HOOK` / `PRODUCTION_ROLLBACK_HOOK` / `PRODUCTION_DEPLOY_TOKEN` | Secret | `deploy-production` / `rollback-production` | هوک provider |
| `RELEASE_TOKEN` | Secret | ثبت `*_LAST_GOOD_SHA` | توکن با اجازهٔ نوشتن repository variables (`gh variable set`) |
| `Payments__*` و سایر secretهای runtime | Secret | app runtime | فقط در secret manager محیط؛ در workflowها نیست |
| `STAGING_BASE_URL` | Variable | `deploy-staging`، rollback staging، `ci.yml` perf-smoke | URL پایه staging |
| `STAGING_API_ORIGIN` / `SITE_ORIGIN` | Variable | prerender ایمیج web | API origin staging و origin سایت |
| `PRODUCTION_BASE_URL` | Variable | `deploy-production`، rollback production | URL پایه production |
| `STAGING_LAST_GOOD_SHA` / `PRODUCTION_LAST_GOOD_SHA` | Variable | rollbackها | توسط `cd.yml` نوشته می‌شوند؛ مقدار اولیه با دست تعیین شود |

`GITHUB_TOKEN` خودکار است؛ job `docker` مجوزهای `packages: write`، `id-token: write`،
`attestations: write`، `contents: read` را دارد. متغیر قدیمی `VELORA_STAGING_URL` دیگر استفاده
نمی‌شود؛ `SMOKE_BASE` قرارداد `tools/deploy/smoke.sh` است. secrets محیطی را در محیط مربوطه
(نه repo-wide) نگه دارید و دسترسی Environment را محدود کنید. GitHub Actions را روی
Actions → General به default token read-only و اجازهٔ محدود به actionهای تأییدشده تنظیم کنید.

### Registry / attestation caveats

- پیش‌فرض `cd.yml` رجیستری **GHCR** است (`ghcr.io/<owner>/velora-api` و `velora-web`). اگر ECR
  انتخاب شد، `REGISTRY`، login و hook باید تغییر کند؛ ECR Immutable را جداگانه فعال کنید.
- **Artifact attestations** گیت‌هاب فقط در repo عمومی (همهٔ پلن‌ها) یا repo خصوصی/داخلی روی
  GitHub Enterprise Cloud در دسترس است. اگر repo خصوصی روی Free/Pro/Team باشد، stepهای
  `attest-build-provenance`/`attest-sbom` ممکن است fail شوند؛ باید repo عمومی شود، GHEC
  استفاده شود یا این محدودیت با تصمیم آگاهانه حل شود (بدون دور زدن بی‌صدا).
- تگ‌های `postgres:17` در `services` به digest پین نشده‌اند (فقط actionها پین شده‌اند)؛
  در صورت نیاز به سخت‌گیری بیشتر، image digest را جداگانه پین کنید.
- `codeql` فقط روی repo عمومی اجرا می‌شود؛ در repo خصوصی این job skip می‌شود.

## ۳) رویهٔ انتشار

1. اطمینان از سبزبودن CI روی **همان SHA** (شاخهٔ انتشار/main) و بازبینی تغییرات migration.
2. اجرای دستی:
   ```bash
   gh workflow run cd.yml --ref release/2026-12
   gh run list --workflow=cd.yml --limit=5
   gh run watch <run-id>
   ```
3. staging: `migrate` → `docker` → `deploy-staging` (hook + smoke + k6) → ثبت
   `STAGING_LAST_GOOD_SHA`. در خطای deploy/smoke، `rollback-staging` به last-good hook می‌زند و
   smoke را دوباره چک می‌کند.
4. production: `migrate-production` پس از تأیید reviewer محیط `production` اجرا می‌شود (backup +
   migrations + seed + verify + marker)؛ سپس `deploy-production` با digestهای همان run، smoke و
   k6؛ در پایان `PRODUCTION_LAST_GOOD_SHA` ثبت می‌شود. در خطای deploy/smoke،
   `rollback-production` اجرا می‌شود.
5. توجه: خطای مرحلهٔ ثبت `*_LAST_GOOD_SHA` هم کل job را fail می‌کند و rollback را trigger
   می‌کند (رفتار محافظه‌کارانه). اگر migration شکست بخورد، deploy انجام نمی‌شود و rollback
   خودکار اجرا نمی‌شود؛ باید forward-fix یا restore طبق `database-restore.md` تصمیم‌گیری شود.

### Verify امضا، provenance و SBOM

پس از یک اجرای واقعی (هنوز انجام نشده)، با digest واقعی:

```bash
# Provenance attestation (SLSA)
gh attestation verify oci://ghcr.io/<owner>/velora-api@sha256:<digest> \
  --repo <owner>/<repo> \
  --predicate-type https://slsa.dev/provenance/v1 \
  --signer-workflow <owner>/<repo>/.github/workflows/cd.yml \
  --source-digest <git-sha>

# SBOM attestation (CycloneDX)
gh attestation verify oci://ghcr.io/<owner>/velora-web@sha256:<digest> \
  --repo <owner>/<repo> \
  --predicate-type https://cyclonedx.org/bom \
  --signer-workflow <owner>/<repo>/.github/workflows/cd.yml

# Keyless cosign signature روی digest
cosign verify ghcr.io/<owner>/velora-api@sha256:<digest> \
  --certificate-identity-regexp '^https://github.com/<owner>/<repo>/.github/workflows/cd\.yml@refs/(heads|tags)/.+$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com

# Trivy scan محلی روی همان digest
trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 \
  ghcr.io/<owner>/velora-api@sha256:<digest>
```

اگر attestation در registry ذخیره شده باشد، `--bundle-from-oci` را به `gh attestation verify`
اضافه کنید. SBOMها به‌صورت آرتیفکت `image-sboms` در همان run هم آپلود می‌شوند.

### Rollback دستی (وقتی job خودکار اجرا نشده)

1. مقدار `vars.STAGING_LAST_GOOD_SHA` / `vars.PRODUCTION_LAST_GOOD_SHA` را بخوانید
   (`gh variable get ...`) و مطمئن شوید SHA معتبر و مخالف SHA فعلی است.
2. با همان قرارداد `tools/deploy/rollback.sh` (نیازمند `ROLLBACK_HOOK`، `DEPLOY_TOKEN`،
   `LAST_GOOD_SHA`) rollback را اجرا کنید:
   ```bash
   ROLLBACK_HOOK=... DEPLOY_TOKEN=... LAST_GOOD_SHA=<sha> bash tools/deploy/rollback.sh
   SMOKE_BASE=https://<env-base-url> bash tools/deploy/smoke.sh
   ```
3. سلامت، لاگ‌ها/ALB و SLO را بررسی و incident را ثبت کنید. rollback دیتابیس خودکار نیست؛
   در صورت نیاز طبق `database-restore.md` و تصمیم مالک سیستم عمل کنید.

## ۴) محدودیت‌ها

- GitHub Actions روی HEAD اجرا نشده؛ Docker/WSL در این محیط نیست و push/registry/attestation
  واقعی تأیید نشده است.
- branch protection، محیط‌ها، required reviewers، secrets/vars و immutability رجیستری
  پیکربندی‌های GitHub هستند و باید پیش از اولین انتشار واقعی تنظیم و مستند شوند.
- Dependabot تا میزبانی repo روی GitHub اجرا نشده و PRهای آن نیازمند review هستند.
- اجرای CodeQL، Trivy روی ایمیج واقعی، scan-on-push رجیستری و آزمون k6/smoke روی staging
  همچنان به محیط واقعی وابسته‌اند.
