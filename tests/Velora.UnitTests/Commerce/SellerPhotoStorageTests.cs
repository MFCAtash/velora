using Microsoft.Extensions.Configuration;
using Velora.Commerce.Domain.SellerSubmissions;
using Velora.Commerce.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Commerce;

/// <summary>
/// I-20 private seller-photo storage seam: local default, explicit S3-compatible selection,
/// fail-closed validation and the private object-store adapter semantics (key prefix,
/// private cache headers, generated filename allowlist and not-found handling).
/// </summary>
public sealed class SellerPhotoStorageTests
{
    [Fact]
    public void Provider_defaults_to_local_and_accepts_explicit_s3_case_insensitively()
    {
        var empty = Configuration();
        Assert.Equal(SellerPhotoStorageProvider.Local, SellerPhotoStorage.ResolveProvider(empty));
        Assert.False(SellerPhotoStorage.UsesS3(empty));

        var local = Configuration(("Storage:SellerPhotosProvider", "local"));
        Assert.Equal(SellerPhotoStorageProvider.Local, SellerPhotoStorage.ResolveProvider(local));

        var s3 = Configuration(("Storage:SellerPhotosProvider", " S3 "));
        Assert.Equal(SellerPhotoStorageProvider.S3, SellerPhotoStorage.ResolveProvider(s3));
        Assert.True(SellerPhotoStorage.UsesS3(s3));

        var unknown = Configuration(("Storage:SellerPhotosProvider", "Azure"));
        var error = Assert.Throws<InvalidOperationException>(() => SellerPhotoStorage.ResolveProvider(unknown));
        Assert.Contains("Storage:SellerPhotosProvider", error.Message);
    }

    [Fact]
    public void S3_options_validate_bucket_region_endpoint_and_prefix_fail_closed()
    {
        var valid = SellerPhotoS3Options.FromConfiguration(Configuration(
            ("Storage:SellerPhotosS3:Bucket", "velora-private-photos"),
            ("Storage:SellerPhotosS3:Region", "eu-central-1"),
            ("Storage:SellerPhotosS3:ServiceUrl", "http://127.0.0.1:9000"),
            ("Storage:SellerPhotosS3:ForcePathStyle", "true"),
            ("Storage:SellerPhotosS3:Prefix", "/seller-submissions/")));
        Assert.Empty(valid.Validate());
        Assert.Equal("seller-submissions", valid.Prefix);
        Assert.True(valid.ForcePathStyle);

        var invalid = SellerPhotoS3Options.FromConfiguration(Configuration(
            ("Storage:SellerPhotosS3:Bucket", "Bad_Bucket"),
            ("Storage:SellerPhotosS3:Region", "EU"),
            ("Storage:SellerPhotosS3:ServiceUrl", "ftp://example.invalid?x=1"),
            ("Storage:SellerPhotosS3:Prefix", "../escape")));
        var problems = invalid.Validate();
        Assert.Equal(4, problems.Count);
        Assert.Contains(problems, problem => problem.Contains("Bucket"));
        Assert.Contains(problems, problem => problem.Contains("Region"));
        Assert.Contains(problems, problem => problem.Contains("ServiceUrl"));
        Assert.Contains(problems, problem => problem.Contains("Prefix"));
        Assert.Throws<InvalidOperationException>(() => invalid.EnsureValid());
    }

