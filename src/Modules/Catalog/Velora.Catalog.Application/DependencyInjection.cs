using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Brands;
using Velora.Catalog.Application.Decision;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCatalogApplication(this IServiceCollection services)
    {
        services.AddScoped<CreateBrandHandler>();
        services.AddScoped<UpdateBrandHandler>();
        services.AddScoped<PublishBrandHandler>();
        services.AddScoped<GetBrandHandler>();
        services.AddScoped<ListBrandsHandler>();

        services.AddScoped<ListVehiclesHandler>();
        services.AddScoped<GetVehicleHandler>();
        services.AddScoped<GetVehicleBySlugHandler>();
        services.AddScoped<ListVehicleModelsHandler>();
        services.AddScoped<ListBrandModelsHandler>();
        services.AddScoped<ListVehicleTrimsHandler>();
        services.AddScoped<ListVehicleSpecificationsHandler>();
        services.AddScoped<ListVehicleFeaturesHandler>();
        services.AddScoped<GetVehiclePublicationChecklistHandler>();
        services.AddScoped<ListVehiclePublicationQueueHandler>();
        services.AddScoped<SubmitVehicleForReviewHandler>();
        services.AddScoped<PublishVehicleHandler>();
        services.AddScoped<RejectVehicleHandler>();
        services.AddScoped<ArchiveVehicleHandler>();
        services.AddScoped<ScheduleVehiclePublishHandler>();
        services.AddScoped<CancelScheduledVehiclePublishHandler>();
        services.AddScoped<UploadVehicleMediaHandler>();
        services.AddScoped<PresignVehicleMediaUploadHandler>();
        services.AddScoped<CompleteVehicleMediaUploadHandler>();
        services.AddScoped<ProcessVehicleMediaHandler>();
        services.AddScoped<ListQuarantinedMediaHandler>();
        services.AddScoped<PreviewVehicleImportHandler>();
        services.AddScoped<ApplyVehicleImportHandler>();
        services.AddScoped<RollbackVehicleImportHandler>();
        services.AddScoped<GetVehicleImportHandler>();
        services.AddScoped<GetVehicleSeoHandler>();
        services.AddScoped<GetCatalogSitemapHandler>();
        services.AddScoped<IPublicListingSitemapSource, NullPublicListingSitemapSource>();
        services.AddScoped<IPublicRouteSitemapSource, NullPublicRouteSitemapSource>();
        services.AddScoped<ListVehicleFacetsHandler>();
        services.AddScoped<ListVehicleSuggestionsHandler>();
        services.AddScoped<ListSimilarVehiclesHandler>();
        services.AddScoped<ListSearchNoResultsHandler>();
        services.AddScoped<RecordEngagementHandler>();
        services.AddScoped<GetEngagementSummaryHandler>();

        services.AddScoped<TcoEstimateHandler>();
        services.AddScoped<CompareSummaryHandler>();
        services.AddScoped<TrimFinderHandler>();
        services.AddScoped<ReverseBudgetHandler>();
        services.AddScoped<GetVehiclePassportHandler>();
        services.AddScoped<GetTrustSignalsHandler>();
        services.AddScoped<IMarketPulseDataSource, NullMarketPulseDataSource>();
        services.AddScoped<GetMarketPulseHandler>();

        services.AddScoped<ListUserCollectionsHandler>();
        services.AddScoped<CreateUserCollectionHandler>();
        services.AddScoped<DeleteUserCollectionHandler>();
        services.AddScoped<AddUserCollectionVehicleHandler>();
        services.AddScoped<RemoveUserCollectionVehicleHandler>();
        services.AddScoped<SetUserCollectionVehicleNoteHandler>();
        services.AddScoped<ListUserSavedSearchesHandler>();
        services.AddScoped<CreateUserSavedSearchHandler>();
        services.AddScoped<DeleteUserSavedSearchHandler>();

        services.AddScoped<ListUserAlertRulesHandler>();
        services.AddScoped<CreateUserAlertRuleHandler>();
        services.AddScoped<DeleteUserAlertRuleHandler>();
        services.AddScoped<SetUserAlertRuleActiveHandler>();
        services.AddScoped<CheckUserAlertsHandler>();
        services.AddScoped<ListUserNotificationsHandler>();
        services.AddScoped<MarkUserNotificationReadHandler>();
        services.AddScoped<MarkAllUserNotificationsReadHandler>();
        services.AddScoped<DeleteUserNotificationHandler>();

        services.AddValidatorsFromAssemblyContaining<CreateBrandValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
