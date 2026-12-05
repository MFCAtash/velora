# سیاست Secrets

- **هرگز** secret در repo/PR/CI لاگ/پیام/تست sample. `.env.example` فقط مستند؛ `.env` gitignore; `appsettings` بدون secret.
- **Secret Manager** production (cloud secret store / Vault); `dotnet user-secrets` dev; CI secrets; **least scope**; **rotation**; **audit**; محدودیت دسترسی; no hardcoded connection strings.
- دسته‌های secret: DB/cache/Redis، **MinIO/S3**، **SMTP/email**، **OTLP**، **VIN encryption key (`key_version`)**، **HMAC blind-index key**، **PSP/webhook secret**، **OIDC client secret**، **MFA**، **admin allowlist**، **CDN Surrogate key**.
- **VIN blind-index key + encryption key** جدا؛ rotation + backfill + `key_version`; KMS.
- **no card data**; PSP Hosted Checkout + webhook verification secret.
- CI **secret scan** (gitleaks/trufflehog) + `dotnet list package --vulnerable` + SBOM. → `docs/security/security-policy.md`.
