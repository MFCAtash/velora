# ADR-016 — مالکیت Search و Reporting به‌عنوان Read Model

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم داده

## زمینه

جستجو در نسخه‌ی اول داخل Catalog تعریف شده بود و Reporting به دیتابیس ماژول‌های دیگر
Query مستقیم می‌زد. نتیجه: وابستگی پنهان، شکستن مرز دامنه و کندی گزارش‌ها.

## تصمیم

- **Search** ماژول مستقل با Read Model نسخه‌دار (`SearchDocument`) است.
- **Reporting** ماژول مستقل با Read Model رویدادمحور (`ReportFact`) است.
- هر دو فقط از Integration Eventها تغذیه می‌شوند و هرگز به Schema ماژول‌های دیگر
  Query مستقیم نمی‌زنند.
- بازسازی (Rebuild) ایندکس/گزارش با Job و Audit انجام می‌شود.
- قراردادها پشت `ISearchIndexer`، `ISearchService` و `IReportStore` پنهان می‌مانند.

## پیامدها

- Search قابل‌جایگزینی است (PostgreSQL FTS → Meilisearch/OpenSearch) بدون تغییر Application.
- گزارش‌ها با تأخیر کوتاه به‌روز می‌شوند؛ UI باید «تازگی داده» را نشان دهد.
- نیاز به Schema و Migration جدا برای Search و Reporting.
