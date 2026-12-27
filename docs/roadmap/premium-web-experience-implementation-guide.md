# VELORA — راهنمای پیاده‌سازی و توسعه‌ی تجربه‌ی وب پریمیوم

> **نسخه:** ۱.۱ — ۲۰۲۶-۱۲-۲۶
> **نوع سند:** راهنمای فنی پیاده‌سازی (Implementation Guide) برای تیم محصول/فرانت‌اند/بک‌اند/QA/امنیت
> **سند مبدأ:** `Premium_Web_Experience_System_FA_Final` — ۱۲۷ قابلیت/ایده در بخش‌های الف تا ح
> **اسناد مکمل:** [`نقشه راه جامع F0–F7`](premium-web-experience-master-roadmap.md) · [`تحلیل و کاتالوگ ۱۲۷ قابلیت`](premium-web-experience-upgrade.md) · [`ماتریس واقعیت ۱۲۷+۲۰`](reality-matrix.md) · [`نقشه راه موجود`](development-plan.md) · [`کیفیت فرانت‌اند`](../engineering/frontend-quality.md) · [`آمادگی G1`](../dod/g1-readiness.md) · [`ADRها`](../adr/README.md) · [`رجیستر تصمیم‌های باز G0`](../governance/open-decisions.md) · [`گزارش نهایی Step 1`](../governance/step1-closeout-report.md) · [`قالب/نمونهٔ Quality Report`](../quality/README.md)
> **مبنای مخزن:** `main` پس از `f9bb2bf` (مستندات حاکمیت Step 1)؛ **مبنای کد محصول:** `a468200` (آخرین تغییر محصولی)؛ ADRهای F0 در `0868322`، ماتریس واقعیت در `b5335eb`، Quality Report در `29881a7`، ماتریس مجوز در `def18b3`.
> **محدوده‌ی این دور:** راهنمای فنی/طراحی + به‌روزرسانی وضعیت خروجی‌های F0 در Step 1؛ **هیچ کد محصولی در Step 1 تغییر نکرده و هیچ تست محصول/CI/ابر/PSP جدیدی اجرا نشده است.** شواهد محلی محصول در [`گزارش نمونهٔ a468200`](../quality/reports/2026-12-26-a468200-local.md) آمده و CI/staging/production برای `HEAD` تأییدنشده است. این سند ادعای «پیاده‌شده» یا «تأیید production» برای اقلام تأییدنشده ندارد.

---

## ۱. اصول اجرایی و پیش‌نیازها

### ۱.۱ قواعد سخت (در همه‌ی فازها)

1. **پشته‌ی موجود حفظ می‌شود:** React 19 + React Router 7 + Vite 7 + CSS توکنی + i18n سفارشی؛ بک‌اند .NET ماژولار + PostgreSQL + Outbox/Hangfire + SkiaSharp/ClamAV/S3. Next.js/RSC، NestJS/Prisma/BullMQ/Pino، Meilisearch، Tailwind/shadcn/Radix، Motion/GSAP/R3F/ECharts به‌صورت پیش‌فرض پذیرفته نمی‌شوند؛ فقط با ADR و اثبات نیاز/بودجه.
2. **بدون Web Storage:** `localStorage`، `sessionStorage` و `IndexedDB` ممنوع‌اند (`lint:forbidden`). جایگزین‌ها: کوکی `SameSite`، URL، حافظه‌ی SPA، و سرور با مالکیت/TTL/مجوز.
3. **بدون HTML خام:** `innerHTML` و رندر HTML از داده‌ی کاربر/CMS ممنوع؛ رندر متن/کامپوننت مطمئن.
4. **بودجه‌ی حجم:** JS گزیپ ≤ ۳۸۰KiB، CSS گزیپ ≤ ۶۰KiB، largestAsset ≤ ۲۲۰KiB؛ کاهش آستانه‌ها ممنوع؛ هر افزایش فقط با ADR و جبران.
5. **PWA امن:** Service Worker هرگز `/api/*`، داده‌ی کاربر، سبد، اعلان یا صفحه‌ی خصوصی را کش نمی‌کند؛ آفلاین محتوایی فقط بسته‌ی عمومی با اقدام صریح و ADR امنیتی.
6. **گاردهای تولیدی:** `StartupConfigurationGuard`، fail-fast بودن S3/Media، key ring/Data Protection و عدم وجود راز/کلید/tfvars در repo/لاگ/URL/Terraform state حفظ می‌شوند.
7. **دسترس‌پذیری در هر فاز:** WCAG 2.2 AA؛ axe صفر serious/critical؛ کیبورد/فوکوس/صفحه‌خوان؛ RTL/LTR؛ ۲۰۰٪ زوم؛ توقف حرکت (WCAG 2.2.2)؛ جایگزین کشیدن (WCAG 2.5.7). این‌ها گیت هر PR هستند، نه فاز آخر.
8. **حریم و داده‌ی صادق:** بدون PII/VIN/متن جست‌وجو/ایمیل در URL/لاگ/engagement/تحلیل؛ تجمیع با حداقل k؛ هر عدد/نمودار منبع/تاریخ/نمونه/فرض دارد؛ داده‌ی گمشده صریح؛ بدون ادعای «ارزش‌گذاری رسمی/تضمین».
9. **گیت‌های AI/3D/AR/CMS:** AI فقط ADR-010/C6؛ 3D/AR/Configurator فقط C5/ADR-011؛ محتوا/CMS فقط C2/E6؛ همه با مدل/داده‌ی مجوزدار، بودجه، ارزیابی، kill-switch و fallback.
10. **صداقت گزارش:** «موجود» یعنی شواهد repo؛ «CI سبز» فقط برای run واقعی همان commit؛ آخرین CI سبز موجود روی `c5f12d2` (run `48981884915`) است، `e2e` هرگز روی GitHub اجرا نشده و HEAD فعلی تأییدنشده است.

### ۱.۲ پیش‌نیازهای شروع (خروجی F0)

| پیش‌نیاز | خروجی قابل‌قبول | وضعیت در ۲۰۲۶-۱۲-۲۶ | مسئول |
|---|---|---|---|
| تأیید دامنه/MVP+ | بسته‌های M0–M4 و فهرست «خارج از MVP+» تأیید شده | جزئی — MVP-0/1 تأییدشده (ADR-018)؛ ۱۱ تصمیم باز G0 در [رجیستر](../governance/open-decisions.md) | مالک محصول |
| ADRهای پایه | Experience Presets، Feature Flags، Privacy/Consent، Content (طراحی)، Realtime، Offline، Passkey، Media/Accent | پیاده‌شده (مستندات) — ADR-033..039؛ ۰۳۳–۰۳۶ پذیرفته با یادداشت وضعیت، ۰۳۷ سیاست داده/حریم F6A، ۰۳۸/۰۳۹ پیشنهادی/معوق تا F6C | معمار/تک‌لید |
| ماتریس واقعیت | ۱۲۷ + ۲۰ ایده با شواهد/شکاف/فاز/گیت | پیاده‌شده (مستندات) — [ماتریس واقعیت](reality-matrix.md) با مبنای `a468200` | محصول + فنی |
| قالب Quality Report | commit/environment/commands/results/limitations/artifacts | پیاده‌شده (مستندات) — [قالب/قواعد](../quality/README.md) + [گزارش نمونهٔ محلی a468200](../quality/reports/2026-12-26-a468200-local.md) | QA |
| خط پایه‌ی کیفیت | اجرای واقعی build/test/lint/size/link-check/axe/visual موجود و ثبت نتایج | تأیید محلی (نمونهٔ `a468200`)؛ CI روی `HEAD` و اجرای Linux/Lighthouse/k6 تأییدنشده | QA + CI |
| Experiment Lab | Storybook 11 + storyهای پایه calm/contrast + axe/visual | موجود (Storybook 11، استوری‌ها، axe/visual)؛ پوشش همهٔ صفحات/حالت‌ها باقی است | فرانت‌اند |
| طرح Feature Flag | schema/endpoint allowlist/کش/audit/kill-switch | backend پیاده (ADR-033)؛ مصرف در فرانت‌اند/اعمال کامل پرچم‌ها باقی است | بک‌اند + امنیت |

### ۱.۳ Definition of Ready / Done

**Ready:** شماره/ID، فاز/بسته، مسئله و معیار موفقیت، وابستگی/گیت، داده/مجوز، طراحی تعامل/حالت‌ها (loading/empty/error/disabled)، تست‌های موردنیاز، مالک، طرح Feature Flag/rollback.

**Done:** چک‌لیست تحویل سند اصلی (بخش ۴.۶) + تست‌های واحد/قرارداد/یکپارچگی/ویژوال/a11y در حد دامنه + Storybook/مستند + گزارش با commit/محیط/محدودیت + به‌روزرسانی کاتالوگ/ماتریس + عدم Web Storage/HTML خام/کاهش آستانه + تأیید مجوز سمت سرور.

### ۱.۴ نگاشت بخش‌های سند مبدأ به این راهنما

| بخش سند مبدأ | موضوع | محل پیاده‌سازی در این راهنما |
|---|---|---|
| الف (۱–۴۵) | قابلیت‌های اصلی بصری/حرکت/تعامل/داده | بخش ۴ (فازها) + بخش ۵.۱ |
| ب (۴۶–۹۹) | هویت ایرانی، محتوا، UX، AR/3D، ابزار | بخش ۴ + بخش ۵.۲ |
| ج | ضعف‌ها/شکاف‌های سند | قواعد بخش ۱ + انحرافات سند اصلی |
| د | معماری، presets/tier، نقشه راه ۰–۷ | بخش ۲، ۳، ۴ |
| هـ | MVP، بسته‌ها، چک‌لیست | بخش ۴ (MVP+) + بخش ۷ |
| و (۱۰۰–۱۲۷) | تجربه‌های تکمیلی و بک‌اند | بخش ۵.۳ + بخش ۶ |
| ز | طراحی بک‌اند (Next/Nest/Prisma/BullMQ/Meilisearch) | بخش ۶ (الگوهای پذیرفته‌شده روی پشته VELORA) |
| ح | اولویت ۱۰۰–۱۲۷ | ماتریس سند اصلی + بخش ۴.۱۰ |

---

## ۲. معماری و نقشه‌ی کد

### ۲.۱ ساختار فرانت‌اند (افزایشی، بدون بازنویسی)

```text
src/Clients/web/src/
  experience/                     # جدید
    experienceConfig.ts           # presets: calm | balanced | showcase + defaults
    experienceStore.ts            # cookie-backed store + useSyncExternalStore
    usePerformanceTier.ts         # static | low | medium | high + hysteresis
    effectRegistry.ts             # ثبت افکت، اولویت، سقف یک افکت سنگین، pause
    motionTokens.ts               # خواندن/اعتبارسنجی توکن‌های حرکت (CSS-first)
  components/
    experience/                   # جدید: Reveal, Stagger, MotionSafe, ToastHost, Undo,
                                  # EmptyState, BeforeAfter, PeekPopover, PrivacyCenter
    ui/                           # موجود: Button/Card/Dialog/DataGrid/... (تکمیل stateها)
    ...                           # feature components موجود
  discovery/                      # موجود: discoveryStore, compare/favorites/recent/saved
  navigation/                     # موجود: viewTransition, preloadRoute
  notifications/                  # موجود: inbox hooks + adapter SSE آینده
  media/                          # موجود: responsive helpers + accent/blur آینده
  theme/                          # موجود: themeStore, 35 themes, contrast, pre-paint
  i18n/                           # موجود: messages fa/en + Intl helpers
  pwa/                            # موجود: SW امن؛ فقط بسته‌ی عمومی پس از ADR
  styles.css                      # توکن‌ها، motion tokens، reduced-motion، high-contrast
```

**قواعد ساختاری:** feature-based بماند؛ state تجربه در یک store سبک با `useSyncExternalStore` (نه Context سنگین)؛ حرکت CSS-first + View Transitions؛ Canvas فقط برای ذرات/نمودار واقعاً سنگین؛ هیچ re-render React در `pointermove`/`scroll`؛ `IntersectionObserver`/`visibilitychange` برای توقف؛ هر کامپوننت جدید Storybook/axe/visual دارد.

### ۲.۲ ماژول‌های بک‌اند

| ماژول | مسئولیت موجود | افزوده‌های این نقشه راه | مرز/گیت |
|---|---|---|---|
| **Catalog** | خودرو/برند/مدیا/انتشار/جست‌وجو/SEO | no-results suggestions، TCO/DNA/نبض بازار/گذرنامه/نشان اعتماد، قیمت‌نگهبان (یا Commerce)، رنگ غالب/واریانت مدیا، انتشار زمان‌بندی‌شده، ETag/version یکدست | بدون جدول مقاله/CMS؛ قرارداد OpenAPI |
| **Commerce** | سبد/سفارش/قیمت | اشتراک قیمت‌نگهبان (در صورت مالکیت Commerce)، اعلان‌های مرتبط | فقط پس از قرارداد/مجوز ماژول |
| **Inventory** | موجودی/قیمت | هم‌روندی/ETag موجود حفظ/یکدست | تست دو نوشتن هم‌زمان |
| **Identity** | احراز هویت/نقش‌ها/Step-Up | Passkey/WebAuthn (F6/F7)، نقش‌های staff/بازبین | RP ID/HTTPS/fallback؛ پس از تثبیت auth |
| **Content (جدید، فقط C2)** | — | مقاله/راهنما/نسخه‌ها/انتشار/پیش‌نمایش/زمان‌بندی | ماژول مستقل؛ ADR Content/C2؛ هرگز در Catalog ادغام نشود |
| **BuildingBlocks/Infra** | Outbox، inbox، DLQ، Hangfire، audit، idempotency، rate limit، health | Feature Flags، عملیات DLQ/replay/retention، SSE، کش عمومی/ابطال، RUM/متریک | حفظ Outbox/Hangfire فعلی؛ بدون صف موازی |

**تنظیمات Outbox/Hangfire که نباید تغییر کند:** recurring job `outbox-dispatcher`، cron UTC `* * * * *`، queue `outbox`، schema `hangfire`، `WorkerCount=1`، `MaxBatchesPerPass=100`، `[AutomaticRetry(Attempts = 3)]`، بدون dashboard، storage روی PostgreSQL. هشدار/گیج `VeloraCartRedisFallback` و فایل `tools/db/prepare-hangfire-schema.sql` حفظ می‌شوند.

### ۲.۳ جریان داده و رویداد

```text
UI (React) ──► API (OpenAPI/Problem Details/ETag/Idempotency) ──► Use Case (Authz) ──► PostgreSQL
                                                               │
                                                               ├─► Outbox (infra.outbox_messages)
                                                               │      └─► Hangfire outbox-dispatcher
                                                               │            ├─► Email/Notification
                                                               │            ├─► Media processing
                                                               │            ├─► Publication scheduling
                                                               │            └─► Cache invalidation
                                                               └─► Audit hash-chain
UI ◄── SSE (per-user, Last-Event-ID) / polling fallback ◄──── Notifications/Orders
```

**قواعد:** نوشتن دامنه + پیام Outbox در یک تراکنش؛ مصرف‌کننده‌ها idempotent؛ خطا → retry/DLQ؛ عملیات DLQ/replay فقط staff با audit؛ SSE فقط per-user و با احراز هویت؛ کش فقط داده‌ی عمومی/نسخه‌دار با invalidation رویدادی.

### ۲.۴ تصمیم‌های پشته (خلاصه)

| نیاز | تصمیم VELORA | جایگزین رد/گیت‌دار |
|---|---|---|
| Routing/SSR | Vite 7 + React Router 7 + prerender/SSG | Next.js/RSC |
| Styling | CSS توکنی + `color-mix`/Logical Properties | Tailwind/shadcn/Radix |
| Motion | CSS + View Transitions + Canvas سبک | Motion/GSAP/R3F بدون ADR |
| Search | PostgreSQL FTS + pg_trgm + نرمال‌ساز فارسی | Meilisearch/Fuse محلی |
| Charts | SVG/CSS + جدول جایگزین | ECharts/Recharts بدون ADR |
| Forms | کامپوننت‌های موجود + validation سرور/قرارداد | RHF/Zod/Dexie |
| Media | SkiaSharp/ClamAV/S3/Local + Outbox/Hangfire | sharp/BullMQ |
| Realtime | SSE per-user + fallback polling | WebSocket/Yjs در MVP |
| Feature Flag | جدول PG + endpoint allowlist + کش کوتاه | سرویس خارجی بدون ADR |

