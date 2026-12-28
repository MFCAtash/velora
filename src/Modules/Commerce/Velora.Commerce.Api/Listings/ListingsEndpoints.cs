using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Api.Listings;

public static class ListingsEndpoints
{
    private const string Tag = "Commerce - Listings";

    public static IEndpointRouteBuilder MapListingEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/listings")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

        group.MapGet("/", async Task<IResult> (
                ListListingsHandler handler,
                IResourceAuthorization authorization,
                int page = 1,
                int pageSize = 20,
                string? status = null,
                string? vehicleId = null,
                CancellationToken cancellationToken = default) =>
            {
                var canReadAll = authorization.CanAccess("Listing", "read");
                ListingStatus? parsedStatus = null;

                if (!string.IsNullOrWhiteSpace(status))
                {
                    if (!Enum.TryParse<ListingStatus>(status, true, out var value))
                    {
                        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                        {
                            ["status"] = [$"Unknown listing status '{status}'."],
                        });
                    }

                    parsedStatus = value;
                }

                // Anonymous/customer callers see active and reference listings only. Drafts,
                // paused and archived rows require the staff `Listing:read` permission, and
                // cannot be requested by status either (no existence leak).
                var publiclyVisible = parsedStatus is null
                    || parsedStatus is ListingStatus.Active or ListingStatus.Reference;
                if (!canReadAll && !publiclyVisible)
                {
                    return TypedResults.Problem(VeloraProblems.Build(
                        StatusCodes.Status403Forbidden,
                        "listing.forbidden",
                        "Only active and reference listings are publicly visible.",
                        exposeInternalDetail: false));
                }

                var result = await handler.HandleAsync(
                    new ListListingsQuery(page, pageSize, status, vehicleId, PublicOnly: !canReadAll),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithName("ListListings")
            .WithSummary("Lists sale listings with status/vehicle filters. Drafts require staff.")
            .Produces<PagedResult<ListingDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id:guid}", async Task<IResult> (
                Guid id,
                GetListingHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetListingQuery(id), cancellationToken);
                return result.IsSuccess && !IsPubliclyReadable(result.Value, authorization)
                    ? NotFoundListing()
                    : result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetListing")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/by-reference/{reference}", async Task<IResult> (
                string reference,
                GetListingByReferenceHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetListingByReferenceQuery(reference), cancellationToken);
                return result.IsSuccess && !IsPubliclyReadable(result.Value, authorization)
                    ? NotFoundListing()
                    : result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetListingByReference")
            .WithSummary("Listing by public reference (`lst_...`); brand/model/year joined read-only from Catalog. Drafts require staff.")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/by-vehicle/{vehicleId}", async Task<IResult> (
                string vehicleId,
                GetListingHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetListingByVehicleQuery(vehicleId), cancellationToken);
                return result.IsSuccess && !IsPubliclyReadable(result.Value, authorization)
                    ? NotFoundListing()
                    : result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetListingByVehicle")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/price", async Task<IResult> (
                Guid id,
                SetListingPriceCommand command,
                SetListingPriceHandler handler,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                // Price changes are restricted to Finance/Admin (permission matrix) and always
                // require an authenticated caller with fresh MFA step-up. The route id is the only
                // listing id trusted; a different Finance/Admin user must approve the proposal.
                authorization.RequireAccess("Price", "approve");

                var actor = Actor(currentUser);
                if (actor is null)
                {
                    return UnauthorizedActor();
                }

                // Never trust a body-supplied verifier or requester: the audit trail names the real caller.
                var effective = command with
                {
                    ListingId = id,
                    VerifiedBy = actor,
                    RequestedBy = actor,
                    RequestedByUserId = currentUser.UserId,
                };

                var result = await handler.HandleAsync(effective, cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<SetListingPriceCommand>>()
            .RequireAuthorization("Velora.StepUp")
            .RequireIdempotencyKey()
            .WithName("SetListingPrice")
            .WithSummary("Stages a listing price change; a different Finance/Admin user must approve it.")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/price/approve", async Task<IResult> (
                Guid id,
                ApproveListingPriceCommand command,
                ApproveListingPriceHandler handler,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Price", "approve");

                var actor = Actor(currentUser);
                if (actor is null)
                {
                    return UnauthorizedActor();
                }

                var result = await handler.HandleAsync(
                    command with
                    {
                        ListingId = id,
                        ApprovedBy = actor,
                        ApprovedByUserId = currentUser.UserId,
                    },
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<ApproveListingPriceCommand>>()
            .RequireAuthorization("Velora.StepUp")
            .RequireIdempotencyKey()
            .WithName("ApproveListingPrice")
            .WithSummary("Applies a pending price change when approved by a different Finance/Admin user.")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id:guid}/price/reject", async Task<IResult> (
                Guid id,
                RejectListingPriceCommand command,
                RejectListingPriceHandler handler,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Price", "approve");

                var actor = Actor(currentUser);
                if (actor is null)
                {
                    return UnauthorizedActor();
                }

                var result = await handler.HandleAsync(
                    command with
                    {
                        ListingId = id,
                        RejectedBy = actor,
                    },
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<RejectListingPriceCommand>>()
            .RequireAuthorization("Velora.StepUp")
            .RequireIdempotencyKey()
            .WithName("RejectListingPrice")
            .WithSummary("Rejects a pending listing price change without touching the active price.")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id:guid}/approve", async Task<IResult> (
                Guid id,
                ApproveListingCommand command,
                ApproveListingHandler handler,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Listing", "approve");

                // Legal approval must name the real actor, not a body-supplied string.
                var actor = Actor(currentUser);
                if (actor is null)
                {
                    return TypedResults.Problem(VeloraProblems.Build(
                        StatusCodes.Status401Unauthorized,
                        "auth.required",
                        "An authenticated approver is required.",
                        exposeInternalDetail: false));
                }

                var result = await handler.HandleAsync(
                    command with { ListingId = id, ApprovedBy = actor },
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<ApproveListingCommand>>()
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ApproveListing")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/publish", async Task<IResult> (
                Guid id,
                PublishListingHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Listing", "publish");
                var result = await handler.HandleAsync(new PublishListingCommand(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PublishListing")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }

    /// <summary>
    /// Public reads require an active/reference listing with at least one usable image; staff
    /// with <c>Listing:read</c> still see drafts and imageless rows so they can fix them.
    /// </summary>
    private static bool IsPubliclyReadable(ListingDto listing, IResourceAuthorization authorization)
    {
        if (authorization.CanAccess("Listing", "read")) return true;

        var publicStatus =
            string.Equals(listing.Status, nameof(ListingStatus.Active), StringComparison.OrdinalIgnoreCase)
            || string.Equals(listing.Status, nameof(ListingStatus.Reference), StringComparison.OrdinalIgnoreCase);
        var hasImage = listing.Images.Any(image => !string.IsNullOrWhiteSpace(image.File));
        return publicStatus && hasImage;
    }

    private static ProblemHttpResult NotFoundListing() =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status404NotFound,
            "listing.not_found",
            "The listing was not found.",
            exposeInternalDetail: false));

    private static ProblemHttpResult UnauthorizedActor() =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status401Unauthorized,
            "auth.required",
            "An authenticated actor is required.",
            exposeInternalDetail: false));

    private static string? Actor(ICurrentUser currentUser) =>
        string.IsNullOrWhiteSpace(currentUser.Email)
            ? currentUser.UserId?.ToString()
            : currentUser.Email;
}

public static class PriceBookEndpoints
{
    private const string Tag = "Commerce - Price book";

    public static IEndpointRouteBuilder MapPriceBookEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/commerce/price-book", async (
                ListPriceBookHandler handler,
                IResourceAuthorization authorization,
                string? vehicleId = null,
                int take = 50,
                CancellationToken cancellationToken = default) =>
            {
                authorization.RequireAccess("Price", "read");
                var result = await handler.HandleAsync(new ListPriceBookQuery(vehicleId, take), cancellationToken);
                return TypedResults.Ok(result);
            })
            .RequireAuthorization()
            .WithTags(Tag)
            .WithName("ListPriceBook")
            .WithSummary("Append-only price history (owned by Pricing, not Catalog). Staff only.")
            .Produces<IReadOnlyList<PriceBookEntryDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        return app;
    }
}
