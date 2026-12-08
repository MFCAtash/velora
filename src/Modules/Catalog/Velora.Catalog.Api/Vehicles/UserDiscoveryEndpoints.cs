using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>
/// Per-user Garage / Collections / Notes / Saved Searches. Owner-scoped; CSRF on unsafe verbs;
/// object-level anti-IDOR; no PII required; no price/listing/VIN; concept remains non-sellable.
/// </summary>
public static class UserDiscoveryEndpoints
{
    private const string Tag = "Catalog · Garage";

    public static IEndpointRouteBuilder MapUserDiscoveryEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/me").WithTags(Tag);

        group.MapGet("/collections", async (ListUserCollectionsHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new ListUserCollectionsQuery(), cancellationToken))))
            .WithName("ListUserCollections")
            .Produces<IReadOnlyList<UserCollectionDto>>()
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/collections", async (CreateUserCollectionRequest request, CreateUserCollectionHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new CreateUserCollectionCommand(request.Name), cancellationToken))))
            .WithName("CreateUserCollection")
            .Produces<UserCollectionDto>()
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapDelete("/collections/{collectionId:guid}", async (Guid collectionId, DeleteUserCollectionHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new DeleteUserCollectionCommand(collectionId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("DeleteUserCollection")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/collections/{collectionId:guid}/vehicles/{vehicleId}", async (
                Guid collectionId,
                string vehicleId,
                AddUserCollectionVehicleRequest request,
                AddUserCollectionVehicleHandler handler,
                CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new AddUserCollectionVehicleCommand(collectionId, vehicleId, request.Note), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("AddUserCollectionVehicle")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapDelete("/collections/{collectionId:guid}/vehicles/{vehicleId}", async (
                Guid collectionId,
                string vehicleId,
                RemoveUserCollectionVehicleHandler handler,
                CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new RemoveUserCollectionVehicleCommand(collectionId, vehicleId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("RemoveUserCollectionVehicle")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPut("/collections/{collectionId:guid}/vehicles/{vehicleId}/note", async (
                Guid collectionId,
                string vehicleId,
                SetUserCollectionVehicleNoteRequest request,
                SetUserCollectionVehicleNoteHandler handler,
                CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new SetUserCollectionVehicleNoteCommand(collectionId, vehicleId, request.Note), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("SetUserCollectionVehicleNote")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapGet("/saved-searches", async (ListUserSavedSearchesHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new ListUserSavedSearchesQuery(), cancellationToken))))
            .WithName("ListUserSavedSearches")
            .Produces<IReadOnlyList<UserSavedSearchDto>>()
            .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/saved-searches", async (CreateUserSavedSearchRequest request, CreateUserSavedSearchHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => Results.Ok(await handler.HandleAsync(new CreateUserSavedSearchCommand(request.Name, request.Params ?? new Dictionary<string, string>()), cancellationToken))))
            .WithName("CreateUserSavedSearch")
            .Produces<UserSavedSearchDto>()
            .Produces(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapDelete("/saved-searches/{savedSearchId:guid}", async (Guid savedSearchId, DeleteUserSavedSearchHandler handler, CancellationToken cancellationToken) =>
                await RunAsync(async () => await handler.HandleAsync(new DeleteUserSavedSearchCommand(savedSearchId), cancellationToken)
                    ? Results.NoContent()
                    : Results.Forbid()))
            .WithName("DeleteUserSavedSearch")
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
        catch (ArgumentException exception)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["value"] = [exception.Message] });
        }
    }
}

public sealed record CreateUserCollectionRequest(string Name);

public sealed record AddUserCollectionVehicleRequest(string? Note);

public sealed record SetUserCollectionVehicleNoteRequest(string? Note);

public sealed record CreateUserSavedSearchRequest(string Name, IReadOnlyDictionary<string, string>? Params);