---

## ۳. الگوهای مشترک پیاده‌سازی

### ۳.۱ ماژول Experience (پایه‌ی همه‌ی افکت‌ها)

**فایل‌ها:** `experience/experienceConfig.ts`، `experienceStore.ts`، `usePerformanceTier.ts`، `effectRegistry.ts`.

```ts
export type ExperienceTier = 'static' | 'low' | 'medium' | 'high';
export type ExperiencePreset = 'calm' | 'balanced' | 'showcase';

export const experiencePresets = {
  calm:     { particles: false, parallax: false, tilt: false, three: 'poster', ambient: false },
  balanced: { particles: true,  parallax: false, tilt: false, three: 'poster', ambient: true  },
  showcase: { particles: true,  parallax: true,  tilt: true,  three: 'live',   ambient: true  }
} as const;
```

**منطق store:** کلید کوکی (مثلاً `velora_experience`) با `SameSite=Lax`؛ مقدار `{ preset, tier?, calm, density, updatedAt, version }`؛ خواندن با `useSyncExternalStore`؛ در SSR مقدار `static/calm`؛ خواندن سمت کلاینت در `useEffect`/لایه‌ی store برای جلوگیری از hydration mismatch؛ انتخاب صریح کاربر مقدم بر تشخیص خودکار.

**منطق tier:** `initialTier()`: انتخاب کاربر ← `prefers-reduced-motion: reduce`/`Save-Data` ← `static` در SSR/دستگاه ناشناس ← ارزیابی سمت کلاینت (`balanced`). سیگنال‌های کمکی: DPR، WebGL، باطری، connection؛ **هیسترزیس** (حداقل زمان پایداری) برای جلوگیری از نوسان؛ افت FPS → کاهش تدریجی؛ بازگشت فقط پس از پایداری.

**Effect Registry:** هر افکت با `{ id, priority, cost: 'light'|'medium'|'heavy', requires: ['fine-pointer'|'motion'|'visibility'], mount(el, ctx) }` ثبت می‌شود. قواعد: حداکثر یک افکت `heavy` در viewport؛ توقف در `document.hidden`/خارج از دید؛ آزادسازی canvas/WebGL؛ در calm/reduced-motion/Save-Data هیچ افکت heavy/medium اجرا نمی‌شود؛ API debug فقط dev/QA.

**تست‌ها:** واحد برای store/کوکی/هیسترزیس/اولویت؛ Playwright برای calm واقعی (توقف انیمیشن/ویدئو/ذرات)، reduced-motion، Save-Data (شبیه‌سازی)، عدم hydration mismatch/CLS؛ بررسی نبود Web Storage در build/lint.

**تصمیم‌های تأییدشده‌ی پیاده‌سازی (۱۴۰۵/۰۹/۲۵ — ۲۰۲۶-۱۲-۲۵):**
- پیش‌فرض تجربه‌ی حرکت `showcase` و تراکم `comfortable` است؛ `prefers-reduced-motion` و `Save-Data` همیشه پیش‌تنظیم مؤثر را به `calm` تبدیل می‌کنند.
- در preset `showcase` سقف سطح دستگاه نادیده گرفته می‌شود و افکت‌ها فعال می‌مانند؛ در `balanced` سطح `static/low` همچنان محدودیت اعمال می‌کند. اسنپ‌شات SSR برای tier همچنان محافظه‌کارانه `static` است.
- تراکم `compact` در کل چیدمان (فاصله‌ها، هدر، کارت‌ها، گرید، جدول و تنظیمات) اثر می‌کند؛ Focus Mode، Privacy Center، نگهبان کنتراست و Experiment Lab با دامنه‌ی پیاده‌شده‌ی فعلی حفظ می‌شوند.

### ۳.۲ حرکت، Reveal و View Transition

- **توکن‌های حرکت:** `--ease-out: cubic-bezier(0.22, 0.61, 0.36, 1)`، `--ease-spring: cubic-bezier(0.34, 1.4, 0.5, 1)` موجود؛ مدت‌ها: button ۱۲۰–۲۲۰ms، tooltip ۱۵۰–۲۵۰ms، card hover ۱۸۰–۳۰۰ms، modal ۲۰۰–۳۵۰ms، section reveal ۳۵۰–۷۰۰ms، hero ۶۰۰–۱۲۰۰ms؛ در calm فوری.
- **Reveal فارسی‌ایمن:** تقسیم به کلمه/خط/ماسک (نه حرف‌به‌حرف/Scramble)؛ متن کامل در DOM؛ `aria-label`/متن اصلی حفظ شود؛ `IntersectionObserver` یک‌باره؛ `opacity:0` برای محتوای اصلی ممنوع (از transform/clip با محتوای قابل‌دسترس استفاده شود)؛ تأخیر ۴۰–۸۰ms؛ CLS صفر.
- **View Transition:** حفظ `navigateWithViewTransition`/`preloadRoute`/fallback موجود؛ `view-transition-name` یکتا برای تصویر/عنوان کارت→جزئیات؛ مدیریت focus/عنوان/اسکرول/Back؛ عدم اجرا برای دانلود/لینک خارجی/کلیدهای اصلاح‌کننده؛ fallback بدون API و reduced-motion.
- **طلوع تم:** گرفتن مختصات دکمه، `document.startViewTransition` + `clip-path` کوتاه ۲۰۰–۴۰۰ms؛ fallback فوری؛ عدم مسدودکردن تعامل؛ حفظ کنتراست در طول گذار؛ ذخیره‌ی انتخاب و جلوگیری از flash اولیه.
- **تست:** axe/visual، CLS/LCP، کیبورد/فوکوس، calm/reduced-motion، RTL/LTR، Back/Forward.

### ۳.۳ کامپوننت‌های پایه (قرارداد رفتاری)

| کامپوننت | رفتار ضروری | حالت‌ها | تست |
|---|---|---|---|
| Button/GlowButton | state machine مشترک؛ جلوگیری از ارسال دوباره؛ موفقیت فقط با پاسخ واقعی سرور؛ اعلام با متن/`aria-live` نه رنگ تنها؛ `focus-visible` | idle/loading/success/error/disabled | دوبار کلیک، شبکه کند/خطا، کیبورد، reduced-motion |
| ToastHost + Undo | صف پیام؛ `role=status/alert`؛ توقف تایمر در hover/focus؛ مدت کافی (WCAG 2.2.2)؛ دکمه بستن؛ Undo فقط allowlist (compare/favorite/saved search/dismiss/draft)؛ ممنوع برای سفارش/پرداخت/رزرو | success/error/info/undo | صف/تایمر/کیبورد/Undo مجاز/غیرمجاز/`aria-live` |
| Skeleton | متناسب کارت/جدول/نمودار/فرم/گالری؛ `aria-busy`؛ تأخیر کوتاه؛ shimmer خاموش در calm/reduced-motion؛ ابعاد ثابت CLS صفر | loading/empty/error | CLS، calm، screen reader |
| Dialog/Popover/Tooltip | focus trap/restore؛ Escape/کلیک بیرون؛ برچسب/توضیح؛ بازگشت فوکوس؛ بدون تله کیبورد | open/closed | کیبورد، axe |
| Peek/QuickView | hover پس از تأخیر فقط داده‌ی موجود کارت؛ در focus/click موبایل؛ بستن Escape؛ بدون fetch اضافه/تله hover | closed/open | hover/focus/موبایل/CLS |
| BeforeAfter | کیبورد (Arrow/Home/End) + ورودی عددی؛ `clip-path`؛ RTL-aware؛ تصاویر هم‌ابعاد؛ fallback بدون JS | initial/position | کیبورد، RTL، screen reader |
| Focus Mode | دکمه واضح؛ Escape خروج؛ حفظ URL/فوکوس/اسکرول؛ کوکی؛ سازگار چاپ | on/off | کیبورد، چاپ، reduced-motion |
| Privacy Center | نمایش دسته‌های کوکی مجاز (تم/calm/density/compare/favorites/recent/saved)؛ پاک‌کردن دسته/همه؛ توضیح ساده؛ بدون dark pattern | closed/open/cleared | کوکی‌ها، عدم Web Storage، axe |

### ۳.۴ فرم، اعتبارسنجی و پیش‌نویس

- **اعتبارسنجی:** هم‌راستا با FluentValidation/قرارداد سرور؛ خطاهای فیلد + خلاصه‌ی خطا؛ انتقال focus به اولین خطا؛ پیام‌های fa/en؛ عدم اتکای رنگ تنها.
- **پیش‌نویس (۱۰۷):** برای کاربر واردشده در سرور با مالکیت/مجوز/نسخه/TTL؛ برای مهمان فقط حافظه یا کوکی غیرحساس محدود؛ **هرگز رمز/کارت/توکن/داده‌ی حساس**؛ نمایش وضعیت ذخیره؛ بازیابی پس از قطع شبکه؛ پاک‌سازی پس از ارسال/انصراف؛ idempotency key در ارسال.
- **فرم گام‌به‌گام آگهی (I-20):** استفاده از StepProgress/UploadDropzone/کامپوننت‌های فرم؛ paste صریح VIN/مشخصات (بدون خواندن پس‌زمینه clipboard)؛ چک‌لیست عکس؛ پیش‌نمایش کارت؛ ارسال به صف بازبینی staff؛ بدون AI.
- **تست:** قطع شبکه/بازیابی، پاک‌سازی، عدم ذخیره‌ی حساس، ارسال دوباره/idempotency، کیبورد/RTL/axe.

### ۳.۵ جست‌وجو، Command Palette، URL و حافظه

- **Search موجود:** FTS + pg_trgm + `SearchTextNormalizer` (فارسی/عربی/نیم‌فاصله/ارقام) + aliases + scorer + autocomplete + facets + abort/debounce + recent/saved در کوکی. **تکمیل:** no-results، URL کامل، اعلام تعداد به screen reader، تست مجموعه‌ی فارسی.
- **No-results (۶۶):** اصلاح املا از واژگان/aliasها؛ شل‌کردن تدریجی فیلترها؛ پیشنهاد بدنه/سوخت/بازه‌ی قیمت؛ CTA ذخیره‌ی جست‌وجو؛ هرگز آگهی جعلی؛ ثبت تجمیعی رویداد بی‌نتیجه **بدون متن پرس‌وجو**.
- **Command Palette (۸/۳۹):** موجود (Ctrl/Cmd+K، dialog دسترس‌پذیر، مسیرهای واقعی، عدم نمایش admin بدون نقش). تکمیل: جست‌وجوی محصول/محتوا از API سرور (نه Fuse محلی)؛ فرمان‌های مجاز (تم/زبان/تنظیمات)؛ اخیرها در کوکی؛ برچسب دسته؛ بررسی نقش در سرور؛ `role=dialog` + combobox/listbox؛ بازگشت فوکوس.
- **URL/حافظه (۹۳/۱۰۶):** serialize امن state عمومی (فیلتر/مرتب‌سازی/صفحه/مقایسه/نما)؛ اعتبارسنجی/نسخه‌بندی؛ دکمه‌ی کپی با بازخورد؛ canonical؛ عدم PII/توکن در URL؛ recent/filter در کوکی یا سرور با TTL؛ Back/Forward همان نما.
- **جست‌وجوی چیپ‌محور فارسی (I-13):** تجزیه‌ی قاعده‌محور/واژگانی با lexicon/alias موجود به چیپ‌های برند/مدل/سال/قیمت/بدنه/سوخت/گیربکس؛ چیپ قابل حذف/ویرایش؛ فیلتر ناشناخته با پیشنهاد؛ fallback جست‌وجوی واژگانی؛ بدون LLM؛ URL sync.
- **Smart Paste (۶۲):** paste صریح VIN/لینک/متن/مشخصات؛ نرمال‌سازی/اعتبارسنجی VIN و تشخیص نوع؛ پیام روشن نامعتبر؛ بدون دسترسی پس‌زمینه clipboard.

### ۳.۶ تصمیم، داده‌ی صادق و اعتماد

- **قرارداد داده:** هر پاسخ/نمودار شامل `source`, `asOf`, `window`, `sampleSize`, `assumptions`, `missingData`؛ محاسبات سنگین سمت سرور؛ کش کوتاه/نسخه‌دار؛ داده‌ی گمشده صریح.
- **TCO (I-01):** ورودی‌های سالانه کیلومتر/قیمت سوخت/مصرف/بیمه/نگهداری/فرض استهلاک؛ خروجی بازه‌ی هزینه + جدول + نمودار انباشته؛ ذخیره‌ی سناریو در URL/کوکی؛ سقف ۴ خودرو؛ برچسب «تخمین، نه تضمین»؛ بدون نرخ تسهیلات/قیمت آینده.
- **DNA نسبی (I-03):** موقعیت خودرو در ابعاد قیمت/کارکرد/سن/قدرت/هزینه سوخت نسبت به میانه‌ی هم‌سگمنت؛ حداقل نمونه؛ بدون رتبه‌بندی کلی «بهترین»؛ جدول جایگزین نمودار.
- **نبض بازار (I-05):** تجمیع دوره‌ای با حداقل k؛ میانه قیمت/تعداد/مدت حضور/تغییر هفتگی؛ منبع/تاریخ/تأخیر؛ پنهان‌کردن نمونه کوچک؛ جدول/ALT.
- **گذرنامه (I-02) و نشان اعتماد (I-18):** رویداد/شاهد با منبع/تاریخ/اعتبار؛ audit اعطا/لغو؛ توکن اشتراک کوتاه‌عمر/قابل ابطال؛ عدم نمایش PII مالکان؛ پاپ‌اور «چرا این نشان؟»؛ بدون ادعای سند رسمی.
- **مقایسه (I-08/I-09/I-10/I-11/۷۶):** فقط تفاوت‌ها + خلاصه‌ی متنی؛ ابعاد به مقیاس SVG با جدول؛ تریم‌یار قیدمحور با دلیل عدم تطابق؛ «این یا آن» با وزن شفاف و دکمه (نه swipe-only)؛ خلاصه‌ی ساده‌ی قالب‌محور.
- **قیمت‌نگهبان (I-12):** ذخیره‌ی اشتراک در سرور با مالکیت/مجوز؛ Outbox برای ایمیل/اعلان؛ نرخ/dedupe/snooze/quiet hours؛ لغو یک‌کلیکی؛ رویداد قیمت قابل audit؛ بدون scraping غیرمجاز.
- **کارت تصمیم (I-06/۵۹):** endpoint سمت سرور تولید HTML/تصویر با فونت فارسی RTL (نه ImageResponse/Next)؛ کش بر اساس state عمومی؛ URL کوتاه؛ نسخه‌ی HTML/متن جایگزین؛ عدم PII؛ محدودیت نرخ.

### ۳.۷ مدیا، Outbox، هم‌روندی و Feature Flag

