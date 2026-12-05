# ADR-002 — Dispatcher داخلی به‌جای MediatR

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم بک‌اند

## زمینه

الگوی CQRS در نقشه راه الزامی است. MediatR از نسخه‌ی ۱۲ تجاری شده و برای پروژه‌ای با
چند سال نگهداری، هزینه‌ی مجوز و ریسک تغییر شرایط دارد. همچنین بخش بزرگی از قابلیت‌های
MediatR (Pipeline Behavior، Notification) در این پروژه به‌صورت کنترل‌شده و کوچک لازم است.

## تصمیم

- قراردادهای `ICommand<TResponse>`، `IQuery<TResponse>`، `ICommandHandler<,>` و
  `IQueryHandler<,>` در `Velora.BuildingBlocks.Application` تعریف می‌شوند.
- تزریق مستقیم Handler در Endpoint (بدون Reflection و بدون Service Locator).
- اگر در آینده Pipeline سراسری لازم شد، یک `IDispatcher` نازک روی `IServiceProvider`
  با کش Delegates اضافه می‌شود؛ **بدون** وابستگی به بسته‌ی تجاری.
- اعتبارسنجی با FluentValidation در Endpoint Filter انجام می‌شود، نه Behavior جادویی.

## پیامدها

- وابستگی تجاری صفر، Startup سریع‌تر، Stack Trace شفاف.
- Endpointها باید Handler را صریح تزریق کنند (کد کمی طولانی‌تر، اما قابل‌ردیابی).
- اگر تعداد Handlerها از ~۱۵۰ گذشت، افزودن Dispatcher بررسی می‌شود.

## گزینه‌های رد‌شده

- MediatR 12+ (مجوز تجاری).
- Wolverine/MassTransit به‌عنوان Bus کامل در فاز ۰: پیچیدگی عملیاتی زودهنگام.
