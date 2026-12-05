# ۱۰ سناریوی اول (Runbook + G4)

| # | سناریو | اقدام اصلی |
|---|---|---|
| 1 | Database unavailable / slow | check ready, failover, pool, PITR restore (RTO/RPO) |
| 2 | Redis down | degrade (no hard dependency; truth=PostgreSQL) |
| 3 | Hangfire/Outbox backlog | inspect queue, retry, **dead-letter**, replay |
| 4 | Outbox relay down | restart, SKIP LOCKED safe, no duplicates (Inbox) |
| 5 | Search index stale | rebuild alias swap, reindex |
| 6 | Payment webhook replay/failure | verify signature, Inbox, reconciliation job |
| 7 | Order stuck / reservation expired | inspect Saga, compensation, release hold, admin |
| 8 | Security incident / secret leak | rotate secrets, revoke, audit, notify, incident |
| 9 | Deploy failed | rollback (blue-green/rollback), migration rollback plan |
| 10 | Elevated errors / SLO burn | mitigate, alert, incident, postmortem |

هر سناریو → `template.md` پر شود. **تمرین واقعی + بازیابی (G4).**