- **Media Pipeline (۱۰۹/۱۱۶):** حفظ Local `/media/processed/...` و S3 fail-fast/guard؛ quarantine/ClamAV؛ SkiaSharp WebP (عرض حداکثر ۱۹۲۰، کیفیت ۸۲)؛ افزودن presigned upload کوتاه‌عمر (اختیاری)، پردازش پس‌زمینه با Outbox/Hangfire، حذف EXIF با تست، واریانت‌های thumb/card/hero، blurhash/رنگ غالب امن؛ AVIF فقط با سنجش؛ فایل تا تأیید اسکن/اعتبارسنجی عمومی نشود.
- **Outbox/DLQ (۱۰۸):** حفظ پیاده‌سازی موجود؛ افزودن retention/purge، عملیات DLQ/replay کنترل‌شده با audit، متریک تأخیر/عمر/تعداد، failure injection، تست idempotency مصرف‌کننده؛ حفظ هشدار/گیج `VeloraCartRedisFallback`.
- **هم‌روندی (۱۲۱):** ETag/If-Match/version برای خودرو/آگهی/محتوا/تنظیمات؛ 409/412 با Problem Details؛ UI حل تعارض/بارگذاری مجدد؛ تست دو نوشتن هم‌زمان؛ پایان last-write-wins بی‌صدا.
- **Feature Flag (۸۴):** schema حداقلی `key, environment, enabled, rolloutPercentage, allowedRoles, killSwitch, description, updatedBy, updatedAt`؛ endpoint عمومی فقط allowlist؛ کش کوتاه؛ تغییر staff با مجوز/audit؛ پیش‌فرض خاموش؛ تست ۰/۱۰۰٪/نقش‌ها/عدم نشتی.
- **انتشار (۱۲۲) و نسخه‌ها (۱۱۸):** حفظ State Machine Draft/InReview/Published/Rejected/Archived، چک‌لیست staff-only با `Catalog:read`، صف انتشار admin و audit؛ افزودن انتشار زمان‌بندی‌شده با Outbox/Hangfire؛ revision/diff/restore/audit برای محتوای قابل‌ویرایش (و CMS در C2)؛ UI کامل گذارها/دلیل رد.
- **کش (۱۲۳) و Migration (۱۲۴):** کش فقط داده‌ی عمومی با TTL کوتاه/نسخه و invalidation از رویداد انتشار/Outbox؛ عدم کش داده‌ی کاربر/قیمت لحظه‌ای؛ Migration با expand/contract، backfill دسته‌ای، سازگاری API/کلاینت، Feature Flag، سنجش خطا/تأخیر و runbook/rollback.

### ۳.۸ SSE، Passkey، AI و 3D/AR (فقط با گیت)

- **SSE (۱۱۲):** `GET /api/v1/notifications/stream` با احراز هویت per-user، heartbeat، `Last-Event-ID`، reconnect/backoff، بازخوانی وضعیت، جداسازی کاربران و تست نشتی؛ fallback polling؛ WebSocket/Yjs فعلاً لازم نیست.
- **Passkey (۱۱۹):** پس از تثبیت auth/بازیابی حساب: WebAuthn/RP ID/HTTPS؛ ثبت/ورود/حذف دستگاه؛ fallback رمز/OTP؛ rate limit/ضد replay؛ تست virtual authenticator؛ مستندسازی حریم.
- **AI (۲۹/۷۴/۷۸/۹۷/۱۲۰):** فقط ADR-010/C6؛ سرور، RAG با ارجاع منبع/تاریخ، «نمی‌دانم»، عدم اقدام خودکار، سقف هزینه/نرخ، دفاع Prompt Injection/IDOR، عدم PII/VIN/داده‌ی مشتری، kill-switch، fallback جست‌وجوی واژگانی؛ RRF با مجموعه‌ی ارزیابی فارسی.
- **3D/AR/Configurator (۲۱/۳۴/۴۵/۵۳/۶۸/۷۰/۷۱/۷۹/۹۹/۱۱۵):** فقط C5/ADR-011 و مدل/داده‌ی مجوزدار؛ GLB سبک ۵–۸MB با Draco/Meshopt/KTX2؛ poster-first، dynamic import، fallback بدون WebGL/JS؛ AR بدون ارسال تصویر دوربین؛ تست دستگاه واقعی/باتری/کاهش حرکت.

### ۳.۹ مشاهده‌پذیری، CI و بار

- **Observability (۱۱۱):** حفظ Serilog JSON/همبستگی، OTel، `/health/live`/`ready`، متریک‌های outbox/email و هشدارهای SLO؛ افزودن متریک queue/media/تأخیر، داشبورد SLO، RUM بدون PII (web-vitals) در صورت تصویب؛ تأیید واقعی scrape/firing Prometheus/Alertmanager در staging (Docker/WSL فعلاً محدودیت است).
- **CI Guardian (۱۲۵):** required checks/branch protection، سرویس‌های e2e در CI، artifact/گزارش، nightly/flaky، secret scanning/SBOM؛ بدون کاهش آستانه؛ ذکر صادقانه‌ی اینکه e2e روی GitHub هنوز اجرا نشده است.
- **Load (۱۲۶):** k6 با seed واقعی‌نما، سناریوهای کاتالوگ/جست‌وجو/جزئیات/آگهی/auth، محیط staging، threshold کالیبره‌شده، گزارش p50/p75/p95/p99/خطا/اشباع/artifact؛ بدون فشار production/PII.
- **Quality Report (۸۵):** commit/environment/commands/results/limitations/artifacts/decisions؛ تفکیک طراحی/پیاده‌سازی/تست محلی/CI/staging/production.

---

## ۴. پیاده‌سازی فاز به فاز (F0–F7)

### F0 — حاکمیت، تصمیم‌نامه و خط پایه

**کارهای فنی:** ثبت/به‌روزرسانی ADRهای Experience/Flag/Privacy/Content/Realtime/Offline/Passkey/Media؛ تکمیل ماتریس واقعیت ۱۲۷+۲۰؛ طراحی schema Feature Flag؛ قالب Quality Report؛ Storybook Experiment Lab (I-19) با storyهای پایه calm/contrast؛ اجرای واقعی baseline و ثبت نتایج.

**خروجی/فایل:** ADRها در `docs/adr/`؛ قالب گزارش در `docs/`؛ storyها در Storybook؛ طرح flag در ADR/سند فنی؛ لاگ baseline در Quality Report.

**تست/گیت:** سند/MVP/مدل داده/بودجه تأییدشده؛ هیچ آستانه‌ای کاهش نیافته؛ ADRها وضعیت مشخص؛ `git diff --check`/`link-check` تمیز؛ هیچ ادعای CI بدون run واقعی.

**وضعیت خروجی‌های F0 (۲۰۲۶-۱۲-۲۶ — Step 1):**

- **انجام‌شده (مستندات):** ADRهای [۰۳۳](../adr/ADR-033-feature-flags.md) تا [۰۳۹](../adr/ADR-039-passkey-webauthn.md) (`0868322`)؛ [ماتریس واقعیت ۱۲۷+۲۰](reality-matrix.md) (`b5335eb`)؛ [قالب/قواعد Quality Report](../quality/README.md) و [گزارش نمونهٔ محلی `a468200`](../quality/reports/2026-12-26-a468200-local.md) (`29881a7`)؛ [ماتریس مجوز هم‌تراز با کد](../security/permission-matrix.md) (`def18b3`)؛ [رجیستر ۱۱ تصمیم باز G0](../governance/open-decisions.md) (`f9bb2bf`)؛ [گزارش بستن Step 1](../governance/step1-closeout-report.md).
- **باز/تأییدنشده:** بازبینی انسانی Step 1؛ CI روی `HEAD` (آخرین CI سبز مستند `c5f12d2`/run `48981884915`)؛ تصمیم‌های باز G0 (کشور/ایالت، Soft Launch، بودجه، RACI، KPI، Legal Gate، PSP/Escrow، داده/عکاسی، ابر/ریجن/apply، تعویق رسمی 3D/AI)؛ runtime واقعی compose/S3/SMTP/Terraform/PITR/DAST/staging.
- **باقی‌ماندهٔ محصولی F0:** مصرف Feature Flags در UI/اعمال `content.articles` و `content.offline-pack`؛ UI/SEO مقاله و بستهٔ آفلاین opt-in؛ مصرف placeholder/accent مدیا؛ شکاف‌های اصلی RBAC/StepUp/AdminBff در فاز ۲ امنیتی ۲۰۲۶-۱۲-۲۷ رفع شدند و منابع اعلان‌شده/Step-up روی عملیات حساس باقی‌مانده در [`permission-matrix.md`](../security/permission-matrix.md) و [`tech-debt.md`](../engineering/tech-debt.md) ثبت است.

### F1 — پایه: توکن، RTL/i18n، a11y، کنتراست، calm، تراکم

**کارهای فنی:**
1. تثبیت توکن‌های `styles.css` (رنگ/فاصله/شعاع/سایه/هاله/بلیت/حرکت/تراکم/نور) و مستندسازی در Storybook؛ بدون رنگ خام.
2. `experienceStore`/`experienceConfig`/`usePerformanceTier` با کوکی/SSR-safe؛ کلید calm سراسری (۸۶) در Header/PreferencePanel + `data-experience=calm`؛ هم‌گام با `prefers-reduced-motion`.
3. نگهبان کنتراست (۸۱): محاسبه‌ی رنگ مؤثر با شفافیت/blur؛ اعتبارسنجی پالت‌های Theme Studio/سرور؛ هشدار/fallback؛ تست خودکار ۳۵ تم + پالت‌های جدید (متن ۴.۵:۱، UI ۳:۱).
4. بومی‌سازی پویا (۱۲): تست parity fa/en، Intl برای عدد/تاریخ/زمان/واحد/پول تقریبی، ارقام فارسی/عربی/لاتین، تقویم شمسی/میلادی، جداسازی LTR درون RTL (VIN/مدل/لینک)، Logical Properties.
5. تراکم/اندازه (۶۴) با توکن/کوکی؛ Focus Mode (۶۳) در F2؛ Glassmorphism (۱۸) محدود به Nav/Modal/کارت منتخب با fallback مات/`prefers-reduced-transparency`؛ تم/نور (۹۱) + طلوع تم (۱۰۳) در F3.
6. عناصر هویت سبک (۴۸ نور ارسی، ۵۱ گره جداکننده، ۵۰ تم فصلی opt-in) با SVG/CSS کم‌وزن، `aria-hidden`/غیرضروری برای اطلاعات، کنتراست‌محافظ.
7. مرکز شفافیت حریم محلی (I-15): دیالوگ دسترس‌پذیر مشاهده/پاک‌کردن کوکی‌های مجاز؛ بدون Web Storage/dark pattern.

**تست/گیت:** axe صفر serious/critical؛ کیبورد/فوکوس/۲۰۰٪ زوم؛ calm واقعی (توقف انیمیشن/ویدئو/ذرات/shimmer)؛ RTL/LTR؛ کنتراست AA همه‌ی تم‌ها؛ عدم flash؛ بودجه‌ی حجم حفظ؛ عدم Web Storage.

### F2 — دیزاین‌سیستم، فرم، Toast/Undo، Skeleton، Focus/Peek

**کارهای فنی:**
1. ارتقای کامپوننت‌های `components/ui` با حالت‌های idle/loading/empty/error/success/disabled؛ Storybook برای هر کدام.
2. Button state machine (۱۴) مشترک: جلوگیری از ارسال دوباره، موفقیت فقط با پاسخ واقعی، `aria-busy`/`aria-live`، focus-visible.
3. `ToastHost` + صف + Undo امن (۲۶/۶۱)؛ allowlist اقدام‌های برگشت‌پذیر؛ ممنوعیت Undo سفارش/پرداخت/رزرو؛ هماهنگی با NotificationCenter موجود.
4. Skeleton کامل (۹) برای کارت/جدول/نمودار/فرم/گالری؛ `aria-busy`؛ shimmer خاموش در calm/reduced-motion؛ CLS صفر.
5. فرم پیشرفته (۲۸) + پیش‌نویس (۱۰۷): validation هم‌راستا با FluentValidation، خطا/فوکوس، پیش‌نویس سرور/حافظه/کوکی غیرحساس، پاک‌سازی، idempotency؛ StepProgress/UploadDropzone موجود.
6. Reveal/Stagger (۲/۶) در F3؛ در F2 فقط قرارداد کامپوننت/توکن‌ها؛ View Transition (۲۰) بهبود shared-element؛ BeforeAfter (۲۵) و Image Reveal (۱۷) با کیبورد/clip-path/RTL/بدون JS؛ Peek (۹۶)؛ Focus (۶۳)؛ prefetch سبک (۱۱۷) با احترام Save-Data.
7. `MotionDirector`/Effect Registry (۸۷) و API debug برای Effect Inspector (۸۸، dev/QA)؛ طلوع تم (۱۰۳) در F3.

