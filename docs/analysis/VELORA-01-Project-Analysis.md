# VELORA — تحلیل جامع پروژه، نقشه راه و آماده‌سازی اجرا

> مبنای این سند: `VELORA-Roadmap-v4_1-Updated.txt` (۱۹۳۲ خط) و
> `VELORA-Phases-Guide-Discovery-to-Phase-2__1_.txt` (۷۲۱ خط).
> این سند جایگزین نقشه راه نیست؛ لایه‌ی تحلیل، نقد، اصلاح و اجرایی‌سازی آن است.
> تاریخ: ۲۰۲۶-۱۲-۰۴

---

## ۰. خلاصه اجرایی

### ۰.۱ در یک نگاه

VELORA یک **پلتفرم فروش مستقیم خودروی نو** است، نه یک فروشگاه اینترنتی معمولی و نه یک مارکت‌پلیس. چرخه‌ی اصلی آن «کشف → مقایسه → تجربه → درخواست → پیش‌فاکتور → قرارداد → پرداخت → تحویل» است. به همین دلیل، مدل دامنه و معماری آن باید حول **Quote-to-Order** بچرخد، نه حول «سبد خرید».

نقشه راه v4.1 از نظر بلوغ مهندسی بالاتر از میانگین پروژه‌های مشابه است: Discovery قبل از کدنویسی، ADR با موعد و مالک، دروازه‌های Go/No-Go، Modular Monolith، DDD انتخابی، Outbox/Inbox، i18n و Money از روز اول، امنیت Shift-Left، بودجه‌ی عملکرد و تفکیک «Design System لاغر» از «فاز Delight». این‌ها نقاط قوت واقعی هستند و باید حفظ شوند.

### ۰.۲ بزرگ‌ترین ریسک

بزرگ‌ترین ریسک پروژه، **ظرفیت تیم در برابر دامنه** است. برآورد خود نقشه راه برای تیم ۴ نفره ۹ تا ۱۳ ماه است؛ برای تیم ۱ تا ۲ نفره به ۱٫۵ تا ۲ سال می‌رسد. دامنه‌ی MVP هنوز شامل Catalog، Media، Search، Compare، Engagement، Inventory، Pricing، Commerce، Payments، CRM، Admin، Notifications، Audit، i18n، SEO و امنیت است. این دامنه برای تیم کوچک، یک MVP نیست؛ یک برنامه‌ی چندساله است.

**توصیه‌ی اصلی:** MVP را به دو موج بشکنید:

- **MVP-0 (Concierge MVP):** کاتالوگ غنی + جستجو/فیلتر + مقایسه + درخواست + پیش‌فاکتور دستی + پیگیری CRM + پرداخت حواله‌ای با تأیید مالی. بدون پرداخت آنلاین کامل، بدون ۳D، بدون AI، بدون Escrow.
- **MVP-1:** خودکارسازی پیش‌فاکتور، پرداخت Hosted Checkout، تطبیق مالی، اعلان‌ها، گزارش‌ها و مقیاس‌پذیری.

این برش، زمان رسیدن به اولین فروش واقعی را کوتاه می‌کند و ریسک «ساختن ۱۲ ماه بدون بازخورد بازار» را کاهش می‌دهد.

### ۰.۳ ده تصمیم فوری قبل از نوشتن اولین خط کد

1. **بازار لانچ** (۱ تا ۳ بازار) و مدل حقوقی/مالیاتی آن.
2. **مالکیت موجودی**: فروش مستقیم با موجودی، یا کارگزاری/واسطه‌گری.
3. **نو یا کارکرده** (پیشنهاد: فقط نو در MVP).
4. **چارچوب SEO/SSR**: Next.js، React Router v7 Framework، Vike، یا SPA+Prerender. این تصمیم باید قبل از شروع فاز ۱ گرفته شود، نه بعد از آن.
5. **مرز ماژول‌ها**: Catalog / Inventory / Pricing / Search / Commerce / Reporting. به‌ویژه مالکیت `Vehicle`، `Listing` و ایندکس جستجو.
6. **مدل نشست و دامنه‌بندی ادمین**: کوکی Host-only ادمین با API روی دامنه‌ی دیگر کار نمی‌کند؛ باید BFF یا مدل توکن تصمیم شود.
7. **مدل رزرو**: تفکیک `Soft Hold` از `Hard Reservation`؛ ایندکس یکتای جزئی فقط برای رزرو سخت.
8. **VIN رمزنگاری‌شده**: رمزنگاری تصادفی با ایندکس یکتا سازگار نیست؛ نیاز به Blind Index (HMAC) دارید.
9. **مالکیت گزارش‌ها**: داشبورد ادمین با ممنوعیت Join بین ماژول‌ها بدون Read Model/Reporting ممکن نیست.
10. **مخزن کد**: پروژه‌ی VELORA نباید داخل مخزن NobatYar ساخته شود. مخزن جدید یا تاریخچه‌ی مستقل لازم است.

### ۰.۴ وضعیت محیط کاری (مهم)

دایرکتوری کاری فعلی `C:\Users\atash\Documents\Default Project` یک مخزن Git متعلق به پروژه‌ی **NobatYar** است (remote: `github.com/MFCAtash/nobatyar`) و در حال حاضر همه‌ی فایل‌های ردیابی‌شده در Working Tree حذف شده‌اند. پشته‌ی آن Node.js/NestJS/Next.js/Prisma است، در حالی که VELORA بر اساس C#/ASP.NET Core طراحی شده است.

**توصیه:** قبل از فاز ۰، یکی از این دو کار انجام شود:

- مخزن NobatYar را restore/archive کنید و VELORA را در مسیر جدید `F:\ALL CODE 2026\CAR SHOPPING\velora` با مخزن Git مستقل بسازید.
- یا یک مخزن جدید با تاریخچه‌ی تمیز (بدون ارتباط با NobatYar) ایجاد کنید.

ساختن VELORA روی تاریخچه‌ی NobatYar، هم گزارش‌های CI/CD را آلوده می‌کند، هم مالکیت کد و CODEOWNERS را مبهم می‌کند و هم ریسک نشت اطلاعات/مجوزها را افزایش می‌دهد.

---

## ۱. درک کامل پروژه

### ۱.۱ پروژه چیست؟

VELORA یک پلتفرم دیجیتال بین‌المللی برای **فروش مستقیم خودرو** است. ارزش پیشنهادی آن ترکیب سه چیز است:

1. **کشف لوکس و سینمایی** خودرو (Showroom، گالری، ۳۶۰/۳D در آینده).
2. **مقایسه‌ی منصفانه و داده‌محور** (مشخصات تأییدشده، منبع، قیمت شفاف).
3. **مسیر خرید قابل‌اعتماد** از درخواست تا تحویل، با پیش‌فاکتور نسخه‌دار، قرارداد، پرداخت و پیگیری.

مدل کسب‌وکار **Direct Sales** است؛ یعنی VELORA خودش فروشنده است (یا کارگزار رسمی)، نه یک بازارگاه چندفروشنده. این تصمیم، کل مدل دامنه را تغییر می‌دهد: موجودی، قیمت، قرارداد، پرداخت و پشتیبانی همه باید مالکیت و مسئولیت مشخص داشته باشند.

### ۱.۲ سفر مشتری و جریان تجاری

```
Discover → Compare → Experience → Request → Quotation → Contract → Payment → Delivery → After-sales
```

- **Discover:** صفحه‌ی اصلی، برندها، دسته‌بندی‌ها، جستجو، فیلتر، پیشنهادها.
- **Compare:** مقایسه‌ی ۲ تا ۴ خودرو، تفاوت‌ها، بهترین مقدار، نمودار، اشتراک‌گذاری.
- **Experience:** صفحه‌ی خودرو با گالری، مشخصات منبع‌دار، وضعیت موجودی، قیمت با برچسب، ۳۶۰/۳D در آینده.
- **Request:** فرم درخواست خرید (QuoteStepper) با ذخیره‌ی پیش‌نویس، انتخاب بازار/ارز، اطلاعات تماس.
- **Quotation:** پیش‌فاکتور نسخه‌دار با Snapshot قیمت/ارز/هزینه‌ها، تاریخ انقضا، تأیید/رد.
- **Contract:** قرارداد از قالب، PDF، هش سند، امضای الکترونیک (بعد از MVP).
- **Payment:** حواله + رسید + تأیید مالی در MVP؛ Hosted Checkout/Escrow بعد از MVP.
- **Delivery:** ثبت دستی وضعیت، اسناد حمل/گمرک، تحویل و تأیید مشتری.
- **After-sales:** گارانتی، خدمات، اعتراض/استرداد (در نقشه راه به‌صورت کامل پوشش داده نشده است).

### ۱.۳ دامنه‌ی MVP و Non-goals

