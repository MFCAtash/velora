using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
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
        services.AddScoped<QuotationSentOutboxHandler>();
        services.AddScoped<QuotationAcceptedOutboxHandler>();
        services.AddScoped<QuotationRejectedOutboxHandler>();

        services.AddValidatorsFromAssemblyContaining<SetListingPriceValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
