# بدهی فنی (§۴۰.۹)

- **۱۰–۲۰٪ ظرفیت Sprint** برای بدهی؛ ثبت (موضوع/تأثیر/مالک/اولویت/موعد); refactor؛ بدون scope creep. → Risk Register + PR.

## ثبت بدهی‌های فرانت‌اند (۲۰۲۶-۱۲-۲۳)

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| `lang`/`dir` سند ایستای `index.html` بدون JavaScript برای مسیرهای `/en` همچنان `fa`/`rtl` است (با JavaScript، `theme-init.js` پیش از رنگ‌آمیزی اصلاح می‌کند) | فقط در حالت بدون JavaScript برای مسیرهای SPA انگلیسی | باز (جزئی) | تیم فرانت‌اند / پایین |
| بیس‌لاین‌های Visual Regression فقط Windows/Chromium هستند و در CI لینوکس اجرا نمی‌شوند | تفاوت رندر پلتفرم‌ها پوشش خودکار ندارد | باز (محدودیت آگاهانه) | تیم فرانت‌اند / پایین |
| استوری‌های Storybook به ۲۰ استوری در ۹ فایل رسید ولی همهٔ صفحات/حالت‌ها پوشش ندارند | مستندسازی/بازبینی کامپوننت ناقص است | باز (کاهش‌یافته) | تیم فرانت‌اند / پایین |
| جاب `e2e` به CI اضافه شده ولی هنوز روی GitHub اجرا نشده است | سبز بودن CI برای HEAD فعلی نامعلوم است | در انتظار اجرا | DevOps / بالا |
| بازبینی دستی صفحه‌خوان/کیبورد و مرورگرهای Firefox/Safari انجام نشده | WCAG فراتر از axe خودکار و سازگاری بین‌مرورگری تأیید نشده | باز | تیم فرانت‌اند / متوسط |

بدهی‌های رفع‌شده در این دورها: حذف `window.prompt` (جایگزین `TextPromptDialog`)، بومی‌سازی
`404`/`ErrorBoundary`/`offline.html`، جایگزینی تاریخ‌های بدون زبان با
`formatDate`/`formatDateTime`، افزودن اسکیپ‌لینک/`main-content` سراسری، دوزبانه‌شدن پوستهٔ
ایستا و `manifest.webmanifest`، تنظیم `lang`/`dir` پیش از هیدریشن برای مسیرهای `/en` در
`theme-init.js` و گسترش Storybook به ۲۰ استوری در ۹ فایل (همراه با بازبینی محلی
`build:ssg`/`ssr:check`/`verify-ssr`).

## ثبت بدهی‌های بک‌اند و اجرای محلی (۲۰۲۶-۱۲-۲۳)

| موضوع | تأثیر | وضعیت | مالک/اولویت |
| --- | --- | --- | --- |
| Terraform هنوز storage مشترک/پایدار (EFS/KMS) برای Data Protection و متغیرهای `DataProtection__KeysPath`/`DataProtection__ApplicationName` را provision/تزریق نمی‌کند | چند instance ECS نمی‌توانند ردیف‌های outbox/MFA یکدیگر را رمزگشایی کنند؛ `StartupConfigurationGuard` در production تا تنظیم این دو fail-fast می‌کند | باز (کد محلی/compose آماده؛ cloud مسدود به apply/زیرساخت) | DevOps / بالا |
| Docker/WSL در این محیط در دسترس نیست؛ Redis/MinIO/Mailpit/Hangfire در compose تعریف/تصور شده‌اند اما API هیچ adapter واقعی برای Redis (سبد in-process)، MinIO (رسانه local) یا Hangfire (outbox خودنوشته روی PostgreSQL) ندارد | runtime این سرویس‌ها با اپ قابل تأیید نیست؛ فقط Mailpit به‌صورت native تأیید شد و Redis/MinIO/Hangfire بدون کد مصرف‌کننده باقی‌اند | باز/مسدود به محیط و تصمیم معماری | تیم بک‌اند / متوسط |
| SMTP واقعی بیرونی، SPF/DKIM/DMARC، مدیریت bounce و رندر دستی Gmail/Outlook/Apple Mail تأیید نشده | فقط تحویل محلی به Mailpit اثبات شده، نه تحویل به mailbox واقعی | باز (خارجی) | تیم بک‌اند / بالا |
| key ring محلی قدیمی در `bin/<Configuration>/net10.0/dp-keys` بوده؛ ردیف‌های pending/MFA قدیمی فقط با کپی همان کلیدها به `artifacts/dev/dp-keys` یا reset داده بازگشایی می‌شوند | جابه‌جایی مسیر کلید بدون مهاجرت، ردیف‌های pending را `email.payload_unreadable` می‌کند | مستندشده/کاهش‌یافته (`dev:up` مسیر پایدار را ست می‌کند) | تیم بک‌اند / پایین |
| جاب‌های CI روی GitHub برای HEAD فعلی (از جمله جاب جدید `e2e`) اجرا نشده‌اند | سبز بودن CI برای HEAD فعلی نامعلوم است | در انتظار اجرا | DevOps / بالا |

بدهی‌های کاهش‌یافته/رفع‌شده در دور بک‌اند (۲۰۲۶-۱۲-۲۳): مسیر و نام key ring داده‌محافظت
قابل‌پیکربندی شد (`DataProtection:KeysPath`/`DataProtection:ApplicationName`) و guard تولیدی
آن‌ها را الزامی می‌کند؛ `compose.yaml` volume پایدار `dpkeys` را mount می‌کند؛ `dev:up` مسیر
`artifacts/dev/dp-keys` را ست می‌کند؛ Mailpit پرتابل با SHA-256 تأییدشده و اسکریپت‌های
setup/start/stop/status اضافه شد و تحویل واقعی outbox→SMTP و بازیابی key ring پس از restart
API محلی تأیید شد.