**تست/گیت:** کیبورد/فوکوس/بازگشت فوکوس/`aria-live`؛ Undo فقط مجاز؛ ارسال دوباره/شبکه کند/خطای سرور؛ بازیابی/پاک‌سازی پیش‌نویس؛ CLS/visual/axe؛ calm؛ بودجه.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۴ — ۲۰۲۶-۱۲-۲۵):**
- Button state machine مشترک در `src/experience/actionButtonState.ts` (ماشین حالت خالص) و `src/components/ui/useActionButton.ts` (قفل همگام با ref، پاک‌سازی تایمرها در unmount، `resetKey`) پیاده شد؛ `GlowButton` سازگار با مصرف‌کننده‌های قبلی ارتقا یافت و در افزودن به سبد (جزئیات خودرو و آگهی)، ورود، بازیابی رمز عبور، MFA و ثبت درخواست خرید فروش استفاده شد.
- چرخه‌ی حالت: موفقیت ۲٫۴ ثانیه، خطا ۴ ثانیه و سپس بازگشت خودکار به idle؛ مقدار `0` یعنی ماندگاری تا `reset()` یا تغییر `resetKey`؛ خطا فوراً قابل تلاش مجدد است و موفقیت تا پایان مهلت قفل می‌کند. نتیجه‌ی `false` یا Promise ردشده خطاست و هر مقدار حل‌شده‌ی دیگر (`true`/`undefined`) موفقیت واقعی است.
- دسترس‌پذیری: `aria-disabled` + قفل همگام (بدون `disabled` بومی مگر از سوی فراخوان)، حفظ فوکوس، ناحیه‌ی زنده‌ی داخلی (`role=status` برای بارگذاری/موفقیت و `role=alert` برای خطا) با امکان سرکوب اعلان تکراری وقتی فراخوان `role=alert` درون‌خطی دارد؛ همه‌ی متن‌ها در `messages.ts` با برابری fa/en.
- ظاهر: پس‌زمینه‌ی کامل `var(--success-text)`/`var(--danger)` با متن `var(--paper)` (AA در همه‌ی ۳۵ تم)، آیکون + متن در همه‌ی حالت‌ها، پالس یک‌باره‌ی ۴۵۰ms و لرزش یک‌باره‌ی ۳۶۰ms که در calm و `prefers-reduced-motion` کاملاً خاموش‌اند.
- Toast/Undo امن با `ToastHost` و allowlist فقط برای مقایسه، علاقه‌مندی‌ها و جست‌وجوهای ذخیره‌شده پیاده شده است؛ Undo برای سفارش، پرداخت، رزرو و پاک‌سازی Privacy Center ممنوع است.
- Skeleton مشترک در `src/Clients/web/src/components/ui/Skeleton.tsx` پیاده شد: presetهای `text/media/card/table/chart/form/gallery` با variantهای `brand/compact/kpi/inline`، سقف `count` (متن/فرم ۸، گالری ۶، سایر ۱۲) و `columns` بین ۲ تا ۶؛ تأخیر نمایش `SKELETON_DELAY_MS = 180ms` با رزرو ابعاد از اولین فریم، `delay` قابل تنظیم و ری‌استارت تایمر با تغییر آن.
- دسترس‌پذیری Skeleton: ریشه‌ی اعلام‌کننده `role="status"`، `aria-busy="true"` و پیام بارگذاری `.visually-hidden` از `messages.ts` (`skeleton.*` با برابری fa/en)؛ اجزای `decorative` دارای `aria-hidden="true"` هستند و در ترکیب از طریق context یک تایمر/وضعیت مشترک می‌گیرند تا فقط یک اعلان تولید شود؛ هیچ عنصر قابل فوکوس یا تعاملی رندر نمی‌شود و Tab از آن رد می‌شود.
- ظاهر Skeleton فقط توکن‌محور است (`--skeleton-a/--skeleton-b`): shimmer تنها در `data-skeleton-visible="true"` فعال می‌شود و در `html[data-experience="calm"]` و `prefers-reduced-motion: reduce` با `animation: none`، `background-image: none` و `transition: none` کاملاً خاموش و استاتیک است؛ fade ۲۲۰ms فقط در حالت عادی اعمال می‌شود و ابعاد رزروشده CLS صفر می‌دهد.
- یکپارچه‌سازی Skeleton در Home (کارت خودرو/نمای لیست)، Catalog (کارت برند)، Marketplace، Favorites، Compare (جدول)، Listing detail (ترکیب تزئینی گالری/پنل/فکت‌ها)، Admin (پوسته، KPI، نمودار، جدول‌ها و چک‌لیست انتشار)، CRM (پوسته و برد چهارستونه) و Alerts (فرم inline و دو لیست) انجام و Skeletonهای قدیمی حذف شدند.
- تست و استوری Skeleton: `Skeleton.stories.tsx` (پریست‌ها، کارت‌ها، ترکیب، calm و harness بازنشانی)، `quality-tests/skeleton.spec.ts` و `quality-tests/storybook-skeleton.spec.ts` (اعلان واحد و `aria-hidden`، رد شدن فوکوس از Tab، pending→visible حدود ۱۸۰ms، CLS صفر، shimmer در حالت عادی/خاموشی در calm و reduced-motion، axe، RTL/LTR در ۳۲۰px و ۹ یکپارچه‌سازی صفحه)؛ `skeleton` به لیست صریح specهای CI اضافه شد.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۵ — ۲۰۲۶-۱۲-۲۶):**
- پایه‌ی مشترک فرم پیشرفته و پیش‌نویس امن در `src/Clients/web/src/forms/` ساخته شد: `formValidation.ts` (اعتبارسنجی سمت کلاینت هم‌راستا با قوانین سرور برای قانون هشدار و درخواست خرید، ساخت payload، نقشه‌برداری `ProblemDetails.errors`/کدها به خطای فیلد و خطای فرم، خلاصه‌ی خطا و فوکوس اولین فیلد نامعتبر)، `formDraft.ts` (پاکت نسخه‌دار v1 با TTL ۲۴ ساعته، allowlist فیلدها، مالکیت، فروشگاه کوکی/حافظه، نگهبان داده‌ی حساس و قرارداد اختیاری `ServerDraftTransport`)، `useFormDraft.ts` (بازگردانی/پاک‌سازی، ذخیره‌ی debounce ۵۰۰ms، ریست با تغییر مالک، flush/clear/discard و وضعیت‌ها)، `formSubmission.ts` (کلید idempotency پایدار برای retry هم‌payload و چرخش پس از تغییر/موفقیت)، `FormErrorSummary.tsx` و `FormDraftBar.tsx`.
- پایلوت اول روی ساخت قانون هشدار در `AlertsPage`: پیش‌نویس فقط برای فیلدهای غیرحساس در کوکی `velora_draft_alert_rule` با مالکیت `userId` و فقط در حالت احراز هویت ذخیره/بازیابی می‌شود؛ محتوای حساس (ایمیل/تلفن/کارت/secret) ذخیره را مسدود و کوکی را پاک می‌کند؛ خطاهای کلاینت و سرور در یک خلاصه‌ی `role=alert` و خطای هر فیلد با `aria-invalid`/`aria-describedby` نمایش داده می‌شوند، فوکوس به اولین خطا می‌رود و پس از موفقیت یا discard پیش‌نویس پاک می‌شود.
- پایلوت دوم روی فرم درخواست خرید در `SalesPage`: اطلاعات PII (نام/ایمیل/تلفن/یادداشت) فقط در حافظه‌ی SPA نگه‌داری می‌شود و هیچ کوکی یا Web Storage نوشته نمی‌شود؛ با بازگشت SPA بازیابی و با reload پاک می‌شود؛ داده‌ی کارت/secret مسدود می‌شود؛ خطاهای سرور به فیلد یا خلاصه‌ی فرم نگاشت می‌شوند و idempotency برای retry یکسان/تغییر payload/موفقیت رعایت می‌شود.
- Privacy Center دسته‌ی جدید `drafts` را از `cookieInventory.ts` نمایش می‌دهد و پاک‌سازی آن کوکی پیش‌نویس قانون هشدار را حذف و `resetDraftPreferences()` حافظه‌ی پیش‌نویس‌ها را خالی می‌کند؛ کوکی متعلق به کاربر دیگر نه بازیابی و نه حذف می‌شود و نسخه‌ی نامعتبر/منقضی/خراب فقط در خواندن پاک می‌شود.
- دسترس‌پذیری و ظاهر: خلاصه‌ی خطای واحد با `role=alert`، پیوندهای پرش به فیلد، آیکون + متن (نه فقط رنگ)، نوار وضعیت پیش‌نویس با `role=status`/`aria-live` و راهنمای شفاف کوکی/حافظه، استایل فقط توکن‌محور، سازگار با RTL/LTR، ۳۲۰px و ۲۰۰٪ زوم، و خاموشی کامل انیمیشن‌ها در calm/reduced-motion.
- محدودیت صادقانه: هیچ endpoint پیش‌نویس سمت سرور در Backend وجود ندارد؛ قرارداد `ServerDraftTransport` آماده است اما در پایلوت‌ها متصل نشده و پیش‌نویس احرازشده‌ی سمت سرور (مالکیت/نسخه/TTL سمت سرور) هنوز پیاده نشده است؛ فعلاً قانون هشدار از کوکی غیرحساس و درخواست خرید از حافظه‌ی محدود استفاده می‌کند.
- تست و استوری فرم‌ها: `Forms.stories.tsx` (خلاصه‌ی خطا، وضعیت‌های پیش‌نویس و harness کوکی/حافظه)، `quality-tests/forms.spec.ts` و `quality-tests/storybook-forms.spec.ts` (اعتبارسنجی کلاینت/سرور، فوکوس و خلاصه‌ی خطا، چرخه‌ی پیش‌نویس کوکی/حافظه/TTL/مالکیت/حساس/discard/پاک‌سازی موفقیت، دسته‌ی drafts در Privacy Center، idempotency، axe، RTL/LTR در ۳۲۰px و ۲۰۰٪ زوم)؛ `forms` به لیست صریح specهای CI و `storybook-forms` به testMatch استوری‌بوک اضافه شد.
- پایه‌ی کنترل‌های مشترک فرم در `src/Clients/web/src/components/ui/` تکمیل شد: `controlState.ts` (`ControlState`، `resolveControlState`، `mergeDescribedBy`)، `Field.tsx` (برچسب، hint/error/success و اتصال `aria-describedby` با IDهای پایدار)، `Input.tsx`، `Select.tsx`، `Textarea.tsx`، `Checkbox.tsx`، `Button.tsx` (نمای سازگار روی `GlowButton`/`useActionButton`) و `Dialog.tsx` (تله‌ی فوکوس، Escape/backdrop، قفل اسکرول، بازگشت فوکوس و وضعیت busy/status).
- همه‌ی کنترل‌ها حالت‌های idle/loading/empty/error/success/disabled را با `data-state` و `aria-busy`/`aria-invalid`/`disabled` و پیام/آیکون/Spinner (بدون اتکای صرف به رنگ) ارائه می‌دهند؛ متن‌های `control.loading`، `control.select.empty` و `form.required` با برابری fa/en به `messages.ts` اضافه شد و در calm و `prefers-reduced-motion` اسپینر و ترنزیشن‌ها خاموش‌اند.
- `StepUpDialog` و `TextPromptDialog` روی `Dialog` مشترک بازنویسی شدند و کلاس‌ها/سلکتورها (`.step-up-backdrop`/`.step-up-dialog`/`.step-up-actions`)، فوکوس اولیه (دکمه‌ی تأیید/ورودی)، تله‌ی Tab، بستن با Escape (مگر در busy) و بازگشت فوکوس حفظ شدند.
- پایلوت‌ها: `AlertsPage` (`Input`/`Checkbox`/`Button` برای فرم قانون هشدار و `Checkbox` فیلتر خوانده‌نشده‌ها) و `SalesPage` (`Select`/`Input`/`Textarea`/`Button` در فرم درخواست خرید) بدون تغییر IDهای خطا، خلاصه‌ی خطا، پیش‌نویس، idempotency یا سلکتورهای موجود مهاجرت کردند.
- تست و استوری کنترل‌ها: `FormControls.stories.tsx` (ماتریس حالت Button/Input/Select/Textarea/Checkbox/Dialog + harness دیالوگ و calm) و `quality-tests/storybook-controls.spec.ts` (ARIA/پیام‌ها/غیرفعال‌بودن، تله‌ی فوکوس و Escape و بازگشت فوکوس، axe، calm و ۳۲۰px در RTL/LTR) اضافه شد و `storybook-controls` به testMatch استوری‌بوک افزوده شد.
- محدودیت صادقانه: این کنترل‌ها فعلاً در پایلوت‌های Alerts/Sales استفاده شده‌اند و مهاجرت کامل سایر فرم‌ها (auth/MFA/CRM/Admin) انجام نشده است؛ `TextPromptDialog` برای حفظ رفتار فعلی همچنان از ورودی ساده‌ی داخل `.auth-form` استفاده می‌کند.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۵ — ۲۰۲۶-۱۲-۲۶، تکمیل F2):**
- مهاجرت کامل کنترل‌های بومی باقی‌مانده به کنترل‌های مشترک انجام شد: پنج صفحه‌ی احراز هویت (ورود، ثبت‌نام، فراموشی رمز، بازیابی و MFA)، `TextPromptDialog`، `PreferencePanel` (اسلایدر زاویه‌ی بازتاب روی `Range` مشترک)، `GaragePage`، `FilterBar`، `ThemeStudio`، مودال پیش‌فاکتور `CrmPipelinePage` روی `Dialog` مشترک، فرم‌های تحویل/مالی/پیش‌فاکتور `SalesPage`، انتخاب tier در `ExperimentLab`، `FocusField` و ورودی `CommandPalette`. تنها ورودی بومی باقی‌مانده، `input[type=file]` مخفی در `UploadDropzone` است که قرارداد e2e (`.upload-input`) را حفظ می‌کند.
- اجزای جدید `Range` (خروجی `<output>`، `aria-valuetext`، غیرفعال در loading)، `PeekPreview` (پورتال ثابت، بازشدن با hover/focus، pin با کلیک، بستن با Escape/بیرون/blur، بدون fetch اضافه)، `BeforeAfter` (اسلایدر مشترک + ورودی عددی، کیبورد Arrow/Home/End، جهت‌آگاه RTL، clip-path، fallback `<noscript>`) و `ImageReveal` (دکمه‌ی مشترک، `aria-expanded`/`aria-controls`/status، fallback `<noscript>`) اضافه شدند و `PeekPreview` در کارت خودرو (`.vehicle-peek-trigger`) با همان داده‌ها/تصویر کارت یکپارچه شد.
- استوری‌های `ui/ExperiencePrimitives.stories.tsx` و تست‌های `quality-tests/experience-primitives.spec.ts` و `quality-tests/storybook-experience-primitives.spec.ts` (کیبورد/RTL/axe/۳۲۰px/calm) اضافه و در `testMatch` کیفیت و Storybook ثبت شدند.

### F3 — موتور حرکت، calm، سطح کیفیت، View Transition و Playground

**کارهای فنی:** `experience` store/presets/tier کامل؛ Reveal/Stagger و تایپوگرافی فارسی‌ایمن (۲/۶)؛ View Transitions/shared element (۲۰)؛ Motion Director/Effect Registry (۸۷)؛ Effect Inspector (۸۸)؛ شبیه‌ساز دستگاه ضعیف (۸۲) با `?experience=low`/پنل debug و CPU/Network throttling در Playwright/Lighthouse؛ طلوع تم (۱۰۳)؛ Playground/Experiment Lab (I-19) با کنترل preset/tier؛ مستندسازی «افکت کجا مجاز است».

**تست/گیت:** کاهش حرکت کامل (calm/reduced-motion)؛ حداکثر یک افکت سنگین؛ توقف خارج از دید/تب پنهان؛ CLS صفر/عدم hydration mismatch؛ بودجه؛ visual/axe/RTL؛ تست CPU/Network throttle.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۵ — ۲۰۲۶-۱۲-۲۶):**
- `Reveal`/`Stagger` در `components/experience/Reveal.tsx` با variantهای word/line/mask، متن کامل در DOM، IntersectionObserver یک‌باره، فقط transform/clip (بدون `opacity: 0`)، سقف stagger ۴۰–۸۰ms و حالت استاتیک در calm/reduced-motion/Save-Data؛ برای تگ‌های غیرقابل‌برچسب (`p/span/div`) `aria-label` حذف شد تا axe (`aria-prohibited-attr`) پاک بماند.
- `MotionDirector` در `experience/motionDirector.ts` با حل context از experience store/سیگنال‌های دستگاه، احترام به `canRunEffect`، mount/unmount از طریق `EffectRegistry`، توقف در تب پنهان/pause، سقف «حداکثر یک افکت سنگین mountشده» (تست واحد در `experience.spec.ts`) و پل debug فقط در DEV یا `?motionDebug=1`. `EffectInspector` (dev/QA) با جدول افکت‌ها/context و کنترل pause/resume/refresh اضافه شد و جدول در ۳۲۰px بدون سرریز است.
- View Transition اشتراکی: نام‌های `vehicleTransitionNames(slug)` در `navigation/viewTransition.ts`؛ رسانه/عنوان کارت خودرو، صحنه‌ی گالری و عنوان صفحه‌ی جزئیات همین نام‌ها را دارند (fixtures بدون شناسه‌ی تکراری) و در calm/reduced-motion غیرفعال‌اند.
- طلوع تم در `themeStore.ts`: `setTheme(next, origin?)` + `themeOriginFromElement()` با `document.startViewTransition` و clip-path دایره‌ی ۳۶۰ms، فقط خارج از calm/reduced-motion؛ `ThemeSwitcher`/`ThemeStudio`/`SiteCommandPalette` از آن استفاده می‌کنند و fallback جابجایی ساده حفظ شده است.
- تست‌ها: گسترش `quality-tests/view-transition.spec.ts` (نام‌های یکتای کارت/جزئیات و اجرای طلوع فقط خارج از calm) و `storybook-experience-primitives.spec.ts` (Reveal/Stagger/calm/EffectInspector/۳۲۰px)؛ هر دو محلی پاس شدند.

### F4 — هویت بصری و زیباسازی کنترل‌شده

**کارهای فنی:**
1. تایپوگرافی/هویت ایرانی: Reveal پایه؛ کشیده/وزن نفس‌کش (۴۶/۴۷) فقط تیتر تزئینی کوتاه/اختیاری؛ خوشنویسی زنده (۸۹) SVG/متن جایگزین؛ گره‌چینی مولد (۹۰) با seed ثابت؛ نور ارسی (۴۸)/گره (۵۱) سبک؛ تم فصل‌ها (۵۰) opt-in.
2. موتور ذرات/پس‌زمینه (۱/۱۹) با presetهای محدود (golden dust/aurora/minimal glow)؛ Canvas سبک، DPR capped، `aria-hidden`، `pointer-events:none`، توقف تب پنهان/خارج از دید، آزادسازی منابع، خاموش در calm/Save-Data/reduced-motion؛ حداکثر در Hero/یک بخش شاخص؛ بدون CSS/JS دلخواه از CMS.
3. افکت‌های اختیاری: Tilt (۳) با CSS variables/perspective و فوکوس هم‌ارز؛ Magnetic (۱۵/۱۶) فقط CTA اصلی/دسکتاپ؛ Parallax (۴) فقط Hero/بنر با CSS scroll-driven؛ Horizontal Scroll (۵) با scroll-snap/دکمه/RTL؛ Haptic (۶۷)/Device Tilt (۷۳) فقط opt-in/اجازه صریح؛ Motion Lab (۸۰) در Storybook.
4. رسانه: Immersive Viewer (۴۰) با ویدئوی کنترل‌شده/بدون autoplay صدا/زیرنویس/focus trap/کیبورد؛ Viewer360 (۶۹) ارتقا به تور کالیبره‌تر با مدیای مجوزدار؛ BeforeAfter (۲۵)؛ رنگ غالب (۱۱۶) از pipeline مدیا با SkiaSharp و fallback توکن/نگهبان کنتراست.
5. موارد کم‌ارزش/پرریسک (۳۱، ۳۲، ۴۲، ۱۰۰، ۱۰۱، ۱۰۲، ۱۰۴، ۱۱۳، ۱۱۴) در F4 ساخته نمی‌شوند؛ سبد P-8/کمپین.

