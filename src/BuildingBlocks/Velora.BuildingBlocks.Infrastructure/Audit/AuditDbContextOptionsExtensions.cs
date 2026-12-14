using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Registers the change-audit interceptor on a module DbContext so create/update/delete of
/// <c>IAuditable</c> aggregates are appended in the same transaction (ADR-019).
/// </summary>
public static class AuditDbContextOptionsExtensions
{
    public static DbContextOptionsBuilder AddVeloraAuditInterceptor(
        this DbContextOptionsBuilder options,
        IServiceProvider services)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(services);

        options.AddInterceptors(new AuditChangeInterceptor(
            services.GetService<IClock>() ?? new SystemClock(),
            services.GetService<IAuditContext>()));

        return options;
    }
}
