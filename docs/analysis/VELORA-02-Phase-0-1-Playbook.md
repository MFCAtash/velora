# VELORA — پلی‌بوک اجرایی: Discovery، فاز ۰ و فاز ۱

> این سند مکمل `VELORA-01-Project-Analysis.md` است و بر اساس نقشه راه v4.1 و
> راهنمای Discovery-to-Phase-2 نوشته شده است. هدف: تبدیل سند به کار قابل‌اجرا،
> با جزئیات فنی، معیار پذیرش و ترتیب دقیق.

---

## ۰. شفاف‌سازی اصطلاحات

در نقشه راه، «مرحله» و «فاز» دو چیز متفاوت‌اند:

| اصطلاح | معنا | مدت |
|---|---|---|
| **مرحله A — Discovery** | تصمیم‌گیری، پژوهش، PoC، ADR | ۲ تا ۴ هفته |
| **فاز ۰ — زیرساخت** | پی ساختمان، ماژول مرجع، CI/CD | ۲ تا ۳ هفته |
| **فاز ۱ — Design System** | هویت بصری، کامپوننت‌ها، شِل فرانت | ۳ تا ۴ هفته (موازی) |
| **فاز ۲ — Identity** | ورود، نشست، نقش‌ها، مجوزها | ۳ تا ۴ هفته |

اگر منظور شما از «مراحل ۰ و ۱» فقط فاز ۰ و فاز ۱ اصطلاحی است، بخش‌های ۲ و ۳
را بخوانید. اما چون فاز ۰ بدون عبور از G0 و بدون تصمیم‌های Discovery معنا
ندارد، بخش ۱ (Discovery) هم به‌صورت فشرده آمده است.

**مسیر بحرانی:**

```
Discovery → فاز ۰ → فاز ۲ → فاز ۳ → فاز ۴ → فاز ۵ → فاز ۶ → فاز ۷ → Launch
                 ↑
          فاز ۱ (موازی، از هفته‌ی اول فاز ۰)
```

---

## ۱. مرحله A — Discovery (۲ تا ۴ هفته)

### ۱.۱ هدف

پاسخ به پنج پرسش:

1. **چه چیزی** می‌سازیم؟ (نو/کارکرده، دامنه، Non-goals)
2. **برای چه کسی؟** (Persona، بازار، زبان، ارز)
3. **کجا؟** (بازار لانچ، حقوقی، مالیات، لجستیک)
4. **با چه داده‌ای؟** (منبع، مجوز، کیفیت، SLA)
5. **با چه تیمی و بودجه‌ای؟** (مدل تیم، برآورد، ریسک)

### ۱.۲ هفته ۱ — تصمیم‌های پایه

**خروجی روز ۱ تا ۳:**

- پاسخ مکتوب به ۷ پرسش §۴۲ نقشه راه:
  1. نو، کارکرده یا هر دو؟ (پیشنهاد: نو)
  2. بازار(های) لانچ و مشتری اصلی؟
  3. مدل تیم: الف (۴ نفره)، ب (۱-۲ نفره)، ج (برون‌سپاری بک‌اند)؟
  4. فروش مستقیم با مالکیت موجودی یا کارگزاری؟
  5. منبع داده و تصاویر؟
  6. هدف Soft Launch و بودجه‌ی ماهانه؟
  7. تأیید ساختار سه‌ردیفه و تعویق ۳D/AI؟
- انتخاب ۳ بازار کاندید + وزن معیارها **قبل از امتیازدهی**:
  - اندازه‌ی تقاضا
  - مجاز بودن واردات/صادرات
  - تحریم/پیچیدگی حقوقی
  - دسترسی به پرداخت
  - زبان/ارز
  - لجستیک
  - رقابت
- شروع تماس با مشاور حقوقی/گمرکی/مالیاتی.
- انتخاب مخزن کد مستقل (بخش ۰.۴ سند تحلیل).

**خروجی روز ۴ تا ۷:**

- Product Brief یک‌صفحه‌ای.
- Value Proposition.
- فهرست ۵ رقیب مستقیم/غیرمستقیم.
- شروع ۸ تا ۱۲ مصاحبه.
- KPI Catalog با عدد هدف و مالک.
- تعریف موفقیت MVP: N لید، M پیش‌فاکتور، K سفارش در ۹۰ روز.

### ۱.۳ هفته ۱ تا ۳ — پژوهش کاربر و بازار

**مصاحبه‌ها:**

- خریدار شخصی لوکس/اسپرت: چه چیزی اعتماد را می‌سازد؟ چه چیزی مانع خرید آنلاین است؟
- خریدار شرکتی/ناوگان: نیاز به فاکتور، لیزینگ، تحویل چندواحدی، SLA.
- دلال/حرفه‌ای: قیمت، موجودی، سرعت پیش‌فاکتور، دسترسی به داده.
- کاربران داخلی: فروش، موجودی، محتوا، مالی، پشتیبانی.

**نقشه‌ی سفر:** برای هر Persona، مراحل، احساس، اصطکاک، فرصت.

**تحلیل رقبا:** قیمت، تجربه، سرعت، شفافیت، دامنه، نقاط ضعف.

**KPI:** فرمول، منبع داده، بازه، هدف MVP، هدف ۹۰ روز، مالک.

### ۱.۴ هفته ۲ تا ۴ — داده، تیم، برآورد

**Data Strategy:**

- منبع هر دسته داده: اطلاعات رسمی سازنده، تأمین‌کننده‌ی داده، فید شریک، ورود دستی.
- مجوز تصاویر/ویدئو/۳D: مالکیت، مجوز، تاریخ انقضا، اعتبار.
- شروع کوچک: ۳ تا ۵ برند × ۸ تا ۱۰ مدل (≈ ۵۰ تا ۱۰۰ Trim).
- چک‌لیست انتشار: حداقل مشخصات، حداقل ۸ تصویر، وضعیت Verified.
- SLA به‌روزرسانی: قیمت هفتگی/ماهانه، مشخصات سالانه/با نسل جدید.
- ابزار ورود: CSV/JSON با Validation، Diff، Rollback، Audit.

**تیم:**

- نقش‌ها: PM/PO، Tech Lead، Backend، Frontend، Designer، QA، DevOps، Content، Data، Legal/Finance.
- RACI.
- شکاف مهارت: آموزش ۴ هفته‌ای C#/ASP.NET/EF/DDD/Testcontainers یا جذب ارشد .NET.
- Bus Factor: حداقل دو نفر روی هر حوزه‌ی حیاتی.

**برآورد:**

- Three-Point برای هر Epic.
- ضریب ۱٫۳ تا ۱٫۵ برای وابستگی بیرونی (پرداخت، داده، حقوقی).
- Confidence Interval، نه عدد قطعی.
- بازبرآورد بعد از فاز ۰.

### ۱.۵ PoCها

#### PoC 1 — جستجوی چندزبانه (ADR-005)

**هدف:** انتخاب موتور جستجو برای MVP.

**ورودی:**

- ۱٬۰۰۰ رکورد نمونه (نه فقط ۵۰ رکورد واقعی؛ ترکیب واقعی + مصنوعی).
- ۵۰ پرسش مرجع فارسی/انگلیسی.
- غلط املایی، نیم‌فاصله، ی/ک عربی/فارسی، اعداد فارسی/لاتین، مترادف‌ها.
- Facet: برند، بدنه، سوخت، گیربکس، قیمت، سال.

**گزینه‌ها:**

- PostgreSQL FTS + pg_trgm.
- Meilisearch.
- OpenSearch (در صورت نیاز).

