using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// RFC 6238 TOTP (SHA256, 30s, 6 digits) MFA. Base32 secret; ±1 step window; timing-safe compare.
/// Secrets are encrypted at rest via <see cref="ISecretProtector"/>; never logged.
/// </summary>
public sealed class TotpService(ISecretProtector protector) : IMfaService
{
    private const int StepSeconds = 30;
    private const int Digits = 6;
    private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    public (string Base32Secret, string OtpAuthUrl) CreateTotpSecret(string accountName)
    {
        var secretBytes = RandomNumberGenerator.GetBytes(20);
        var base32 = Base32Encode(secretBytes);
        var issuer = "VELORA";
        var label = Uri.EscapeDataString($"{issuer}:{accountName}");
        var url = $"otpauth://totp/{label}?secret={base32}&issuer={Uri.EscapeDataString(issuer)}&algorithm=SHA256&digits={Digits}&period={StepSeconds}";
        return (base32, url);
    }

    public bool VerifyTotp(string base32Secret, string code, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length != Digits || !code.All(char.IsDigit)) return false;

        var secret = Base32Decode(base32Secret);
        var counter = now.ToUnixTimeSeconds() / StepSeconds;

        // ±1 step tolerance
        for (long offset = -1; offset <= 1; offset++)
        {
            var expected = ComputeTotp(secret, counter + offset);
            if (CryptographicOperations.FixedTimeEquals(
                    Encoding.ASCII.GetBytes(expected), Encoding.ASCII.GetBytes(code)))
            {
                return true;
            }
        }

        return false;
    }

    public (IReadOnlyList<string> PlaintextOnce, IReadOnlyList<string> Hashes) GenerateRecoveryCodes(int count = 10)
    {
        var plaintext = new List<string>(count);
        var hashes = new List<string>(count);
        for (var i = 0; i < count; i++)
        {
            var code = Convert.ToHexString(RandomNumberGenerator.GetBytes(8)); // 16 hex chars
            plaintext.Add(code);
            hashes.Add(HashRecoveryCode(code));
        }

        return (plaintext, hashes);
    }

    /// <summary>Encrypt a TOTP secret for at-rest storage.</summary>
    public string ProtectSecret(string base32Secret) => protector.Protect(base32Secret);

    private static string HashRecoveryCode(string code)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code)));

    private static string ComputeTotp(byte[] secret, long counter)
    {
        var counterBytes = new byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counterBytes, counter);
        var hash = HMACSHA256.HashData(secret, counterBytes);
        var offset = hash[^1] & 0x0F;
        var binary = BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(offset, 4)) & 0x7FFFFFFF;
        var otp = binary % (int)Math.Pow(10, Digits);
        return otp.ToString("D" + Digits, System.Globalization.CultureInfo.InvariantCulture);
    }

    private static string Base32Encode(byte[] data)
    {
        var sb = new StringBuilder();
        int bits = 0, value = 0;
        foreach (var b in data)
        {
            value = (value << 8) | b;
            bits += 8;
            while (bits >= 5)
            {
                sb.Append(Base32Alphabet[(value >> (bits - 5)) & 31]);
                bits -= 5;
            }
        }

        if (bits > 0) sb.Append(Base32Alphabet[(value << (5 - bits)) & 31]);
        return sb.ToString();
    }

    private static byte[] Base32Decode(string input)
    {
        input = input.Trim().TrimEnd('=').ToUpperInvariant();
        var output = new List<byte>();
        int bits = 0, value = 0;
        foreach (var c in input)
        {
            var idx = Base32Alphabet.IndexOf(c);
            if (idx < 0) continue;
            value = (value << 5) | idx;
            bits += 5;
            if (bits >= 8)
            {
                output.Add((byte)((value >> (bits - 8)) & 0xFF));
                bits -= 8;
            }
        }

        return output.ToArray();
    }
}
