using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Audit;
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
        // P4-3: ASP.NET Core Data Protection key ring. Production must point DataProtection:KeysPath
        // at a persistent directory shared by every API instance (validated by StartupConfigurationGuard).
        services.AddDataProtection().ConfigureIdentityDataProtection(configuration);
        services.AddSingleton<ISecretProtector, DataProtectionSecretProtector>();
        services.AddSingleton<IOneTimeTokenService, OneTimeTokenService>();
        services.AddSingleton<IAuthorizationService, AuthorizationService>();
        services.AddSingleton<IMfaService>(sp => new TotpService(sp.GetRequiredService<ISecretProtector>()));
        services.AddSingleton<IdentityOptions>();

        var emailOptions = services.AddOptions<EmailOptions>();
        if (configuration is not null)
        {
            emailOptions.Bind(configuration.GetSection(EmailOptions.SectionName));
        }

        emailOptions
            .Validate(
                options => !string.IsNullOrWhiteSpace(options.FromAddress) && options.FromAddress.Contains('@'),
                "Email:FromAddress must be a valid address.")
            .Validate(
                options => Uri.TryCreate(options.PublicBaseUrl, UriKind.Absolute, out var uri)
                    && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps),
                "Email:PublicBaseUrl must be an absolute http(s) URL.")
            .Validate(
                options => options.Smtp.Port is > 0 and <= 65535,
                "Email:Smtp:Port must be between 1 and 65535.")
            .Validate(
                options => options.Delivery.BatchSize > 0 && options.Delivery.MaxAttempts > 0,
                "Email:Delivery batch size and max attempts must be positive.")
            .ValidateOnStart();

        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddScoped<IIdentityService, IdentityService>();
        var stepUpOptions = services.AddOptions<StepUpOptions>();
        if (configuration is not null)
        {
            stepUpOptions.Bind(configuration.GetSection(StepUpOptions.SectionName));
        }

        stepUpOptions
            .Validate(
                options => options.MaxAge > TimeSpan.Zero && options.MaxAge <= TimeSpan.FromHours(24),
                "Identity:StepUp:MaxAge must be greater than zero and at most 24 hours.")
            .ValidateOnStart();
        services.AddVeloraIdentityAuth(secureCookies);

        var connection = connectionString
            ?? configuration?.GetConnectionString("Identity")
            ?? configuration?.GetConnectionString("Catalog");

        if (!string.IsNullOrWhiteSpace(connection))
        {
            // Resolved when the context is created — the same lazy pattern as Catalog,
            // Commerce and Inventory — so configuration sources merged after registration
            // (e.g. integration-test overrides in VeloraApiFactory) win over appsettings.
            services.AddDbContext<IdentityDbContext>((provider, options) =>
                options
                    .UseNpgsql(
                        connectionString
                            ?? configuration?.GetConnectionString("Identity")
                            ?? configuration?.GetConnectionString("Catalog")
                            ?? throw new InvalidOperationException("ConnectionStrings:Identity is not configured."),
                        npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "identity"))
                    .AddVeloraAuditInterceptor(provider));

            services.AddScoped<IAuditRecorder, EfAuditRecorder<IdentityDbContext>>();
            services.AddScoped<IAuditQuery, EfAuditQuery<IdentityDbContext>>();
            services.AddScoped<ISessionStore, EfSessionStore>();
            services.AddScoped<IOneTimeTokenStore, EfOneTimeTokenStore>();
            services.AddScoped<IEmailOutbox, EfEmailOutbox>();
            services.AddScoped<IIdentityEmailNotifier, IdentityEmailNotifier>();
            services.AddScoped<EmailOutboxProcessor>();
            services.AddHostedService<EmailOutboxHostedService>();
            services.AddScoped<IAuditSink, EfAuditSink>();
            services.AddScoped<IUserPrivacyService, UserPrivacyService>();
            services.AddHealthChecks()
                .AddDbContextCheck<IdentityDbContext>("identity-db", tags: ["ready", "db"])
                .AddCheck<EmailOutboxHealthCheck>("identity-email", tags: ["ready", "email"]);

            // P4/U1: durable EF `identity.users`.
            services.AddScoped<IUserRepository, EfUserRepository>();
        }
        else
        {
            services.AddSingleton<IUserRepository, InMemoryUserRepository>();
            services.AddSingleton<ISessionStore, InMemorySessionStore>();
            services.AddScoped<IUserPrivacyService, InMemoryUserPrivacyService>();
            services.AddSingleton<IOneTimeTokenStore, InMemoryOneTimeTokenStore>();
            services.AddSingleton<IEmailOutbox, InMemoryEmailOutbox>();
            services.AddScoped<IIdentityEmailNotifier, IdentityEmailNotifier>();
            services.AddSingleton<IAuditRecorder, NullAuditRecorder>();
            services.AddSingleton<IAuditQuery, NullAuditQuery>();
        }

        return services;
    }
}
