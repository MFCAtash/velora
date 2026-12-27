using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Velora.BuildingBlocks.Api;
using Velora.Identity.Api;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddIdentityModule(builder.Configuration);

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

app.MapOpenApi();

// Admin BFF (P4-6): separate surface, no public endpoints, Admin + MFA + step-up + CSRF + audit.
var admin = app.MapGroup("/admin").WithTags("Admin BFF");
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
