using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;
using Velora.Identity.Infrastructure;

namespace Velora.Identity.Api;

public static class DependencyInjection
{
    /// <summary>
    /// Registers Identity. Password hashing Argon2id; RBAC + object-level; cookie auth + antiforgery + hardening.
    /// When a connection string is present, durable EF `identity` sessions + one-time tokens are used.
    /// (User aggregate persistence to EF is a separate step; users repo defaults to in-memory here.)
    /// </summary>
    public static IServiceCollection AddIdentityModule(
        this IServiceCollection services,
        IConfiguration? configuration = null,
        string? connectionString = null)
    {
        services.AddSingleton<IPasswordHasher, Argon2idPasswordHasher>();
        services.AddSingleton<IPasswordPolicy, PasswordPolicy>();
        services.AddSingleton<IBreachChecker, NoOpBreachChecker>(); // production: HIBP k-anonymity
        services.AddSingleton<ISecretProtector, Base64SecretProtector>(); // production: KMS/DataProtection + key_version
        services.AddSingleton<IOneTimeTokenService, OneTimeTokenService>();
        services.AddSingleton<IAuthorizationService, AuthorizationService>();
        services.AddSingleton<IMfaService>(sp => new TotpService(sp.GetRequiredService<ISecretProtector>()));
        services.AddSingleton<IdentityOptions>();
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddVeloraIdentityAuth();

        var connection = connectionString
            ?? configuration?.GetConnectionString("Identity")
            ?? configuration?.GetConnectionString("Catalog");

        if (!string.IsNullOrWhiteSpace(connection))
        {
            services.AddDbContext<IdentityDbContext>((_, options) =>
                options.UseNpgsql(connection, npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "identity")));

            services.AddScoped<ISessionStore, EfSessionStore>();
            services.AddScoped<IOneTimeTokenStore, EfOneTimeTokenStore>();
            services.AddHealthChecks().AddDbContextCheck<IdentityDbContext>("identity-db", tags: ["ready", "db"]);

            // Users remain in-memory until the User aggregate EF mapping ships (documented P4 step).
            services.AddSingleton<IUserRepository, InMemoryUserRepository>();
        }
        else
        {
            services.AddSingleton<IUserRepository, InMemoryUserRepository>();
            services.AddSingleton<ISessionStore, InMemorySessionStore>();
            services.AddSingleton<IOneTimeTokenStore, InMemoryOneTimeTokenStore>();
        }

        return services;
    }
}
