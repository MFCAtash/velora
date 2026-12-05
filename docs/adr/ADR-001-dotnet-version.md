# ADR-001 — نسخه‌ی .NET، SDK و مدیریت بسته‌ها

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم بک‌اند

## زمینه

نقشه راه نسخه‌ی .NET را «پایان Discovery» تثبیت می‌کند. پروژه باید سال‌ها نگهداری شود، از
Analyzerهای حرفه‌ای استفاده کند و وابستگی‌هایش قابل بازتولید باشد.

## تصمیم

- **.NET 10 (LTS)** با `global.json` پین‌شده روی `10.0.101` و `rollForward: latestFeature`.
- **Central Package Management** با `Directory.Packages.props`؛ نسخه‌ی هیچ بسته‌ای داخل
  `*.csproj` نوشته نمی‌شود.
- **Nullable + ImplicitUsings + TreatWarningsAsErrors** در `Directory.Build.props`.
- **AnalysisLevel = latest-recommended**؛ قواعد پرنویز یا ناسازگار با سبک پروژه در
  `.editorconfig` با دلیل مستند خاموش می‌شوند.
- **NuGet.config** با یک منبع مشخص (`nuget.org`) برای بازتولیدپذیری.
- `dotnet-ef` به‌صورت **local tool** در `dotnet-tools.json` نصب می‌شود.

## پیامدها

- ارتقای Major (به .NET 11) نیازمند ADR جدید است.
- هر بسته‌ی جدید باید در `Directory.Packages.props` ثبت شود؛ بازبینی آسان‌تر و
  «نسخه‌ی شناور» حذف می‌شود.
- `TreatWarningsAsErrors` هزینه‌ی اولیه دارد اما از انباشت هشدار جلوگیری می‌کند.

## گزینه‌های رد‌شده

- .NET 9 (غیر LTS): پایان پشتیبانی کوتاه‌تر.
- نسخه‌ی شناور بسته‌ها: ریسک شکست Build بدون تغییر کد.