**معیار پذیرش:**

- Recall/Precision قابل‌قبول روی ۵۰ پرسش.
- P95 < 300ms.
- Facet Count درست.
- تحمل غلط املایی.
- هزینه‌ی عملیاتی معقول.
- سادگی استقرار/نگهداری.
- پشتیبانی RTL/فارسی.

**نکته‌ی فنی مهم:** PostgreSQL FTS پیش‌فرض، Stemmer فارسی ندارد. باید نرمال‌سازی (ZWNJ، ی/ک، اعراب، اعداد) + Synonym + Unaccent + pg_trgm داشته باشید. اگر کیفیت کافی نبود، Meilisearch گزینه‌ی محتمل‌تر است.

**خروجی:** گزارش PoC + ADR-005 + تصمیم.

#### PoC 2 — SEO/SSR (ADR-003)

**هدف:** انتخاب معماری فرانت عمومی.

**گزینه‌ها:**

- Next.js (App Router) برای Public؛ Vite برای Admin.
- React Router v7 Framework Mode.
- Vike.
- SPA + Prerender/SSG.

**معیار پذیرش:**

- صفحه‌ی خودرو با JS خاموش کامل رندر شود.
- hreflang/canonical برای `/fa` و `/en` درست.
- JSON-LD معتبر (Vehicle/Product/Offer/Breadcrumb).
- LCP < 2.5s روی 4G شبیه‌سازی‌شده.
- TTFB قابل‌قبول.
- Hydration بدون خطا.
- Sitemap.
- RTL/i18n.
- کش CDN.
- سادگی استقرار.
- هزینه‌ی نگهداری.
- تجربه‌ی تیم.

**توصیه:** اگر تیم React/Vite قوی است، React Router v7 Framework یا Vike؛ اگر SEO اولویت مطلق است و تیم Next.js می‌داند، Next.js. تصمیم باید **قبل از فاز ۱** گرفته شود.

#### PoC 3 — پرداخت/Escrow

- مقایسه‌ی حداقل ۲ ارائه‌دهنده.
- پوشش کشور/ارز، سقف، هزینه، تسویه، Webhook امضاشده، Sandbox، SLA، Escrow، PCI.
- تصمیم ADR-007 قبل از فاز ۶.

#### PoC 4 — لجستیک

- ارزیابی ۲ تا ۳ Freight Forwarder/ترخیص‌کار.
- مسیر نیمه‌دستی MVP.
- اسناد: BL، فاکتور، گواهی مبدأ، بیمه‌نامه.

### ۱.۶ ADRهای Discovery

| ADR | موضوع | تصمیم‌گیرنده | مشورت‌دهنده |
|---|---|---|---|
| 001 | نسخه‌ی .NET و بسته‌ها | Tech Lead | DevOps |
| 002 | Mediator یا Dispatcher داخلی | Tech Lead | Backend |
| 008 | بازار لانچ، ارزها، منبع نرخ | شما + PM | Legal/Finance |
| 013 | سبک پیاده‌سازی هر ماژول | Tech Lead | Backend |
| 014 | نو/کارکرده | شما + PM | Legal/Data |

هر ADR: زمینه، گزینه‌ها، تصمیم، پیامدها، تصمیم‌گیرنده، مشورت‌دهنده، تاریخ، وضعیت.

### ۱.۷ خروجی‌های Discovery

1. Product Brief + Value Proposition.
2. KPI Catalog + تعریف موفقیت MVP.
3. Roadmap Now/Next/Later.
4. Risk Register زنده (احتمال، اثر، مالک، موعد، اقدام).
5. Data Strategy + فهرست منابع/مجوز.
6. نتیجه‌ی PoCها.
7. ADRهای 001، 002، 008، 013، 014.
8. مدل تیم + برآورد Three-Point.
9. مسیر انطباق حقوقی/مالیاتی.

### ۱.۸ دروازه‌ی G0

پاسخ شفاف به پنج مورد:

1. بازار لانچ مشخص است؟
2. تیم و نقش‌ها مشخص است؟
3. منبع داده و مجوز رسانه مشخص است؟
4. مسیر پرداخت مشخص است؟
5. وضعیت حقوقی/تحریم/گمرک روشن است؟

اگر یکی «نه» است، فاز ۰ شروع نشود. این سخت‌گیری، از هدر رفتن چند ماه جلوگیری می‌کند.

### ۱.۹ اشتباهات رایج Discovery

- شروع کدنویسی قبل از تصمیم بازار/داده/حقوقی.
- امتیازدهی بازار بدون وزن قبلی.
- PoC بدون معیار پذیرش عددی.
- انتخاب SSR بعد از شروع فرانت.
- نادیده گرفتن مجوز تصاویر.
- برآورد خوش‌بینانه بدون ضریب وابستگی بیرونی.
- ثبت ADR بدون تصمیم‌گیرنده/مالک.

---

## ۲. فاز ۰ — زیرساخت و استانداردها (۲ تا ۳ هفته)

### ۲.۱ هدف و دامنه

**هدف:** پایه‌ای که تا پایان پروژه تغییر اساسی نکند. فاز ۰ هیچ صفحه‌ی زیبایی نمی‌سازد؛ اما هر چیز بعدی روی آن سوار می‌شود.

**خروجی نهایی:**

- `docker compose up` کل سیستم را بالا می‌آورد.
- هر PR بدون CI سبز Merge نمی‌شود.
- ماژول مرجع کامل و مستند است.
- ADRهای P0 بسته‌اند.
- PoCهای جستجو و SEO/SSR کامل‌اند.

**پیش‌نیاز:** عبور از G0.

### ۲.۲ ساختار مخزن و Solution

**پیشنهاد ساختار:**

```
velora/
  .github/
    workflows/
      ci.yml
      security.yml
      release.yml
    CODEOWNERS
    pull_request_template.md
    dependabot.yml
  .editorconfig
  .gitattributes
  .gitignore
  .gitleaks.toml
  Directory.Build.props
  Directory.Packages.props
  global.json
  NuGet.config
  Velora.sln
  src/
    BuildingBlocks/
      Velora.BuildingBlocks.Domain/
      Velora.BuildingBlocks.Application/
      Velora.BuildingBlocks.Infrastructure/
      Velora.BuildingBlocks.Contracts/
    Modules/
      Catalog/
        Velora.Catalog.Domain/
        Velora.Catalog.Application/
        Velora.Catalog.Infrastructure/
        Velora.Catalog.Api/
        Velora.Catalog.Contracts/
      Identity/
      Inventory/
      Pricing/
      Search/
      Engagement/
      Commerce/
      Payments/
      Contracts/
      Crm/
      Cms/
      Notifications/
      Analytics/
      Audit/
      Reporting/            ← پیشنهاد افزودن
    Host/
      Velora.Api/
      Velora.Worker/
  tests/
    Velora.Architecture.Tests/
    Velora.UnitTests/
    Velora.IntegrationTests/
    Velora.Contract.Tests/
    Velora.E2E/             ← Playwright
  web/
    apps/
      public/               ← React/Next/Vite عمومی
      admin/                ← پنل ادمین
    packages/
      ui/                   ← Design System
      api-client/           ← SDK تولیدشده
      config/               ← ESLint/TS/Tailwind مشترک
      i18n/                 ← منابع ترجمه
  infra/
    docker/
    nginx/
    terraform/              ← یا bicep
    scripts/
  docs/
    adr/
    erd/
    api/
    runbooks/
    security/
    compliance/
```

