namespace Velora.BuildingBlocks.Domain;

/// <summary>
/// Base entity identified by a strongly typed identifier.
/// </summary>
public abstract class Entity<TId> where TId : notnull
{
    protected Entity(TId id) => Id = id;

    // Required by ORMs.
    protected Entity()
    {
    }

    public TId Id { get; protected set; } = default!;

    public override bool Equals(object? obj) =>
        obj is Entity<TId> other && EqualityComparer<TId>.Default.Equals(Id, other.Id);

    public override int GetHashCode() => Id is null ? 0 : Id.GetHashCode();
}