**درون دامنه (بر اساس نقشه راه):**

- خودروی نو (Allocation / موجودی / سفارش پیش‌رو).
- ۱ تا ۳ بازار لانچ، ۲ زبان (مثلاً فارسی + English)، ۲ ارز.
- ۳ تا ۵ برند × ۸ تا ۱۰ مدل (≈ ۵۰ تا ۱۰۰ Trim) با داده‌ی باکیفیت.
- جستجو، فیلتر، مقایسه، علاقه‌مندی، گاراژ ساده.
- درخواست خرید، پیش‌فاکتور نسخه‌دار، سفارش، پرداخت حواله با اثبات.
- پنل مدیریت و CRM حداقلی، SEO کامل، امنیت پایه.

**خارج از دامنه (Non-goals):**

- خودروی کارکرده (مدل دامنه و فرایند جدا).
- مارکت‌پلیس، Multi-tenant/Multi-brand، اپ بومی.
- AR، Configurator ۳D، Dream Garage، صدا، AI Concierge.
- ادغام API وام‌دهنده/بیمه/شریک لجستیک.

**نقد:** این Non-goals خوب نوشته شده‌اند، اما در عمل چند مورد «نیمه‌داخل» هستند: گاراژ ساده در MVP اما Dream Garage در C5؛ Journal در ردیف ۲ اما SEO محتوایی برای MVP حیاتی است؛ Analytics در ردیف ۲ اما داشبورد KPI در فاز ۷ لازم است. این‌ها باید در ADR-013 و MoSCoW به‌صراحت تفکیک شوند.

### ۱.۴ شخصیت‌ها و KPI

**Personaها:**

- خریدار شخصی لوکس/اسپرت.
- خریدار شرکتی/ناوگان.
- خریدار حرفه‌ای/دلال.
- کاربران داخلی: کارشناس فروش، مدیر موجودی، ویراستار محتوا، مالی، پشتیبانی.

**KPIهای پیشنهادی:**

- نرخ ثبت درخواست از بازدیدکننده.
- زمان تا صدور پیش‌فاکتور.
- نرخ تبدیل پیش‌فاکتور به سفارش.
- میانگین ارزش سفارش.
- NPS و زمان پاسخ پشتیبانی.
- درصد خودروهای Verified.
- Core Web Vitals، P95 API، دسترس‌پذیری.

**نقد:** KPIها بدون عدد هدف هستند و نقشه راه خودش این را پذیرفته است. اما برای اینکه دروازه‌ی G5 (۹۰ روز پس از Launch) معنا داشته باشد، باید قبل از Launch عدد هدف، بازه‌ی اندازه‌گیری، منبع داده و مالک هر KPI ثبت شود. پیشنهاد: یک سند `KPI-Catalog` با ستون‌های تعریف، فرمول، منبع، بازه، هدف MVP، هدف ۹۰ روز، مالک.

### ۱.۵ اصول غیرقابل‌تغییر و معنای فنی آن‌ها

| اصل | معنای فنی |
|---|---|
| فروش مستقیم؛ نه بازارگاه | یک مالک قیمت/موجودی/قرارداد؛ بدون Multi-seller در MVP |
| مدل خودرو ≠ نمونه‌ی قابل فروش | `ModelYear/Trim` از `Vehicle` و `Listing` جدا شود |
| هر هزینه‌ی تخمینی با برچسب، منبع و تاریخ | `CostEstimate` با `source`, `estimated_at`, `confidence` |
| قیمت کلاینت هرگز معتبر نیست | سرور قیمت را دوباره محاسبه می‌کند؛ هیچ `price` از کلاینت پذیرفته نمی‌شود |
| ارز نمایش ≠ ارز معامله | `DisplayCurrency` و `SettlementCurrency` جدا؛ Snapshot نرخ |
| امنیت، SEO، i18n و عملکرد از روز اول | این‌ها «فاز بعد» نیستند؛ در فاز ۰ زیرساخت دارند |
| اول یاد بگیر، بعد بساز | Discovery قبل از کد؛ PoC قبل از انتخاب موتور |
| معماری برای رشد، پیاده‌سازی برای نیاز | Modular Monolith، بدون Microservice زودهنگام |
| هر ریسک غیرفنی مالک و موعد دارد | Risk Register زنده |
| هر تصمیم برگشت‌ناپذیر ADR دارد | ADR با تصمیم‌گیرنده و مشورت‌دهنده |
| خرید به جای ساخت برای غیرتمایزی‌ها | Helpdesk، Email، Escrow، نرخ ارز، جستجو |
| هر فاز خروجی قابل‌نمایش دارد | Demo در پایان هر فاز |

### ۱.۶ معماری کلان

**سبک:** Modular Monolith + Clean Architecture + DDD انتخابی + CQRS انتخابی.

**چرا Modular Monolith؟**

- تیم کوچک است؛ Microservices هزینه‌ی عملیاتی و توزیع‌شده‌ی زودهنگام ایجاد می‌کند.
- مرز ماژول‌ها از روز اول مشخص است؛ در آینده می‌توان ماژول‌های داغ را جدا کرد.
- تراکنش‌های محلی ساده‌ترند؛ Outbox/Inbox برای رویدادها کافی است.
- استقرار و دیباگ ساده‌تر است.

**ساختار هر ماژول:**

```
Module.Domain          Entity, Aggregate, ValueObject, DomainEvent, DomainService, Specification
Module.Application     Command/Query/Handler, DTO, Validator, Repository Interface, Integration Event Handler
Module.Infrastructure  DbContext, EF Configuration, Repository, Adapter, Migration
Module.Api             Endpoints/Controllers, Request/Response, Mapping
Module.Contracts       Public API: Interfaces + Integration Events (تنها چیزی که دیگران می‌بینند)
```

**قاعده‌ی وابستگی:**

```
Domain <-- Application <-- Infrastructure
              ^                  ^
              |                  |
             Api ----------------+
```

- Domain به EF Core، ASP.NET، Redis، JSON وابسته نیست.
- Application فقط به Domain و Abstractionها وابسته است.
- Infrastructure اینترفیس‌های Application را پیاده می‌کند.
- Api فقط Application را صدا می‌زند، نه Repository را.
- ماژول A فقط به `B.Contracts` ارجاع می‌دهد.

**ارتباط ماژول‌ها:**

1. فراخوانی همگام از Contracts (فقط Query، DTO سبک).
2. Integration Event ناهمگام (تغییر وضعیت).
3. Domain Event فقط داخل ماژول و همان تراکنش.

**Outbox/Inbox:**

- Integration Event در همان تراکنش تجاری در `outbox_messages` ذخیره می‌شود.
- Processor با Retry نمایی و Dead-letter.
- Inbox با یکتایی `(MessageId, Consumer)` برای پردازش یکتا.
- شروع In-Process، بدون Broker؛ بعداً RabbitMQ فقط Transport را عوض می‌کند.

### ۱.۷ مدل دامنه‌ی کلیدی

**Catalog:**

- `Brand` → `VehicleModel` → `Generation` → `Variant/Trim` → `ModelYear`.
- `SpecificationDefinition` (کلید، نوع داده، واحد، دسته).
- `VehicleSpecification` (مقدار تایپ‌شده، منبع، تاریخ تأیید، بازار، وضعیت Verification).
- `Vehicle` (نمونه‌ی فیزیکی/قابل سفارش، VIN اختیاری).
- `Listing` (پیشنهاد تجاری در یک بازار، ارجاع به Vehicle یا Trim، Price Book).

**Inventory:**

- `InventoryRecord` (Vehicle، مکان، وضعیت: InStock/Available/Reserved/OutOfStock/OnRequest/Discontinued).
- `VehicleReservation` (TTL، مالک، وضعیت).
- `StockMovement` / Availability History.

**Pricing:**

- `PriceBook` (بازار/کشور/ارز)، `VehiclePrice`، `PricingRule`، `AdditionalCost`، `ExchangeRate`، `PriceHistory`.

**Commerce:**

- `PurchaseRequest` → `Quotation` (نسخه‌دار، Snapshot، انقضا) → `Order` (State Machine) → `DeliveryRecord`.

**Payments:**

- `Payment` (IdempotencyKey)، `PaymentTransaction`، `Refund`.

**CRM:**

- `Lead` (New → Contacted → Qualified → VehicleSelected → QuotationSent → Negotiation → Converted/Lost)، `SalesActivity`، `FollowUp`.

**Identity:**

- `User`، `Role`، `Permission`، `Session/Device`، `MfaFactor`، `Consent`.

**Invariantهای مهم:**

