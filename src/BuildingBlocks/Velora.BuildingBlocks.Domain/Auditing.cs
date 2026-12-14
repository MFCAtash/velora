namespace Velora.BuildingBlocks.Domain;

/// <summary>
/// Opt-in marker for aggregates whose create/update/delete must be recorded in the append-only
/// audit log (<c>infra.audit_events</c>) inside the same database transaction.
/// </summary>
/// <remarks>
/// Membership is deliberately explicit: infrastructure rows (outbox, inbox, sessions, audit itself)
/// and read-model tables must never be audited, so "audit everything" is rejected.
/// </remarks>
public interface IAuditable;

/// <summary>
/// Marks a property whose value must never be written verbatim into the audit log (password hashes,
/// session/refresh tokens, secrets, VIN ciphertext, recovery codes). The property is recorded as
/// masked so the audit answers "was it changed?" without leaking the value.
/// </summary>
[AttributeUsage(AttributeTargets.Property, AllowMultiple = false, Inherited = true)]
public sealed class AuditMaskedAttribute : Attribute;
