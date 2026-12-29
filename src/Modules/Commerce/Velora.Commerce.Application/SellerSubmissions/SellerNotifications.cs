using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

/// <summary>Owner-scoped seller-submission inbox row returned by the Commerce-owned endpoint.</summary>
public sealed record SellerNotificationDto(
    Guid Id,
    Guid SubmissionId,
    string Reference,
    string Decision,
    string? Reason,
    string EventType,
    string Title,
    string Body,
    DateTimeOffset CreatedAt,
    bool IsRead,
    DateTimeOffset? ReadAt)
{
    public static SellerNotificationDto FromDomain(SellerNotification notification) => new(
        notification.Id,
        notification.SubmissionId,
        notification.Reference,
        notification.Decision,
        notification.Reason,
        notification.EventType,
        notification.Title,
        notification.Body,
        notification.CreatedAt,
        notification.IsRead,
        notification.ReadAt);
}

public sealed record ListSellerNotificationsQuery(Guid OwnerUserId, bool UnreadOnly = false, int Limit = 50)
    : IQuery<IReadOnlyList<SellerNotificationDto>>;

public sealed record MarkSellerNotificationReadCommand(Guid OwnerUserId, Guid NotificationId) : ICommand<bool>;

public sealed record MarkAllSellerNotificationsReadCommand(Guid OwnerUserId) : ICommand<int>;

/// <summary>
/// Persistence port for Commerce-owned seller notifications. Every read/write is scoped to the
/// owner, so a foreign notification id is indistinguishable from a missing one.
/// </summary>
public interface ISellerNotificationRepository
{
    void Add(SellerNotification notification);

    Task<IReadOnlyList<SellerNotification>> ListForOwnerAsync(
        Guid ownerUserId,
        bool unreadOnly,
        int limit,
        CancellationToken cancellationToken = default);

    Task<bool> MarkReadAsync(
        Guid ownerUserId,
        Guid notificationId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default);

    Task<int> MarkAllReadAsync(
        Guid ownerUserId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default);
}

public sealed class ListSellerNotificationsHandler(ISellerNotificationRepository repository)
    : IQueryHandler<ListSellerNotificationsQuery, IReadOnlyList<SellerNotificationDto>>
{
    public const int MaxPageSize = 100;

    public async Task<IReadOnlyList<SellerNotificationDto>> HandleAsync(
        ListSellerNotificationsQuery query,
        CancellationToken cancellationToken = default)
    {
        if (query.OwnerUserId == Guid.Empty)
        {
            return [];
        }

        var limit = Math.Clamp(query.Limit, 1, MaxPageSize);
        var items = await repository.ListForOwnerAsync(
            query.OwnerUserId,
            query.UnreadOnly,
            limit,
            cancellationToken);
        return items.Select(SellerNotificationDto.FromDomain).ToList();
    }
}

public sealed class MarkSellerNotificationReadHandler(ISellerNotificationRepository repository, IClock clock)
    : ICommandHandler<MarkSellerNotificationReadCommand, bool>
{
    public Task<bool> HandleAsync(
        MarkSellerNotificationReadCommand command,
        CancellationToken cancellationToken = default) =>
        command.OwnerUserId == Guid.Empty
            ? Task.FromResult(false)
            : repository.MarkReadAsync(command.OwnerUserId, command.NotificationId, clock.UtcNow, cancellationToken);
}

public sealed class MarkAllSellerNotificationsReadHandler(ISellerNotificationRepository repository, IClock clock)
    : ICommandHandler<MarkAllSellerNotificationsReadCommand, int>
{
    public Task<int> HandleAsync(
        MarkAllSellerNotificationsReadCommand command,
        CancellationToken cancellationToken = default) =>
        command.OwnerUserId == Guid.Empty
            ? Task.FromResult(0)
            : repository.MarkAllReadAsync(command.OwnerUserId, clock.UtcNow, cancellationToken);
}
