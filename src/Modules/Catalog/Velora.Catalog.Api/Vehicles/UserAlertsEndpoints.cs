using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>Per-user alerts: saved-search rules, matching, append-only notifications, read/unread, anti-IDOR + CSRF.</summary>
public static class UserAlertsEndpoints
{
    private const string Tag = "Catalog · Alerts";

    public static IEndpointRouteBuilder MapUserAlertsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/me/alerts").WithTags(Tag);

        group.MapGet("/rules", async (ListUserAlertRulesHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new ListUserAlertRulesQuery(), cancellationToken))))
            .WithName("ListUserAlertRules")
            .Produces<IReadOnlyList<UserAlertRuleDto>>()
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/rules", async (CreateUserAlertRuleRequest request, CreateUserAlertRuleHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(
                    new CreateUserAlertRuleCommand(request.Name, request.Params ?? new Dictionary<string, string>(), request.IsActive ?? true),
                    cancellationToken))))
            .WithName("CreateUserAlertRule")
            .Produces<UserAlertRuleDto>()
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapDelete("/rules/{ruleId:guid}", async (Guid ruleId, DeleteUserAlertRuleHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new DeleteUserAlertRuleCommand(ruleId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("DeleteUserAlertRule")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPut("/rules/{ruleId:guid}/active", async (Guid ruleId, SetUserAlertRuleActiveRequest request, SetUserAlertRuleActiveHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new SetUserAlertRuleActiveCommand(ruleId, request.IsActive), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("SetUserAlertRuleActive")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/check", async (CheckUserAlertsHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new CheckUserAlertsCommand(), cancellationToken))))
            .WithName("CheckUserAlerts")
            .Produces<int>()
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/rules/{ruleId:guid}/check", async (Guid ruleId, CheckUserAlertsHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new CheckUserAlertsCommand(ruleId), cancellationToken))))
            .WithName("CheckUserAlertRule")
            .Produces<int>()
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapGet("/notifications", async (ListUserNotificationsHandler handler, bool unreadOnly = false, int limit = 50, CancellationToken cancellationToken = default) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new ListUserNotificationsQuery(unreadOnly, limit <= 0 ? 50 : limit), cancellationToken))))
            .WithName("ListUserNotifications")
            .Produces<IReadOnlyList<UserNotificationDto>>()
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/notifications/read-all", async (MarkAllUserNotificationsReadHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new MarkAllUserNotificationsReadCommand(), cancellationToken))))
            .WithName("MarkAllUserNotificationsRead")
            .Produces<int>()
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/notifications/{notificationId:guid}/read", async (Guid notificationId, MarkUserNotificationReadHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new MarkUserNotificationReadCommand(notificationId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("MarkUserNotificationRead")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapDelete("/notifications/{notificationId:guid}", async (Guid notificationId, DeleteUserNotificationHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new DeleteUserNotificationCommand(notificationId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("DeleteUserNotification")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        return app;
    }

    private static async Task<IResult> RunAsync(Func<Task<IResult>> action)
    {
        try
        {
            return await action();
        }
        catch (UnauthorizedAccessException)
        {
            return Results.Unauthorized();
        }
        catch (ForbiddenAccessException)
        {
            return Results.Forbid();
        }
        catch (ArgumentException exception)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["value"] = [exception.Message] });
        }
    }
}

public sealed record CreateUserAlertRuleRequest(string Name, IReadOnlyDictionary<string, string>? Params, bool? IsActive = true);

public sealed record SetUserAlertRuleActiveRequest(bool IsActive);
