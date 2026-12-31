# فهرست تصمیم‌های معماری (ADR)

هر تصمیم برگشت‌ناپذیر یا پرهزینه باید ADR داشته باشد. شماره‌ها با نقشه راه v4.2 هم‌تراز
هستند و هرگز بازاستفاده نمی‌شوند. فایل جدید را از [`template.md`](template.md) بسازید.

| ADR | موضوع | وضعیت | فایل |
|---|---|---|---|
| ۰۰۱ | نسخه‌ی .NET و بسته‌ها | پذیرفته‌شده | [ADR-001](ADR-001-dotnet-version.md) |
| ۰۰۲ | Mediator یا Dispatcher داخلی | پذیرفته‌شده | [ADR-002](ADR-002-dispatcher.md) |
| ۰۰۳ | SEO/SSR فرانت | پذیرفته‌شده (گزینه A — Prerender ایستا) | [ADR-003](ADR-003-seo-ssr.md) |
| ۰۰۴ | نشست و دامنه‌بندی Same-Site | پذیرفته‌شده | [ADR-004](ADR-004-session-boundaries.md) |
| ۰۰۵ | موتور جستجو چندزبانه | پذیرفته‌شده (با پوشش مقیاس) | [ADR-005](ADR-005-search-engine.md) |
| ۰۰۶ | مدل Vehicle/Listing/Inventory | پذیرفته‌شده | [ADR-006](ADR-006-domain-ownership.md) |
| ۰۰۷ | پرداخت (روش‌ها، ارائه‌دهنده) | پذیرفته‌شده مشروط (۲۰۲۶-۱۲-۳۱: PSP اصلی Stripe با ارزیابی وزن‌دار ۴٫۵۰ vs Adyen ۴٫۴۰؛ مشروط به قرارداد/حقوقی/تأیید Sandbox واقعی؛ Escrow/LC و refund جزئی در C1) | [ADR-007](ADR-007-payments.md) |
| ۰۰۸ | بازار لانچ، ارزها، منبع نرخ | پذیرفته‌شده (US+EU/USD؛ بازار عملیاتی اول: آلمان + یک ایالت آمریکا — مشروط به Legal) | [ADR-008](ADR-008-market-currency.md) |
| ۰۰۹ | میزبانی Production و بودجه | پیشنهادی (پیشنهاد مرجع AWS eu-central-1 + Terraform؛ انتخاب ابر/ریجن/apply به تعویق تا تعیین بودجه؛ Soft Launch: گزینه A — ۱۶ هفته از بستن G0/G1؛ بودجه باز) | [ADR-009](ADR-009-hosting-budget.md) |
| ۰۱۰ | ارائه‌دهنده‌ی LLM و حریم خصوصی | پیشنهادی (تعویق رسمی LLM تا پس از MVP تأیید شد — G0-OD-11؛ ارائه‌دهنده/DPA پس از MVP) | [ADR-010](ADR-010-llm-provider.md) |
| ۰۱۱ | مجوز رسانه و تولید ۳D | پیشنهادی (رجیستر مجوز؛ تعویق رسمی 3D/AR/LLM تا پس از MVP تأیید شد — G0-OD-11) | [ADR-011](ADR-011-media-licensing.md) |
| ۰۱۲ | ابزار ورود/ویرایش داده | پیشنهادی (pipeline CSV/JSON + Import دو‌مرحله‌ای) | [ADR-012](ADR-012-data-tooling.md) |
| ۰۱۳ | سبک پیاده‌سازی ماژول‌ها | پذیرفته‌شده | [ADR-013](ADR-013-modular-monolith.md) |
| ۰۱۴ | نو/کارکرده | پذیرفته‌شده | [ADR-014](ADR-014-new-vs-used.md) |
| ۰۱۵ | سیاست رزرو و Saga سفارش | پذیرفته‌شده | [ADR-015](ADR-015-reservation-saga.md) |
| ۰۱۶ | مالکیت Search و Reporting | پذیرفته‌شده | [ADR-016](ADR-016-search-reporting-read-models.md) |
| ۰۱۷ | Outbox متمرکز در Schema infra | پذیرفته‌شده | [ADR-017](ADR-017-centralized-outbox.md) |
| ۰۱۸ | برش MVP-0 / MVP-1 | پذیرفته‌شده | [ADR-018](ADR-018-mvp-split.md) |
| ۰۱۹ | Audit Log یکپارچه در Schema infra | پذیرفته‌شده | [ADR-019](ADR-019-audit-log.md) |
| ۰۲۰ | Problem Details یکدست (RFC 9457) در BuildingBlocks | پذیرفته‌شده | [ADR-020](ADR-020-unified-problem-details.md) |
| ۰۲۱ | اعتبارسنجی و Rate Limit یکدست (RFC 9457) | پذیرفته‌شده | [ADR-021](ADR-021-validation-and-rate-limit.md) |
| ۰۲۲ | Idempotency دوام‌آور در Schema infra | پذیرفته‌شده | [ADR-022](ADR-022-idempotency.md) |
| ۰۲۳ | تاکسونومی نرمال‌شدهٔ خودرو (Model/Generation/Trim/TrimYear) | پذیرفته‌شده | [ADR-023](ADR-023-vehicle-taxonomy.md) |
| ۰۲۴ | مشخصات تایپ‌شدهٔ خودرو روی TrimYear (EAV با provenance ردیفی) | پذیرفته‌شده | [ADR-024](ADR-024-vehicle-specifications.md) |
| ۰۲۵ | Featureهای تایپ‌شدهٔ TrimYear با دسته‌بندی چندتگی | پذیرفته‌شده | [ADR-025](ADR-025-vehicle-features.md) |
| ۰۲۶ | ترجمه و slug محلی تاکسونومی (مدل/نسل/تیپ) | پذیرفته‌شده | [ADR-026](ADR-026-taxonomy-translations.md) |
| ۰۲۷ | گردش انتشار خودرو با چک‌لیست محاسباتی | پذیرفته‌شده | [ADR-027](ADR-027-vehicle-publication.md) |
| ۰۲۸ | Media pipeline امن با quarantine و اسکن ClamAV | پذیرفته‌شده | [ADR-028](ADR-028-media-pipeline.md) |
| ۰۲۹ | ابزار Import دو‌مرحله‌ای CSV با diff و rollback دسته‌ای | پذیرفته‌شده | [ADR-029](ADR-029-vehicle-import.md) |
| ۰۳۰ | SEO کاتالوگ: sitemap و JSON-LD بدون قیمت/VIN | پذیرفته‌شده | [ADR-030](ADR-030-catalog-seo.md) |
| ۰۳۱ | گزارش بازرسی خودرو در Inventory (PDI/ورود؛ مکمل ADR-014 C1) | پذیرفته‌شده | [ADR-031](ADR-031-vehicle-inspection.md) |
| ۰۳۲ | مدل خواندن جست‌وجوی کاتالوگ (PostgreSQL FTS + pg_trgm) | پذیرفته‌شده | [ADR-032](ADR-032-catalog-search-read-model.md) |
| ۰۳۳ | Feature Flags (کاتالوگ کد-مالک، ارزیابی سرور، rollout) | پذیرفته‌شده (backend پیاده؛ اعمال/UI باقی) | [ADR-033](ADR-033-feature-flags.md) |
| ۰۳۴ | ماژول مستقل Content، نسخه‌دهی و گردش انتشار مقاله | پذیرفته‌شده (backend پیاده؛ UI/SEO باقی) | [ADR-034](ADR-034-content-module-versioning.md) |
| ۰۳۵ | Offline Public Pack (opt-in، نسخه/انقضا/حذف) | پذیرفته‌شده (backend پیاده؛ SW/UI باقی) | [ADR-035](ADR-035-offline-public-pack.md) |
| ۰۳۶ | واریانت مدیا، رنگ غالب، BlurHash و حذف EXIF/GPS | پذیرفته‌شده (backend پیاده؛ UI/S3 تأییدنشده) | [ADR-036](ADR-036-media-variants-accent-blurhash-exif.md) |
| ۰۳۷ | داده‌ی صادق، حریم تجمیع و حداقل k (k=5 عمومی، k=10 نبض بازار) | پذیرفته‌شده (سیاست داده/حریم F6A) | [ADR-037](ADR-037-data-honesty-privacy-k-anonymity.md) |
| ۰۳۸ | Realtime/SSE احراز‌هویت‌شده | پیشنهادی (معوق تا F6C؛ پیش‌فرض خاموش) | [ADR-038](ADR-038-realtime-sse.md) |
| ۰۳۹ | Passkey/WebAuthn | پیشنهادی (معوق تا F6C؛ پیش‌فرض خاموش) | [ADR-039](ADR-039-passkey-webauthn.md) |

## قواعد

- وضعیت‌های مجاز: `پیشنهادی`، `پذیرفته‌شده`، `رد‌شده`، `جایگزین‌شده`.
- تغییر یک ADR پذیرفته‌شده با ADR جدید انجام می‌شود، نه با ویرایش سند قدیمی.
- هر ADR باید «تصمیم‌گیرنده» و «مشورت‌دهنده» داشته باشد.
- ADRهای باز باید تا موعد مشخص‌شده در نقشه راه بسته شوند؛ در غیر این صورت به Risk
  Register اضافه می‌شوند.
