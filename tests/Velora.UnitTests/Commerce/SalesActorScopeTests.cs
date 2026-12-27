using Velora.Commerce.Application.Sales;

namespace Velora.UnitTests.Commerce;

/// <summary>
/// Guards the SalesAgent assignment scope: emails containing LIKE wildcard characters
/// (<c>_</c>, <c>%</c>, <c>\</c>) must match only themselves, never other assignees.
/// </summary>
public sealed class SalesActorScopeTests
{
    [Theory]
    [InlineData("plain@example.com", "plain@example.com")]
    [InlineData("agent_1@example.com", "agent\\_1@example.com")]
    [InlineData("sales%agent@example.com", "sales\\%agent@example.com")]
    [InlineData("a\\b_c%d@example.com", "a\\\\b\\_c\\%d@example.com")]
    public void EscapeLikePattern_escapes_backslash_percent_and_underscore(string input, string expected)
    {
        Assert.Equal(expected, SalesActorScope.EscapeLikePattern(input));
    }

    [Fact]
    public void AssignedToLikePatterns_lowercases_and_escapes_email_and_user_id()
    {
        var userId = Guid.Parse("11111111-2222-3333-4444-555555555555");
        var scope = new SalesActorScope(userId, " Agent_1@Example.com ", RestrictedToAssigned: true);

        var patterns = scope.AssignedToLikePatterns();

        Assert.Equal(2, patterns.Length);
        Assert.Equal("agent\\_1@example.com", patterns[0]);
        Assert.Equal(userId.ToString().ToLowerInvariant(), patterns[1]);
    }

    [Fact]
    public void Restricted_scope_without_identity_yields_no_patterns()
    {
        var scope = new SalesActorScope(null, null, RestrictedToAssigned: true);

        Assert.Empty(scope.AssignedToLikePatterns());
    }

    [Fact]
    public void Unrestricted_scope_is_not_limited_to_assigned_records()
    {
        var scope = SalesActorScope.Unrestricted;

        Assert.Empty(scope.AssignedToLikePatterns());
        Assert.True(scope.AllowsAssignment(null));
        Assert.True(scope.AllowsAssignment("someone@example.com"));
    }

    [Fact]
    public void AllowsAssignment_matches_caller_email_or_user_id_case_insensitively()
    {
        var userId = Guid.Parse("11111111-2222-3333-4444-555555555555");
        var scope = new SalesActorScope(userId, "Agent_1@Example.com", RestrictedToAssigned: true);

        Assert.True(scope.AllowsAssignment("agent_1@example.com"));
        Assert.True(scope.AllowsAssignment("  AGENT_1@EXAMPLE.COM  "));
        Assert.True(scope.AllowsAssignment(userId.ToString().ToUpperInvariant()));
        Assert.False(scope.AllowsAssignment("agentX1@example.com"));
        Assert.False(scope.AllowsAssignment(""));
        Assert.False(scope.AllowsAssignment(null));
    }
}
