using Microsoft.AspNetCore.DataProtection;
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
        string? connectionString = null,
        bool secureCookies = true)
    {
        services.AddSingleton<IPasswordHasher, Argon2idPasswordHasher>();
        services.AddSingleton<IPasswordPolicy, PasswordPolicy>();
        services.AddHttpClient("hibp");
        services.AddSingleton<IBreachChecker, HibpBreachChecker>(); // P4-4 HIBP k-anonymity; offline no-op
        // P4-3: ASP.NET Core Data Protection key ring; production persist shared store + KMS + key_version + rotation.
        services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(AppContext.BaseDirectory, "dp-keys")));
        services.AddSingleton<ISecretProtector, DataProtectionSecretProtector>();
        services.AddSingleton<IOneTimeTokenService, OneTimeTokenService>();
        services.AddSingleton<IAuthorizationService, AuthorizationService>();
        services.AddSingleton<IMfaService>(sp => new TotpService(sp.GetRequiredService<ISecretProtector>()));
        services.AddSingleton<IdentityOptions>();
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddVeloraIdentityAuth(secureCookies);

        var connection = connectionString
            ?? configuration?.GetConnectionString("Identity")
            ?? configuration?.GetConnectionString("Catalog");

        if (!string.IsNullOrWhiteSpace(connection))
        {
            services.AddDbContext<IdentityDbContext>((_, options) =>
                options.UseNpgsql(connection, npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "identity")));

            services.AddScoped<ISessionStore, EfSessionStore>();
            services.AddScoped<IOneTimeTokenStore, EfOneTimeTokenStore>();
            services.AddScoped<IAuditSink, EfAuditSink>();
            services.AddScoped<IUserPrivacyService, UserPrivacyService>();
            services.AddHealthChecks().AddDbContextCheck<IdentityDbContext>("identity-db", tags: ["ready", "db"]);

            // P4/U1: durable EF `identity.users`.
            services.AddScoped<IUserRepository, EfUserRepository>();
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