**تست/گیت:** موبایل ضعیف/CPU throttle؛ calm/Save-Data؛ سقف یک افکت سنگین؛ بودجه/visual/axe؛ کنتراست روی پس‌زمینه متحرک/شیشه؛ RTL/کیبورد؛ fallback بدون JS/WebGL.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۵ — ۲۰۲۶-۱۲-۲۶، بخش سبک/کم‌ریسک F4):**
- `ParticleField` (غبار طلایی Canvas، قابلیت ۱/۱۹) با DPR سقف ۱٫۵، حداکثر ۱۸ ذره با seed قطعی، `aria-hidden`، `pointer-events: none`، ResizeObserver/IntersectionObserver، توقف در تب پنهان/خارج از دید و آزادسازی کامل منابع؛ فقط از طریق `effectRegistry`/`motionDirector` به‌عنوان افکت heavy با نیازمندی motion+visibility mount می‌شود و در calm/reduced-motion/Save-Data/tier محدود خاموش است.
- `OrosiLight` (۴۸، پس‌زمینه‌ی CSS با گرادیان توکن‌محور) و `GirihDivider` (۵۱، SVG تزئینی `aria-hidden`) اضافه و در Hero/فاصله‌ی پس از Hero صفحه‌ی خانه یکپارچه شدند؛ در calm/reduced-motion/Focus Mode پنهان‌اند و چون visual baselineها در calm اجرا می‌شوند تغییری در اسنپ‌شات‌ها ایجاد نمی‌کنند.
- `SeasonAccent` (۵۰) به‌صورت opt-in با کوکی first-party `velora_season` در `theme/seasonStore.ts`، اعمال `data-season` روی `<html>` (از جمله پیش‌پینت در `public/theme-init.js`)، انتخاب پنج‌حالته در `PreferencePanel` با کلیدهای fa/en و پاک‌سازی در دسته‌ی `appearance` مرکز حریم خصوصی؛ فقط تزئینات را رنگ می‌کند و رنگ متن/کنتراست دست‌نخورده است.
- تست‌ها: `identity.spec.ts` (نمایش تزئینات در showcase، سقف DPR، `aria-hidden`/`pointer-events`، ذخیره/پاک‌سازی کوکی فصل، خاموشی کامل در calm/reduced-motion/Save-Data، axe) و استوری `IdentityOrnaments`.
- محدودیت صادقانه: F4 به‌صورت کامل بسته نشده است؛ Tilt/Magnetic/Parallax/Horizontal Scroll، Haptic/Device Tilt، Immersive Viewer/Viewer360، خوشنویسی زنده و گره‌چینی مولد همچنان باز هستند و نیازمند بررسی جداگانه‌ی بودجه/دسترس‌پذیری/مجوز داده‌اند.

### F5 — کشف، جست‌وجو، ناوبری + پلتفرم بک‌اند

**5A — فرانت تجربه:**
1. Command Palette/Spotlight (۸/۳۹): جست‌وجوی API سرور، فرمان‌های مجاز، اخیرها در کوکی، دسته/نقش، بازگشت فوکوس، combobox/listbox استاندارد.
2. Smart Search/No-results (۱۰/۶۶): تکمیل روی هسته‌ی موجود؛ پیشنهاد املا/شل‌کردن فیلتر/نزدیک‌ها/CTA ذخیره؛ URL کامل؛ اعلام تعداد؛ ثبت تجمیعی بدون متن پرس‌وجو؛ تست فارسی.
3. URL state/حافظه (۹۳/۱۰۶): serialize/اعتبارسنجی/نسخه‌بندی؛ دکمه کپی؛ canonical؛ عدم PII/توکن؛ کوکی/سرور با TTL؛ Back/Forward.
4. جست‌وجوی ساخت‌یافته فارسی (I-13): چیپ‌های فیلتر/ویرایش/حذف/پیشنهاد/fallback؛ بدون LLM.
5. Smart Paste (۶۲)، میان‌برها (۶۵)، آنبوردینگ/تور سبک (۲۷/۴۴/۹۵) با skip/replay/کوکی/سرور، Mega Menu (۷) فقط با نیاز واقعی، Drag&Drop (۳۶) با جایگزین کیبورد (WCAG 2.5.7) و `aria-live`.
6. دستیار آگهی فروشنده (I-20) و اتاق وضعیت staff (I-14) با APIهای staff-only/audit/فیلتر/جدول.

**تصمیم‌های تأییدشده و پیاده‌شده (۱۴۰۵/۱۰/۰۵ — ۲۰۲۶-۱۲-۲۶، F5A):**
- نرمال‌ساز جست‌وجوی فارسی/عربی در `src/search/searchText.ts` (`normalizeSearchText`، `sanitizeSearchQuery`، `searchTokens`، `matchesSearchText`، `hasFoldableSearchCharacters`) اضافه شد: یکسان‌سازی ی/ك عربی، ارقام فارسی/عربی، اعراب، ZWNJ/ZWJ و فاصله‌ها؛ `normalizeQuery` mock نیز به همان واگذار شد.
- `CommandPalette` مشترک با `onQueryChange`، وضعیت‌های `idle/loading/error`، برچسب‌های بارگذاری/خطا/راهنمای خالی و `CommandItem.serverMatched` بازنویسی شد و قرارداد دسترس‌پذیری آن حفظ شد (فقط input و close قابل فوکوس، حالت خالی `role=status`، `aria-expanded=false` و بدون `aria-controls` در نبود نتیجه).
- `SiteCommandPalette` با Ctrl/Cmd+K، debounce ۱۸۰ms، `AbortController` روی `fetchVehicleSuggestions` برای پرس‌وجوی نرمال‌شده‌ی ≥۲ نویسه، وضعیت loading/error/empty، پیشنهاد برند/خودرو از سرور، جست‌وجوهای اخیر کوکی، مسیرها و اقدام‌های تم/زبان/calm و مسیر admin فقط با `adminHasRole(user.roles)` بازنویسی شد.
- صفحه‌ی خانه بدون نتیجه: `search` پاک‌سازی‌شده در URL، پیام `catalog.empty` + راهنمای پرس‌وجو، راهنمای تاشدن حروف فارسی، دکمه‌های پاک‌کردن جست‌وجو/فیلترها، چیپ‌های برند پیشنهادی و جست‌وجوهای اخیر؛ ورودی جست‌وجوی `FilterBar` با `dir="auto"` و `spellCheck={false}`.
- تست `quality-tests/search-command.spec.ts` (تطبیق مسیر فارسی/عربی، پیشنهاد برند سرور، debounce/abort/loading/error/empty، URL/Back/Forward، اخیرها، حالت بدون نتیجه و ورودی فارسی/عربی) به `testMatch` کیفیت اضافه شد و همراه `keyboard-a11y.spec.ts` محلی پاس شد.
- محدودیت صادقانه: بررسی نقش/محتوای جست‌وجوی سرور فقط تا حد APIهای موجود کاتالوگ است؛ endpoint تازه‌ی backend در این محدوده ساخته نشد.

**5B — پلتفرم:**
7. Feature Flags (۸۴) کامل؛ Outbox/DLQ (۱۰۸) retention/purge/replay/متریک/failure injection؛ Media Pipeline (۱۰۹/۱۱۶) EXIF/واریانت/رنگ/blurhash/پردازش پس‌زمینه/حفظ گاردها.
8. هم‌روندی یکدست (۱۲۱)؛ انتشار زمان‌بندی‌شده (۱۲۲)؛ نسخه‌ها/تاریخچه (۱۱۸)؛ کش هوشمند (۱۲۳) فقط داده‌ی عمومی/ابطال رویدادی؛ Migration بدون قطعی (۱۲۴) با runbook/rollback.
9. امنیت (۱۱۰): ماتریس مجوز/IDOR، DAST/نفوذ staging، SBOM/وابستگی، آپلود مخرب، مدیریت/چرخش راز، پایش تلاش ناموفق؛ پایش (۱۱۱) با شواهد واقعی staging.

**تست/گیت:** جست‌وجوی فارسی/مجوز/IDOR؛ دو نوشتن هم‌زمان/ETag/409/412؛ قطع/ری‌استارت Outbox/DLQ/replay/idempotency؛ Media با Local/S3/malware/EXIF/واریانت؛ migration seed/rollback؛ flags ۰/۱۰۰/نقش؛ performance/size؛ عدم Web Storage/HTML خام/راز.

### F6 — داده/تصمیم، محتوا و تجربه‌های گیت‌دار

**6A — داده/تصمیم:** TCO/DNA/نبض بازار/گذرنامه/نشان اعتماد/قیمت‌نگهبان/کارت تصمیم/بودجه معکوس/تریم‌یار/این یا آن/مقایسه‌ی تفاوت‌محور/تور شواهد بازرسی (I-01..I-12، I-16..I-18، ۱۱، ۱۳، ۲۳، ۲۴، ۳۵، ۳۷، ۳۸، ۴۱، ۵۹، ۷۲، ۷۵–۷۷، ۹۴، ۱۰۵). الزامات: منبع/تاریخ/فرض/k-حریم/جدول جایگزین/داده‌ی مجوزدار؛ هر مورد Feature Flag و fallback.

**6B — محتوا/CMS/آفلاین (فقط C2):** ماژول مستقل Content با مقاله/نسخه/وضعیت/زمان‌بندی/diff/restore/audit/مجوز/قفل خوش‌بینانه؛ API نسخه‌دار/OpenAPI؛ صفحه‌ی مقاله با i18n/SEO/prerender؛ Reading Progress (۲۲)، Tiling (۴۹)، Time Lens (۵۲)، Reading Depth (۵۵)، Smart Margin (۵۶)، Multi-Path (۵۴)، Parallel Timeline (۵۸)، Audio-Synced (۵۷)، Restoration Time Machine (۹۲)، Narrative Tour (۹۵)؛ آفلاین عمومی (۹۸) فقط بسته‌ی عمومی با نسخه/انقضا/حذف/اقدام صریح، عدم کش `/api/*`/داده‌ی خصوصی، ADR + تست SW.

**6C — گیت‌دار:** SSE (۱۱۲) per-user؛ Passkey (۱۱۹) پس از auth؛ کش هوشمند (۱۲۳)؛ Hybrid Search (۱۲۰) با RRF/ارزیابی/fallback؛ AI (۲۹/۷۴/۷۸/۹۷) با ADR-010؛ 3D/AR/Configurator (۲۱/۳۴/۴۵/۵۳/۶۸/۷۰/۷۱/۷۹/۹۹) با C5/ADR-011؛ همکاری بلادرنگ (۴۳) فقط با ADR؛ تحلیل حریم‌محور (۸۳) فقط تجمیعی؛ ویدئوی اسکرولی (۱۱۵) اختیاری/کم‌اولویت.

**تست/گیت:** محاسبات/داده گمشده/وزن‌ها؛ جدول جایگزین/ALT/RTL؛ حداقل k/عدم PII؛ مجوز/IDOR draft/preview؛ زمان‌بندی/Outbox/diff/restore/concurrency؛ آفلاین بدون نشتی/حذف بسته؛ SSE نشتی/reconnect؛ AI Prompt Injection/هزینه؛ 3D fallback/دستگاه واقعی؛ kill-switch.

### F7 — انتشار، سخت‌سازی، اندازه‌گیری و تحویل

**کارهای فنی:** اجرای واقعی Quality Report روی commit نهایی (build/test/lint/axe/visual/contrast/size/Lighthouse/e2e در دسترس)؛ k6/staging با seed واقعی‌نما؛ تأیید واقعی scrape/firing Prometheus/Alertmanager؛ DAST/IDOR/آپلود مخرب/SBOM؛ بازبینی دستی صفحه‌خوان/Firefox/Safari/۲۰۰٪ زوم/چاپ/PWA؛ rollout با Feature Flag (داخلی ← staff ← درصد محدود ← عمومی)؛ kill-switch/rollback/runbook؛ به‌روزرسانی `development-plan.md`/`g1-readiness.md`/ADRها/کاتالوگ.

**تست/گیت:** همه‌ی گیت‌های MVP+ با شواهد همان commit/محیط؛ p75/p95/p99/خطا/اشباع؛ بودجه/Lighthouse/coverage/axe حفظ؛ محدودیت‌ها مستند؛ بدون ادعای تأییدنشده.

---

## ۵. پیاده‌سازی همه‌ی قابلیت‌ها بر اساس بخش‌های سند

> این بخش همه‌ی ۱۲۷ شماره و ۲۰ ایده را پوشش می‌دهد. برای هر گروه، «اقدام فنی» و «تست/پذیرش» آمده است؛ اولویت/فاز/بسته‌ی دقیق هر شماره در ماتریس سند [`نقشه راه جامع`](premium-web-experience-master-roadmap.md) و توضیح مفهوم/وضعیت در [`کاتالوگ تحلیل`](premium-web-experience-upgrade.md) است.

### ۵.۱ بخش الف — قابلیت‌های ۱ تا ۴۵

