using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Identity.Api;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;

namespace Velora.AdminBff;

/// <summary>
/// Admin BFF host entry point. Uses an explicit class (not top-level statements) so this
/// assembly does not emit the global <c>Program</c> type that collides with <c>Velora.Api</c>
/// when both hosts are referenced by integration tests.
/// </summary>
public static class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        // Same Kestrel hardening as the public API: no `Server: Kestrel` banner.
        builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

        builder.Services.AddVeloraProblemDetails();
        builder.Services.AddBuildingBlocksInfrastructure();
        builder.Services.AddOpenApi();
        builder.Services.AddIdentityModule(builder.Configuration, secureCookies: !builder.Environment.IsDevelopment());

        // Restricted CORS: admin BFF only serves the admin frontend origin.
        const string AdminCors = "admin-bff";
        builder.Services.AddCors(o => o.AddPolicy(AdminCors, p =>
            p.WithOrigins(builder.Configuration["AdminBff:AllowedOrigin"] ?? "http://localhost:5174")
                .AllowCredentials()
                .WithHeaders("Content-Type", "X-CSRF-TOKEN")
                .WithMethods("GET", "POST", "PUT", "DELETE")));

        var app = builder.Build();

        app.UseVeloraSecurityHeaders();
        app.UseCors(AdminCors);
        app.UseVeloraIdentityAuth();
        app.UseAntiforgery();
        // Enforce the CSRF metadata on JSON POST/PUT/PATCH/DELETE endpoints (UseAntiforgery only does forms).
        // Must run after UseAntiforgery so the validation feature it populated is available.
        app.UseVeloraAntiforgeryValidation();

        app.MapOpenApi();

        // Admin BFF (P4-6): separate surface, no public endpoints, Admin + MFA + step-up + CSRF + audit.
        var admin = app.MapGroup("/admin").WithTags("Admin BFF");

        // Antiforgery token endpoint bound to the signed-in admin principal. The cookie is set here and
        // the returned token must be sent as X-CSRF-TOKEN on unsafe verbs.
        admin.MapGet("/antiforgery", (IAntiforgery antiforgery, HttpContext http) =>
            {
                var tokens = antiforgery.GetAndStoreTokens(http);
                return Results.Ok(new { token = tokens.RequestToken, headerName = tokens.HeaderName });
            })
            .RequireAuthorization()
            .WithName("AdminBffAntiforgery")
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        admin.MapPost("/users/{userId:guid}/roles", async (
                Guid userId,
                AssignRoleRequest req,
                IIdentityService identity,
                IAuditSink audit,
                ClaimsPrincipal user,
                HttpContext http,
                CancellationToken ct) =>
            {
                Guid? actorUserId = Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var actor) ? actor : null;
                var result = await RoleAssignment.AssignAsync(
                    identity,
                    audit,
                    actorUserId,
                    userId,
                    req.Role,
                    http.TraceIdentifier,
                    http.Connection.RemoteIpAddress?.ToString(),
                    ct);
                return result.IsSuccess ? Results.NoContent() : ApiResultExtensions.Problem(result.Error);
            })
            .RequireAuthorization(Policies.Admin, Policies.StepUp)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .WithName("AdminBffAssignRole")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.Run();
    }
}
