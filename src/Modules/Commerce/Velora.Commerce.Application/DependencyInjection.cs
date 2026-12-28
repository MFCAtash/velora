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
        services.AddScoped<ApproveListingPriceHandler>();
        services.AddScoped<RejectListingPriceHandler>();
        services.AddScoped<ApproveListingHandler>();
        services.AddScoped<PublishListingHandler>();
        services.AddScoped<ListPriceBookHandler>();

        // Order saga: finance confirmation starts the order, inventory events advance it.
        services.AddScoped<FinanceConfirmedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<FinanceConfirmedOutboxHandler>());
        services.AddScoped<VehicleReservationCreatedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationCreatedOutboxHandler>());
        services.AddScoped<VehicleReservationFailedOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationFailedOutboxHandler>());
        services.AddScoped<VehicleReservationExpiredOutboxHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<VehicleReservationExpiredOutboxHandler>());

        // sales.purchase_request.created and sales.quotation.sent/accepted/rejected deliberately
        // have no in-process consumer: SalesService already records their in-module effects
        // (CrmActivity) inside the producing transaction, and the events exist for future external
        // consumers (email, CRM webhook). The dispatcher logs and acknowledges unhandled types;
        // see docs/operations/runbooks/outbox-relay.md ("Events without an in-process consumer").

        services.AddValidatorsFromAssemblyContaining<SetListingPriceValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
