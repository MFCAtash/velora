using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Velora.Identity.Infrastructure;

public static class IdentityStartupExtensions
{
    /// <summary>Development/demo only; production runs `identity` migrations as a separate deploy step.</summary>
    public static async Task InitializeIdentityAsync(
        this IServiceProvider services,
        bool applyMigrations,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetService<IdentityDbContext>();

        if (applyMigrations && dbContext is not null)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }
    }
}
