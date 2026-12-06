using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Velora.Identity.Api;
using Velora.Identity.Api.Security;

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
        IAuditSink audit,
        CancellationToken ct) =>
    {
        // Role assignment performed via Identity service in real BFF; here we audit + delegate.
        await audit.WriteAsync(new AuditEvent(
            DateTimeOffset.UtcNow, null, "admin.assign-role", "User", userId.ToString(), "requested", null, null), ct);
        return Results.NoContent();
    })
    .RequireAuthorization(Policies.Admin, Policies.StepUp)
    .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

app.Run();