| گروه/شماره‌ها | اقدام فنی پیاده‌سازی | تست/پذیرش |
|---|---|---|
| **۱–۵ (بصری/حرکت):** ۱ ذرات، ۲ تایپوگرافی متحرک، ۳ Tilt، ۴ Parallax، ۵ Horizontal Scroll | ۱: `ParticleField`/Ambient Engine با preset محدود، Canvas/DPR cap/pause/آزادسازی؛ ۲: `Reveal` کلمه/خط/ماسک با متن کامل DOM و بدون حرف‌به‌حرف؛ ۳: CSS perspective + CSS variables + `hover:hover`/`pointer:fine` + فوکوس هم‌ارز؛ ۴: CSS scroll-driven فقط Hero/بنر + جایگزین ثابت؛ ۵: `scroll-snap` بومی + دکمه قبلی/بعدی + RTL/LTR. | calm/Save-Data خاموش؛ حداکثر یک افکت سنگین؛ CLS/LCP؛ کیبورد/فوکوس؛ visual/axe؛ بودجه. |
| **۶–۹ (پیوستگی/بارگذاری/ناوبری/جست‌وجو):** ۶ انتقال نرم، ۷ Mega Menu، ۸ Command Palette، ۹ Skeleton | ۶: `Reveal`/`Stagger` + motion tokens؛ ۷: فقط با نیاز واقعی، `aria-expanded`/Escape/کلیک بیرون/آکاردئون موبایل/بدون `role=menu` برای ناوبری؛ ۸: تکمیل `SiteCommandPalette` با API سرور/نقش/اخیر کوکی/بازگشت فوکوس؛ ۹: Skeleton کامل با `aria-busy`/shimmer خاموش/CLS صفر. | کیبورد/axe؛ RTL؛ تست منوی موبایل؛ تست Command Palette؛ CLS. |
| **۱۰–۱۳ (جست‌وجو/داده/بومی‌سازی):** ۱۰ Smart Search، ۱۱ نمودار متحرک، ۱۲ بومی‌سازی پویا، ۱۳ شمارنده | ۱۰: تکمیل FTS/pg_trgm موجود + no-results/URL/فارسی/کش/abort؛ ۱۱: SVG/CSS + جدول جایگزین + رنگ غیرتنها + lazy chart؛ ۱۲: Intl/parity/تقویم/ارقام/LTR-in-RTL/Logical Properties؛ ۱۳: rAF یک‌باره + `Intl.NumberFormat` + مقدار نهایی DOM + reduced-motion. | تست فارسی/نتیجه خالی/abort/بار؛ screen reader؛ RTL/LTR؛ visual؛ reduced-motion. |
| **۱۴–۲۰ (تعامل/رسانه):** ۱۴ ریزتعامل دکمه، ۱۵ نشانگر مغناطیسی، ۱۶ دکمه مغناطیسی، ۱۷ نمایش تعاملی تصویر، ۱۸ Glassmorphism، ۱۹ موتور پس‌زمینه، ۲۰ انتقال صفحه/Shared Element | ۱۴: Button state machine مشترک/جلوگیری دوبار/موفقیت واقعی؛ ۱۵/۱۶: هوک مشترک pointer، دسکتاپ/opt-in، عدم حذف نشانگر سیستم؛ ۱۷: `clip-path`/mask + ابعاد ثابت + alt؛ ۱۸: محدود به Nav/Modal/کارت منتخب + fallback مات/`prefers-reduced-transparency`؛ ۱۹: موتور presetمحور با یک پس‌زمینه/صفحه؛ ۲۰: `view-transition-name` یکتا + focus/scroll/Back + fallback. | کیبورد/فوکوس؛ calm؛ کنتراست شیشه/پس‌زمینه متحرک؛ visual؛ CLS/LCP؛ RTL. |
| **۲۱–۲۵ (3D/محتوا/نقشه/اسلایدر):** ۲۱ 3D Viewer، ۲۲ Reading Progress، ۲۳ Timeline، ۲۴ نقشه، ۲۵ Before/After | ۲۱: C5/E8، GLB سبک/DRACO/KTX2، poster-first/dynamic import/fallback؛ ۲۲: با CMS/E6، بدون layout shift/قابل چاپ؛ ۲۳: تعمیم `OrderTimeline` با لیست جایگزین/کیبورد؛ ۲۴: فقط با منبع/مجوز نقشه/نمایش تقریبی/جایگزین لیست؛ ۲۵: `clip-path` + کیبورد/ورودی عددی + RTL + بدون JS. | گیت C5/داده؛ screen reader؛ کیبورد؛ RTL؛ lazy/fallback. |
| **۲۶–۳۰ (بازخورد/فرم/تطبیقی):** ۲۶ Toast، ۲۷ Tooltip/Onboarding، ۲۸ فرم پیشرفته، ۲۹ AI Assistant، ۳۰ UI تطبیقی | ۲۶: `ToastHost` + Undo امن/تایمر/`aria-live`؛ ۲۷: Tooltip دسترس‌پذیر + تور کوتاه skip/replay/کوکی/سرور؛ ۲۸: validation سرور/قرارداد + خطا/فوکوس + پیش‌نویس امن + آپلود امن؛ ۲۹: فقط ADR-010/C6؛ ۳۰: tier با هیسترزیس/Effect Registry. | کیبورد/axe؛ Undo مجاز؛ قطع شبکه/پیش‌نویس؛ AI gated؛ throttle/calm. |
| **۳۱–۳۶ (3D/AR/محتوا/فضای کاری):** ۳۱ کره 3D، ۳۲ واکنش صدا، ۳۳ تم زنده، ۳۴ Configurator، ۳۵ گراف شبکه، ۳۶ Drag&Drop | ۳۱/۳۲: نامنطبق/کمپین یا C5؛ ۳۳: حفظ ThemeStudio/ColorStudio/۳۵ تم + اعتبارسنجی/کنتراست/اشتراک؛ ۳۴: فقط C5 با داده‌ی واقعی/قواعد قیمت/موجودی؛ ۳۵: SVG/Canvas ≤ ~۳۰ گره + zoom/pan بدون قفل اسکرول + جدول جایگزین؛ ۳۶: فقط admin/کالکشن با دکمه بالا/پایین/کیبورد/`aria-live` (WCAG 2.5.7). | تم/کنتراست/AA؛ RTL؛ گیت C5؛ جایگزین کیبورد؛ screen reader. |
| **۳۷–۴۵ (داشبورد/همکاری/3D):** ۳۷ داشبورد شخصی، ۳۸ Split View، ۳۹ Spotlight، ۴۰ Media Viewer، ۴۱ Activity Feed، ۴۲ Gamification، ۴۳ همکاری بلادرنگ، ۴۴ Onboarding تطبیقی، ۴۵ روایت 3D اسکرول‌محور | ۳۷: ویجت نقش‌محور با ترتیب ذخیره‌شده/حداقل داده؛ ۳۸: split با divider کیبوردی/جمع‌شدن موبایل/URL-کوکی؛ ۳۹: ادغام با ۸؛ ۴۰: ویدئوی کنترل‌شده/زیرنویس/focus trap/کیبورد؛ ۴۱: فید از Outbox/رویداد با مجوز/صفحه‌بندی؛ ۴۲: خارج MVP/جایگزین نشان واقعی؛ ۴۳: فقط C6 با auth/مجوز/concurrency/audit؛ ۴۴: ادغام ۲۷/۹۵؛ ۴۵: فقط C5/E8 با مدل مجوزدار/fallback. | مجوز/نشتی؛ کیبورد/فوکوس؛ RTL؛ داده/منبع؛ گیت C5/C6. |

### ۵.۲ بخش ب — قابلیت‌های ۴۶ تا ۹۹

| گروه/شماره‌ها | اقدام فنی پیاده‌سازی | تست/پذیرش |
|---|---|---|
| **۴۶–۵۳ (هویت ایرانی/محتوا):** ۴۶ کشیده زنده، ۴۷ وزن نفس‌کش، ۴۸ نور ارسی، ۴۹ کاشی‌چینی، ۵۰ تم فصل، ۵۱ گره جداکننده، ۵۲ لنز زمان، ۵۳ برش لایه‌ای | ۴۶/۴۷: فقط تیتر تزئینی/کوتاه/opt-in با فونت مجوزدار/CLS صفر/متن جایگزین؛ ۴۸/۵۱: SVG/CSS سبک `aria-hidden`/کنتراست‌محافظ؛ ۴۹: CSS Grid/subgrid + fallback + ترتیب DOM معنادار؛ ۵۰: accent فصلی opt-in/تاریخ شمسی-میلادی/AA؛ ۵۲: CMS/E6 با روایت متنی؛ ۵۳: C5/E8 با جدول قطعات/پوستر. | calm؛ CLS؛ کنتراست؛ screen reader؛ RTL؛ گیت C2/C5. |
| **۵۴–۵۹ (روایت/اشتراک):** ۵۴ داستان چندمسیره، ۵۵ عمق مطالعه، ۵۶ حاشیه هوشمند، ۵۷ متن همگام با صدا، ۵۸ خط زمان موازی، ۵۹ کارت اشتراک | ۵۴: CMS/E6 + مسیر خطی جایگزین؛ ۵۵: محاسبه/برچسب زمان مطالعه/سطح؛ ۵۶: annotation سرور/کوکی غیرحساس؛ ۵۷: فقط با صوت مجوزدار/transcript/کنترل پخش/بدون autoplay؛ ۵۸: نمایش ستونی RTL/LTR + جدول؛ ۵۹: endpoint تولید کارت/HTML با فونت فارسی RTL/کش/URL کوتاه/بدون PII. | screen reader/چاپ؛ i18n؛ مجوز محتوا؛ fallback تصویر/HTML؛ نرخ/کش. |
| **۶۰–۶۷ (UX):** ۶۰ سبد مقایسه شناور، ۶۱ Undo سراسری، ۶۲ Smart Paste، ۶۳ Focus Mode، ۶۴ تراکم، ۶۵ میان‌برها، ۶۶ no-results، ۶۷ Haptic | ۶۰: تکمیل CompareDock موجود + safe-area/فوکوس/URL/سقف ۲–۴؛ ۶۱: Undo فقط allowlist + صف/`Ctrl+Z`/انقضا؛ ۶۲: paste صریح VIN/لینک/متن + validation؛ ۶۳: Escape/حفظ URL-فوکوس-اسکرول/کوکی/چاپ؛ ۶۴: توکن/کوکی/حفظ ۲۰۰٪ زوم؛ ۶۵: راهنمای `?`/کلیدها/ignore input/Mac-Windows؛ ۶۶: پیشنهاد/فیلتر/ذخیره/ثبت بدون متن؛ ۶۷: Vibration API opt-in/پیش‌فرض خاموش. | کیبورد/فوکوس؛ RTL؛ ۲۰۰٪ زوم؛ تست no-results؛ Undo مجاز؛ عدم دسترسی پس‌زمینه clipboard. |
| **۶۸–۷۳ (3D/AR/تور/نور):** ۶۸ AR، ۶۹ تور ۳۶۰، ۷۰ عمق از عکس، ۷۱ نور قابل‌جابه‌جایی، ۷۲ موزه شخصی، ۷۳ کج‌کردن گوشی | ۶۸/۷۰/۷۱: C5/E8 با مدل مجوزدار/WebXR/Quick Look/Scene Viewer/بدون ارسال دوربین/fallback؛ ۶۹: ارتقای `Viewer360` تقریبی به تور کالیبره‌شده با مدیای مجوزدار/کیبورد/درگ/gyroscope اختیاری؛ ۷۲: `GaragePage` + کالکشن/یادداشت خصوصی/اشتراک خواندنی با توکن/انقضا؛ ۷۳: فقط opt-in/اجازه صریح/fallback لمسی-کیبورد/خاموش calm. | گیت C5؛ fallback؛ حریم؛ باتری/دستگاه؛ توکن اشتراک؛ screen reader. |
| **۷۴–۷۹ (AI/داده/بصری):** ۷۴ پرسش از صفحه، ۷۵ مسیر پیشنهادی، ۷۶ مقایسه ساده، ۷۷ توضیح نمودار، ۷۸ مشابه‌های بصری، ۷۹ سازنده صحنه | ۷۴: C6/ADR-010 با RAG/ارجاع/«نمی‌دانم»/سقف هزینه/بدون PII؛ ۷۵: مسیر گام‌به‌گام غیرمسدودکننده/قابل‌بستن/کوکی-سرور؛ ۷۶: روایت قالب‌محور قابل‌تست/اعلام داده گمشده/بدون ادعای علّی؛ ۷۷: alt/جدول/منبع/تازگی/پرهیز از علیت نادرست؛ ۷۸: ابتدا ویژگی‌محور (بدنه/رنگ/قیمت/ابعاد)، embedding فقط C6؛ ۷۹: C5 با JSON نسخه‌دار/پیش‌نمایش سبک/جدول جایگزین. | گیت AI/C5؛ داده/منبع؛ جدول/ALT؛ RTL؛ هزینه/تأخیر؛ عدم PII. |
| **۸۰–۸۵ (ابزار/کیفیت):** ۸۰ ویرایشگر حرکت، ۸۱ نگهبان کنتراست، ۸۲ شبیه‌ساز دستگاه ضعیف، ۸۳ نقشه توجه، ۸۴ Feature Flag، ۸۵ Quality Report | ۸۰: Motion Lab در Storybook + JSON محدود/validate؛ ۸۱: محاسبه رنگ مؤثر/اعتبارسنجی پالت/fallback/تست ۳۵ تم؛ ۸۲: `?experience=low`/پنل debug + CPU/Network throttle در QA؛ ۸۳: فقط تجمیع k/بدون نشست شخصی/رضایت/retention؛ ۸۴: جدول/سرویس/allowlist/kill-switch/audit؛ ۸۵: گزارش با commit/محیط/محدودیت/artifact. | ابزار فقط dev/QA؛ AA؛ شواهد واقعی؛ تست flags؛ حریم/رضایت. |
| **۸۶–۹۱ (calm/تم/هویت):** ۸۶ کلید calm، ۸۷ Motion Director، ۸۸ Effect Inspector، ۸۹ خوشنویسی زنده، ۹۰ گره‌چینی مولد، ۹۱ نور وابسته به زمان | ۸۶: کنترل سراسری/کوکی/`data-experience=calm`/توقف واقعی + WCAG 2.2.2؛ ۸۷: registry/اولویت/سقف/pause؛ ۸۸: dev/QA بدون overhead تولید؛ ۸۹: SVG path/متن جایگزین/کوتاه/calm؛ ۹۰: seed ثابت/`aria-hidden`/کنتراست/قابل خاموشی؛ ۹۱: تکمیل ThemeStore/گذار امن/override/عدم flash/بدون موقعیت دقیق. | calm واقعی؛ حداکثر یک افکت؛ AA؛ RTL؛ visual؛ عدم hydration mismatch. |
| **۹۲–۹۹ (مرمت/لینک/سفر/محتوا/آفلاین/3D):** ۹۲ ماشین زمان مرمت، ۹۳ لینک از این نما، ۹۴ ادامه مسیر، ۹۵ تور روایی، ۹۶ Peek، ۹۷ نشان‌گذاری پاسخ، ۹۸ خواندن آفلاین، ۹۹ 3D با پوستر | ۹۲: CMS/E6 + اسلایدر ۲۵/روایت متنی؛ ۹۳: serialize امن state عمومی/اعتبارسنجی/کپی/canonical/بدون PII؛ ۹۴: state سرور برای کاربر/کوکی مهمان/TTL/تعارض زمان-نسخه؛ ۹۵: تور گام‌کوتاه skip/replay/کوکی/فوکوس درست؛ ۹۶: Peek فقط داده کارت/فوکوس-کلیک/CLS؛ ۹۷: C6/E6 با citation/تاریخ/عدم قطعیت/«نمی‌دانم»؛ ۹۸: فقط بسته عمومی با اقدام صریح/نسخه/انقضا/حذف/عدم کش خصوصی + ADR/تست SW؛ ۹۹: C5/E8 با poster-first/dynamic import/fallback. | حریم/توکن؛ کیبورد/فوکوس؛ آفلاین بدون نشتی؛ SW تست؛ گیت C2/C5/C6؛ fallback. |

### ۵.۳ بخش و — قابلیت‌های ۱۰۰ تا ۱۲۷

