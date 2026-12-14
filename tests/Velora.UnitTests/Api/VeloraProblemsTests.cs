using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Domain;

namespace Velora.UnitTests.Api;

/// <summary>Contract tests for the unified RFC 9457 problem factory (ADR-020/ADR-021).</summary>
public sealed class VeloraProblemsTests
{
    [Theory]
    [InlineData(ErrorType.Validation, 400)]
    [InlineData(ErrorType.Unauthorized, 401)]
    [InlineData(ErrorType.Forbidden, 403)]
    [InlineData(ErrorType.NotFound, 404)]
    [InlineData(ErrorType.Conflict, 409)]
    [InlineData(ErrorType.Failure, 500)]
    public void StatusFor_maps_every_error_kind(ErrorType type, int expected) =>
        Assert.Equal(expected, VeloraProblems.StatusFor(type));

    [Fact]
    public void ForError_sets_type_code_title_and_detail()
    {
        var problem = VeloraProblems.ForError(Error.NotFound("brand.not_found", "Brand was not found."));

        Assert.Equal(404, problem.Status);
        Assert.Equal("Not Found", problem.Title);
        Assert.Equal("Brand was not found.", problem.Detail);
        Assert.Equal("https://velora.example/problems/brand.not_found", problem.Type);
        Assert.Equal("brand.not_found", problem.Extensions[ProblemDetailsKeys.Code]);
    }

    [Fact]
    public void ForError_maps_unauthorized_to_401_not_500()
    {
        var problem = VeloraProblems.ForError(Error.Unauthorized("invalidCredentials", "Invalid email or password."));

        Assert.Equal(401, problem.Status);
        Assert.Equal("Unauthorized", problem.Title);
        Assert.Equal("invalidCredentials", problem.Extensions[ProblemDetailsKeys.Code]);
    }

    [Fact]
    public void ForError_replaces_5xx_detail_with_a_generic_message()
    {
        var problem = VeloraProblems.ForError(Error.Failure("db.down", "Host=secret;Password=leaked"));

        Assert.Equal(500, problem.Status);
        Assert.Equal("An unexpected error occurred.", problem.Detail);
        Assert.DoesNotContain("leaked", problem.Detail, StringComparison.Ordinal);
    }

    [Fact]
    public void Build_keeps_5xx_detail_only_when_explicitly_exposed()
    {
        var hidden = VeloraProblems.Build(500, "server.unhandled", "stack trace", exposeInternalDetail: false);
        var shown = VeloraProblems.Build(500, "server.unhandled", "stack trace", exposeInternalDetail: true);

        Assert.Equal("An unexpected error occurred.", hidden.Detail);
        Assert.Equal("stack trace", shown.Detail);
    }

    [Fact]
    public void Build_omits_type_and_code_when_code_is_blank()
    {
        var problem = VeloraProblems.Build(500, code: null, detail: null, exposeInternalDetail: false);

        Assert.Null(problem.Type);
        Assert.False(problem.Extensions.ContainsKey(ProblemDetailsKeys.Code));
    }

    [Fact]
    public void Build_renders_a_throttled_request_as_a_problem_with_the_rate_limit_code()
    {
        var problem = VeloraProblems.Build(
            429,
            RateLimitProblemExtensions.ExceededCode,
            "Too many requests. Retry after the indicated delay.",
            exposeInternalDetail: false);

        Assert.Equal(429, problem.Status);
        Assert.Equal("Too Many Requests", problem.Title);
        Assert.Equal("https://velora.example/problems/rate_limit.exceeded", problem.Type);
        Assert.Equal("rate_limit.exceeded", problem.Extensions[ProblemDetailsKeys.Code]);
    }

    [Fact]
    public void RejectWithVeloraProblem_wires_a_429_problem_and_retry_after()
    {
        var options = new RateLimiterOptions();

        var returned = options.RejectWithVeloraProblem();

        Assert.Same(options, returned);
        Assert.Equal(429, options.RejectionStatusCode);
        Assert.NotNull(options.OnRejected);
    }
}
