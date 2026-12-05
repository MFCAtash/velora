using System.Security.Cryptography;
using System.Text;
using Konscious.Security.Cryptography;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Argon2id password hashing (OWASP). Self-describing PHC string `$argon2id$v=19$m=...,t=...,p=...$salt$hash`.
/// Timing-safe verify; plaintext never stored/logged. (§34.4.)
/// </summary>
public sealed class Argon2idPasswordHasher : IPasswordHasher
{
    private const int SaltBytes = 16;
    private const int HashBytes = 32;
    private const int MemoryKib = 64 * 1024;
    private const int Iterations = 3;
    private const int Parallelism = 1;

    public string Hash(string password)
    {
        ArgumentException.ThrowIfNullOrEmpty(password);
        var salt = RandomNumberGenerator.GetBytes(SaltBytes);
        var hash = Derive(password, salt, MemoryKib, Iterations, Parallelism, HashBytes);
        return $"$argon2id$v=19$m={MemoryKib},t={Iterations},p={Parallelism}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public bool Verify(string password, string passwordHash)
    {
        if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(passwordHash)) return false;

        var parts = passwordHash.Split('$');
        // ["", "argon2id", "v=19", "m=...,t=...,p=...", salt, hash]
        if (parts.Length != 6 || parts[1] != "argon2id") return false;

        var (memory, iterations, parallelism) = ParseParams(parts[3]);
        byte[] salt, expected;
        try
        {
            salt = Convert.FromBase64String(parts[4]);
            expected = Convert.FromBase64String(parts[5]);
        }
        catch (FormatException)
        {
            return false;
        }

        var actual = Derive(password, salt, memory, iterations, parallelism, expected.Length);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }

    private static byte[] Derive(string password, byte[] salt, int memoryKib, int iterations, int parallelism, int outputLength)
    {
        using var argon2 = new Argon2id(Encoding.UTF8.GetBytes(password))
        {
            Salt = salt,
            MemorySize = memoryKib,
            Iterations = iterations,
            DegreeOfParallelism = parallelism
        };
        return argon2.GetBytes(outputLength);
    }

    private static (int Memory, int Iterations, int Parallelism) ParseParams(string p)
    {
        int memory = MemoryKib, iterations = Iterations, parallelism = Parallelism;
        foreach (var kv in p.Split(','))
        {
            var idx = kv.IndexOf('=', StringComparison.Ordinal);
            if (idx <= 0) continue;
            var key = kv[..idx];
            var value = kv[(idx + 1)..];
            if (!int.TryParse(value, out var n)) continue;
            switch (key)
            {
                case "m": memory = n; break;
                case "t": iterations = n; break;
                case "p": parallelism = n; break;
            }
        }

        return (memory, iterations, parallelism);
    }
}
