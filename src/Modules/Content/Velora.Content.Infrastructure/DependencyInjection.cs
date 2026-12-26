using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Content.Application.Articles;

namespace Velora.Content.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddContentApplication(this IServiceCollection services)
    {
        services.AddScoped<CreateArticleHandler>();
        services.AddScoped<UpdateArticleHandler>();
        services.AddScoped<SubmitArticleForReviewHandler>();
        services.AddScoped<PublishArticleHandler>();
        services.AddScoped<RejectArticleHandler>();
        services.AddScoped<ScheduleArticlePublishHandler>();
        services.AddScoped<CancelScheduledArticlePublishHandler>();
        services.AddScoped<ArchiveArticleHandler>();
        services.AddScoped<RestoreArticleRevisionHandler>();
        services.AddScoped<ListPublicArticlesHandler>();
        services.AddScoped<GetPublicArticleHandler>();
        services.AddScoped<GetOfflinePackHandler>();
        services.AddScoped<ListStaffArticlesHandler>();
        services.AddScoped<GetArticleHandler>();
        services.AddScoped<PreviewArticleHandler>();
        services.AddScoped<ListArticleRevisionsHandler>();
        services.AddScoped<GetArticleRevisionHandler>();
        services.AddScoped<GetArticleRevisionDiffHandler>();
        return services;
    }

    public static IServiceCollection AddContentInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        services.AddDbContext<ContentDbContext>((provider, options) =>
            options
                .UseNpgsql(connectionStringFactory(), npgsql =>
                    npgsql.MigrationsHistoryTable("__ef_migrations_history", "content"))
                .AddVeloraAuditInterceptor(provider));

        services.AddScoped<IArticleRepository, ArticleRepository>();
        services.AddScoped<IContentUnitOfWork, ContentUnitOfWork>();
        services.AddScoped<ArticleScheduledPublishOutboxHandler>();
        services.AddScoped<IOutboxHandler>(provider =>
            provider.GetRequiredService<ArticleScheduledPublishOutboxHandler>());

        services.AddHealthChecks().AddDbContextCheck<ContentDbContext>("content-db", tags: ["ready", "db"]);
        return services;
    }
}
