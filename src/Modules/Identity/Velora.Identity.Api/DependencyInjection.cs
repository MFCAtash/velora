using Microsoft.Extensions.DependencyInjection;
using Velora.Identity.Application;
using Velora.Identity.Infrastructure;

namespace Velora.Identity.Api;

public static class DependencyInjection
{
    /// <summary>Registers Phase-2 Identity. Production swaps in-memory repos for EF Core `identity` schema + KMS + HIBP + durable token store.</summary>
    public static IServiceCollection AddIdentityModule(this IServiceCollection services)
    {
        services.AddSingleton<IPasswordHasher, Argon2idPasswordHasher>();
        services.AddSingleton<IPasswordPolicy, PasswordPolicy>();
        services.AddSingleton<IBreachChecker, NoOpBreachChecker>(); // production: HIBP k-anonymity
        services.AddSingleton<ISecretProtector, Base64SecretProtector>(); // production: KMS/DataProtection + key_version
        services.AddSingleton<IOneTimeTokenService, OneTimeTokenService>();
        services.AddSingleton<IAuthorizationService, AuthorizationService>();
        services.AddSingleton<IMfaService>(sp => new TotpService(sp.GetRequiredService<ISecretProtector>()));

        services.AddSingleton<IUserRepository, InMemoryUserRepository>();
        services.AddSingleton<ISessionStore, InMemorySessionStore>();
        services.AddSingleton<IOneTimeTokenStore, InMemoryOneTimeTokenStore>();
        services.AddSingleton<IdentityOptions>();
        services.AddScoped<IIdentityService, IdentityService>();
        return services;
    }
}
