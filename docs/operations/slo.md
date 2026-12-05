# سیاست SLO + گزارش ماهانه (§۴۱.۹ + §۲۹ + §۳۴.۱۰)

| سرویس | SLI | هدف SLO | پنجره |
|---|---|---|---|
| API کلی | availability | 99.9% | 30d |
| API latency | P95 | < 500ms | 30d |
| **Search** | P95 | **< 300ms** | 30d |
| Catalog SSR/صفحه | TTFB/LCP | TTFB≤800ms / LCP≤2.5s | 30d |
| **Outbox sync** | event→index lag P95 | **≤ 5s** | 30d |
| Payment/Order | correctness | no lost/double | 30d |
| Webhook | delivery success | ≥ 99% + retry/DLQ | 30d |
| Restore | RTO/RPO | تمرین واقعی (G4) | quarterly |

**Error budget + burn-rate alert** + SLO فعال (G4) + on-call + runbook. **گزارش ماهانه** وضعیت + breach + اقدام. **Performance budget route-based** + Lighthouse CI + size-limit (§۴۴.۴) + k6 (G4).