- یک Vehicle نمی‌تواند هم‌زمان دو رزرو فعال داشته باشد.
- قیمت منفی ممنوع؛ هر ارز فقط یک نرخ فعال در هر بازه.
- سفارش فقط از پیش‌فاکتور تأییدشده و معتبر ساخته می‌شود.
- قیمت سفارش Snapshot است و با تغییر قیمت کاتالوگ عوض نمی‌شود.
- مجموع استردادها ≤ مبلغ پرداخت‌شده.
- انتقال وضعیت فقط از جدول مجاز.

### ۱.۸ پشته‌ی فناوری

| لایه | فناوری |
|---|---|
| زبان/فریم‌ورک | C# + ASP.NET Core (LTS) |
| معماری | Clean Architecture + DDD انتخابی + Modular Monolith |
| ORM/DB | EF Core (Npgsql) + PostgreSQL |
| Cache | Redis |
| Background Jobs | Hangfire (Storage: PostgreSQL) |
| Broker | RabbitMQ فقط در فاز مقیاس |
| Auth | ASP.NET Core Identity + Policy-Based Authorization |
| API Docs | OpenAPI (Swagger UI در غیر Production) |
| Logging | Serilog |
| Observability | OpenTelemetry |
| AI | Python + FastAPI (بعد از MVP) |
| Frontend | React + TypeScript + Vite |
| Infra | Docker + Nginx + CI/CD |
| Test | xUnit + Playwright + Testcontainers |

### ۱.۹ جریان‌های کلیدی کسب‌وکار

1. **ماشین وضعیت سفارش:**
   `Inquiry → AvailabilityCheck → Quotation → CustomerApproval → Payment → OrderConfirmed → Preparation → Logistics → Delivered → Completed`؛ خروجی‌ها: `Cancelled`, `Refunded`.

2. **رزرو بدون Double-booking:**
   ایندکس یکتای جزئی + قفل Redis + Concurrency Token؛ TTL و Job آزادسازی.

3. **پیش‌فاکتور:**
   هر ویرایش = نسخه‌ی جدید؛ Snapshot قیمت/ارز/هزینه/شرایط؛ پس از تأیید غیرقابل‌تغییر.

4. **پرداخت:**
   ایجاد Payment با IdempotencyKey → Hosted Checkout (بعد از MVP) → Webhook امضاشده → Inbox → تغییر وضعیت → رویداد → تأیید سفارش.

5. **قیمت‌گذاری امن:**
   قیمت کلاینت هرگز معتبر نیست؛ سرور دوباره محاسبه می‌کند.

6. **هزینه‌ی تخمینی:**
   حمل، بیمه‌ی حمل، گمرک، مالیات، ثبت، نگهداری؛ جدا از قطعی، با ارز، منبع و زمان.

7. **ارز:**
   ارز نمایش جدا از ارز معامله؛ نرخ با Snapshot در پیش‌فاکتور.

### ۱.۱۰ آنچه پروژه نیست

- یک مارکت‌پلیس چندفروشنده نیست.
- یک فروشگاه سبد خرید ساده نیست.
- یک اپ موبایل بومی در MVP نیست.
- یک پلتفرم ۳D/AR در MVP نیست.
- یک محصول AI-first نیست.
- یک سیستم Multi-tenant نیست.

---

## ۲. تحلیل مهندسی نقشه راه

### ۲.۱ نقاط قوت (و چرا باید حفظ شوند)

1. **Discovery قبل از کدنویسی.**
   این تنها کاری است که احتمال ساخت محصول اشتباه را کاهش می‌دهد. خروجی‌های مشخص (Persona، KPI، Data Strategy، Risk Register) دارد.

2. **ADR با موعد و مالک.**
   تصمیم‌های برگشت‌ناپذیر (نسخه‌ی .NET، Mediator، SEO/SSR، نشست، موتور جستجو، مدل Vehicle) قبل از فاز مربوط بسته می‌شوند. این از «تصمیم‌های ضمنی و پشیمانی دیرهنگام» جلوگیری می‌کند.

3. **دروازه‌های Go/No-Go.**
   G0 تا G5، پروژه را از «ادامه دادن با فرض‌های غلط» بازمی‌دارد. به‌ویژه G0 (بازار/تیم/داده/پرداخت/حقوقی) و G2 (۵۰ Trim با منبع/مجوز).

4. **Modular Monolith به‌جای Microservices.**
   برای تیم کوچک، انتخاب درست است. مرزها را از روز اول تعریف می‌کند، بدون هزینه‌ی توزیع‌شده.

5. **DDD انتخابی.**
   DDD کامل فقط برای Commerce، Inventory، Pricing، Payments، Catalog؛ بقیه ساده‌تر. این از «DDD در همه‌جا» و پیچیدگی بی‌مورد جلوگیری می‌کند.

6. **Contracts-only + Outbox/Inbox.**
   مرز ماژول‌ها را واقعی می‌کند و eventual consistency را قابل‌مدیریت. Inbox و Idempotency از پردازش تکراری جلوگیری می‌کنند.

7. **i18n و Money از روز اول.**
   بازسازی بعدی این دو بسیار گران است. Value Objectهای Money/CurrencyCode/LocalizedText و Translation Tableها تصمیم درستی هستند.

8. **امنیت Shift-Left.**
   SAST/Secret Scan/SBOM از فاز ۰، Threat Model هر ماژول، DAST، ASVS، Pen Test قبل از Production. این خیلی بهتر از «امنیت در پایان» است.

9. **بودجه‌ی عملکرد و «افکت = بودجه».**
   LCP/INP/CLS و حجم JS، جلوی «طلاکاری UI» را می‌گیرد. تفکیک Design System لاغر از فاز Delight عالی است.

10. **MoSCoW + Won't have + قانون جایگزینی.**
    کنترل دامنه را عملی می‌کند. «هر درخواست جدید فقط با ADR/Change Request و در عوض حذف یک مورد هم‌ارز».

11. **تعویق ۳D/AI/Payments کامل.**
    تمرکز MVP بر ارزش اصلی (کشف/مقایسه/درخواست/پیش‌فاکتور) درست است.

12. **Data Strategy و مجوز رسانه.**
    ثبت منبع/مجوز هر تصویر و مشخصه، ریسک حقوقی و کیفیت داده را کاهش می‌دهد.

13. **تست معماری + Testcontainers + Contract Test.**
    قواعد معماری را به Build Gate تبدیل می‌کند، نه سند.

14. **Observability و SLO عددی.**
    Serilog/OTel/Prometheus/Grafana/Tempo و SLOهای مشخص (۹۹٫۵٪، P95 < 300ms) پایه‌ی عملیات حرفه‌ای است.

15. **مسیر حقوقی/عملیاتی موازی.**
    Legal Gate، KYC/AML، لجستیک نیمه‌دستی، Helpdesk خریداری‌شده. این‌ها معمولاً فراموش می‌شوند.

16. **ماژول مرجع.**
    ساخت یک ماژول کوچک کامل (Brands) و کپی الگو، سرعت و یکدستی را بالا می‌برد.

17. **Design System لاغر + فاز Delight.**
    جلوگیری از هزینه‌ی زودهنگام افکت‌های سنگین.

18. **OpenAPI قرارداد-محور + SDK/MSW خودکار.**
    از Drift بین فرانت و بک‌اند جلوگیری می‌کند و فرانت را از بک‌اند مستقل می‌کند.

19. **برنامه‌ی ۳۰/۶۰/۹۰ روزه.**
    اجرایی است و اولویت‌ها را روشن می‌کند.

20. **فهرست اسناد و قالب‌ها.**
    ADR، ERD، State Machine، Runbook، ماتریس مجوز، Risk Register. این‌ها ابزار مدیریت پیچیدگی هستند.

### ۲.۲ ناسازگاری‌های مستندسازی (اصلاح سریع، اثر بالا)

این موارد «باگ سند» هستند، نه باگ معماری؛ اما چون نقشه راه مبنای کار است، باید قبل از اجرا اصلاح شوند:

1. **شماره‌گذاری زیربخش‌ها از §۲۳ به بعد یک واحد جابجا شده است.**
   - §۲۳ عنوان «Cache، جستجو و رسانه» دارد، اما زیربخش‌ها `۲۴.۱`، `۲۴.۲`، `۲۴.۳` هستند.
   - §۲۶ عنوان «فرانت‌اند» دارد، اما زیربخش‌ها `۲۷.۱` تا `۲۷.۵` هستند.
   - §۲۷ «حقوقی» با آیتم‌های ۱ تا ۷، §۲۸ «عملیات»، §۲۹ «مشاهده‌پذیری»، §۳۰ «تست»، §۳۱ «DevOps»، §۳۲ «موارد فنی»، §۳۳ «تیم» — همه یک واحد جلوتر از شماره‌ی عنوان هستند.
   - §۳۴ «نقشه راه فازبندی‌شده» اما زیربخش‌ها `۳۵.۰` تا `۳۵.۱۱`.

