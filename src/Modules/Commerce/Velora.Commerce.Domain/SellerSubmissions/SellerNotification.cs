namespace Velora.Commerce.Domain.SellerSubmissions;

/// <summary>
/// Owner-scoped in-app notification created atomically when staff decide on a seller
/// submission (I-20). It is Commerce-owned so the module never references Catalog's alerts
/// inbox; the UI merges both inboxes client-side. The row carries no VIN, contact or photo
/// data: only the public submission reference, the decision and the staff reason.
/// </summary>
public sealed class SellerNotification
{
    public const string ReviewedEventType = "SellerSubmissionReviewed";

    private SellerNotification()
    {
    }

    public Guid Id { get; private set; }

    public Guid OwnerUserId { get; private set; }

    public Guid SubmissionId { get; private set; }

    public string Reference { get; private set; } = string.Empty;

    public string Decision { get; private set; } = string.Empty;

    public string? Reason { get; private set; }

    public string EventType { get; private set; } = ReviewedEventType;

    public string Title { get; private set; } = string.Empty;

    public string Body { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public bool IsRead { get; private set; }

    public DateTimeOffset? ReadAt { get; private set; }

    /// <summary>
    /// Creates the notification for a decided submission. Only final/change-request decisions
    /// (Approved, Rejected, ChangesRequested) are accepted; the caller persists it in the same
    /// transaction as the review change.
    /// </summary>
    public static SellerNotification ForReview(SellerSubmission submission, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(submission);

        if (submission.Status is not (SellerSubmissionStatus.Approved
            or SellerSubmissionStatus.Rejected
            or SellerSubmissionStatus.ChangesRequested))
        {
            throw new InvalidOperationException(
                "Seller notifications are only created for decided seller submissions.");
        }

        var decision = submission.Status.ToString();
        var reason = submission.ReviewReason;
        var body = reason ?? $"Your seller submission {submission.Reference} was {decision}.";

        return new SellerNotification
        {
            Id = Guid.CreateVersion7(),
            OwnerUserId = submission.OwnerUserId,
            SubmissionId = submission.Id,
            Reference = submission.Reference,
            Decision = decision,
            Reason = reason,
            EventType = ReviewedEventType,
            Title = $"{submission.Reference}: {decision}",
            Body = body.Length > 500 ? body[..500] : body,
            CreatedAt = now,
            IsRead = false,
            ReadAt = null,
        };
    }

    public void MarkRead(DateTimeOffset now)
    {
        if (IsRead)
        {
            return;
        }

        IsRead = true;
        ReadAt = now;
    }
}