**نکته:** فقط `BuildingBlocks`، `Host` و ماژول مرجع در فاز ۰ ساخته می‌شوند. بقیه‌ی ماژول‌ها خالی/حذف بمانند. ساخت ۱۵ ماژول خالی «برای آینده» یک اشتباه رایج است.

### ۲.۳ BuildingBlocks.Domain

**اجزای حداقلی:**

- `Entity<TId>`
- `AggregateRoot<TId>`
- `ValueObject`
- `IDomainEvent`
- `Result<T>` / `Error`
- `Specification<T>`
- `IClock`
- `Guard` / `Ensure`
- `DomainException` فقط برای نقض Invariant غیرقابل‌انتظار.

**قواعد:**

- Entity با سازنده‌ی خصوصی/Protected و Factory Method.
- بدون Setter عمومی.
- تغییر حالت فقط با متد رفتاری.
- Value Objectها Immutable.
- `Result<T>` برای خطاهای قابل‌انتظار.
- `DomainException` برای خطای برنامه‌نویسی/Invariant.

**نمونه‌ی Result:**

```csharp
public enum ErrorType { Validation, NotFound, Conflict, Forbidden, Failure }

public sealed record Error(string Code, string Message, ErrorType Type = ErrorType.Failure)
{
    public static Error Validation(string code, string message) => new(code, message, ErrorType.Validation);
    public static Error NotFound(string code, string message) => new(code, message, ErrorType.NotFound);
    public static Error Conflict(string code, string message) => new(code, message, ErrorType.Conflict);
}

public sealed class Result<T>
{
    public bool IsSuccess { get; }
    public T? Value { get; }
    public Error? Error { get; }
    private Result(T value) { IsSuccess = true; Value = value; }
    private Result(Error error) { IsSuccess = false; Error = error; }
    public static Result<T> Success(T value) => new(value);
    public static Result<T> Failure(Error error) => new(error);
}
```

**نمونه‌ی Money:**

```csharp
public sealed record Money
{
    public decimal Amount { get; }
    public CurrencyCode Currency { get; }
    public RoundingMode Rounding { get; }

    public Money(decimal amount, CurrencyCode currency, RoundingMode rounding = RoundingMode.ToEven)
    {
        if (decimal.Round(amount, currency.MinorUnits, rounding) != amount)
            throw new DomainException("money.invalid_scale");
        Amount = amount;
        Currency = currency;
        Rounding = rounding;
    }

    public Money Add(Money other) { /* same currency check */ }
    public Money Multiply(decimal factor) { /* round */ }
}
```

**نکته:** `CurrencyCode` باید Minor Units، Symbol، Rounding Mode و Active را داشته باشد. `Money` نباید `double` بپذیرد.

### ۲.۴ BuildingBlocks.Application

**اجزا:**

- `ICommand<TResponse>` / `ICommandHandler<TCommand, TResponse>`
- `IQuery<TResponse>` / `IQueryHandler<TQuery, TResponse>`
- `IUnitOfWork` / `ITransaction`
- `IOutbox` / `IInbox`
- `IIdempotencyStore`
- `ICurrentUser`
- `PagedResult<T>` / `CursorPage<T>`
- Pipeline Behaviors:
  1. Logging/Correlation
  2. Authorization
  3. Validation
  4. Idempotency
  5. Transaction + Outbox
  6. Caching (فقط Query)
  7. Performance Monitoring

**قواعد:**

- یک Use Case = یک Handler.
- Validator جدا از Handler.
- DTO هرگز Entity دامنه نیست.
- Mapping دستی یا Mapperly (Source Generator، مجوز MIT)؛ AutoMapper به‌دلیل تغییر مجوز مناسب نیست.
- Cursor برای لیست‌های بزرگ؛ Offset فقط برای پنل.
- CancellationToken در همه‌ی متدهای Async.

### ۲.۵ BuildingBlocks.Infrastructure

**EF Core:**

- هر ماژول `DbContext` و Schema اختصاصی.
- Fluent Configuration در `IEntityTypeConfiguration`.
- بدون Data Annotation در Domain.
- `xmin` به‌عنوان Concurrency Token در PostgreSQL.
- `Guid` نسخه‌ی ۷ (UUIDv7) در Application.
- `timestamptz` و UTC.
- `numeric(19,4)` برای Money + ستون ارز.
- Interceptorها: Audit، Soft Delete، Outbox.
- Migration هر ماژول جدا؛ اجرا با Migration Bundle.
- `AsNoTracking` برای Query.
- Projection مستقیم برای Read.
- `AsSplitQuery` در صورت نیاز.

**نمونه‌ی Configuration:**

```csharp
public sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> builder)
    {
        builder.ToTable("brands", "catalog");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(120).IsRequired();
        builder.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(140).IsRequired();
        builder.HasIndex(x => x.Slug).IsUnique().HasFilter("deleted_at IS NULL");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz");
        builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasColumnType("timestamptz");
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}
```

**Outbox:**

- همان تراکنش تجاری.
- ستون‌ها: `id`, `module`, `type`, `payload`, `occurred_at`, `processed_at`, `attempts`, `next_attempt_at`, `last_error`, `correlation_id`, `causation_id`.
- Dispatcher با `FOR UPDATE SKIP LOCKED`.
- Retry نمایی + Jitter.
- Dead-letter بعد از N تلاش.
- Replay دستی با Audit.
- پاکسازی/آرشیو بعد از ۳۰ تا ۹۰ روز.

**Inbox:**

- `(message_id, consumer)` یکتا.
- پردازش تکراری نادیده گرفته شود.
- ثبت `processed_at`, `result`.

**Idempotency:**

- `Idempotency-Key` + `user_id` + `endpoint` + `request_hash`.
- TTL (مثلاً ۲۴ ساعت).
- اگر همان Key با Hash متفاوت آمد → `409 Conflict`.
- ذخیره‌ی `status_code`, `response_body`, `headers`.
- پاکسازی Job.

**Redis:**

- Cache-Aside.
- Distributed Lock (`SET NX PX` + Token + Lua Release).
- Rate Limit.
- Session/Throttle.
- کلید: `{env}:{module}:{entity}:{id}:{version}`.
- Invalidate با رویداد.

**Storage:**

- S3/MinIO.
- URL امضاشده‌ی کوتاه‌عمر.
- Pipeline تصویر: Resize، WebP/AVIF، Thumbnail.
- Quarantine برای فایل‌های ناشناخته.
- ClamAV.

**Resilience:**

- `HttpClient` با Timeout، Retry، Circuit Breaker، Bulkhead.
- `Polly` / `Microsoft.Extensions.Http.Resilience`.
- Idempotent Retry فقط برای عملیات امن.

### ۲.۶ ماژول مرجع

**پیشنهاد: `Catalog` با Vertical Slice «Brands»** (نه یک ماژول Brands مستقل).

**لایه‌ها:**

- **Domain:** `Brand`, `BrandTranslation`, `BrandSlug`, `BrandStatus`, `BrandCreated`, `BrandPublished`.
- **Application:** `CreateBrand`, `UpdateBrand`, `PublishBrand`, `GetBrand`, `ListBrands`.
- **Infrastructure:** `CatalogDbContext`, `BrandConfiguration`, `BrandRepository`, Migration.
- **Api:** `BrandsController` یا Endpoint Group.
- **Contracts:** `IBrandModuleApi`, `BrandPublishedIntegrationEvent`.
- **Tests:** Unit، Integration، Architecture، API.

**الگوی کپی:** یک README با عنوان «چطور یک ماژول جدید از روی Catalog/Brands بسازیم» شامل:

1. ساخت ۵ پروژه.
2. ارجاعات.
3. DbContext + Schema.
4. Aggregate + Configuration.
5. Command/Query + Validator.
6. Endpoint.
7. Integration Event.
8. تست‌ها.
9. Migration.
10. OpenAPI.

### ۲.۷ Architecture Tests

**قواعد قابل تست:**

- Domain به `Microsoft.EntityFrameworkCore` وابسته نیست.
- Domain به `Microsoft.AspNetCore` وابسته نیست.
- Application به Infrastructure وابسته نیست.
- ماژول A به Domain/Infrastructure ماژول B وابسته نیست.
- Handlerها در Application و `sealed` هستند.
- Controllerها `DbContext` تزریق نمی‌کنند.
- هیچ‌جا `DateTime.Now`/`DateTime.UtcNow` مستقیم استفاده نمی‌شود (به‌جای `IClock`).
- هیچ‌جا `Guid.NewGuid()` مستقیم استفاده نمی‌شود (به‌جای `IIdGenerator`).
- `decimal` برای پول فقط داخل `Money`.
- `string` برای ارز فقط داخل `CurrencyCode`.

**نمونه:**

```csharp
[Fact]
public void Domain_should_not_depend_on_efcore()
{
    var result = Types.InAssembly(typeof(Brand).Assembly)
        .ShouldNot()
        .HaveDependencyOn("Microsoft.EntityFrameworkCore")
        .GetResult();

    result.IsSuccessful.Should().BeTrue(
        because: string.Join(", ", result.FailingTypeNames ?? Array.Empty<string>()));
}
```

**CI:** هر نقض = شکست Build.

### ۲.۸ استانداردهای کد

- `Nullable` فعال.
- `TreatWarningsAsErrors` در CI.
- `EnforceCodeStyleInBuild`.
- `AnalysisLevel` آخرین.
- `Directory.Packages.props` (Central Package Management).
- `global.json` با SDK Pin.
- `NuGet.config` با `RestoreLockedMode` در CI.
- `dotnet format --verify-no-changes`.
- `.editorconfig` با قواعد نام‌گذاری.
- `sealed` پیش‌فرض برای کلاس‌ها.
- `record` برای DTO/Value Object.
- `required`/`init`.
- بدون Setter عمومی.
- Async همه‌جا + `CancellationToken`.
- بدون `.Result`/`.Wait()`.
- بدون `async void` (جز Event Handler).
- بدون `catch (Exception) {}`.
- بدون Secret در کد.
- بدون SQL خام بدون بازبینی.
- Conventional Commits.
- PR کوچک (< 400 خط تغییر منطقی).
- Code Review Checklist.

### ۲.۹ Docker Compose

**سرویس‌ها:**

- `api`
- `worker` (اختیاری)
- `postgres`
- `redis`
- `minio`
- `mailpit`
- `nginx`
- `otel-collector`
- `seq` (اختیاری)
- `tempo`/`jaeger` (اختیاری)
- `adminer`/`pgadmin` (اختیاری)

**الزامات:**

- Healthcheck برای هر سرویس.
- Volume برای DB/MinIO.
- Network جدا.
- `.env.example` بدون Secret واقعی.
- Resource Limit.
- Profile برای سرویس‌های اختیاری.
- `docker compose up` بدون خطا.
- `docker compose down -v` برای Reset.

**نمونه:**

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: velora
      POSTGRES_USER: velora
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U velora -d velora"]
      interval: 5s
      timeout: 3s
      retries: 10
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:
```

### ۲.۱۰ CI/CD

**Pipeline پیشنهادی:**

```
1.  Restore + Build (Warnings as Errors)
2.  Format / Analyzers
3.  Unit Tests
4.  Architecture Tests
5.  Integration Tests (Testcontainers: PostgreSQL, Redis, MinIO)
6.  Frontend Lint / Typecheck / Unit Tests
7.  OpenAPI Generate + SDK Drift Check
8.  SAST (CodeQL/Semgrep)
9.  Dependency Scan (NuGet/npm)
10. Secret Scan (Gitleaks)
11. License Scan
12. Container Scan (Trivy/Grype)
13. SBOM (CycloneDX)
14. Docker Build + Push
15. Preview Deploy
16. E2E Smoke (optional)
17. Lighthouse CI + size-limit
18. Migration Bundle
19. Deploy Staging (auto)
20. Deploy Production (manual approval)
```

**قواعد:**

- Branch Protection: Required Checks، Required Review، No Force Push.
- CODEOWNERS.
- PR Template با چک‌لیست تست/امنیت/Migration.
- Dependency Update خودکار.
- Cache برای NuGet/pnpm/Docker.
- Secrets از OIDC، نه Secret ثابت.
- Artifact Retention.
- Rollback مستند.

### ۲.۱۱ Observability پایه

**Serilog:**

- JSON Structured.
- `CorrelationId` / `TraceId` / `SpanId`.
- Enricher: Environment، Service، Version.
- Mask داده‌ی حساس.
- Sink: Seq/Loki/ELK.
- Request Logging.

**OpenTelemetry:**

- Trace: ASP.NET Core، EF Core، HttpClient، Hangfire، Redis.
- Metric: HTTP، DB، Job، Cache، Business.
- OTLP Exporter → Collector → Prometheus/Grafana/Tempo.
- Sampling قابل‌تنظیم.
- PII Scrubbing.

**Health Checks:**

- `/health/live` (بدون Dependency).
- `/health/ready` (DB، Redis، Storage، Hangfire).
- UI/Dashboard فقط در Admin.

**Alerts اولیه:**

- 5xx > 1%.
- P95 > Budget.
- Job Failure.
- Queue Depth.
- DB Connections.
- Disk/CPU/Memory.
- Certificate Expiry.
- Backup Failure.

### ۲.۱۲ امنیت فاز ۰

- SAST، Secret Scan، Dependency/SBOM در CI.
- Threat Model کلی + DFD.
- Security Headers:
  - `Strict-Transport-Security`
  - `Content-Security-Policy`
  - `X-Content-Type-Options`
  - `Referrer-Policy`
  - `Permissions-Policy`
  - `Cross-Origin-Opener-Policy`
  - `Cross-Origin-Resource-Policy`
- CORS Allowlist.
- Rate Limit پایه.
- Antiforgery.
- Cookie Policy.
- Secret Manager/Vault.
- بدون Secret در Image/Log/Repo.
- Data Classification اولیه.
- Backup Encryption Plan.
- Admin Network Restriction Plan.

### ۲.۱۳ فرانت‌اند فاز ۰

**Monorepo:**

- `pnpm` workspaces + Turborepo (یا Nx).
- `apps/public`, `apps/admin`, `packages/ui`, `packages/api-client`, `packages/config`, `packages/i18n`.

**Vite + TypeScript Strict:**

- `strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- Path Aliases.
- Env Validation با Zod.

**ESLint سفارشی:**

- `eslint-plugin-boundaries` برای Import بین Featureها.
- `eslint-plugin-jsx-a11y`.
- ممنوعیت HEX خام (Stylelint custom rule).
- ممنوعیت `localStorage` برای Token.
- ممنوعیت رشته‌ی ثابت در JSX (قاعده‌ی سفارشی یا i18next-scanner).
- ممنوعیت `dangerouslySetInnerHTML` بدون Sanitize.
- ممنوعیت Import از `apps/admin` در `apps/public`.

**i18n:**

- `i18next` + `react-i18next`.
- Locale در مسیر `/fa`, `/en`.
- Namespace: `common`, `auth`, `catalog`, `vehicle`, `compare`, `quote`, `order`, `admin`, `errors`.
- فایل‌های JSON ساختاریافته.
- CI: کلید خالی/کلید استفاده‌نشده.
- Pseudo-localization.
- RTL/LTR با Logical Properties.
- فرمت عدد/تاریخ/ارز با `Intl`.