| گروه/شماره‌ها | اقدام فنی پیاده‌سازی | تست/پذیرش |
|---|---|---|
| **۱۰۰–۱۰۴ (تجربه‌های بصری):** ۱۰۰ از نقشه تا بنا، ۱۰۱ حوض آینه، ۱۰۲ آینه‌کاری زنده، ۱۰۳ طلوع تم، ۱۰۴ زوم بی‌نهایت | ۱۰۰/۱۰۱/۱۰۲/۱۰۴: P-8/کمپین یا رد؛ بدون نمایشگاه/مدل/تصویر بسیاربزرگ مجوزدار اجرا نشوند؛ ۱۰۳: View Transition/clip-path ۲۰۰–۴۰۰ms + fallback + حفظ تم/عدم flash. | فقط با مصوبه/بودجه/fallback؛ تست تم/calm/RTL. |
| **۱۰۵–۱۰۷ (UX/حافظه/فرم):** ۱۰۵ ردپای سفر، ۱۰۶ حافظه دقیق، ۱۰۷ فرم فراموش‌نشدنی | ۱۰۵: خلاصه‌ی قابل‌پاک‌سازی از اقدام‌های خود کاربر/تاریخ/مرحله/بدون cross-site؛ ۱۰۶: URL + اعتبارسنجی/نسخه/بازیابی اسکرول پس از داده/Back-Forward؛ ۱۰۷: پیش‌نویس سرور برای کاربر مجاز/حافظه-کوکی غیرحساس برای مهمان/بدون رمز-کارت-توکن/پاک‌سازی + idempotency. | بدون PII/URL؛ تست Back/Forward؛ قطع شبکه/بازیابی/پاک‌سازی؛ عدم Web Storage. |
| **۱۰۸–۱۱۲ (پلتفرم):** ۱۰۸ Outbox، ۱۰۹ Media Pipeline، ۱۱۰ Defense in Depth، ۱۱۱ Observability، ۱۱۲ Realtime | ۱۰۸: حفظ Outbox/Hangfire + retention/DLQ/replay/متریک/idempotency/failure injection؛ ۱۰۹: حفظ quarantine/ClamAV/local/S3 guards + presigned اختیاری/EXIF/واریانت/blurhash/رنگ/پس‌زمینه؛ ۱۱۰: مجوز/IDOR/DAST/SBOM/آپلود مخرب/راز/CSP/rate limit/audit؛ ۱۱۱: Serilog/OTel/health/متریک/هشدار + تأیید واقعی scrape/firing + RUM بدون PII؛ ۱۱۲: SSE per-user/Last-Event-ID/reconnect/fallback polling. | قطع صف/DLQ/replay؛ malware/EXIF/واریانت؛ IDOR/403/409؛ شواهد staging؛ نشتی SSE/بازیابی. |
| **۱۱۳–۱۱۶ (بصری/UX):** ۱۱۳ ذرات شکل‌ساز، ۱۱۴ درگاه ورود، ۱۱۵ ویدئوی اسکرولی، ۱۱۶ رنگ از تصویر | ۱۱۳/۱۱۴: P-8/کمپین با fallback/calm/حداکثر یک اجرا؛ ۱۱۵: فقط با ویدئوی مجوزدار/poster/muted/کلیک/زیرنویس/fallback/بودجه یا C5؛ ۱۱۶: استخراج سمت سرور با SkiaSharp در pipeline مدیا + متادیتا + نگهبان کنتراست/fallback توکن/کش. | fallback/calm/بودجه؛ گیت C5؛ کنتراست/AA؛ کش. |
| **۱۱۷–۱۲۴ (پلتفرم/UX):** ۱۱۷ ناوبری پیش‌دستانه، ۱۱۸ تاریخچه نسخه‌ها، ۱۱۹ Passkey، ۱۲۰ جست‌وجوی ترکیبی، ۱۲۱ قفل خوش‌بینانه، ۱۲۲ گردش انتشار، ۱۲۳ کش هوشمند، ۱۲۴ مهاجرت بدون قطعی | ۱۱۷: prefetch محدود مسیرهای عمومی/سبک/dedupe/Save-Data/عدم prefetch admin/auth/private/خرید؛ ۱۱۸: revision/diff/restore/audit/concurrency/retention (CMS در C2)؛ ۱۱۹: WebAuthn/RP ID/HTTPS/ثبت-ورود-حذف/fallback/rate limit/تست virtual authenticator؛ ۱۲۰: فقط C6/ADR-010 با RRF/ارزیابی فارسی/fallback/سقف هزینه/بدون PII؛ ۱۲۱: ETag/If-Match/version/409-412/UI حل تعارض/تست دو نوشتن؛ ۱۲۲: حفظ State Machine/چک‌لیست staff-only `Catalog:read`/صف admin/audit + انتشار زمان‌بندی‌شده Outbox/Hangfire/UI گذارها؛ ۱۲۳: کش عمومی TTL کوتاه/نسخه/ابطال رویدادی/Vary/عدم کش خصوصی؛ ۱۲۴: expand/contract/backfill دسته‌ای/Feature Flag/runbook/rollback/backup-PITR با گیت. | مجوز/نقش؛ تست هم‌روندی؛ زمان‌بندی/Outbox؛ نشتی/ابطال کش؛ migration seed/rollback؛ گیت C6. |
| **۱۲۵–۱۲۷ (کیفیت/معماری):** ۱۲۵ CI Guardian، ۱۲۶ آزمون بار، ۱۲۷ ADR | ۱۲۵: required checks/branch protection/سرویس e2e CI/artifact/nightly/flaky/secret scanning/SBOM/عدم کاهش آستانه + ذکر صادقانه‌ی e2e اجرانشده؛ ۱۲۶: k6/staging/seed واقعی‌نما/endpoints/threshold/p50-p99/artifact/بدون production-PII؛ ۱۲۷: ADRهای Experience/Flag/Privacy/Content/Realtime/Offline/Passkey/Media + اتصال به PR/بازبینی دوره‌ای. | اجرای واقعی و ثبت commit/محیط؛ بار/خطا/اشباع؛ ADRها وضعیت/مالک/گیت مشخص. |

### ۵.۴ ایده‌های تکمیلی I-01 تا I-20

| ID | اقدام فنی کلیدی | تست/گیت |
|---|---|---|
| I-01 TCO | endpoint محاسبه‌ی قطعی سرور + فرض‌های برچسب‌دار/تاریخ/بازه؛ URL/کوکی سناریو؛ سقف ۴ خودرو؛ جدول/نمودار | تست محاسبه/داده گمشده/واحد/RTL؛ هشدار «تخمین نه تضمین» |
| I-02 گذرنامه | مدل رویداد/شاهد + audit + کنترل دسترسی + توکن اشتراک کوتاه‌عمر/ابطال؛ بدون PII مالکان | تست مجوز/انقضا/ابطال؛ screen reader/کیبورد |
| I-03 DNA نسبی | API تجمیع با حداقل نمونه/نسخه؛ بدون رتبه‌بندی کلی؛ داده گمشده صریح | جدول جایگزین/ALT؛ نمونه کوچک؛ RTL |
| I-04 منظومه مقایسه | SVG/Canvas سبک ≤ گره؛ focus/کلیک/کیبورد + جدول؛ state URL | بدون drag-only؛ بودجه canvas؛ RTL |
| I-05 نبض بازار | تجمیع دوره‌ای k-حریم/حذف PII/تاریخ-تأخیر؛ کش؛ نمای staff محدود | نمونه کوچک پنهان؛ توضیح‌پذیری؛ جدول/ALT |
| I-06 کارت تصمیم | endpoint سرور HTML/تصویر فارسی RTL؛ کش state عمومی/URL کوتاه؛ HTML/متن جایگزین؛ نرخ | عدم PII؛ کنتراست؛ چاپ/QR |
| I-07 بودجه معکوس | محاسبه قطعی/فرمول شفاف/بازه/عدم قطعیت؛ بدون ذخیره‌ی مالی حساس؛ برچسب آموزشی | اسلایدر+ورودی عددی/کیبورد؛ RTL؛ سلب مسئولیت |
| I-08 فقط تفاوت‌ها | منطق کلاینت/سرور روی داده موجود؛ `summary` متنی؛ ستون چسبان/موبایل | تست برابری/گمشده؛ عدم اتکای رنگ |
| I-09 ابعاد به مقیاس | داده ابعاد ساخت‌یافته؛ SVG با خطوط اندازه/واحد i18n | جدول/برچسب؛ RTL؛ lightweight |
| I-10 تریم‌یار قیدمحور | موتور تطبیق قطعی/خروجی دلیل عدم تطابق/قید ناممکن؛ بدون AI | قید قابل‌حذف؛ اعلام تغییر؛ RTL |
| I-11 این یا آن | رتبه‌بندی شفاف/وزن قابل تنظیم/حالت تساوی/دکمه به‌جای swipe | screen reader؛ توضیح رتبه؛ بدون dark pattern |
| I-12 قیمت‌نگهبان | اشتراک سرور/مالکیت/Outbox/نرخ-dedupe-snooze/لغو یک‌کلیکی/audit | رضایت/لغو؛ عدم ایمیل زیاد؛ حریم |
| I-13 جست‌وجوی چیپ‌محور | تجزیه قاعده‌محور/lexicon/alias/چیپ قابل ویرایش/fallback/URL | تست فارسی/ZWNJ/ارقام؛ combobox/listbox |
| I-14 اتاق وضعیت staff | صفحه staff-only/APIهای مجاز/فیلتر/جزئیات/اقدام محدود+audit/fallback refresh | نقش/IDOR؛ کیبورد/جدول؛ rate limit |
| I-15 شفافیت حریم | دیالوگ مشاهده/پاک‌کردن کوکی‌های مجاز/توضیح ساده/لینک حساب | تست کوکی؛ عدم Web Storage؛ axe |
| I-16 نشانک تصمیم | state عمومی URL + نام/TTL سرور برای کاربر/کوکی مهمان/نسخه‌بندی | بدون PII؛ حذف/انقضا؛ دسترسی |
| I-17 تور شواهد بازرسی | hotspot متصل به آیتم گزارش/فهرست هم‌زمان/موبایل لیستی؛ داده مجاز/مدیای پردازش‌شده | hotspot فقط hover نباشد؛ کیبورد/ALT |
| I-18 نشان اعتماد | قواعد قطعی/audit اعطا-لغو/API سیگنال مجاز/پاپ‌اور «چرا» | توضیح‌پذیری؛ منبع/تاریخ؛ عدم اتکای رنگ |
| I-19 Experiment Lab | Storybook 11 + story هر کامپوننت + axe/visual + کنترل preset/tier | فقط dev/CI؛ بدون overhead؛ شواهد اجرا |
| I-20 دستیار آگهی | فرم گام‌به‌گام/StepProgress/UploadDropzone/paste VIN/پیش‌نویس امن/صف بازبینی | قطع شبکه/پیش‌نویس؛ نقش/مجوز؛ RTL |

### ۵.۵ پوشش ۲۲ ضعف/تناقض سند مبدأ (بخش «ج»)

| # | ضعف/تناقض در سند مبدأ | تصمیم و راه‌حل VELORA | محل اجرا |
|---|---|---|---|
| ۱ | مخاطب، پروژه مرجع و معیار موفقیت مشخص نیست | MVP+، بسته‌های M0–M4، سنجه‌های پیشنهادی و مالک/منبع هر KPI؛ بدون عدد ساختگی | بخش ۱/۴/۱۰ |
| ۲ | دامنه «همه‌ی انواع وب‌سایت» بسیار بزرگ است | هسته‌ی کوچک MVP+ + بسته‌های اختیاری + سبد P-8 خارج از MVP؛ تصمیم برو/نرو در F0 | بخش ۴/۹ |
| ۳ | بومی‌سازی در مراحل اصلی نقشه راه نیست | RTL/i18n/تقویم/ارقام/Intl در F1 و گیت هر فاز | F1 |
| ۴ | Skeleton در نقشه راه جا افتاده است | Skeleton کامل با `aria-busy`، ابعاد ثابت و shimmer خاموش در calm در F2 | F2 |
| ۵ | دسترسی‌پذیری و عملکرد در مرحله آخر است | axe/کیبورد/RTL/calm/بودجه گیت هر PR و هر فاز، نه F7 | F1–F7 |
| ۶ | تنظیمات نمونه همه‌ی افکت‌ها را روشن می‌کند | پیش‌فرض calm/static؛ افکت‌های سنگین فقط opt-in؛ `prefers-reduced-motion`/Save-Data | F1/F3/F4 |
| ۷ | config ثابت برای تغییر زنده کافی نیست | `experienceStore` کوکی‌محور + توکن/متغیر CSS + tier با هیسترزیس + Effect Registry | F3 |
| ۸ | MegaMenu در دو پوشه تکرار شده است | یک کامپوننت در `navigation`؛ فقط در صورت نیاز واقعی؛ بدون `role=menu` برای ناوبری | F5 |
| ۹ | KineticText/TextReveal/WordReveal هم‌پوشان‌اند | یک `Reveal` با variantهای word/line/mask؛ بدون حرف‌به‌حرف/Scramble فارسی | F3 |
| ۱۰ | GoldenDust و FloatingParticles جدا هستند | یک Ambient/Particle Engine با preset محدود و یک نمونه در viewport | F4 |
| ۱۱ | پوشه‌ای برای فرم، نقشه، AI و جست‌وجو نیست | ساختار feature-based موجود (`discovery`، `media`، `notifications`، `i18n`)؛ نقشه/AI فقط در فاز گیت‌دار | F2/F5/F6 |
| ۱۲ | کتابخانه‌ی مستقل با ساختار یک اپ آمده است | حفظ ساختار VELORA؛ بدون monorepo/بازنویسی؛ Experiment Lab در Storybook برای مستندسازی | F0 |
| ۱۳ | قابلیت‌های ۸، ۱۰ و ۳۹ تکراری‌اند | یک تجربه‌ی Command Palette + Search با API سرور، دسته/نقش/اخیرها | F5 |
| ۱۴ | قابلیت‌های ۱۴، ۱۵ و ۱۶ هم‌پوشانی دارند | Button state machine (۱۴) + هوک مشترک pointer (۱۵/۱۶) فقط دسکتاپ/opt-in | F2/F4 |
| ۱۵ | قابلیت‌های ۲۷ و ۴۴ هم‌پوشانی دارند | یک موتور Tour/Onboarding با skip/replay/کوکی-سرور؛ Tooltip سبک جدا | F5 |
| ۱۶ | ۴، ۴۵، ۲۱ و ۳۴ هسته‌ی مشترک دارند | Parallax سبک (۴) F4؛ روایت/3D/Configurator فقط C5/E8 با هسته‌ی مشترک و داده‌ی واقعی | F4/F6 |
| ۱۷ | حرکت خودکار دکمه توقف ندارد (WCAG 2.2.2) | کلید calm سراسری + توقف واقعی انیمیشن/ویدئو/ذرات/shimmer + تست | F1/F3 |
| ۱۸ | جایگزین کشیدن ذکر نشده (WCAG 2.5.7) | دکمه‌ی جایگزین/کیبورد برای Drag، اسلایدر، مقایسه و Peek؛ `aria-live` | F2/F5 |
| ۱۹ | مدل داده، API، نقش و مجوز تعریف نشده است | بخش ۶/۷ و ADRها؛ Authz سمت سرور/Use Case، OpenAPI، ETag، idempotency | F0/F5 |
| ۲۰ | امنیت AI و حریم خصوصی مبهم است | ADR-010/C6؛ RAG با ارجاع/«نمی‌دانم»، سقف هزینه/نرخ، رضایت، عدم PII/VIN، kill-switch | F6/F7 |
| ۲۱ | نرمال‌سازی جست‌وجوی فارسی ذکر نشده است | حفظ/تکمیل `SearchTextNormalizer` (ی/ک/نیم‌فاصله/اعراب/ارقام) + مجموعه‌ی تست فارسی | F5 |
| ۲۲ | وابستگی سرویس خارجی بررسی نشده است | فونت/مدل/ویدئو/نقشه‌ی مجوزدار یا self-host؛ ADR/بودجه/fallback؛ بدون وابستگی خارجی پیش‌فرض | F0/F4/F6 |

### ۵.۶ الگوهای بخش «ز»، اولویت بخش «ح» و MVP

- **الگوهای پذیرفته‌شده از بخش «ز»:** جدول‌های نسخه/رسانه/Outbox/audit/idempotency؛ API نسخه‌دار؛ ETag/If-Match و 409/412؛ Outbox worker/Hangfire موجود؛ RRF فقط در C6 با ارزیابی فارسی؛ Use Case انتشار با مجوز/audit. **ردشده به‌عنوان پیش‌فرض:** Next/Nest/Prisma/BullMQ/Meilisearch/Pino/Redis queue و هر صف موازی؛ فقط با ADR و اثبات نیاز.
- **اولویت بخش «ح» (۱۰۰–۱۲۷):** ۱۲۷→F0؛ ۱۲۵→F0/F1/F7؛ ۱۰۳→F3؛ ۱۰۶→F5؛ ۱۰۰/۱۱۴→P-8؛ ۱۱۶→F4؛ ۱۰۷→F2؛ ۱۰۸/۱۰۹/۱۱۰/۱۱۱/۱۱۸/۱۲۱/۱۲۲/۱۲۴→F5؛ ۱۰۵/۱۱۲/۱۱۹/۱۲۰/۱۲۳→F6؛ ۱۱۷→F5؛ ۱۰۱/۱۰۲/۱۰۴/۱۱۳→P-8؛ ۱۲۶→F7. MVP تکمیلی سند (۱۰۶، ۱۰۳، ۱۱۰، ۱۲۱، ۱۲۵، ۱۲۷) در MVP+ پوشش داده می‌شود.
- **MVP+:** M0 حاکمیت/ابزار؛ M1 پایه و تجربه‌ی روزمره؛ M2 کشف/جست‌وجو؛ M3 تصمیم سبک (شرطی به داده)؛ M4 پلتفرم حیاتی. بسته‌های سه‌گانه‌ی سند (میراث زنده، ویترین هوشمند، استودیوی کار) به‌عنوان بسته‌های محصولی حفظ و در P-1..P-7 توزیع شده‌اند؛ جزئیات در بخش ۴ نقشه راه جامع.
- **خارج از MVP+:** ۳۱/۳۲/۴۲/۱۰۰/۱۰۱/۱۰۲/۱۰۴/۱۱۳/۱۱۴ (کمپین/نامنطبق) و همه‌ی موارد گیت‌دار تا تحقق ADR/داده/بودجه.
- **چک‌لیست تحویل:** هر قابلیت باید معیار پذیرش، تست واحد/قرارداد/یکپارچگی/ویژوال/a11y در حد دامنه، Storybook/مستند، Feature Flag/rollback، به‌روزرسانی کاتالوگ/ماتریس و گزارش با commit/محیط/محدودیت داشته باشد.