    [Fact]
    public async Task S3_store_writes_private_prefixed_objects_and_ignores_unsafe_file_names()
    {
        var client = new FakeObjectClient();
        var options = ValidOptions(prefix: "seller-submissions");
        var store = new S3SellerPhotoStore(client, options);

        var file = await store.SaveAsync([1, 2, 3]);

        Assert.Matches("^[a-f0-9]{32}\\.webp$", file);
        var put = Assert.Single(client.Puts);
        Assert.Equal($"seller-submissions/{file}", put.Key);
        Assert.Equal("image/webp", put.ContentType);
        Assert.Equal("private, no-store", put.CacheControl);
        Assert.Equal([1, 2, 3], put.Bytes);
        Assert.Equal([1, 2, 3], await store.ReadAsync(file));
        Assert.Equal($"seller-submissions/{file}", Assert.Single(client.Gets));

        // Traversal or foreign names are rejected before any object-store call.
        client.Gets.Clear();
        Assert.Null(await store.ReadAsync("../secret.webp"));
        Assert.Null(await store.ReadAsync("not-a-generated-file.webp"));
        await store.DeleteAsync("../secret.webp");
        Assert.Empty(client.Gets);
        Assert.Empty(client.Deletes);

        await store.DeleteAsync(file);
        Assert.Equal($"seller-submissions/{file}", Assert.Single(client.Deletes));

        // The store refuses to handle unsafe names even if asked directly.
        Assert.Throws<ArgumentException>(() => store.BuildKey("../escape.webp"));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            new S3SellerPhotoStore(client, ValidOptions(bucket: "Missing_Bucket")).SaveAsync([1]));
    }

    [Fact]
    public async Task S3_store_read_returns_null_for_missing_objects_and_rejects_empty_content()
    {
        var client = new FakeObjectClient();
        var store = new S3SellerPhotoStore(client, ValidOptions());

        Assert.Null(await store.ReadAsync($"{Guid.NewGuid():N}.webp"));
        await Assert.ThrowsAsync<ArgumentException>(() => store.SaveAsync([]));
    }

    [Fact]
    public void Seller_notification_is_owner_scoped_reason_only_and_marks_read_once()
    {
        var clock = new FakeClock();
        var submission = CreateRejected(clock);
        var notification = SellerNotification.ForReview(submission, clock.UtcNow);

        Assert.Equal(submission.OwnerUserId, notification.OwnerUserId);
        Assert.Equal(submission.Id, notification.SubmissionId);
        Assert.Equal(submission.Reference, notification.Reference);
        Assert.Equal("Rejected", notification.Decision);
        Assert.Equal("Photos are blurry.", notification.Reason);
        Assert.Equal(SellerNotification.ReviewedEventType, notification.EventType);
        Assert.False(notification.IsRead);
        Assert.DoesNotContain("WBA12345678901234", notification.Body, StringComparison.OrdinalIgnoreCase);

        var readAt = clock.UtcNow.AddMinutes(5);
        notification.MarkRead(readAt);
        notification.MarkRead(readAt.AddMinutes(5));
        Assert.True(notification.IsRead);
        Assert.Equal(readAt, notification.ReadAt);

        var submitted = SellerSubmission.Create(
            Guid.Parse("11111111-1111-1111-1111-111111111111"),
            new SellerSubmissionInput(
                "BMW", "M5", null, 2024, null, null, null, null, null, null, null, null, null, "USD"),
            [
                new SellerSubmissionPhotoInput("a.webp", "a.webp", "image/webp", 1, 1, 1, "front", 0),
                new SellerSubmissionPhotoInput("b.webp", "b.webp", "image/webp", 1, 1, 1, "rear", 1),
                new SellerSubmissionPhotoInput("c.webp", "c.webp", "image/webp", 1, 1, 1, "side", 2),
            ],
            clock).Value;
        Assert.Throws<InvalidOperationException>(() => SellerNotification.ForReview(submitted, clock.UtcNow));
    }

    private static SellerSubmission CreateRejected(FakeClock clock)
    {
        var submission = SellerSubmission.Create(
            Guid.Parse("11111111-1111-1111-1111-111111111111"),
            new SellerSubmissionInput(
                "BMW", "M5", null, 2024, 1000, "WBA12345678901234", null, null, null, null, null, null, null, "USD"),
            [
                new SellerSubmissionPhotoInput("a.webp", "a.webp", "image/webp", 1, 1, 1, "front", 0),
                new SellerSubmissionPhotoInput("b.webp", "b.webp", "image/webp", 1, 1, 1, "rear", 1),
                new SellerSubmissionPhotoInput("c.webp", "c.webp", "image/webp", 1, 1, 1, "side", 2),
            ],
            clock).Value;
        Assert.True(submission.Reject("reviewer@example.com", "Photos are blurry.", clock).IsSuccess);
        return submission;
    }

    private static SellerPhotoS3Options ValidOptions(string bucket = "velora-private-photos", string prefix = "") =>
        new()
        {
            Bucket = bucket,
            Region = "eu-central-1",
            Prefix = prefix,
        };

    private static IConfiguration Configuration(params (string Key, string Value)[] values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(pair => new KeyValuePair<string, string?>(pair.Key, pair.Value)))
            .Build();

    private sealed class FakeObjectClient : ISellerPhotoObjectClient
    {
        public List<(string Key, byte[] Bytes, string ContentType, string CacheControl)> Puts { get; } = [];

        public List<string> Gets { get; } = [];

        public List<string> Deletes { get; } = [];

        private readonly Dictionary<string, byte[]> _objects = new(StringComparer.Ordinal);

        public Task PutAsync(
            string key,
            byte[] bytes,
            string contentType,
            string cacheControl,
            CancellationToken cancellationToken = default)
        {
            Puts.Add((key, bytes, contentType, cacheControl));
            _objects[key] = bytes;
            return Task.CompletedTask;
        }

        public Task<byte[]?> GetAsync(string key, CancellationToken cancellationToken = default)
        {
            Gets.Add(key);
            return Task.FromResult(_objects.TryGetValue(key, out var bytes) ? bytes : null);
        }

        public Task DeleteAsync(string key, CancellationToken cancellationToken = default)
        {
            Deletes.Add(key);
            _objects.Remove(key);
            return Task.CompletedTask;
        }
    }
}
