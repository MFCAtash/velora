using Microsoft.AspNetCore.Http;
using Velora.BuildingBlocks.Api;

namespace Velora.UnitTests.Api;

/// <summary>
/// Host-header allowlist contract: the same matching rules as ASP.NET Core host filtering,
/// plus the infrastructure-only <c>/health/*</c> exemption used by ALB probes.
/// </summary>
public sealed class HostAllowlistMiddlewareTests
{
    [Theory]
    [InlineData("velora.example")]
    [InlineData("VELORA.example")]
    [InlineData("velora.example:8080")]
    [InlineData("velora.example.")]
    public async Task Configured_host_is_allowed_with_port_case_and_trailing_dot_variations(string host)
    {
        var (status, called) = await InvokeAsync(host, "/api/v1/vehicles", "velora.example");

        Assert.Equal(StatusCodes.Status200OK, status);
        Assert.True(called);
    }

    [Fact]
    public async Task Wildcard_entry_allows_subdomains_but_not_the_apex_or_lookalikes()
    {
        Assert.True((await InvokeAsync("shop.velora.example", "/", "*.velora.example")).Called);
        Assert.False((await InvokeAsync("velora.example", "/", "*.velora.example")).Called);
        Assert.False((await InvokeAsync("evil-velora.example", "/", "*.velora.example")).Called);
    }

    [Fact]
    public async Task Unknown_host_is_rejected_with_400_and_stops_the_pipeline()
    {
        var (status, called) = await InvokeAsync("attacker.example", "/api/v1/vehicles", "velora.example");

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.False(called);
    }

    [Fact]
    public async Task Empty_host_is_rejected_when_the_allowlist_is_restricted()
    {
        var (status, called) = await InvokeAsync(string.Empty, "/", "velora.example");

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.False(called);
    }

    [Theory]
    [InlineData("/health")]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    [InlineData("/HEALTH/LIVE")]
    public async Task Health_probes_are_exempt_regardless_of_host(string path)
    {
        // ALB sends the target's private IP as Host; allowlist cannot contain it.
        var (status, called) = await InvokeAsync("10.0.1.25:8080", path, "velora.example");

        Assert.Equal(StatusCodes.Status200OK, status);
        Assert.True(called);
    }

    [Fact]
    public async Task Health_prefix_does_not_leak_to_other_paths()
    {
        var (status, called) = await InvokeAsync("10.0.1.25:8080", "/healthz", "velora.example");

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.False(called);
    }

    [Theory]
    [InlineData("*")]
    [InlineData("")]
    public async Task Wildcard_or_empty_configuration_allows_any_host(string configured)
    {
        var options = HostAllowlistOptions.Parse(configured);
        var (status, called) = await InvokeAsync("anything.example", "/", options);

        Assert.True(options.AllowsAnyHost);
        Assert.Equal(StatusCodes.Status200OK, status);
        Assert.True(called);
    }

    [Fact]
    public void Parse_trims_entries_and_ignores_blanks()
    {
        var options = HostAllowlistOptions.Parse(" velora.example ;; *.velora.example ");

        Assert.Equal(["velora.example", "*.velora.example"], options.AllowedHosts);
        Assert.False(options.AllowsAnyHost);
    }

    private static async Task<(int Status, bool Called)> InvokeAsync(string host, string path, params string[] allowed)
        => await InvokeAsync(host, path, new HostAllowlistOptions(allowed));

    private static async Task<(int Status, bool Called)> InvokeAsync(string host, string path, HostAllowlistOptions options)
    {
        var called = false;
        var middleware = new HostAllowlistMiddleware(
            _ =>
            {
                called = true;
                return Task.CompletedTask;
            },
            options);

        var context = new DefaultHttpContext();
        context.Request.Host = new HostString(host);
        context.Request.Path = path;

        await middleware.InvokeAsync(context);

        return (context.Response.StatusCode, called);
    }
}