**OpenAPI + SDK + MSW:**

- `openapi-typescript` + `openapi-fetch` یا Orval.
- Generated Client در `packages/api-client`.
- MSW Handlers از OpenAPI.
- Fixtures از Seed Data.
- CI Drift Check.
- Mock Scenarios: empty, error, slow, out-of-stock.

**ساختار Feature-Based:**

```
src/
  app/
    providers/
    router/
    styles/
  features/
    authentication/
    home/
    brands/
    catalog/
    vehicle-details/
    search/
    comparison/
    garage/
    favorites/
    purchase-requests/
    orders/
    profile/
  shared/
    ui/
    hooks/
    lib/
    api/
  locales/
```

**قواعد:**

- Server State فقط TanStack Query.
- Zustand فقط UI/Compare Selection.
- RHF + Zod.
- Error Boundary در Route/Feature.
- Suspense/Skeleton.
- URL State برای Filter.
- بدون Business Logic در Component.

### ۲.۱۴ PoCها در فاز ۰

- PoC جستجو (بخش ۱.۵) — باید تا پایان فاز ۰ بسته شود.
- PoC SEO/SSR — باید تا پایان فاز ۰ بسته شود.
- ADR-003، 004، 005، 009.

### ۲.۱۵ ADRهای فاز ۰

- ADR-003: SEO/SSR.
- ADR-004: نشست/دامنه.
- ADR-005: موتور جستجو.
- ADR-009: میزبانی/بودجه.
- ADR-013/014 اگر در Discovery بسته نشده‌اند.

### ۲.۱۶ برنامه‌ی هفتگی

#### هفته ۱ — اسکلت

**بک‌اند:**

- Solution + ۵ پروژه‌ی BuildingBlocks.
- `Directory.Build.props` / `Directory.Packages.props` / `global.json` / `.editorconfig`.
- Entity/Aggregate/ValueObject/Result/Specification/IClock.
- Money/CurrencyCode/CountryCode/LocalizedText.
- Outbox/Inbox/Idempotency skeleton.
- Docker Compose.
- Branching + PR Template.

**فرانت:**

- Monorepo.
- Vite + TS Strict.
- ESLint/Prettier/Stylelint.
- i18n infrastructure.
- Env Validation.
- Basic App Shell (empty).

**تصمیم:**

- ADR-001/002.
- شروع ADR-003/004/005.

#### هفته ۲ — ماژول مرجع و CI

**بک‌اند:**

- Catalog/Brands کامل.
- Architecture Tests.
- Serilog + OTel + Health Checks.
- OpenAPI.
- Migration.
- Integration Test.

**فرانت:**

- SDK + MSW.
- API Client.
- Storybook setup.
- Basic components (Button/Input) برای شروع فاز ۱.

**CI/CD:**

- Build/Test/Architecture/Integration.
- SAST/Secret/Dependency/SBOM.
- Docker Build.
- Preview Deploy.

**امنیت:**

- Threat Model کلی.
- Security Headers.
- Secret Manager.

#### هفته ۳ — PoC و ADR

- PoC جستجو.
- PoC SEO/SSR.
- ADR-003/004/005/009.
- مستندسازی ماژول مرجع.
- Definition of Ready/Done.
- ADR Template.
- G1 Review.
- Demo داخلی.

### ۲.۱۷ چک‌لیست خروجی فاز ۰

- [ ] `docker compose up` کل سیستم را بالا می‌آورد.
- [ ] Build بدون Warning.
- [ ] Unit Tests سبز.
- [ ] Architecture Tests سبز.
- [ ] Integration Tests سبز.
- [ ] ماژول مرجع کامل + README.
- [ ] OpenAPI منتشرشده.
- [ ] SDK + MSW تولیدشده.
- [ ] CI/CD سبز.
- [ ] SAST/Secret/Dependency/SBOM فعال.
- [ ] Serilog/OTel/Health Check فعال.
- [ ] Security Headers.
- [ ] Secret Manager.
- [ ] ADR-003/004/005/009 بسته.
- [ ] PoC جستجو + SEO/SSR کامل.
- [ ] Definition of Ready/Done.
- [ ] ADR Template.
- [ ] Risk Register.
- [ ] Demo داخلی.

### ۲.۱۸ DoD و G1

**DoD:**

- Build/Test/Architecture/Integration سبز.
- ماژول مرجع مستند و قابل کپی.
- `docker compose up` بدون خطا.
- PR بدون CI سبز Merge نمی‌شود.
- ADRهای P0 بسته.
- هر دو PoC کامل با معیار عددی.

**G1:**

- CI سبز.
- PoCها کامل.
- ADRهای P0 بسته.
- اگر یکی ناقص است، فاز ۲/۳ شروع نشود.

### ۲.۱۹ اشتباهات رایج فاز ۰

1. ساخت همه‌ی ماژول‌ها به‌صورت خالی.
2. گذاشتن i18n/Money برای بعد.
3. بستن PoC بدون عدد.
4. نادیده گرفتن Architecture Tests.
5. Secret در `docker-compose.yml` یا Repo.
6. Over-engineering (Event Sourcing، Microservices، Generic Repository).
7. نبود OpenAPI از روز اول.
8. فرانت منتظر بک‌اند.
9. نبود Migration Strategy.
10. نبود Backup/Restore Test.
11. نبود Staging Data Anonymization.
12. انتخاب SSR بعد از شروع فرانت.
13. نبود License Scan.
14. نبود Code Review Checklist.
15. نبود Definition of Done.

### ۲.۲۰ نکات کد-level

**UUIDv7:**

- از کتابخانه‌ی `UUIDNext` یا پیاده‌سازی داخلی.
- در Application تولید شود.
- در DB به‌عنوان `uuid` ذخیره شود.
- برای ترتیب زمانی و Index بهتر.

**xmin:**

```csharp
builder.Property<uint>("xmin")
    .HasColumnName("xmin")
    .IsRowVersion();
```

**Money Converter:**

```csharp
builder.OwnsOne(x => x.Price, money =>
{
    money.Property(m => m.Amount)
        .HasColumnName("price_amount")
        .HasColumnType("numeric(19,4)");
    money.Property(m => m.Currency)
        .HasConversion(c => c.Code, v => CurrencyCode.From(v))
        .HasColumnName("price_currency")
        .HasMaxLength(3);
});
```

**Soft Delete:**

```csharp
builder.HasQueryFilter(x => x.DeletedAt == null);
builder.HasIndex(x => x.Slug).IsUnique().HasFilter("deleted_at IS NULL");
```

**Outbox Interceptor:**

```csharp
public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
{
    var events = ChangeTracker.Entries<AggregateRoot<Guid>>()
        .SelectMany(e => e.Entity.DomainEvents)
        .ToList();

    foreach (var @event in events)
        Outbox.Add(OutboxMessage.From(@event));

    var result = await base.SaveChangesAsync(ct);
    foreach (var entity in ChangeTracker.Entries<AggregateRoot<Guid>>())
        entity.Entity.ClearDomainEvents();

    return result;
}
```

**Validation:**

```csharp
public sealed class CreateBrandValidator : AbstractValidator<CreateBrandCommand>
{
    public CreateBrandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Slug).NotEmpty().Matches("^[a-z0-9-]+$");
    }
}
```

**ProblemDetails:**

