# IaC (§۳۱ + §۶.۲.۴ + ADR-009)

هدف: زیرساخت به‌صورت **Infrastructure-as-Code**؛ **Secret Manager**؛ **least privilege**; **environment separation**; **no secrets in code**; **rollback**; **SBOM**; **SLO**. 

- ابزار پیشنهادی: **Terraform** یا **Pulumi**. 
- ساختار پیشنهادی:
```
infra/
  terraform/
    environments/{dev,staging,prod}/
    modules/{network,database,cache,storage,secrets,observability,cdn,api}/
    backend.tf  # remote state + locking
  policies/     # OPA/conftest
  README.md
```
- **Remote state**; provider lock; **plan/apply**; **drift detection**; **PR review**. 
- **Secrets**: Secret Manager/Vault; never in Terraform state plaintext; `terraform output sensitive`. 
- **CI/CD**: `fmt`, `validate`, `plan`, `apply`, **security scan (checkov/tfsec)**. 
- **PostgreSQL provisioning** must set **UTF-8 + non-C LC_CTYPE** (pg_trgm Persian, `docs/poc`) + `CREATE EXTENSION pg_trgm/unaccent`. **backup/PITR + restore drill (G4).** 
- **ADR-009** hosting + budget + region + multi-region/DR. **Status: skeleton; not runtime-verified (no cloud + no Docker in this environment).**
