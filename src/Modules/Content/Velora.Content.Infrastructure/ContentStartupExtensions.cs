using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Infrastructure;

public static class ContentStartupExtensions
{
    /// <summary>
    /// Applies pending Content migrations and seeds original VELORA editorial guides (no third-party
    /// copyrighted content). Intended for local development and demo environments only; production
    /// migrations run as a separate deployment step.
    /// </summary>
    public static async Task InitializeContentAsync(
        this IServiceProvider services,
        bool applyMigrations,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ContentDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }

        await ContentSeeder.SeedAsync(dbContext, clock, cancellationToken);
    }
}

/// <summary>
/// Seeds a small set of original, licence-clean guides in both locales. Existing content is never
/// overwritten. Seeded rows are published so local/public reading pages have real content once the
/// <c>content.articles</c> flag is enabled via the admin feature-flag API.
/// </summary>
public static class ContentSeeder
{
    public static async Task SeedAsync(
        ContentDbContext dbContext,
        IClock clock,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Articles.AnyAsync(cancellationToken).ConfigureAwait(false))
        {
            return;
        }

        var articles = new[]
        {
            CreateGuide(
                clock,
                "trim-comparison-guide",
                ("fa", "راهنمای مقایسه تریم‌های خودرو",
                    "چطور تفاوت تریم‌ها را بر اساس نیاز واقعی بسنجیم و از مقایسه‌ی حدسی پرهیز کنیم.",
                    [
                        new ArticleBlock("paragraph", "پیش از مقایسه‌ی تریم‌ها، فهرست نیازهای خود را بنویسید: کاربری روزانه، تعداد سرنشین، بودجه‌ی نگهداری و اولویت‌های ایمنی. سپس فقط تفاوت‌های همان تریم‌ها را کنار هم بگذارید."),
                        new ArticleBlock("heading", "سه گام مقایسه‌ی منصفانه", Level: 2),
                        new ArticleBlock("steps", Items: ["نیازها را به دو دسته‌ی «باید» و «خوب است» تقسیم کنید.", "برای هر تفاوت، منبع اطلاعات را ثبت کنید.", "گزینه‌های غیرضروری را حذف کنید تا تصمیم ساده‌تر شود."]),
                        new ArticleBlock("callout", "هر عددی که در مقایسه می‌آورید باید منبع و تاریخ داشته باشد؛ اگر داده‌ای موجود نیست، آن را صریح «نامشخص» بنویسید.", Label: "اصل داده‌محوری"),
                    ]),
                ("en", "A practical guide to comparing trim levels",
                    "How to evaluate trim differences against real needs instead of guessing.",
                    [
                        new ArticleBlock("paragraph", "Before comparing trims, write down your actual requirements: daily use, passenger count, ownership budget and safety priorities. Then place only the differences between those trims side by side."),
                        new ArticleBlock("heading", "Three steps for a fair comparison", Level: 2),
                        new ArticleBlock("steps", Items: ["Split requirements into must-have and nice-to-have.", "Record a source for every difference you rely on.", "Remove irrelevant options so the decision stays simple."]),
                        new ArticleBlock("callout", "Every figure in a comparison needs a source and a date. If data is missing, label it clearly as unknown.", Label: "Data honesty principle"),
                    ])),
            CreateGuide(
                clock,
                "ownership-cost-basics",
                ("fa", "هزینه‌ی مالکیت پنج‌ساله: چه چیزهایی را حساب کنیم؟",
                    "فهرست شفاف اجزای هزینه‌ی مالکیت و نکته‌های ثبت فرض‌ها.",
                    [
                        new ArticleBlock("paragraph", "هزینه‌ی مالکیت فقط قیمت اولیه نیست. برای مقایسه‌ی درست، اجزای تکرارشدنی و یک‌بارمصرف را جدا کنید و برای هر کدام فرض و بازه‌ی زمانی مشخص بنویسید."),
                        new ArticleBlock("heading", "اجزای اصلی", Level: 2),
                        new ArticleBlock("list", Items: ["استهلاک و افت ارزش", "سوخت یا انرژی", "بیمه و عوارض", "سرویس دوره‌ای و تعمیرات"]),
                        new ArticleBlock("paragraph", "فرض‌های خود را قابل ویرایش نگه دارید. نتیجه‌ی محاسبه باید همراه با تاریخ، منابع و موارد نامشخص نمایش داده شود تا کاربر بتواند آن را بازبینی کند."),
                    ]),
                ("en", "Five-year ownership cost: what to include",
                    "A transparent checklist of ownership-cost components and how to record assumptions.",
                    [
                        new ArticleBlock("paragraph", "Ownership cost is more than the initial price. For a fair comparison, separate recurring and one-off components, and state an assumption and time window for each."),
                        new ArticleBlock("heading", "Main components", Level: 2),
                        new ArticleBlock("list", Items: ["Depreciation", "Fuel or energy", "Insurance and fees", "Routine service and repairs"]),
                        new ArticleBlock("paragraph", "Keep assumptions editable. Every calculated result should be shown with its date, sources and missing data so people can review it."),
                    ])),
            CreateGuide(
                clock,
                "vehicle-document-checklist",
                ("fa", "چک‌لیست مدارک و شواهد خودرو",
                    "چه شواهدی را پیش از تصمیم‌گیری بررسی کنیم و چگونه اعتبار آن‌ها را بسنجیم.",
                    [
                        new ArticleBlock("paragraph", "شواهد قابل بررسی به شما کمک می‌کند ادعاهای یک خودرو را با واقعیت بسنجید. برای هر سند، نوع، تاریخ و مرجع صدور را ثبت کنید."),
                        new ArticleBlock("heading", "موارد ضروری", Level: 2),
                        new ArticleBlock("list", Items: ["سند مالکیت و تاریخچه‌ی تردد", "گزارش بازرسی فنی با تاریخ", "سابقه‌ی تصادف و تعمیرات", "وضعیت بیمه و معاینه‌ی فنی"]),
                        new ArticleBlock("quote", "شواهد بدون تاریخ و منبع، فقط ادعاست."),
                    ]),
                ("en", "Vehicle document and evidence checklist",
                    "Which evidence to review before deciding, and how to judge its reliability.",
                    [
                        new ArticleBlock("paragraph", "Verifiable evidence helps you test a vehicle's claims against reality. For each document, record its type, date and issuing party."),
                        new ArticleBlock("heading", "Essential items", Level: 2),
                        new ArticleBlock("list", Items: ["Ownership document and usage history", "Dated technical inspection report", "Accident and repair history", "Insurance and inspection status"]),
                        new ArticleBlock("quote", "Evidence without a date and a source is only a claim."),
                    ])),
        };

        dbContext.Articles.AddRange(articles);
        await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
    }

    private static Article CreateGuide(
        IClock clock,
        string slug,
        (string Locale, string Title, string Summary, ArticleBlock[] Blocks) fa,
        (string Locale, string Title, string Summary, ArticleBlock[] Blocks) en)
    {
        var translations = new List<ArticleTranslationInput>
        {
            new(fa.Locale, slug, fa.Title, fa.Summary, fa.Blocks),
            new(en.Locale, slug, en.Title, en.Summary, en.Blocks),
        };

        var created = Article.Create(translations, "system", clock);
        if (created.IsFailure)
        {
            throw new InvalidOperationException($"Seed article '{slug}' could not be created: {created.Error.Message}");
        }

        var article = created.Value;
        var submitted = article.SubmitForReview("system", article.Version, clock);
        if (submitted.IsFailure)
        {
            throw new InvalidOperationException($"Seed article '{slug}' could not be submitted: {submitted.Error.Message}");
        }

        var published = article.Publish("system", article.Version, clock);
        if (published.IsFailure)
        {
            throw new InvalidOperationException($"Seed article '{slug}' could not be published: {published.Error.Message}");
        }

        return article;
    }
}