2. **ارجاعات متقابل اشتباه:**
   - «بخش ۱۳-ب» برای جستجو، «بخش ۱۳-هـ» برای SEO، «بخش ۱۳-و» برای بازار لانش — محتوای واقعی در §۱۲ است.
   - «بخش ۲۲» برای پرداخت — پرداخت §۲۱ است.
   - «بخش ۲۶» برای AI — AI §۲۵ است.
   - «بخش ۲۸» برای تحریم/KYC — §۲۷ است.
   - «بخش ۲۹» برای لجستیک — §۲۸ است.
   - «بخش ۳۲» برای SLO — SLO در §۳۱ است.
   - «بخش ۳۵.۱۱» برای بعد از MVP — §۳۴.۱۱ است.
   - «فاز ۱۰» در §۱۲-ب — فازها فقط ۰ تا ۷ و C1..C8 هستند.

3. **راهکار:** هر بخش یک `id` پایدار (مثل `sec-12-b`) بگیرد؛ فهرست مطالب خودکار تولید شود؛ CI یک اسکریپت لینک‌چک اجرا کند؛ ارجاعات با نام بخش + id نوشته شوند، نه فقط شماره.

**اثر:** اگر این اصلاح نشود، در جلسات تیم هر ارجاع به «بخش ۱۳» به بحث اشتباه می‌انجامد و اسناد ADR/ERD با شماره‌های غلط ارجاع داده می‌شوند.

### ۲.۳ تناقض‌ها و ریسک‌های معماری/دامنه (P0 — قبل از کد)

#### ۱) مالکیت `Vehicle`، `Listing` و `InventoryRecord` مبهم است

نقشه راه می‌گوید:

- Catalog شامل `Vehicle` (نمونه/Listing قابل فروش) است.
- Inventory شامل `InventoryRecord` (موقعیت/وضعیت فیزیکی) است.
- Listing «پیشنهاد تجاری در یک بازار» است و به Vehicle یا Trim ارجاع می‌دهد.

**مشکل:** `Vehicle` یک واحد فیزیکی است؛ قرار دادن آن در Catalog باعث می‌شود Catalog به داده‌ی عملیاتی (VIN، مکان، وضعیت) وابسته شود. از طرفی Listing به PriceBook (Pricing) و موجودی (Inventory) ارجاع می‌دهد؛ اگر در Catalog باشد، Catalog به دو ماژول دیگر گره می‌خورد.

**پیشنهاد (ADR-006):**

- **Catalog:** `Brand`, `Model`, `Generation`, `Trim`, `ModelYear`, `SpecificationDefinition`, `VehicleSpecification`, `Feature`. فقط «حقیقت کاتالوگ».
- **Inventory:** `Vehicle` (واحد فیزیکی، VIN، رنگ، Option، مکان) + `InventoryRecord` + `StockMovement` + `Reservation`. فقط «حقیقت فیزیکی/موجودی».
- **Pricing/Commerce:** `Listing` (پیشنهاد تجاری: Market + Trim/Vehicle + PriceBook + وضعیت قابل‌سفارش). فقط «حقیقت تجاری».
- **Search/Discovery:** ایندکس خواندنی که از رویدادهای هر سه تغذیه می‌شود.

اگر این تفکیک انجام نشود، در فاز ۵ و ۶ با circular dependency و sync مشکل مواجه می‌شوید.

#### ۲) «ماژول مرجع Brands» با «Brands داخل Catalog» تناقض دارد

نقشه راه در فاز ۰ می‌گوید «ماژول مرجع Brands کامل»، اما در §۷ Brands را بخشی از Catalog تعریف می‌کند.

**مشکل:** اگر Brands یک ماژول مستقل باشد، Catalog باید به `Brands.Contracts` وابسته شود؛ این مرز مصنوعی است و برای یک موجودیت ساده، هزینه‌ی نگهداری اضافه می‌کند. اگر Brands بخشی از Catalog باشد، «ماژول مرجع» باید یک Vertical Slice داخل Catalog باشد، نه یک ماژول جدید.

**پیشنهاد:** `Catalog` را ماژول مرجع بگیرید و `Brands` را اولین Vertical Slice آن بسازید. اگر بعداً Brands واقعاً مشترک شد (مثلاً Media/CRM هم نیاز داشت)، آن را به `ReferenceData` منتقل کنید. این کار از بازسازی فاز ۳ جلوگیری می‌کند.

#### ۳) کوکی Host-only ادمین با API روی دامنه‌ی دیگر کار نمی‌کند

نقشه راه می‌گوید:

- `admin.velora.example` با کوکی Host-only جدا.
- API روی `api.velora.example`.
- ادمین باید API را صدا بزند.

**مشکل:** کوکی Host-only دامنه‌ی `admin` به `api` ارسال نمی‌شود. اگر کوکی را برای `api` تنظیم کنید، Host-only نیست. اگر برای `.velora.example` تنظیم کنید، بین اپ عمومی و ادمین مشترک می‌شود (که می‌خواستید جدا باشد).

**پیشنهاد (ADR-004):**

- **گزینه A (توصیه):** `admin.velora.example` یک BFF داشته باشد (ASP.NET Core یا Node) که همان‌دامنه است، کوکی Host-only ادمین را می‌گیرد و به API داخلی با احراز هویت سرویس‌به‌سرویس (mTLS/JWT کوتاه‌عمر) پروکسی می‌کند. مزیت: مرز امنیتی روشن، بدون CORS، امکان IP Allowlist در BFF.
- **گزینه B:** ادمین از مدل Token (JWT کوتاه‌عمر + Refresh چرخشی در کوکی HttpOnly با Path محدود) استفاده کند؛ API روی دامنه‌ی خودش.
- **گزینه C:** همه‌چیز زیر یک دامنه با مسیرهای `/admin` و `/api` و کوکی `__Host-` با Path مناسب؛ ساده‌تر ولی مرز امنیتی ضعیف‌تر.

#### ۴) VIN رمزنگاری‌شده + ایندکس یکتا = تضاد

نقشه راه می‌گوید VIN با KMS رمزنگاری شود و در عین حال `Unique` باشد (Nullable + Unique).

**مشکل:** رمزنگاری متقارن با IV تصادفی، خروجی یکسان برای ورودی یکسان تولید نمی‌کند؛ بنابراین `UNIQUE(ciphertext)` کار نمی‌کند و جستجو هم ممکن نیست. اگر IV ثابت باشد، امنیت کاهش می‌یابد.

**پیشنهاد:**

- `vin_ciphertext` (رمزنگاری‌شده با KMS/Data Protection، IV تصادفی).
- `vin_blind_index` = HMAC-SHA256(normalized_vin, server_key) با ایندکس یکتا.
- `vin_last4` برای نمایش.
- نرمال‌سازی VIN (حذف فاصله، uppercase، بررسی length=17 و checksum).
- چرخش کلید با نسخه‌بندی (`key_version`) و Backfill.
- دسترسی به VIN کامل فقط با Permission و Audit.

همین الگو برای کد ملی/شناسه مالیاتی/KYC لازم است.

#### ۵) مدل رزرو: Soft Hold و Hard Reservation با یک ایندکس یکتا جمع نمی‌شوند

نقشه راه می‌گوید:

- درخواست: Soft Hold ۲۴ ساعته (اختیاری) برای Available با ظرفیت کم.
- پیش‌فاکتور: Soft Hold تا ۷۲ ساعت.
- بیعانه: Hard Reservation.
- ایندکس یکتای جزئی روی رزرو فعال + قفل Redis + Concurrency Token.

**مشکل:** اگر ایندکس یکتا روی `vehicle_id` برای هر رزرو فعال باشد، فقط یک Soft Hold مجاز است؛ در حالی که Soft Hold باید چندتایی باشد (چند مشتری در حال بررسی). اگر ایندکس نباشد، Double-booking در Hard Reservation ممکن است.

**پیشنهاد:**

- جدول `InventoryHold` (Soft): `listing_id`, `user_id`, `expires_at`, `status`; بدون ایندکس یکتا؛ با شمارنده‌ی ظرفیت (`capacity`) و قفل کوتاه برای افزایش اتمی.
- جدول `Reservation` (Hard): `vehicle_id` با ایندکس یکتای جزئی `WHERE status = 'Active'`.
- `Reservation` فقط بعد از تأیید بیعانه/پرداخت ایجاد می‌شود.
- Redis lock فقط برای «کاهش/افزایش اتمی ظرفیت» و «تبدیل Hold به Reservation» استفاده شود؛ منبع حقیقت DB است.
- تست همروندی: ۵۰ تا ۱۰۰ درخواست هم‌زمان برای یک Listing/Vehicle.

#### ۶) تصمیم SEO/SSR بعد از شروع فاز ۱ گرفته می‌شود

