using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Application.Sales.OutboxHandlers;

namespace Velora.Commerce.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCommerceApplication(this IServiceCollection services)
    {
        services.AddScoped<ListListingsHandler>();
        services.AddScoped<GetListingHandler>();
        services.AddScoped<GetListingByReferenceHandler>();
        services.AddScoped<IVehicleInfoLookup, NullVehicleInfoLookup>();
        services.AddScoped<SetListingPriceHandler>();
        services.AddScoped<ApproveListingHandler>();
        services.AddScoped<PublishListingHandler>();
        services.AddScoped<ListPriceBookHandler>();

        services.AddScoped<PurchaseRequestCreatedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<PurchaseRequestCreatedOutboxHandler>());
        services.AddScoped<QuotationSentOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<QuotationSentOutboxHandler>());
        services.AddScoped<QuotationAcceptedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<QuotationAcceptedOutboxHandler>());
        services.AddScoped<QuotationRejectedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<QuotationRejectedOutboxHandler>());
        services.AddScoped<FinanceConfirmedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<FinanceConfirmedOutboxHandler>());
        services.AddScoped<VehicleReservationCreatedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationCreatedOutboxHandler>());
        services.AddScoped<VehicleReservationFailedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationFailedOutboxHandler>());
        services.AddScoped<VehicleReservationExpiredOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationExpiredOutboxHandler>());

        services.AddValidatorsFromAssemblyContaining<SetListingPriceValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