```csharp
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = ctx =>
    {
        ctx.ProblemDetails.Extensions["traceId"] = Activity.Current?.Id;
    };
});
```

**Rate Limit:**

```csharp
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("auth", ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1)
            }));
});
```

**Health Check:**

```csharp
builder.Services.AddHealthChecks()
    .AddNpgSql(connectionString, name: "postgres")
    .AddRedis(redisConnection, name: "redis")
    .AddCheck<StorageHealthCheck>("storage")
    .AddHangfire(options => options.MinimumAvailableServers = 1);
```

### ۲.۲۱ ریسک‌ها و تله‌های فاز ۰

| ریسک | اثر | کاهش |
|---|---|---|
| Over-engineering BuildingBlocks | تأخیر | فقط چیزی که MVP لازم دارد |
| نبود مرز ماژول | بازکاری | Architecture Tests از روز اول |
| نبود OpenAPI | Drift فرانت/بک | Contract-first |
| نبود Migration Strategy | قطعی Production | Expand/Contract + Bundle |
| نبود Backup Test | از دست رفتن داده | Restore Drill |
| Secret در CI/Compose | نشت | Secret Manager + OIDC |
| انتخاب SSR دیرهنگام | بازسازی فرانت | Spike هفته ۱ |
| نبود License Scan | ریسک حقوقی | Scan + Register |
| نبود Observability | دیباگ سخت | Serilog/OTel از روز اول |
| تیم کوچک + دامنه بزرگ | عدم تحویل | MVP-0/MVP-1 |

---

## ۳. فاز ۱ — Design System لاغر و شِل فرانت (۳ تا ۴ هفته)

### ۳.۱ هدف و ماهیت

**هدف:** هویت Luxury Dark یکپارچه با کمترین هزینه.

**ماهیت:** موازی با فاز ۰ و ۲؛ روی مسیر بحرانی نیست. اما از هفته‌ی اول فاز ۰ شروع می‌شود تا زودتر دموی دیدنی داشته باشیم.

**«لاغر» یعنی:**

- فقط چیزی که MVP لازم دارد.
- افکت‌های سنگین (Canvas، Parallax، Bloom) به C4.
- Storybook فقط برای کامپوننت‌های مشترک.
- بدون Design System کامل سازمانی.

### ۳.۲ پیش‌نیازها

- Monorepo، Vite، TS Strict، ESLint، i18n، SDK/MSW (از فاز ۰).
- ADR-003 (SEO/SSR) بسته باشد.
- ۵ صفحه‌ی کلیدی در Figma:
  1. Home
  2. Catalog List
  3. Vehicle Details
  4. Compare
  5. QuoteStepper
- تست Figma با ۳ تا ۵ کاربر واقعی.
- تصمیم درباره‌ی فونت‌ها و مجوز آن‌ها.

### ۳.۳ هویت بصری

**پالت (ثابت):**

| نام | کد | کاربرد |
|---|---|---|
| Obsidian | `#07090E` | پس‌زمینه‌ی اصلی |
| Midnight | `#0B1020` | پس‌زمینه‌ی لایه |
| Deep Navy | `#101A30` | Surface |
| Elevated Navy | `#16223B` | Card/Surface بالا |
| Electric Blue | `#3478F6` | Action (دکمه با `#2B66D9` برای کنتراست) |
| Aurora Cyan | `#48D8E8` | Accent/Hover |
| Royal Purple | `#7139C6` | فقط هاله |
| Champagne Gold | `#C9A96E` | فقط تأکید لوکس |
| Silver Mist | `#AEB8C8` | متن ثانویه |
| Pearl White | `#F2F4F8` | متن اصلی |

**فونت‌ها:**

- **Manrope:** Display/Headline لاتین.
- **Inter:** UI/Body لاتین.
- **Vazirmatn:** فارسی/RTL.
- Fallback: `system-ui`, `sans-serif`.
- `font-display: swap`.
- Subset برای کاهش حجم.
- وزن‌های اصلی: 400، 500، 600، 700 (نه همه).

**قواعد:**

- تمام رنگ/فاصله/Radius/Motion از Token.
- بدون HEX خام در کامپوننت.
- Dark پیش‌فرض؛ Light Theme در آینده.
- Glass فقط با Fallback و Performance Budget.
- Gradientها محدود و قابل تنظیم.

### ۳.۴ Design Token سه‌لایه

```
Primitive → Semantic → Component
```

**Primitive:**

```css
:root {
  --velora-blue-500: #3478f6;
  --velora-blue-600: #2b66d9;
  --velora-cyan-400: #48d8e8;
  --velora-navy-900: #07090e;
  --velora-navy-800: #0b1020;
  --velora-navy-700: #101a30;
  --velora-navy-600: #16223b;
  --velora-gold-400: #c9a96e;
  --velora-silver-300: #aeb8c8;
  --velora-white-100: #f2f4f8;
}
```

**Semantic:**

```css
:root {
  --color-bg-canvas: var(--velora-navy-900);
  --color-bg-surface: var(--velora-navy-800);
  --color-bg-elevated: var(--velora-navy-600);
  --color-text-primary: var(--velora-white-100);
  --color-text-secondary: var(--velora-silver-300);
  --color-action-primary: var(--velora-blue-500);
  --color-action-primary-hover: var(--velora-blue-600);
  --color-accent-cyan: var(--velora-cyan-400);
  --color-accent-gold: var(--velora-gold-400);
  --color-border-subtle: rgb(255 255 255 / 0.08);
  --color-focus-ring: var(--velora-cyan-400);
}
```

**Component:**

```css
:root {
  --button-primary-bg: var(--color-action-primary);
  --button-primary-bg-hover: var(--color-action-primary-hover);
  --button-primary-text: #fff;
  --card-bg: var(--color-bg-surface);
  --card-border: var(--color-border-subtle);
  --input-bg: var(--color-bg-elevated);
}
```

**ساختار فایل:**

```
packages/ui/src/styles/
  tokens.primitive.css
  tokens.semantic.css
  tokens.component.css
  themes/dark.css
  themes/light.css
  globals.css
```

**Tailwind:**

- `theme.extend` از CSS Variables.
- بدون رنگ Hardcoded.
- `logical properties` برای RTL.
- Container/Grid/Breakpoints.

**Motion:**

```css
:root {
  --motion-duration-fast: 120ms;
  --motion-duration-base: 200ms;
  --motion-duration-slow: 320ms;
  --motion-ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --motion-ease-emphasized: cubic-bezier(0.2, 0.8, 0.2, 1);
}
@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-duration-fast: 0ms;
    --motion-duration-base: 0ms;
    --motion-duration-slow: 0ms;
  }
}
```

**Spacing/Radius:**

- Spacing: 4px base (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96).
- Radius: 4, 8, 12, 16, 24, full.
- Elevation: 0-4.
- Z-index: base, dropdown, sticky, modal, toast, tooltip.

### ۳.۵ پانزده کامپوننت پایه