نقشه راه v4.1 می‌گوید فاز ۱ از هفته‌ی اول فاز ۰ شروع شود، اما ADR-003 (SEO/SSR) پایان فاز ۰ بسته می‌شود.

**مشکل:** ساختار Routing، Data Loading، Layout، i18n و Deployment فرانت به انتخاب SSR وابسته است. اگر با Vite SPA شروع کنید و بعد Next.js انتخاب شود، بخش قابل‌توجهی از فاز ۱ بازسازی می‌شود.

**پیشنهاد:**

- در هفته‌ی اول فاز ۰ یک Spike سه تا پنج روزه برای SEO/SSR انجام شود.
- تصمیم ADR-003 قبل از شروع ساختار Routing/Data فرانت گرفته شود.
- اگر تصمیم معلق است، UI را در یک پکیج `@velora/ui` مستقل از فریم‌ورک نگه دارید و لایه‌ی Routing/Data را نازک نگه دارید.
- معیارهای پذیرش PoC را از قبل بنویسید: رندر بدون JS، hreflang/canonical، JSON-LD معتبر، LCP < 2.5s، سادگی استقرار، هزینه‌ی نگهداری، RTL/i18n.

#### ۷) داشبورد ادمین و گزارش‌های Cross-module بدون Read Model ممکن نیست

نقشه راه می‌گوید:

- Join بین Schemaها ممنوع.
- FK بین ماژول‌ها ممنوع.
- هر ماژول DbContext جدا.
- در فاز ۷ داشبورد KPI و گزارش‌های CSV/Excel لازم است.

**مشکل:** KPIهایی مثل «درآمد»، «نرخ تبدیل پیش‌فاکتور به سفارش»، «موجودی»، «عملکرد فروش» داده‌ی چند ماژول را ترکیب می‌کنند. با ممنوعیت Join، یا باید N+1 از Contracts بزنید (کند و شکننده) یا Read Model بسازید.

**پیشنهاد:**

- یک ماژول `Reporting` (یا `Analytics`) در ردیف ۱/۲ اضافه شود.
- جدول‌های Read Model مثل `reporting.order_facts`, `reporting.inventory_snapshot`, `reporting.sales_daily`.
- تغذیه با Integration Events (Outbox) و Jobهای بازسازی.
- داشبورد ادمین از Reporting بخواند، نه از Join مستقیم.
- برای MVP، حداقل ۵ گزارش کلیدی: فروش روزانه، قیف پیش‌فاکتور، موجودی به‌تفکیک وضعیت، عملکرد فروشنده، سفارش‌های در انتظار پرداخت.

#### ۸) ایندکس جستجو به داده‌ی چند ماژول نیاز دارد، اما Search داخل Catalog است

**مشکل:** سند جستجو شامل قیمت (Pricing)، موجودی (Inventory)، برند/مدل/مشخصات (Catalog) و امتیاز/محبوبیت (Engagement/Analytics) است. اگر Search داخل Catalog باشد، Catalog باید به داده‌ی ماژول‌های دیگر دسترسی داشته باشد؛ این نقض مرز است.

**پیشنهاد:**

- `Search` یک ماژول مستقل (یا حداقل یک Read Model مستقل) باشد.
- مالک سند ایندکس: `Search`.
- ورودی: Integration Events از Catalog/Inventory/Pricing/Engagement.
- قرارداد سند ایندکس نسخه‌دار (`index_schema_version`).
- Reindex کامل با Alias Swap (Meilisearch/OpenSearch).
- Fallback: اگر ایندکس در دسترس نبود، جستجوی ساده‌ی PostgreSQL.

#### ۹) Outbox در هر Schema + یک Dispatcher

**مشکل:** اگر هر ماژول `outbox_messages` جدا داشته باشد، Dispatcher باید همه‌ی Schemaها را بشناسد و Scan کند. این کار افزودن ماژول جدید را پیچیده می‌کند.

**پیشنهاد:**

- برای MVP: یک Schema مشترک `infra` با جدول `outbox_messages` و ستون `module`، یا یک `IOutboxStore` با Registry.
- Dispatcher با `FOR UPDATE SKIP LOCKED`، دسته‌ای، با `ORDER BY occurred_at` و `partition_key` برای ترتیب.
- Hangfire فقط برای زمان‌بندی Dispatcher، نه یک Job به‌ازای هر پیام.
- جدول `outbox_messages` شامل: `id`, `module`, `type`, `payload`, `occurred_at`, `processed_at`, `attempts`, `next_attempt_at`, `last_error`, `correlation_id`, `causation_id`.
- پاکسازی/آرشیو بعد از N روز.

#### ۱۰) Cursor Pagination با SEO صفحه‌بندی‌شده تضاد دارد

**مشکل:** نقشه راه Cursor-based را برای لیست‌های بزرگ توصیه می‌کند و Offset را فقط برای پنل. اما صفحات کاتالوگ/جستجو باید برای موتور جستجو قابل Crawl باشند و کاربر انتظار «صفحه ۲» دارد.

**پیشنهاد:**

- API: Cursor برای اپ و Infinite Scroll.
- SEO: URLهای صفحه‌بندی‌شده با `?page=2` و Sort پایدار، `rel=prev/next`، Canonical مناسب.
- برای فیلترهای Facet: قواعد Canonical/Noindex (ترکیب‌های بی‌ارزش Noindex، ترکیب‌های ارزشمند Canonical به صفحه‌ی اصلی دسته).
- Sitemap جداگانه برای صفحات Pagination مهم.

#### ۱۱) بودجه‌ی ۱۷۰KB JS برای اپ عمومی واقع‌بینانه نیست

**مشکل:** React + Router + TanStack Query + i18next + RHF + Zod + Framer Motion + Lucide + Tailwind runtime (یا CSS) به‌سادگی از ۱۷۰KB gzip عبور می‌کند. اگر این بودجه سخت‌گیرانه در CI اعمال شود، تیم را مجبور به حذف کتابخانه‌های مفید یا دور زدن بودجه می‌کند.

**پیشنهاد:**

- بودجه‌ی Route-based:
  - Shell اولیه: ≤ ۱۲۰KB gzip.
  - صفحه‌ی اصلی: ≤ ۱۸۰KB.
  - صفحه‌ی خودرو: ≤ ۲۲۰KB.
  - پنل ادمین: ≤ ۳۰۰KB (جدا).
- اندازه‌گیری با `size-limit` روی Chunkهای واقعی، نه کل Build.
- `Framer Motion` فقط در کامپوننت‌های تعاملی؛ افکت‌های ساده با CSS.
- `Recharts/ECharts` فقط در Admin (Dynamic Import).
- فونت‌ها Subset و `font-display: swap`.

#### ۱۲) PWA در MVP: تناقض بین §۳۲ و MoSCoW

**مشکل:** §۳۲ می‌گوید «PWA در MVP»، اما MoSCoW «PWA آفلاین» را Could می‌گذارد و هیچ فازی کار PWA را ندارد.

**پیشنهاد:** PWA در MVP = «Installable + Offline Shell + Push اختیاری»، نه «Offline Data کامل». اگر تیم ظرفیت ندارد، به C1 منتقل شود و در Won't have ثبت شود.

#### ۱۳) Soft Delete + Unique Constraint

**مشکل:** اگر `Brand.Name` یا `Slug` یکتا باشد و رکورد Soft Delete شود، ایجاد مجدد همان نام ممکن نیست.

**پیشنهاد:** ایندکس یکتای جزئی `WHERE deleted_at IS NULL`؛ برای Slug تاریخچه‌ی Redirect نگه دارید؛ برای بازیابی، قانون واضح (Restore فقط اگر تداخل نباشد).

#### ۱۴) ارز، گرد کردن و مالیات

**مشکل:** نقشه راه `numeric(19,4)` و Money دارد، اما قواعد گرد کردن، Minor Unit هر ارز، مارجین FX، مالیات Inclusive/Exclusive و نحوه‌ی نمایش قیمت «تخمینی» مشخص نیست.

**پیشنهاد:**

- `Money` با `Amount` (decimal) + `CurrencyCode` + `RoundingMode`.
- جدول `currency` با `minor_units`, `rounding_mode`, `symbol`, `is_active`.
- قیمت پایه/نهایی/مالیات/هزینه‌ها جدا.
- Snapshot نرخ + منبع + زمان + مارجین در پیش‌فاکتور.
- سیاست «قیمت نمایشی» و «قیمت معامله» جدا.
- برای مالیات/گمرک در MVP: جدول قواعد قابل‌ویرایش + تأیید دستی مالی + Disclaimer؛ موتور مالیاتی خودکار نسازید.

#### ۱۵) شماره‌ی سفارش

**مشکل:** `VEL-2026-000001` با `COUNT(*)` در Concurrency می‌شکند.

