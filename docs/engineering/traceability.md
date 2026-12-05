# Traceability MVP ↔ Story ↔ ADR (§۴۱.۱۲)

| برش MVP (ADR-018) | فاز | Story/کار | ADR | DoD/Gate |
|---|---|---|---|---|
| MVP-0 کاتالوگ | ۳ | Brand→Model→Generation→Trim→Year + Spec + Publish + Media + Import + SEO + Source Badge | ADR-006/012 | G2 ≥۵۰ Trim |
| MVP-0 جستجو/مقایسه | ۴ | Search/Facet/Autocomplete + Compare + Favorites/Garage + P95 | ADR-005/016 | P95<۳۰۰ + E2E |
| MVP-0 Lead/CRM | ۴/۷ | Lead + notify + pipeline minimal + assignment | ADR-006 | demo + IDOR |
| MVP-0 پیش‌فاکتور دستی | ۶ | manual quote PDF + template + hash | ADR-007 | PDF |
| MVP-0 پرداخت حواله | ۶ | bank transfer + proof + manual finance confirm | ADR-007 | confirm |
| MVP-0 پنل ادمین | ۷ | minimal admin + RBAC + audit | ADR-004 | permission tested |
| MVP-0 SEO/i18n | ۱/۳ | SSR/prerender + sitemap + JSON-LD + 2 lang | ADR-003 + i18n | Lighthouse + hreflang |
| MVP-0 امنیت/obs | ۰/۲ | headers + audit + observability base + security | ADR-004 + §۱۶/۲۹ | threat + tests |
| MVP-1 Identity | ۲ | full + MFA/Passkey + object-level | ADR-004 | IDOR + Brute |
| MVP-1 Inventory/Pricing | ۵ | physical + VIN + hold/reservation + price book + FX + tax + estimate | ADR-006/015 | concurrency + snapshot |
| MVP-1 Commerce | ۶ | purchase + versioned quote + order state machine + Saga + contract | ADR-015 | G3 E2E + concurrency |
| MVP-1 Payment | ۶ | hosted checkout + deposit + webhook + reconciliation | ADR-007 | replay + daily |
| MVP-1 Reporting | ۷ | 5 reports + rebuild | ADR-016 | reports |
| MVP-1 Search indep + fallback | ۴ | read model + fallback | ADR-016 + ADR-005 | sync lag + fallback |
| Launch | L | pen test + legal + PITR + SLO + k6 + soft launch | ADR-009 + §۲۷ | G4/G5 |
| C1..C8 | C | §۳۴.۱۱ | ADR-010/011/... | per DoD |

Story format + DoR `docs/engineering/definition-of-ready.md`. 
