using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class UserCollectionEntity
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string Name { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class UserCollectionVehicleEntity
{
    public Guid CollectionId { get; set; }

    public string VehicleId { get; set; } = string.Empty;

    public string? Note { get; set; }

    public DateTimeOffset AddedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class UserSavedSearchEntity
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string ParamsJson { get; set; } = "{}";

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class UserAlertRuleEntity
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string ParamsJson { get; set; } = "{}";

    public bool IsActive { get; set; } = true;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class UserNotificationEntity
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public Guid RuleId { get; set; }

    public string VehicleId { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string Body { get; set; } = string.Empty;

    public string EventType { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public bool IsRead { get; set; }

    public DateTimeOffset? ReadAt { get; set; }
}