**پیشنهاد:** Sequence سالانه در DB (`order_number_seq_2026`) یا `nextval` + فرمت‌بندی در Application؛ یکتایی `(year, sequence)`؛ نمایش با Prefix.

### ۲.۴ کمبودهای محصولی (که در نقشه راه نیست یا کمرنگ است)

1. **ثبت درخواست بدون ثبت‌نام (Guest Inquiry).**
   خریدار خودروی لوکس ممکن است نخواهد فوراً حساب بسازد. مسیر «درخواست مهمان + Magic Link برای پیگیری» نرخ تبدیل را بالا می‌برد. در MVP باید حداقل Lead مهمان + تبدیل بعدی به حساب وجود داشته باشد.

2. **رزرو تست رانندگی / بازدید نمایشگاه.**
   برای فروش خودرو، «Test Drive» و «Appointment» یک قابلیت کلیدی است. در نقشه راه فقط CRM Activity هست، اما مدل Appointment/Slot/Capacity ندارد. پیشنهاد: در فاز ۷ یک `Appointment` ساده (نوع: TestDrive/Showroom/VideoCall، زمان، بازار، خودرو، وضعیت) اضافه شود.

3. **نظرات و امتیازهای تأییدشده.**
   اعتماد در خرید خودرو حیاتی است. نقشه راه Review/Rating ندارد. پیشنهاد: فقط «نظر خریدار تأییدشده» (Verified Purchase) با Moderation، یا در MVP «Testimonial» ویرایش‌شده توسط محتوا. Schema.org Review و AggregateRating.

4. **دانلود PDF پیش‌فاکتور و برگه‌ی مشخصات.**
   مشتری می‌خواهد پیش‌فاکتور را ذخیره/چاپ کند. نقشه راه PDF قرارداد را دارد، اما PDF پیش‌فاکتور/Spec Sheet را نه. پیشنهاد: Endpoint تولید PDF با URL امضاشده و Watermark.

5. **اشتراک‌گذاری امن پیش‌فاکتور.**
   لینک امضاشده‌ی کوتاه‌عمر برای ارسال به مشتری/شریک، با امکان Revoke.

6. **مقایسه‌ی اشتراکی و خروجی تصویر/PDF.**
   نقشه راه لینک `/compare?ids=...` را دارد؛ خروجی PDF/تصویر را در پیشنهادهای فرانت آورده، اما در فاز ۴ به‌صراحت نیست. اضافه شود.

7. **ماشین‌حساب TCO (هزینه‌ی مالکیت).**
   امتیازدهی «عملکرد در برابر هزینه‌ی مالکیت» ذکر شده، اما مدل TCO (سوخت، بیمه، نگهداری، استهلاک، مالیات) وجود ندارد. برای مقایسه‌ی منصفانه لازم است.

8. **هشدار قیمت/موجودی با ترجیحات.**
   در فاز ۴ ذکر شده، اما ماتریس اعلان و Preference Center در MVP نیست. باید حداقل ایمیل + In-App با Unsubscribe باشد.

9. **گارانتی و خدمات پس از فروش.**
   پیوست ۴۴.۵ به‌درستی اضافه کرده، اما مدل داده و فرایند (ثبت گارانتی هر سفارش، درخواست خدمات، شبکه‌ی خدمات مجاز، یادآوری سرویس) کامل نیست. حداقل مدل داده در فاز ۶ لحاظ شود.

10. **اعتراض/استرداد/Chargeback.**
    وضعیت‌های Dispute/Refund در پیوست آمده، اما SLA، مالک، مسیر Escalation و قوانین قرارداد مشخص نیست. یک Playbook لازم است.

11. **فاکتور رسمی و مالیات.**
    `Invoice` در Commerce هست، اما شماره‌گذاری، مالیات، Credit Note، E-Invoicing و export به حسابداری مشخص نیست. برای بازار لانچ باید با مشاور مالی تأیید شود.

12. **KYC/AML/تحریم عملیاتی.**
    نقشه راه به درستی اشاره می‌کند، اما Provider، آستانه‌ها، فرم‌ها، نگهداری مدارک، بازبینی دستی و SLA ندارد. یک SOP + Vendor ADR لازم است.

13. **پشتیبانی چندزبانه و WhatsApp.**
    Helpdesk خریداری‌شده ذکر شده، اما کانال‌های واقعی (WhatsApp/chat/phone) و SLA چندزبانه مشخص نیست. در بازارهای GCC، WhatsApp اغلب کانال اصلی است.

14. **تحلیل قیف و Experimentation.**
    Analytics در ردیف ۲ است، اما برای MVP باید Event Taxonomy، قیف (View → Compare → Request → Quote → Order) و A/B Testing پایه وجود داشته باشد. بدون آن، G5 (تصمیم ۹۰ روزه) داده‌ی کافی ندارد.

15. **دسترس‌پذیری فراتر از Lighthouse.**
    WCAG 2.2 AA هدف خوبی است، اما آزمون دستی کیبورد/صفحه‌خوان، Zoom 200%، Reduced Motion، Contrast و فرم‌های خطادار باید در DoD فاز ۱ باشد.

16. **حقوق داده و Retention.**
    Data Export/Delete در Identity هست، اما Retention Schedule، Backup Deletion، Legal Hold و Subprocessor List مشخص نیست.

17. **چند بازار / Market Config.**
    بازار لانچ ذکر شده، اما مدل `Market` با زبان، ارز، مالیات، روش پرداخت، لجستیک، قوانین و Feature Flag بازار وجود ندارد. این مدل باید از فاز ۰/۱ در Domain و Config لحاظ شود.

18. **چند برند / Multi-brand.**
    به‌عنوان Non-goal ثبت شده، اما مدل داده و UI باید از ابتدا «برند» را به‌عنوان یک موجودیت مستقل داشته باشد تا بعداً Multi-brand ممکن شود. این با Multi-tenant فرق دارد.

### ۲.۵ کمبودهای فنی، عملیاتی، امنیتی و سازمانی

#### فرانت‌اند

- تصمیم SSR قبل از ساختار Routing (بخش ۲.۳).
- بودجه‌ی عملکرد واقع‌بینانه و Route-based.
- استراتژی تصویر (AVIF/WebP، srcset، LQIP، Image CDN) در فاز ۱ به‌صراحت نیست.
- Font Subsetting برای Vazirmatn/Inter/Manrope.
- مدیریت خطا/Empty/Offline در سطح Route و Feature (در پیوست آمده، اما در DoD فاز ۱ نیست).
- تست Visual Regression با ماتریس fa/RTL و en/LTR.
- Pseudo-localization برای تست i18n.
- Analytics/Consent/Event Taxonomy.
- A/B Testing و Feature Flag در فرانت.
- Admin UX (Data Grid، Bulk Actions، Saved Views، Keyboard Shortcuts) در فاز ۷.
- PWA Scope مبهم.

#### بک‌اند

- مرز Catalog/Inventory/Pricing/Search/Reporting.
- Outbox Dispatcher متمرکز + SKIP LOCKED.
- Idempotency کامل (Scope، TTL، Fingerprint، 409).
- Event Catalog + Schema Versioning + Compatibility Rules.
- Saga State Persistence + Timeout + Compensation Matrix + Manual Intervention.
- Reporting Read Model.
- Search Index Ownership + Versioning + Reindex.
- Money/Rounding/FX/Tax.
- VIN Blind Index.
- Reservation Hold/Reservation separation.
- Concurrency Strategy (xmin vs RowVersion، Retry، Conflict UX).
- Migration Expand/Contract + Backfill + Rollback.
- API Error Code Catalog + Deprecation + Breaking Change Detection.
- Webhook Signature Spec + Replay Protection + Dead-letter Replay.
- Bulk Import/Export + Audit + Rollback.
- PDF Generation + Licensing.
- File Upload Security + Malware Scan + Quarantine.
- Rate Limiting لایه‌ای (Edge/App/User/Endpoint).
- Caching Policy per Endpoint (Private/Public, Vary, ETag, Surrogate-Key).
- Health Checks واقعی (DB، Redis، Storage، Hangfire، AI).
- Graceful Degradation (AI/Search/Payment down).

#### دیتابیس

- ERD اولیه قبل از فاز ۳.
- Naming Convention (Schema/Table/Column/Index/Constraint).
- Partial Unique Index برای Soft Delete.
- Partitioning خودکار Audit Logs (pg_partman).
- Materialized View Refresh Concurrently + Unique Index.
- PgBouncer Transaction Mode + Prepared Statements.
- Read Replica Lag Handling.
- Backup Encryption + Offsite + Immutable + Restore Drill.
- Data Retention/Archival.
- DB Roles (App/Migration/ReadOnly/Analytics).
- Seed/Anonymized Staging Data.
- Migration Test روی داده‌ی Prod-like.
- Query Plan Review (EXPLAIN) در PRهای حساس.

