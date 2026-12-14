using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddBuildingBlocksInfrastructure(this IServiceCollection services)
    {
        services.AddSingleton<IClock, SystemClock>();
        services.AddSingleton<IIdGenerator, GuidIdGenerator>();

        // Audit: explicit recorder + ambient context. Web hosts override the context (ADR-019).
        services.AddSingleton<IAuditRecorder, NullAuditRecorder>();
        services.AddSingleton<IAuditContext, NullAuditContext>();

        // 6.2.1 messaging + idempotency + outbox relay
        services.AddSingleton<IInboxStore, InMemoryInboxStore>();
        services.AddSingleton<IIdempotencyStore>(provider => new InMemoryIdempotencyStore(provider.GetRequiredService<IClock>()));
        services.AddSingleton<OutboxProcessorOptions>();
        services.AddScoped<IOutboxDispatcher, OutboxDispatcher>();

        // 6.2.2 i18n
        services.AddSingleton<II18n>(_ => new InMemoryI18n("fa", ["fa", "en", "ar"]));

        return services;
    }
}