---

## ۶. داده، API، امنیت و حریم (جزئیات اجرایی)

### ۶.۱ موجودیت‌ها و ایندکس‌های پیشنهادی

| موجودیت/جدول | فیلدهای کلیدی | ایندکس/قید | یادداشت |
|---|---|---|---|
| `infra.feature_flags` | key, environment, enabled, rolloutPercentage, allowedRoles, killSwitch, description, updatedBy, updatedAt | unique(key, environment) | تغییر با audit؛ endpoint allowlist |
| `catalog.vehicle_evidence` / `inspection_hotspots` | vehicleId, type, source, asOf, payload/ref, coordinates? | (vehicleId, asOf) | فقط داده‌ی مجاز؛ PII ممنوع |
| `catalog.price_watch_subscriptions` (یا Commerce) | userId, vehicleId/segment, threshold, channel, snoozeUntil, consentAt | (userId), (vehicleId) | Outbox/dedupe/نرخ |
| `content.articles` / `content.article_revisions` | id, slug, status, locale, version, scheduledAt, authorId | unique(slug, locale), (status, scheduledAt) | فقط C2؛ diff/restore/audit |
| `identity.user_passkeys` | userId, credentialId, publicKey, signCount, label, lastUsedAt | unique(credentialId) | RP ID/HTTPS/rate limit |
| `commerce.price_watch` / notification prefs | userId, channel, quietHours, digest | (userId) | رضایت/لغو |
| Media metadata | mediaId, variants, accentColor, blurhash, exifRemoved, quarantineStatus | (mediaId) | رنگ/واریانت از pipeline |
| `infra.outbox_messages` / inbox (موجود) | id, type, payload, lease, attempts, deadLetter | وضع موجود | retention/purge/replay با audit |

### ۶.۲ قراردادهای API (نمونه‌ی هدف)

- `GET /api/v1/catalog/vehicles/search` — پارامترهای فیلتر/مرتب‌سازی/صفحه/زبان؛ پاسخ نتایج + facets + پیشنهادهای no-results (بدون PII).
- `POST /api/v1/catalog/tco/estimate` — خودروهای ۲–۴گانه + فرض‌ها؛ پاسخ بازه/جدول/منبع/تاریخ/فرض؛ rate limit.
- `GET /api/v1/catalog/market-pulse` — سگمنت/بدنه/سوخت؛ فقط تجمیع k-حریم با asOf/نمونه.
- `GET /api/v1/catalog/vehicles/{id}/passport` و `/trust-signals` — شواهد/نشان‌های مجاز با منبع/تاریخ.
- `POST /api/v1/catalog/compare/summary` — خلاصه‌ی تفاوت‌محور/ساده‌ی مقایسه.
- `POST/DELETE /api/v1/commerce/price-watches` — اشتراک/لغو قیمت‌نگهبان.
- `GET /api/v1/content/articles` و `POST/PATCH` + `submit-review/publish/schedule` — فقط C2 و مجوزدار.
- `GET /api/v1/notifications/stream` — SSE احراز‌هویت‌شده per-user با `Last-Event-ID`.
- `GET /api/v1/experience/flags` — فقط allowlist عمومی؛ admin CRUD با مجوز/audit.
- `GET /api/v1/admin/outbox/summary` و `POST .../{id}/replay` — staff محدود + audit.
- `POST /api/v1/identity/passkeys/register/options` و `verify`؛ `login/options` و `verify`؛ `DELETE .../{id}` — پس از تثبیت auth.
- `POST /api/v1/catalog/engagement` (موجود) — بدون متن پرس‌وجو/PII؛ فقط تجمیعی.

**قواعد مشترک:** OpenAPI نسخه‌دار/`openapi:check`؛ RFC 9457؛ `Idempotency-Key`؛ ETag/If-Match؛ `Accept-Language`؛ `X-Correlation-Id`؛ rate limit؛ مجوز در سرور؛ عدم PII/VIN/متن جست‌وجو در URL/لاگ/پاسخ عمومی؛ DTO بدون فیلد حساس.

### ۶.۳ امنیت و حریم (چک‌لیست پیاده‌سازی)

1. Authz در use case/سرور برای هر endpoint؛ تست نقش‌های admin/staff/user/مهمان و IDOR؛ عدم اعتماد به نقش کلاینت.
2. ورودی/آپلود: اعتبارسنجی نوع/حجم/مالکیت؛ quarantine/ClamAV؛ عدم انتشار تا اسکن/پردازش؛ حذف EXIF؛ تست فایل مخرب.
3. راز: بدون راز/کلید/tfvars در repo/لاگ/URL/تلمتری/Terraform state؛ چرخش/مدیریت راز مستند.
4. مرورگر: CSP/هدرها، HttpOnly/SameSite، CSRF/antiforgery، rate limit، idempotency، audit hash-chain؛ بدون Web Storage/HTML خام.
5. حریم: حداقل داده، رضایت، retention، حذف/خروج؛ عدم PII/VIN/متن جست‌وجو/ایمیل در URL/لاگ/engagement/تحلیل؛ k-حریم؛ بازبینی Legal در صورت نیاز.
6. AI/SSE/3D: فقط با گیت و kill-switch؛ تست Prompt Injection/نشتی بین کاربران/عدم دسترسی خودکار دوربین-میکروفون.

---

## ۷. تست، کیفیت و سنجش

### ۷.۱ ماتریس تست

| حوزه | پوشش | ابزار/روش | گیت |
|---|---|---|---|
| واحد | store/کنتراست/TCO/مقایسه/نشان/Flag | تست‌های موجود + تست‌های جدید | تست جدید سبز؛ پوشش افت نکند |
| یکپارچگی | مجوز/IDOR/هم‌روندی/Outbox/Media/انتشار/SSE | PostgreSQL integration | 403/409/412/retry/DLQ سبز |
| قرارداد | endpoint/OpenAPI/MSW | `openapi:check` + قرارداد | بدون drift |
| E2E/کیبورد | Palette/فرم/Toast-Undo/مقایسه/URL/Back | Playwright E2E/quality | مسیر هدف سبز؛ فوکوس درست |
| دسترس‌پذیری | axe/کیبورد/صفحه‌خوان/RTL/۲۰۰٪ زوم | Playwright axe + دستی | صفر serious/critical؛ شکاف دستی ثبت |
| ویژوال | تم/کارت/نمودار/RTL | visual regression/Storybook | تفاوت تأییدشده |
| عملکرد/حجم | JS/CSS/asset/LCP/INP/CLS/موبایل ضعیف | `size-budget`/Lighthouse/throttle/RUM | بودجه حفظ؛ CLS صفر؛ ثبت محیط |
| امنیت/حریم | IDOR/آپلود/SSE/Prompt Injection/SBOM/راز | DAST/تست امنیتی/staging | یافته بحرانی رفع؛ بدون راز |
| بار | کاتالوگ/جست‌وجو/جزئیات/آگهی/auth | k6/staging/seed واقعی‌نما | p50-p99/خطا/اشباع ثبت |

### ۷.۲ بودجه‌ها

- JS گزیپ ≤ ۳۸۰KiB؛ CSS گزیپ ≤ ۶۰KiB؛ largestAsset ≤ ۲۲۰KiB؛ کاهش ممنوع.
- LCP ≤ ۲.۵s، INP ≤ ۲۰۰ms، CLS ≤ ۰.۱ به‌عنوان هدف؛ تفکیک آزمایشگاه/میدانی؛ بدون RUM ادعای میدانی نشود.
- حداکثر یک افکت heavy در viewport؛ توقف خارج از دید/تب پنهان؛ «۶۰fps» ادعای تضمینی نیست.
- axe صفر serious/critical؛ آستانه‌های Lighthouse/coverage/quality پایین نیایند.

### ۷.۳ قالب Quality Report

فیلدها: `commit`, `environment`, `commands`, `results`, `limitations`, `artifacts`, `decisions`. قواعد: تفکیک «طراحی/پیاده‌سازی/تست محلی/CI/staging/production»؛ CI سبز فقط برای run واقعی همان commit؛ آخرین CI سبز موجود `c5f12d2`/run `48981884915`؛ e2e روی GitHub اجرا نشده؛ HEAD تأییدنشده.

پیاده‌سازی: [`قالب گزارش کیفیت`](../quality/quality-report-template.md) · [`قواعد و فهرست گزارش‌ها`](../quality/README.md) · [`گزارش نمونهٔ محلی a468200`](../quality/reports/2026-12-26-a468200-local.md).

---

## ۸. ترتیب اجرا، گام‌های فوری و تحویل

### ۸.۱ ترتیب اجرا

```text
F0 → F1 → F2 → F3 → F5 (5A/5B موازی) → F6A → F6B → F6C → F7
                      ↘ F4 (پس از F3، موازی و opt-in)
```

**قواعد:** شروع فاز بعد مشروط به گیت فاز قبل؛ F5A/F5B پس از F1–F3 موازی؛ F6A وابسته به F5B/F5A؛ F6B فقط C2؛ F6C فقط ADR-010/011/018 + داده/بودجه/ارزیابی؛ F4 نباید گیت F5/F7 را دور بزند؛ F7 با شواهد واقعی.

### ۸.۲ گام‌های فوری پیشنهادی

1. تصویب MVP+ و تصمیم‌های باز (CMS/AI/3D/تحلیل/نقش‌ها/زیرساخت).
2. F0: ADRها + طرح Feature Flag + قالب Quality Report + Experiment Lab.
3. خط پایه‌ی واقعی: اجرای build/test/lint/size/link-check/axe/visual موجود و ثبت خروجی.
4. F1: calm/کنتراست/تراکم/تم/شفافیت کوکی + تست‌های RTL/کیبورد/۲۰۰٪ زوم.
5. F2: Toast/Undo، Button FSM، Skeleton، فرم/پیش‌نویس، Focus/Peek.
6. F3: experience store/presets/tier، Reveal فارسی‌ایمن، View Transition، Motion Director، طلوع تم.
7. F5A: Command Palette، no-results، URL/حافظه، Smart Paste، جست‌وجوی چیپ‌محور.
8. F5B: Feature Flags، Outbox/DLQ، Media حداقلی، قفل خوش‌بینانه، انتشار زمان‌بندی‌شده.
9. F6A سبک: فقط تفاوت‌ها، خلاصه‌ی ساده، تریم‌یار، نشان اعتماد؛ TCO/DNA/نبض بازار فقط با داده‌ی تأییدشده.
10. F7: CI/بار/مشاهده‌پذیری با شواهد واقعی، Quality Report، rollout با Flag/rollback.

### ۸.۳ نقش‌ها (پیشنهادی)

| نقش | مسئولیت | تأیید |
|---|---|---|
| مالک محصول | دامنه/MVP+/اولویت/KPI/بازخورد | بسته‌ها/تعویق |
| معمار/تک‌لید | ADR/مرز ماژول/قرارداد/Flag | تصمیم برگشت‌ناپذیر |
| فرانت‌اند | کامپوننت/حرکت/a11y/RTL/بودجه | تست/visual/axe |
| بک‌اند | Search/Media/Outbox/Concurrency/Content/SSE/Flags | integration/امنیت |
| طراحی | توکن/هویت/فارسی‌سازی/تعامل | طراحی/کنتراست |
| QA/دسترس‌پذیری | کیبورد/صفحه‌خوان/مرورگر/موبایل ضعیف/چاپ | گیت خروج |
| امنیت/Legal/Data | حریم/مجوز داده/DAST/IDOR/SBOM | گیت حساس |
| زیرساخت/CI | staging/CI/مشاهده‌پذیری/rollback | شواهد اجرا |

### ۸.۴ ریسک‌ها و پاسخ سریع

| ریسک | پاسخ |
|---|---|
| تورم دامنه/بازنویسی | MVP+، P0/P1، فازهای گیت‌دار، عدم مهاجرت پشته |
| افت عملکرد/باتری | Effect Registry، سقف یک افکت، opt-in، pause، بودجه/fallback |
| شکستن a11y با فارسی/حرکت/Drag | Reveal کلمه/خط، calm سراسری، جایگزین کیبورد، axe/دستی |
| نشت حریم در تحلیل/AI/آفلاین | عدم PII/VIN/متن، k-حریم، ADR، بسته عمومی/تست SW |
| داده ناکافی/غیرمجوزدار | برچسب seed/تخمین/تاریخ، داده گمشده صریح، توقف تا مجوز |
| ناهم‌روندی admin | ETag/If-Match/version، تست دو نوشتن، UI حل تعارض، audit |
| CI/محیط محدود | اجرای صادقانه، ثبت commit/محیط، staging جدا، عدم ادعای سبز |
| وابستگی گران/غیرمجوز | CSS-first، مدل/فونت/ویدئوی مجوزدار، lazy، ADR/بودجه |

### ۸.۵ پذیرش نهایی

- [ ] گیت‌های فازهای MVP+ با شواهد همان commit/محیط در Quality Report ثبت شده‌اند.
- [ ] ماتریس ۱۲۷ + ۲۰ ایده به‌روز و بدون قابلیت گم‌شده/تکراری است.
- [ ] calm/reduced-motion، RTL/LTR، ۲۰۰٪ زوم، کیبورد/صفحه‌خوان، چاپ و آفلاین امن تأیید شده‌اند.
- [ ] Feature Flag/kill-switch/rollback و مالک مشخص است؛ هیچ قابلیت گیت‌داری بدون مصوبه فعال نیست.
- [ ] حریم/امنیت/داده/مجوز/راز/بودجه/آستانه‌ها تأیید شده‌اند؛ محدودیت‌ها صریح مستندند.
- [ ] مستندات/لینک‌ها/فرمت تمیز؛ `development-plan.md`/`g1-readiness.md`/ADRها/کاتالوگ به‌روز؛ هیچ ادعای تأییدنشده در متن نیست.

---

## ۹. وضعیت تأیید این سند

- **نوع کار:** راهنمای پیاده‌سازی/مستندسازی؛ **هیچ کد محصولی تغییر نکرده و هیچ تست محصول/مرورگر/CI/ابر/PSP اجرا نشده است.**
- **گیت مستندات (اجراشده روی همین نسخه):** `git diff --check` تمیز؛ `link-check: OK (104 markdown files, no broken local links)`؛ بررسی خودکار: ۱۴ جدول بدون ناسازگاری ستون، ۱۲۷ شماره‌ی بخش‌های الف/ب/و و ۲۰ ایده‌ی I-01..I-20 بدون جاافتادگی، ۲۲ ردیف ضعف/راه‌حل بخش «ج»، فایل UTF-8 بدون BOM، LF و با newline پایانی. این گیت‌ها فقط وضعیت مستندات را تأیید می‌کنند، نه محصول/CI/تولید را.
- **محدودیت‌های باز:** Docker/WSL، SMTP واقعی/SPF/DKIM/DMARC، بازبینی دستی صفحه‌خوان/Firefox/Safari، Storybook کامل، SBOM، k6/perf-smoke، retention/purge/worker separation در Hangfire، schema محیط واقعی، مهاجرت رسانه قدیمی، cloud/PITR/PSP/Legal/داده مجوزدار/KPI/بودجه.
- **مبنای CI:** آخرین CI سبز روی `c5f12d2` (run `48981884915`)؛ `e2e` روی GitHub اجرا نشده؛ HEAD فعلی تأییدنشده.