#### DevOps/CI/CD

- مخزن مستقل VELORA (بخش ۰.۴).
- Branch Protection + Required Checks + CODEOWNERS.
- PR Size Limit + Conventional Commits + Changelog.
- Dependency Update (Dependabot/Renovate).
- Container Scan (Trivy/Grype) + Image Signing (cosign) + SBOM Attestation.
- Secrets via OIDC به Cloud، نه Secret ثابت در CI.
- Environment Promotion (Dev → Staging → Prod) + Approvals.
- Preview Environment با DB شاخه‌ای/Ephemeral.
- Migration Bundle + Expand/Contract + Rollback.
- Blue/Green یا Canary + Automated Rollback.
- IaC (Terraform/Bicep) + Drift Detection.
- Cost Budget + Alerts.
- Runbook + On-call + Incident Process.
- Status Page + Synthetic Monitoring.

#### امنیت

- Threat Model هر ماژول (STRIDE) + DFD.
- ASVS Mapping + OWASP Top 10/API Top 10.
- Session: `__Host-` Cookie، HSTS Preload، COOP/COEP، Permissions-Policy، Trusted Types، SRI.
- CSRF: Antiforgery + Origin + SameSite.
- IDOR: تست خودکار برای هر Endpoint.
- Rate Limit: Login/Search/Upload/Payment/Webhook.
- Bot Management/WAF/Turnstile.
- Account Takeover Detection (Device Fingerprint، Impossible Travel، New Device Alert).
- Credential Stuffing Protection.
- Upload: MIME/Magic Bytes، Re-encode، ClamAV، Quarantine، Separate Domain.
- SSRF Guard (Allowlist، Block Private IP، DNS Rebinding).
- Secrets: Vault/Secret Manager، Rotation، No Secrets in Logs/Images.
- Encryption: TLS 1.2+، At Rest، Field-Level، Key Rotation.
- Audit Log Append-only + Hash Chain + WORM + PII Masking.
- Supply Chain: SBOM، License Scan، Signed Images، SLSA.
- Network: Private Subnets، Security Groups، Zero Trust Admin، Bastion/VPN.
- Fraud: Payment Fraud Scoring، Velocity Limits، Sanctions Screening.
- Privacy: Data Map، DPIA، DSAR، Retention، Breach Notification، Cookie CMP.
- Pen Test + Bug Bounty/VDP.
- Incident Response + Forensics + Comms.

#### مانیتورینگ

- Golden Signals (Latency, Traffic, Errors, Saturation).
- RED/USE Dashboards.
- Business Metrics (Orders, Quotes, Conversion, Revenue, Inventory).
- SLO/SLI + Error Budget + Burn Rate Alerts.
- Synthetic Checks (Home, Search, Vehicle, Login, Checkout).
- RUM (Core Web Vitals) + Sentry.
- Tracing Sampling + PII Scrubbing.
- Log Retention/Cost + Structured Logs + Correlation ID.
- Job Queue Depth/Failure Alerts.
- DB Metrics (Connections, Locks, Replication Lag, Bloat, Slow Queries).
- Certificate/Domain Expiry Alerts.
- On-call Rotation + Escalation + Status Page.

#### تست

- Test Pyramid + Coverage Goals.
- Architecture Tests.
- Unit + Property-Based (Money/Rounding/Discount).
- Integration (Testcontainers: PG/Redis/MinIO).
- Contract Tests (OpenAPI SDK، Event Schema، Adapter).
- E2E (Playwright: Search → Compare → Request → Quote → Order → Payment).
- Security Tests (IDOR، Brute Force، Rate Limit، Webhook Replay، Upload).
- Performance (k6: Search/Catalog/Commerce/Reservation concurrency).
- Visual Regression (Storybook/Playwright).
- Accessibility (axe + Manual).
- Mutation Testing (critical aggregates).
- Chaos/Failure Injection (AI/Search/Payment down).
- Migration Tests + Backup Restore + DR Drill.
- i18n Pseudo-localization + RTL/LTR.
- UAT با کاربران داخلی.

#### مستندسازی

- ADR Index + Template + Status.
- C4 Model (Context/Container/Component/Code).
- ERD + Data Dictionary.
- Sequence Diagrams برای جریان‌های کلیدی.
- Event Catalog + Schema Version.
- API Catalog + Error Codes + Changelog.
- Runbooks (۱۰ سناریو اول).
- SLO/SLI Docs + Monthly Report.
- Security Docs (Threat Model، ASVS Mapping، Incident Response).
- Compliance Docs (KYC/AML، Sanctions، Tax، Privacy).
- Vendor Register + DPAs + SLAs.
- Cost Model + FinOps.
- Test Strategy + Quality Gates.
- Onboarding Guide + Glossary/Ubiquitous Language.
- Release Notes + Changelog.

#### تیم و فرایند

- نقش‌ها: PM/PO، BA، Tech Lead، Backend، Frontend، Designer، QA، DevOps، Security، Content، Data، Legal/Finance.
- RACI برای تصمیم‌ها.
- Capacity Planning + Velocity.
- Hiring/Training Plan + Bus Factor.
- Code Review Checklist + Pair Review.
- Trunk-based + Short-lived Branches + Feature Flags.
- Tech Debt Budget (10-20%).
- Architecture Review هر ۲ فاز.
- Incident Postmortem بدون سرزنش + Action Items.
- SLO Review ماهانه.
- Change Request + Impact Analysis + ADR برای تغییر دامنه.
- MVP Freeze Date + Scope Control.

### ۲.۶ جدول اولویت‌بندی اصلاحات

| اولویت | مورد | اثر | زمان |
|---|---|---|---|
| P0 | مرز Catalog/Inventory/Pricing/Search/Reporting | معماری و بازکاری | قبل از فاز ۳ |
| P0 | مدل رزرو Hold/Reservation | Double-booking | قبل از فاز ۵ |
| P0 | VIN Blind Index | امنیت/یکتایی | قبل از فاز ۳ |
| P0 | مدل نشست ادمین/BFF | امنیت/عملکرد | قبل از فاز ۲ |
| P0 | تصمیم SSR قبل از فاز ۱ | بازکاری فرانت | هفته ۱ فاز ۰ |
| P0 | مخزن مستقل VELORA | CI/CD و مالکیت | قبل از فاز ۰ |
| P1 | Outbox متمرکز + SKIP LOCKED | قابلیت اطمینان | فاز ۰ |
| P1 | Reporting Read Model | داشبورد ادمین | فاز ۰/۷ |
| P1 | بودجه‌ی Route-based | کیفیت/سرعت | فاز ۱ |
| P1 | Cursor + SEO Pagination | SEO/UX | فاز ۴ |
| P1 | Money/Rounding/FX/Tax | مالی | فاز ۰/۵ |
| P1 | Soft Delete + Unique | داده | فاز ۳ |
| P1 | Event Catalog/Schema Version | تکامل | فاز ۰ |
| P2 | Guest Inquiry | تبدیل | فاز ۲/۶ |
| P2 | Test Drive Appointment | فروش | فاز ۷ |
| P2 | Reviews/Testimonials | اعتماد | فاز ۴/بعد |
| P2 | PDF Quote/Spec Sheet | تجربه | فاز ۶ |
| P2 | TCO Calculator | مقایسه | فاز ۴ |
| P2 | Analytics/Experimentation | تصمیم | فاز ۱/۴ |
| P2 | PWA Scope | شفافیت | فاز ۱ |
| P3 | Multi-market Config | مقیاس | فاز ۰/بعد |

---

## ۳. پیشنهادهای ارتقاء (به‌تفکیک حوزه)

### ۳.۱ محصول و دامنه

1. **MVP-0 / MVP-1** (بخش ۰.۲).
2. **Guest Inquiry + Magic Link** برای شروع بدون اصطکاک.
3. **Appointment/Test Drive** در CRM.
4. **Verified Reviews/Testimonials**.
5. **PDF Quote + Spec Sheet + Share Link**.
6. **TCO Calculator** با منبع و Disclaimer.
7. **Saved Search + Price/Stock Alerts** با Preference Center.
8. **Compare Share + PDF/Image Export**.
9. **Trade-in/Finance Lead** (فرم ساده، بدون API).
10. **Warranty/After-sales** (مدل داده از فاز ۶).
11. **Dispute/Refund Playbook**.
12. **Market Config** (زبان/ارز/مالیات/پرداخت/لجستیک/Feature Flag).
13. **Content/Journal** برای SEO و اعتماد.
14. **Referral** (اختیاری، بعد از MVP).
15. **A/B Testing** برای صفحه‌ی خودرو/QuoteStepper.

### ۳.۲ فرانت‌اند و UI/UX

