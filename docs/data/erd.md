# ERD تأییدشده‌ی دامنه‌ی اصلی + مثال‌های واقعی (§۴۱.۴ + §۱۰ + §۱۸ + ADR-006)

هر ماژول **schema جدا + migration جدا**؛ schema `infra` Outbox مشترک (ADR-017). 

## هسته (مالکیت §۱۰.۱)
```
Catalog(schema catalog): brands, brand_translations, vehicle_models, generations, variants(trims),
   model_years, specifications(spec_defs), vehicle_specifications, categories, slugs, publish_state, verification
Inventory(schema inventory): vehicles(vin_ciphertext,vin_blind_index UNIQUE,vin_last4,key_version,color,options,location),
   inventory_records, inventory_holds(soft,ttl,capacity), reservations(hard,UNIQUE vehicle_id WHERE status='Active'),
   stock_movements
Pricing(schema pricing): price_books, vehicle_prices, pricing_rules, additional_costs, exchange_rates(1 active/book), price_history
Commerce(schema commerce): listings, purchase_requests, quotations(versioned,snapshot,expires,accepted), orders,
   order_items, status_history, allowed_transitions, delivery_records, order_number(VEL-YYYY-NNNNNN)
Payments(schema payments): payments(idempotency_key UNIQUE), payment_transactions, refunds(sum<=paid), disputes, reconciliation
Search(schema search): search_documents(versioned), synonyms, facet_config
Reporting(schema reporting): order_facts, quotation_funnel, inventory_snapshot, sales_daily (append/replace)
Crm(schema crm): leads(pipeline,assignment,activities,followups,lost_reasons), sales_agents
Identity(schema identity): users, roles, permissions, sessions, devices, mfa_factors, consents(versioned), contacts
Media(schema media): media_files(license,source,expires_at,mime,scan,category,order,signed_url)
infra(schema infra): outbox_messages(module,...), inbox_messages(consumer,message_id UNIQUE,...), idempotency_keys,
   __ef_migrations_history, audit_events(category security|change, changes jsonb, hash chain), ...
```

## قواعد (§۱۱ + §۱۰ + ADR-006)
- **Catalog هرگز VIN/مکان/قیمت/Listing ندارد؛ Inventory هرگز قیمت ندارد؛ Commerce قیمت snapshot و مالک محاسبه نیست.**
- **VIN** encrypted + blind + key_version + ISO3779 + Permission + Audit. **unique فقط blind.**
- حذف والد با فرزند فعال ممنوع؛ تغییر وضعیت فقط متد رفتاری + allowed transitions. **1 Vehicle = max 1 Active Reservation.**
- **soft-delete vs unique** تناقض-free (§۴۳). concurrency token. tenant-less (no multi-tenant MVP).
- مثال واقعی: `Brand BMW → VehicleModel M5 → Generation G90 → Variant M5 → ModelYear 2026 → Vehicle (vin...,location) → Listing(market AE) → PriceBook AED → Order`. 

فاز ۳: ERD نهایی + مثال + Snapshot test + Schema Vehicle SEO. (الان `InitialCreate` Catalog/Brands + `infra`.)