| # | کامپوننت | حداقل API | حالت‌ها | نکات A11y |
|---|---|---|---|---|
| 1 | Button | variant, size, loading, icon, fullWidth | default/hover/focus/disabled/loading | `aria-busy`, focus ring |
| 2 | Input | label, hint, error, prefix, suffix, clear | default/focus/error/disabled/readonly | `aria-describedby`, `aria-invalid` |
| 3 | Select | single/multi, searchable, async | default/open/disabled/error | keyboard, `aria-expanded` |
| 4 | Modal | open, onClose, title, size | open/closed | focus trap, `aria-modal`, Esc |
| 5 | Drawer | side, open, onClose | open/closed | focus trap, scroll lock |
| 6 | Tabs | items, value, onChange | default/active/disabled | roving tabindex |
| 7 | Badge | variant, size, icon | default/success/warning/danger/info | نه فقط رنگ |
| 8 | Skeleton | width, height, shape | pulse/wave | reduced motion |
| 9 | Toast | variant, title, description, action | enter/exit | `aria-live` |
| 10 | Pagination | page, total, onChange | default/disabled | `aria-current` |
| 11 | Card | as, padding, interactive | default/hover/focus | keyboard اگر interactive |
| 12 | GlassSurface | blur, opacity, border | default | fallback بدون blur |
| 13 | Stepper | steps, current, orientation | horizontal/vertical | `aria-current="step"` |
| 14 | Table | columns, rows, sort, sticky | loading/empty/error | `scope`, `aria-sort` |
| 15 | Breadcrumb | items | default | `aria-current="page"` |

**الزامات هر کامپوننت:**

- همه‌ی حالت‌ها: Default، Hover، Focus، Disabled، Loading، Error.
- Keyboard Navigation.
- Focus Trap برای Modal/Drawer.
- ARIA درست.
- RTL/LTR.
- Storybook Story.
- Unit Test (Vitest + Testing Library).
- Visual Test.
- Documentation.

**نمونه‌ی API با CVA:**

```tsx
const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:bg-[var(--button-primary-bg-hover)]",
        secondary: "border border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-primary)]",
        ghost: "bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
        danger: "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);
```

### ۳.۶ کامپوننت‌های خودرویی

**VehicleCard — سه Variant:**

1. **Compact:** تصویر، نام، قیمت با برچسب، وضعیت موجودی.
2. **Rich:** گالری کوچک، ۳ مشخصه، علاقه‌مندی/مقایسه، Quick View.
3. **Compare:** نسخه‌ی ستونی برای جدول مقایسه.

**حالت‌ها:**

- Loading (Skeleton)
- OutOfStock
- OnRequest
- Hover/Focus
- Selected for Compare
- Error (image fallback)

**BrandCard:**

- Logo، نام، تعداد مدل، Hover/Focus، لینک.

**StatusBadge:**

- InStock / Available / Reserved / OutOfStock / OnRequest / Discontinued.
- آیکون + متن، نه فقط رنگ.
- Tooltip توضیح.

**SpecGauge:**

- مقدار + واحد + بازه.
- نوار/عقربه.
- Accessible: `role="meter"`, `aria-valuenow/min/max`.
- Reduced Motion.

**PriceTag:**

- Amount + Currency.
- برچسب «تخمینی» در صورت نیاز.
- منبع/تاریخ در Tooltip/Popover.
- اگر قیمت نامشخص است: «قیمت را استعلام کنید».

**SourceBadge:**

- Verified / PartiallyVerified / Pending / Unverified.
- Popover/Bottom Sheet با منبع، تاریخ تأیید، توضیح.

### ۳.۷ Layout سراسری

**Header:**

- Glass Surface.
- Logo.
- Nav: Home، Brands، Catalog، Compare، Journal (بعداً).
- Mega Menu: برندها، بدنه، کاربرد، قیمت.
- Search Trigger (Command Palette در آینده).
- Locale/Currency/Unit Switcher.
- Account.
- Compare Count.
- Favorites.
- Mobile Drawer.

**Mega Menu:**

- Keyboard Accessible.
- Hover/Focus.
- Columns + Featured.
- Escape/Click Outside.
- ARIA `menu`/`menuitem` یا Disclosure Pattern.

**Footer:**

- لینک‌های اصلی.
- Legal (Terms/Privacy/Cookies).
- Social.
- Newsletter.
- Language.
- Copyright.

**Skip Links:**

- «رفتن به محتوا».
- «رفتن به ناوبری».
- Focus Visible.

**Focus Trap:**

- Modal/Drawer/Mobile Menu.
- بازگشت Focus به Trigger.

**Locale/Currency/Unit Switcher:**

- UI only در فاز ۱.
- Mock data.
- Persist در URL/Cookie در فاز ۲.
- نمایش ارز نمایشی، نه معامله.

### ۳.۸ صفحه‌ی اصلی

**بخش‌ها:**

1. **Hero:**
   - Headline: «Discover Beyond Ordinary».
   - Subheadline.
   - CTA: «کشف خودروها» / «مشاوره خرید».
   - Search Bar.
   - Trust Badges.
   - تصویر Hero با AVIF/WebP، `fetchpriority="high"`, ≤ 200KB.
   - یک هاله‌ی CSS (بدون Canvas).

2. **Featured Vehicles:**
   - ۴ تا ۸ VehicleCard.
   - داده‌ی MSW.

3. **Brands:**
   - BrandCard/Logo Grid.

4. **Categories:**
   - Body Type / Use Case / Price Range.

5. **Why VELORA:**
   - ۳ تا ۴ Value Prop با آیکون.

6. **How It Works:**
   - ۴ مرحله: Discover → Compare → Request → Deliver.

7. **Trust/Social Proof:**
   - Testimonials (اگر دارید).
   - آمار (تعداد خودرو، برند، بازار).
   - مجوز/گارانتی/شفافیت.

8. **Journal Teaser (اختیاری):**
   - ۳ مقاله.

9. **Final CTA:**
   - «خودروی مناسب را پیدا نکردید؟» → فرم درخواست/مشاوره.

**قواعد:**

- بدون Canvas/Particles.
- LCP ≤ 2.5s.
- CLS ≤ 0.1.
- INP ≤ 200ms.
- تصاویر با ابعاد مشخص.
- Skeleton برای داده.
- Empty/Error State.

### ۳.۹ صفحات ثابت و حالت‌ها

- **About:** داستان، ارزش‌ها، تیم، مجوزها.
- **Contact:** فرم، ایمیل، تلفن، آدرس، ساعات کاری، نقشه (اختیاری).
- **FAQ:** دسته‌بندی، Schema.org FAQPage.
- **Legal:** Terms، Privacy، Cookies، Refund/Cancellation، Warranty.
- **404 «Road Closed»:** پیام انسانی، جستجو، پیشنهاد خودرو.
- **500 «Pit Stop»:** پیام، Retry، کد خطا.
- **Empty:** توضیح + اقدام.
- **Error:** Error Boundary + Retry.
- **Offline:** بنر غیرتهاجمی + داده‌ی کش‌شده.

**الگوی ثابت:**

```
[آیکون/تصویر ملایم]
[توضیح انسانی]
[یک اقدام پیشنهادی]
[کد خطا/پشتیبانی]
```

### ۳.۱۰ Quality Tier ساده

- **Reduced Motion:** غیرفعال کردن هاله/Parallax/Transition.
- **Low-End Device:** کاهش Blur/Shadow/Animation بر اساس `deviceMemory`/`hardwareConcurrency`/`saveData`.
- **Performance Budget:** هر افکت جدید فقط اگر بودجه را نشکند.
- **Fallback:** Glass بدون `backdrop-filter`، تصویر بدون AVIF.
- **No Layout Shift:** ابعاد تصویر/فونت.

### ۳.۱۱ Storybook و تست بصری

- Storybook فقط برای کامپوننت‌های مشترک.
- Addons: a11y، viewport، controls، themes.
- Stories: Default، Variants، States، RTL، Mobile.
- Chromatic یا Playwright Snapshot.
- ماتریس: fa/RTL، en/LTR، mobile/desktop.
- آستانه‌ی Diff مشخص.
- Visual Regression در CI.

### ۳.۱۲ Mock/MSW