1. **Design Token سه‌لایه** (Primitive → Semantic → Component) با Style Dictionary یا CSS Variables + Tailwind.
2. **۵ صفحه‌ی کلیدی در Figma قبل از کامپوننت**: Home، Catalog، Vehicle، Compare، QuoteStepper.
3. **VehicleCard با سه Variant**: Compact، Rich، Compare؛ حالت‌های Loading/OutOfStock/OnRequest/Selected.
4. **Compare UX**: بهترین مقدار، فقط تفاوت‌ها، Radar Chart، Sticky Table، Share/PDF.
5. **QuoteStepper**: Autosave، Sticky Summary، Bottom Sheet در موبایل، RHF+Zod، aria-live.
6. **Timeline سفارش**: SSE + Polling Fallback، Reduced Motion.
7. **Source Badge** برای هر مشخصه (منبع/تاریخ/وضعیت).
8. **Empty/Error/Offline/404/500** با الگوی ثابت و اقدام پیشنهادی.
9. **Performance**: Route-based Budget، Image CDN، AVIF/WebP، srcset، LQIP، Font Subset، Code Splitting، Prefetch.
10. **A11y**: WCAG 2.2 AA، Keyboard، Focus Trap، Screen Reader، Zoom 200%، Contrast، Reduced Motion.
11. **RTL/LTR**: Logical Properties، Bidi، فونت Vazirmatn/Inter.
12. **i18n**: بدون رشته‌ی ثابت، TMS، Pluralization، Number/Date/Currency، Pseudo-localization.
13. **SEO**: JSON-LD (Organization/WebSite/Breadcrumb/Vehicle/Product/Offer/FAQ/Article)، Sitemap، Canonical، Hreflang، OG Image، Robots، Redirect Map.
14. **Analytics**: Event Taxonomy، Consent Mode، Server-side Events، Funnel Dashboard.
15. **Admin UX**: Data Grid، Bulk Actions، Saved Views، Keyboard Shortcuts، Audit Trail.

### ۳.۳ بک‌اند و معماری

1. **مرز ماژول‌ها را در ADR-006 نهایی کنید** (بخش ۲.۳).
2. **Event Catalog** با Schema Version و Compatibility Rules.
3. **Outbox متمرکز** با `SKIP LOCKED`، Retry، Dead-letter، Replay.
4. **Idempotency کامل**: Scope، TTL، Fingerprint، 409، Stored Response.
5. **Saga/Process Manager** با State Persistence، Timeout، Compensation Matrix.
6. **Reporting Read Model** برای داشبورد.
7. **Search Read Model** مستقل + Index Versioning + Alias Swap.
8. **Money/Rounding/FX/Tax** با Value Object و Policy.
9. **Reservation/Hold** جدا + تست همروندی.
10. **VIN Blind Index** + Key Rotation.
11. **API Conventions**: Error Catalog، Pagination، Filtering، ETag، Idempotency، Rate Limit Headers، Deprecation.
12. **Webhook Spec**: Signature، Timestamp، Replay Protection، Dead-letter.
13. **Caching Policy** per Endpoint (Public/Private، Vary، ETag، Surrogate-Key).
14. **Graceful Degradation** برای AI/Search/Payment.
15. **Bulk Import/Export** با Dry-run، Diff، Rollback، Audit.
16. **PDF Generation** با QuestPDF (مجوز را بررسی کنید) یا Browser Print.
17. **File Upload Security** با Quarantine + ClamAV + Re-encode.
18. **Rate Limiting لایه‌ای**.
19. **Health Checks واقعی**.
20. **Contract Tests** برای Adapterها (Payment/Search/Rate/AI).

### ۳.۴ دیتابیس

1. ERD اولیه + Data Dictionary.
2. Naming Convention.
3. Partial Unique Index برای Soft Delete.
4. Partitioning خودکار Audit Logs.
5. Materialized View با Refresh Concurrently.
6. PgBouncer Transaction Mode.
7. Read Replica Lag Handling.
8. Backup Encryption + Offsite + Immutable + Restore Drill.
9. Data Retention/Archival.
10. DB Roles جدا.
11. Seed/Anonymized Staging.
12. Migration Test روی داده‌ی Prod-like.
13. Query Plan Review.
14. Index Strategy بر اساس Query Pattern.
15. JSONB فقط برای Payload/Config، نه داده‌ی قابل فیلتر.

### ۳.۵ DevOps و CI/CD

1. مخزن مستقل + Branch Protection + CODEOWNERS.
2. PR Size Limit + Conventional Commits + Changelog.
3. Dependency Update خودکار.
4. Container Scan + Image Signing + SBOM Attestation.
5. Secrets via OIDC.
6. Environment Promotion + Approvals.
7. Preview Environment + Ephemeral DB.
8. Migration Bundle + Expand/Contract + Rollback.
9. Blue/Green یا Canary + Automated Rollback.
10. IaC + Drift Detection.
11. Cost Budget + Alerts.
12. Runbook + On-call + Incident Process.
13. Status Page + Synthetic Monitoring.
14. Docker Multi-stage + Non-root + Distroless + Healthcheck.
15. Nginx TLS/HTTP3/Headers/Rate Limit/Cache/Admin Separation.

### ۳.۶ امنیت

1. Threat Model هر ماژول + DFD.
2. ASVS Mapping + OWASP Top 10/API Top 10.
3. Session Hardening: `__Host-`، HSTS Preload، COOP/COEP، Permissions-Policy، Trusted Types، SRI.
4. CSRF: Antiforgery + Origin + SameSite.
5. IDOR: تست خودکار برای هر Endpoint.
6. Rate Limit: Login/Search/Upload/Payment/Webhook.
7. WAF/Bot Management/Turnstile.
8. Account Takeover Detection.
9. Credential Stuffing Protection.
10. Upload Security.
11. SSRF Guard.
12. Secrets Management + Rotation.
13. Encryption + Key Rotation.
14. Audit Log Append-only + Hash Chain.
15. Supply Chain Security.
16. Network Segmentation + Zero Trust Admin.
17. Fraud/AML/Sanctions.
18. Privacy/DSAR/Retention.
19. Pen Test + Bug Bounty/VDP.
20. Incident Response + Forensics.

### ۳.۷ مانیتورینگ

1. Golden Signals + RED/USE.
2. Business Metrics.
3. SLO/SLI + Error Budget + Burn Rate.
4. Synthetic Checks.
5. RUM + Sentry.
6. Tracing + PII Scrubbing.
7. Log Retention/Cost.
8. Job Queue Alerts.
9. DB Metrics.
10. Certificate/Domain Expiry.
11. On-call + Escalation + Status Page.

### ۳.۸ تست

1. Test Pyramid + Quality Gates.
2. Architecture Tests.
3. Unit + Property-Based.
4. Integration (Testcontainers).
5. Contract Tests.
6. E2E.
7. Security Tests.
8. Performance (k6).
9. Visual Regression.
10. Accessibility.
11. Mutation Testing.
12. Chaos/Failure Injection.
13. Migration/Backup/DR Tests.
14. i18n Pseudo-localization.
15. UAT.

### ۳.۹ مستندسازی

1. ADR Index + Template.
2. C4 Model.
3. ERD + Data Dictionary.
4. Sequence Diagrams.
5. Event Catalog.
6. API Catalog + Error Codes.
7. Runbooks.
8. SLO Docs.
9. Security Docs.
10. Compliance Docs.
11. Vendor Register.
12. Cost Model.
13. Test Strategy.
14. Onboarding + Glossary.
15. Release Notes.

### ۳.۱۰ تیم و فرایند

1. نقش‌ها + RACI.
2. Capacity Planning + Velocity.
3. Hiring/Training + Bus Factor.
4. Code Review Checklist.
5. Trunk-based + Feature Flags.
6. Tech Debt Budget.
7. Architecture Review.
8. Incident Postmortem.
9. SLO Review.
10. Change Request + Impact Analysis.
11. MVP Freeze Date.
12. Scope Control.

---

## ۴. جمع‌بندی تحلیل

نقشه راه VELORA یک سند بالغ و قابل‌اجراست، اما سه ضعف ساختاری دارد:

1. **دامنه‌ی MVP بزرگ‌تر از ظرفیت تیم است.** برش MVP-0/MVP-1 ضروری است.
2. **چند مرز دامنه‌ای/امنیتی حل‌نشده دارد** (Vehicle/Listing/Inventory/Search/Reporting، نشست ادمین، VIN، رزرو). این‌ها باید قبل از فاز ۳/۵ در ADR ثبت شوند.
3. **شماره‌گذاری و ارجاعات سند ناسازگار است.** این مورد کم‌هزینه اما مهم است.

اگر این سه مورد اصلاح شود، نقشه راه به یک مبنای مهندسی قابل‌اعتماد تبدیل می‌شود. بخش بعدی، پلی‌بوک اجرایی Discovery، فاز ۰ و فاز ۱ است.
