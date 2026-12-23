using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Identity;

public sealed class IdentityDataProtectionTests
{
    private static IConfiguration Build(params (string Key, string? Value)[] values)
        => new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    private static ServiceProvider BuildProvider(IConfiguration configuration)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDataProtection().ConfigureIdentityDataProtection(configuration);
        return services.BuildServiceProvider();
    }

    [Fact]
    public void Defaults_keep_framework_application_name_and_use_the_app_base_key_directory()
    {
        var configuration = Build();

        Assert.Null(IdentityDataProtection.ResolveApplicationName(configuration));
        Assert.Equal(
            Path.Combine(AppContext.BaseDirectory, "dp-keys"),
            IdentityDataProtection.ResolveKeysPath(configuration));
    }

    [Fact]
    public void Configured_key_path_is_resolved_relative_to_the_process_working_directory()
    {
        var relativePath = Path.Combine("artifacts", "dev", "dp-keys");
        var configuration = Build(
            ("DataProtection:KeysPath", $"  {relativePath}  "),
            ("DataProtection:ApplicationName", "  Velora-Test  "));

        Assert.Equal("Velora-Test", IdentityDataProtection.ResolveApplicationName(configuration));
        Assert.Equal(Path.GetFullPath(relativePath), IdentityDataProtection.ResolveKeysPath(configuration));
    }

    [Fact]
    public void Persisted_key_ring_is_decryptable_by_a_second_provider_at_the_same_path()
    {
        var directory = Path.Combine(Path.GetTempPath(), "velora-dp-tests", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(directory);
        var configuration = Build(
            ("DataProtection:KeysPath", directory),
            ("DataProtection:ApplicationName", "Velora-KeyRing-Test"));

        try
        {
            using var first = BuildProvider(configuration);
            var firstProtector = new DataProtectionSecretProtector(
                first.GetRequiredService<IDataProtectionProvider>());
            var protectedValue = firstProtector.Protect("verification-token");

            Assert.NotEqual("verification-token", protectedValue);

            using var second = BuildProvider(configuration);
            var secondProtector = new DataProtectionSecretProtector(
                second.GetRequiredService<IDataProtectionProvider>());

            Assert.Equal("verification-token", secondProtector.Unprotect(protectedValue));
            Assert.NotEmpty(Directory.GetFiles(directory, "key-*.xml"));
        }
        finally
        {
            try
            {
                Directory.Delete(directory, recursive: true);
            }
            catch (IOException)
            {
                // A background key-ring watcher may briefly retain a handle; temp debris is harmless.
            }
        }
    }

    [Fact]
    public void A_different_application_name_cannot_unprotect_payloads_from_the_same_key_ring()
    {
        var directory = Path.Combine(Path.GetTempPath(), "velora-dp-tests", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(directory);
        var configurationA = Build(
            ("DataProtection:KeysPath", directory),
            ("DataProtection:ApplicationName", "Velora-App-A"));
        var configurationB = Build(
            ("DataProtection:KeysPath", directory),
            ("DataProtection:ApplicationName", "Velora-App-B"));

        try
        {
            using var first = BuildProvider(configurationA);
            var protectedValue = new DataProtectionSecretProtector(
                first.GetRequiredService<IDataProtectionProvider>()).Protect("mfa-secret");

            using var second = BuildProvider(configurationB);
            var secondProtector = new DataProtectionSecretProtector(
                second.GetRequiredService<IDataProtectionProvider>());

            Assert.Throws<CryptographicException>(() => secondProtector.Unprotect(protectedValue));
        }
        finally
        {
            try
            {
                Directory.Delete(directory, recursive: true);
            }
            catch (IOException)
            {
                // A background key-ring watcher may briefly retain a handle; temp debris is harmless.
            }
        }
    }
}