- Handlers از OpenAPI.
- Fixtures از Seed Data.
- Scenarios:
  - Empty
  - Error
  - Slow
  - OutOfStock
  - OnRequest
  - Unauthorized
- Storybook + Dev + Test.
- Drift Check در CI.

### ۳.۱۳ بودجه‌ی عملکرد

| متریک | هدف |
|---|---|
| LCP | ≤ 2.5s |
| INP | ≤ 200ms |
| CLS | ≤ 0.1 |
| Lighthouse Performance | ≥ 90 |
| Lighthouse A11y | ≥ 90 |
| Lighthouse SEO | ≥ 90 |
| JS Shell اولیه | ≤ 120KB gzip |
| JS صفحه‌ی اصلی | ≤ 180KB gzip |
| JS صفحه‌ی خودرو | ≤ 220KB gzip |
| Hero Image | ≤ 200KB |
| Font (هر فونت) | ≤ 60KB subset |

**اجرا در CI:**

- Lighthouse CI.
- `size-limit`.
- Bundle Analyzer.
- Image Audit.
- Font Audit.
- Web Vitals RUM (بعد از Launch).

### ۳.۱۴ دسترس‌پذیری

- WCAG 2.2 AA.
- Keyboard Navigation.
- Focus Visible.
- Focus Trap.
- Screen Reader (NVDA/VoiceOver).
- Contrast ≥ 4.5:1 (متن عادی) / 3:1 (بزرگ).
- Target Size ≥ 24x24.
- Zoom 200%.
- Reduced Motion.
- Form Labels/Errors/`aria-live`.
- RTL/LTR.
- تست axe در CI + تست دستی.

### ۳.۱۵ امنیت فاز ۱

- CSP پایه با Nonce.
- بدون `innerHTML` ناامن.
- Sanitize محتوای CMS.
- Cookie Consent.
- بدون Secret در Frontend.
- Env Validation.
- SRI برای Third-Party.
- Dependency Audit.
- `rel="noopener noreferrer"` برای External Links.
- `Trusted Types` در آینده.

### ۳.۱۶ برنامه‌ی هفتگی

#### هفته ۱

- توکن‌ها (Primitive/Semantic/Component).
- Tailwind Config.
- فونت‌ها + Subset.
- Storybook Setup.
- ۵ کامپوننت اول: Button، Input، Select، Badge، Skeleton.
- Story + Test.

#### هفته ۲

- ۱۰ کامپوننت دیگر.
- Layout: Header، Footer، Skip Links، Focus Trap.
- Locale/Currency/Unit Switcher.
- Mega Menu.
- Mobile Drawer.

#### هفته ۳

- VehicleCard (۳ Variant).
- BrandCard.
- StatusBadge.
- SpecGauge.
- PriceTag.
- SourceBadge.
- Hero.
- بخش‌های Home.
- MSW Fixtures.

#### هفته ۴

- صفحات ثابت.
- 404/500.
- Empty/Error/Offline.
- Playwright Main Path.
- axe.
- Visual Regression.
- Lighthouse CI.
- مستندسازی.
- Demo داخلی.

### ۳.۱۷ DoD فاز ۱

- Lighthouse ≥ 90 (Performance/A11y/SEO) روی Home و Vehicle Mock.
- RTL/LTR بی‌نقص.
- Playwright مسیر اصلی Home سبز.
- بدون HEX خام.
- بدون رشته‌ی ثابت i18n.
- Storybook و OpenAPI به‌روز.
- A11y Manual Checklist.
- Performance Budget.
- Visual Regression.
- Demo + بازخورد.

### ۳.۱۸ اشتباهات رایج فاز ۱

1. طلاکاری UI.
2. ساخت کامپوننت قبل از طراحی صفحه‌ها.
3. Hardcode رنگ/فاصله.
4. Storybook برای همه‌ی صفحه‌ها.
5. فراموش کردن Reduced Motion/Focus.
6. استفاده‌ی بی‌رویه از Glass/Blur.
7. انیمیشن سنگین.
8. تست نکردن با متن واقعی فارسی.
9. تست نکردن روی موبایل.
10. نادیده گرفتن A11y تا آخر.
11. نبود Empty/Error State.
12. نبود Visual Regression.
13. نبود Performance Budget.
14. کپی کردن کامپوننت‌های متفاوت به‌جای Variant.
15. نبود Documentation.

### ۳.۱۹ تحویل به فاز ۲

فاز ۲ (Identity) از این‌ها استفاده می‌کند:

- Layout و Header/Footer.
- Button/Input/Select/Modal/Toast.
- Form Patterns (RHF + Zod + aria-live).
- Error/Empty State.
- i18n.
- API Client/MSW.
- A11y Patterns.
- Design Tokens.

صفحات فاز ۲:

- Login/Register.
- Verify Email.
- Forgot/Reset Password.
- Account Dashboard.
- Security (MFA، Sessions).
- Privacy (Consent، Data Export/Delete).
- Profile L0-L3.

---

## ۴. نقشه‌ی ۹۰ روزه‌ی پیشنهادی

### روز ۱ تا ۳۰ — تصمیم و Discovery

- پاسخ ۷ پرسش.
- انتخاب بازار لانچ.
- مدل تیم.
- Data Strategy.
- مشاوره حقوقی.
- PoC جستجو.
- PoC SEO/SSR.
- ADR-001/002/008/013/014.
- G0.

### روز ۳۱ تا ۶۰ — فاز ۰ + شروع فاز ۱

- Solution + BuildingBlocks.
- ماژول مرجع Catalog/Brands.
- Docker Compose.
- CI/CD.
- Observability.
- Security Baseline.
- Monorepo + i18n + OpenAPI/MSW.
- توکن‌ها + ۵ کامپوننت اول.
- شروع ورود داده‌ی ۳ برند.
- انتخاب Payment/Escrow.

### روز ۶۱ تا ۹۰ — فاز ۲ + ادامه فاز ۱/۳

- Identity کامل.
- Threat Model + DAST.
- Catalog + Media.
- Import Tool.
- صفحات برند/خودرو.
- Design System (۱۵ کامپوننت).
- Home + Static Pages.
- G1/G2 Approach.
- Demo داخلی.

---

## ۵. تصمیم‌های فوری شما

### ۵.۱ هفت پرسش نقشه راه

1. نو، کارکرده یا هر دو؟
2. بازار(های) لانچ و مشتری اصلی؟
3. مدل تیم: الف/ب/ج؟
4. فروش مستقیم با موجودی یا کارگزاری؟
5. منبع داده و تصاویر؟
6. هدف Soft Launch و بودجه‌ی ماهانه؟
7. تأیید ساختار سه‌ردیفه و تعویق ۳D/AI؟

### ۵.۲ سه تصمیم فنی اضافه

8. **SSR/SEO:** Next.js، React Router v7 Framework، Vike، یا SPA+Prerender؟
9. **نشست ادمین:** BFF، Token، یا همان دامنه؟
10. **مخزن:** مخزن مستقل VELORA کجا باشد؟

---

## ۶. جمع‌بندی اجرایی

- **Discovery** بدون خروجی مکتوب و G0، فقط جلسه است.
- **فاز ۰** بدون CI سبز، ماژول مرجع و PoC عددی، «پایه» نیست.
- **فاز ۱** بدون Figma، Token، A11y و Performance Budget، «Design System» نیست.
- **فاز ۲** بدون Threat Model، Session Model و IDOR Test، «Identity» نیست.

اگر این چهار جمله را به‌عنوان معیار پذیرش بگیرید، پروژه از «سند خوب» به «اجرای خوب» می‌رسد.
