# ماتریس مجوز — نقش × منبع × عملیات (§۴۱.۱۰، §۱۶، §۱۷، §۳۴.۴/۳۴.۹)

RBAC + **Object-level** + **Policy-Based**. نقش‌ها (§۳۴.۴): `Customer`, `SalesAgent`, `SalesManager`, `InventoryManager`, `ContentEditor`, `Finance`, `Support`, `Admin`. ماژول‌ها (§۱۹). هر تغییر حساس **Audit**.

| منبع | Customer | SalesAgent | SalesManager | InventoryManager | ContentEditor | Finance | Support | Admin |
|---|---|---|---|---|---|---|---|---|
| Catalog (read) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Catalog (write/publish) | — | — | — | — | ✅ | — | — | ✅ |
| Media | — | — | — | — | ✅ | — | — | ✅ |
| Vehicle/Inventory | ✅(masked) | ✅ | ✅ | ✅ | read | read | read | ✅ |
| **VIN full** | — | — | — | step-up | — | — | — | step-up + audit |
| Price/Pricing (read) | ✅ | ✅ | ✅ | read | — | ✅ | read | ✅ |
| Price change | — | — | — | — | — | step-up | — | step-up + 2-person |
| Listing/Commerce | own | assigned | ✅ | read | — | read | read | ✅ |
| PurchaseRequest/Lead | own | assigned | ✅ | read | — | read | ✅ | ✅ |
| Quotation | own | assigned | ✅ | read | — | ✅ | read | ✅ |
| Order | own | assigned | ✅ | read | — | read | read | ✅ |
| Order status transition | — | assigned | ✅ | — | — | ✅ | read | ✅ |
| Payment (read) | own | read | read | — | — | ✅ | read | ✅ |
| Payment confirm/reconcile | — | — | — | — | — | ✅ | — | ✅ |
| Refund/Dispute | request | read | ✅ | — | — | ✅ | ✅ | ✅ |
| Reservation/Hold | own | assigned | ✅ | ✅ | — | read | read | ✅ |
| Inspection (record) | — | — | read | ✅ | — | — | — | ✅ |
| CRM Lead/Pipeline | own | assigned | ✅ | — | — | read | ✅ | ✅ |
| Customer/User | own | limited | limited | — | — | — | read | ✅ |
| KYC | own | read | read | — | — | read | read | ✅ + audit |
| Audit Log | — | — | — | — | — | read | read | ✅ |
| Admin panel | — | — | — | — | — | — | — | ✅ (MFA + allowlist) |
| Impersonation | — | — | — | — | — | — | — | controlled + audit |
| Reports | — | own | ✅ | ✅ | — | ✅ | ✅ | ✅ |
| Settings/FeatureFlag | — | — | — | — | — | — | — | ✅ |

**Object-level:** SalesAgent فقط لید/سفارش مختص خود؛ Customer فقط داده‌ی خود. **IDOR matrix تست‌شده** (فاز ۲/۶). **Step-up** برای تغییر حساب بانکی، قیمت، VIN، Impersonation. **No card data.**
