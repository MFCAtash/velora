using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Velora.Inventory.Infrastructure;

public static class InventoryStartupExtensions
{
    /// <summary>Development/demo only; production runs migrations as a separate deploy step.</summary>
    public static async Task InitializeInventoryAsync(
        this IServiceProvider services,
        bool applyMigrations,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }
    }
}
