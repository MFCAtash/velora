using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>Catalog vehicle read path (P1, ADR-006). No price/listing/VIN.</summary>
public static class VehiclesEndpoints
{
    private const string Tag = "Catalog · Vehicles";

    public static IEndpointRouteBuilder MapVehiclesEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag);

        group.MapGet("/", async (
                ListVehiclesHandler handler,
                int page = 1,
                int pageSize = 24,
                string? brand = null,
                string? search = null,
                string? bodyType = null,
                string? fuelType = null,
                string? sort = null,
                string? model = null,
                int? year = null,
                string? transmission = null,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(
                    new ListVehiclesQuery(
                        page,
                        pageSize,
                        brand,
                        search,
                        bodyType,
                        fuelType,
                        sort,
                        model,
                        year,
                        transmission),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithName("ListVehicles")
            .WithSummary("Lists vehicles with pagination + brand/model/year/search/bodyType/fuelType/transmission/sort. Reference-only price; no listing.")
            .Produces<PagedResult<VehicleCardDto>>();

        app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag)
            .MapGet("/search/suggestions", async (
                ListVehicleSuggestionsHandler handler,
                string q = "",
                int limit = 8,
                CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleSuggestionsQuery(q, limit), cancellationToken)))
            .WithName("ListVehicleSuggestions")
            .WithSummary("Autocomplete suggestions (brand/model/trim/vehicle). No price/listing/VIN.")
            .Produces<IReadOnlyList<VehicleSuggestionDto>>();

        group.MapGet("/{id}", async (
                string id,
                GetVehicleHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetVehicleQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetVehicle")
            .WithSummary("Vehicle detail by vehicle_id.")
            .Produces<VehicleDetailDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/by-slug/{slug}", async (
                string slug,
                GetVehicleBySlugHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetVehicleBySlugQuery(slug), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetVehicleBySlug")
            .WithSummary("Vehicle detail by URL slug.")
            .Produces<VehicleDetailDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id}/specifications", async (
                string id,
                ListVehicleSpecificationsHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new ListVehicleSpecificationsQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("ListVehicleSpecifications")
            .WithSummary("Typed trim-year specifications with unit, source and verification state (B-02).")
            .Produces<IReadOnlyList<VehicleSpecificationDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id}/features", async (
                string id,
                ListVehicleFeaturesHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new ListVehicleFeaturesQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("ListVehicleFeatures")
            .WithSummary("Typed trim-year features (standard/option/package) with categories and provenance (B-03).")
            .Produces<IReadOnlyList<VehicleFeatureDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/publication-queue", async (
                ListVehiclePublicationQueueHandler handler,
                IResourceAuthorization authorization,
                int page = 1,
                int pageSize = 50,
                CancellationToken cancellationToken = default) =>
            {
                authorization.RequireAccess("Catalog", "read");
                var result = await handler.HandleAsync(
                    new ListVehiclePublicationQueueQuery(page, pageSize),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .RequireAuthorization()
            .WithName("ListVehiclePublicationQueue")
            .WithSummary("Staff queue of every vehicle with publication status and blocker/warning counts (B-05).")
            .Produces<PagedResult<VehiclePublicationQueueItemDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id}/publication-checklist", async (
                string id,
                HttpContext httpContext,
                GetVehiclePublicationChecklistHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "read");
                var result = await handler.HandleAsync(new GetVehiclePublicationChecklistQuery(id), cancellationToken);
                if (result.IsSuccess)
                {
                    httpContext.Response.Headers.ETag =
                        Preconditions.StrongETag($"vehicle-{id}-{result.Value.Version}");
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("GetVehiclePublicationChecklist")
            .WithSummary("Computed publication checklist with blockers, warnings, version and ETag (staff, B-05/F5B).")
            .Produces<VehiclePublicationChecklistDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id}/submit-review", async Task<IResult> (
                string id,
                HttpContext httpContext,
                SubmitVehicleForReviewHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "update");
                var precondition = await EvaluateOptionalIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(new SubmitVehicleForReviewCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("SubmitVehicleForReview")
            .WithSummary("Moves a vehicle Draft/Rejected into review (B-05).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id}/publish", async Task<IResult> (
                string id,
                HttpContext httpContext,
                PublishVehicleHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var precondition = await EvaluateOptionalIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(new PublishVehicleCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PublishVehicle")
            .WithSummary("Publishes a vehicle from review when checklist blockers pass; honours If-Match when sent (B-05/F5B).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed);

        group.MapPost("/{id}/reject", async Task<IResult> (
                string id,
                HttpContext httpContext,
                RejectVehicleHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "update");
                var precondition = await EvaluateOptionalIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(new RejectVehicleCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RejectVehicle")
            .WithSummary("Rejects a vehicle from review back to the editor (B-05).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed);

        group.MapPost("/{id}/archive", async Task<IResult> (
                string id,
                HttpContext httpContext,
                ArchiveVehicleHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var precondition = await EvaluateOptionalIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(new ArchiveVehicleCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ArchiveVehicle")
            .WithSummary("Archives a vehicle (B-05).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed);

        group.MapPost("/{id}/schedule", async Task<IResult> (
                string id,
                ScheduleVehiclePublishRequest request,
                HttpContext httpContext,
                ScheduleVehiclePublishHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var precondition = await EvaluateRequiredIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(
                    new ScheduleVehiclePublishCommand(id, request.ScheduledAt),
                    cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ScheduleVehiclePublish")
            .WithSummary("Schedules automatic publication from InReview; requires If-Match with the current ETag (F5B).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/{id}/schedule/cancel", async Task<IResult> (
                string id,
                HttpContext httpContext,
                CancelScheduledVehiclePublishHandler handler,
                IVehicleRepository vehicles,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var precondition = await EvaluateRequiredIfMatchAsync(id, httpContext, vehicles, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(
                    new CancelScheduledVehiclePublishCommand(id),
                    cancellationToken);
                return result.ToHttpResult();
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CancelScheduledVehiclePublish")
            .WithSummary("Cancels a pending scheduled publication; requires If-Match with the current ETag (F5B).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/{id}/media", async Task<IResult> (
                string id,
                IFormFile file,
                [FromForm] string? alt,
                [FromForm] string? angle,
                [FromForm] string? credit,
                [FromForm] string? license,
                [FromForm] string? sourceUrl,
                [FromForm] string? licenseExpiresAt,
                UploadVehicleMediaHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Media", "update");

                byte[] bytes;
                await using (var stream = file.OpenReadStream())
                {
                    using var memory = new MemoryStream();
                    var buffer = new byte[81920];
                    var limit = UploadVehicleMediaHandler.MaxUploadBytes + 1;
                    int read;
                    while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
                    {
                        if (memory.Length + read > limit)
                        {
                            break;
                        }

                        await memory.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                    }

                    bytes = memory.ToArray();
                }

                var result = await handler.HandleAsync(
                    new UploadVehicleMediaCommand(
                        id, file.FileName, bytes, alt, angle, credit, license, sourceUrl, licenseExpiresAt),
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("UploadVehicleMedia")
            .WithSummary("Uploads a vehicle image into quarantine after magic/size/decode validation (B-06).")
            .Accepts<IFormFile>("multipart/form-data")
            .Produces<VehicleMediaUploadDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id}/media/presign", async Task<IResult> (
                string id,
                PresignVehicleMediaRequest request,
                PresignVehicleMediaUploadHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Media", "update");
                var result = await handler.HandleAsync(
                    new PresignVehicleMediaUploadCommand(id, request.ContentType, request.SizeBytes),
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PresignVehicleMediaUpload")
            .WithSummary("Issues a short-lived direct-to-quarantine PUT URL when the active media store supports presigning (S3); 409 for local storage.")
            .Produces<PresignedVehicleMediaUploadDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id}/media/complete", async Task<IResult> (
                string id,
                CompleteVehicleMediaRequest request,
                CompleteVehicleMediaUploadHandler handler,
                IResourceAuthorization authorization,
                HttpContext http,
                IAuditRecorder audit,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Media", "update");
                var result = await handler.HandleAsync(
                    new CompleteVehicleMediaUploadCommand(
                        id,
                        request.StoredName,
                        request.FileName,
                        request.Alt,
                        request.Angle,
                        request.Credit,
                        request.License,
                        request.SourceUrl,
                        request.LicenseExpiresAt),
                    cancellationToken);
                if (result.IsSuccess)
                {
                    Guid? userId = Guid.TryParse(
                        http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value,
                        out var parsed)
                        ? parsed
                        : null;
                    await audit.RecordAsync(
                        new AuditRecord(
                            AuditCategories.Security,
                            "Catalog",
                            "media.presign.complete",
                            "Media",
                            $"{id}:{result.Value.Id}",
                            "success",
                            userId,
                            http.User.Identity?.Name ?? userId?.ToString(),
                            http.TraceIdentifier,
                            http.Connection.RemoteIpAddress?.ToString()),
                        cancellationToken);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CompleteVehicleMediaUpload")
            .WithSummary("Completes a direct-to-quarantine upload after re-validating magic bytes, size and dimensions (B-06).")
            .Produces<VehicleMediaUploadDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/admin/media").WithTags(Tag)
            .MapGet("/quarantine", async (
                    HttpContext http,
                    ListQuarantinedMediaHandler handler,
                    IResourceAuthorization authorization,
                    int? take = null,
                    CancellationToken cancellationToken = default) =>
                {
                    authorization.RequireAccess("Media", "read");
                    http.Response.Headers.CacheControl = "no-store";
                    var rows = await handler.HandleAsync(new ListQuarantinedMediaQuery(take ?? 50), cancellationToken);
                    return TypedResults.Ok(rows);
                })
            .RequireAuthorization()
            .WithName("ListQuarantinedVehicleMedia")
            .WithSummary("Lists vehicle media awaiting scan in quarantine (staff with Media:read).")
            .Produces<IReadOnlyList<QuarantinedVehicleMediaDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/{id}/media/{mediaId}/process", async Task<IResult> (
                string id,
                long mediaId,
                HttpContext http,
                ProcessVehicleMediaHandler handler,
                IResourceAuthorization authorization,
                IAuditRecorder audit,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Media", "update");
                var result = await handler.HandleAsync(new ProcessVehicleMediaCommand(id, mediaId), cancellationToken);
                if (result.IsSuccess)
                {
                    Guid? userId = Guid.TryParse(
                        http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value,
                        out var parsed)
                        ? parsed
                        : null;
                    var actor = http.User.Identity?.Name ?? userId?.ToString();
                    await audit.RecordAsync(
                        new AuditRecord(
                            AuditCategories.Security,
                            "Catalog",
                            "media.process",
                            "Media",
                            $"{id}:{mediaId}",
                            "success",
                            userId,
                            actor,
                            http.TraceIdentifier,
                            http.Connection.RemoteIpAddress?.ToString()),
                        cancellationToken);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ProcessVehicleMedia")
            .WithSummary("Scans a quarantined upload and derives the served WebP only when clean (B-06).")
            .Produces<VehicleMediaUploadDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/models").WithTags(Tag)
            .MapGet("/", async (
                    ListVehicleModelsHandler handler,
                    string? brand = null,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(
                    new ListVehicleModelsQuery(brand, lang), cancellationToken)))
            .WithName("ListVehicleModels")
            .WithSummary("Lists normalized models; optional brand filter and localized lang names/slugs (B-01/B-04).")
            .Produces<IReadOnlyList<VehicleModelDto>>();

        app.MapGroup("/api/v1/catalog/brands/{brandSlug}/models").WithTags(Tag)
            .MapGet("/", async (
                    string brandSlug,
                    ListBrandModelsHandler handler,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                {
                    var result = await handler.HandleAsync(new ListBrandModelsQuery(brandSlug, lang), cancellationToken);
                    return result.ToHttpResult(TypedResults.Ok);
                })
            .WithName("ListBrandModels")
            .WithSummary("Lists models of one brand; 404 when the brand does not exist.")
            .Produces<IReadOnlyList<VehicleModelDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/trims").WithTags(Tag)
            .MapGet("/", async (
                    ListVehicleTrimsHandler handler,
                    string? brand = null,
                    string? model = null,
                    int? year = null,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(
                    new ListVehicleTrimsQuery(brand, model, year, lang), cancellationToken)))
            .WithName("ListVehicleTrims")
            .WithSummary("Lists trim-year rows; optional brand/model/year filters and localized lang names/slugs.")
            .Produces<IReadOnlyList<VehicleTrimDto>>();

        app.MapGroup("/api/v1/catalog/facets").WithTags(Tag)
            .MapGet("/", async (ListVehicleFacetsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleFacetsQuery(), cancellationToken)))
            .WithName("ListVehicleFacets")
            .Produces<VehicleFacetsDto>();

        group.MapGet("/{id}/similar", async (
                string id,
                ListSimilarVehiclesHandler handler,
                int limit = 6,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(new ListSimilarVehiclesQuery(id, limit), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("ListSimilarVehicles")
            .WithSummary("Public 'more like this' by body/fuel/brand/drivetrain (taxonomy only; no price/VIN).")
            .Produces<IReadOnlyList<VehicleCardDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/admin/search").WithTags(Tag)
            .MapGet("/no-results", async (
                    ListSearchNoResultsHandler handler,
                    IResourceAuthorization authorization,
                    int limit = 20,
                    CancellationToken cancellationToken = default) =>
                {
                    authorization.RequireAccess("Catalog", "read");
                    return TypedResults.Ok(await handler.HandleAsync(new ListSearchNoResultsQuery(limit), cancellationToken));
                })
            .RequireAuthorization()
            .WithName("ListSearchNoResults")
            .WithSummary("Aggregate zero-result search queries (staff, Catalog:read; no per-user data).")
            .Produces<IReadOnlyList<SearchNoResultItemDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        return app;
    }

    private static async Task<IResult?> EvaluateOptionalIfMatchAsync(
        string vehicleId,
        HttpContext httpContext,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(httpContext.Request.Headers.IfMatch.ToString()))
        {
            return null;
        }

        var vehicle = await vehicles.GetByIdAsync(vehicleId, cancellationToken);
        if (vehicle is null)
        {
            return null;
        }

        return Preconditions.EvaluateIfMatch(httpContext.Request, VehicleConcurrency.ETag(vehicle))
            == PreconditionOutcome.Matched
            ? null
            : Preconditions.PreconditionFailed();
    }

    private static async Task<IResult?> EvaluateRequiredIfMatchAsync(
        string vehicleId,
        HttpContext httpContext,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(httpContext.Request.Headers.IfMatch.ToString()))
        {
            return Preconditions.PreconditionRequired();
        }

        var vehicle = await vehicles.GetByIdAsync(vehicleId, cancellationToken);
        if (vehicle is null)
        {
            return null;
        }

        return Preconditions.EvaluateIfMatch(httpContext.Request, VehicleConcurrency.ETag(vehicle))
            == PreconditionOutcome.Matched
            ? null
            : Preconditions.PreconditionFailed();
    }
}

/// <summary>Body for scheduling a vehicle publication (F5B).</summary>
public sealed record ScheduleVehiclePublishRequest(DateTimeOffset ScheduledAt);

/// <summary>Request for a direct-to-quarantine presigned upload URL.</summary>
public sealed record PresignVehicleMediaRequest(string ContentType, long SizeBytes);

/// <summary>Request to finalize a direct-to-quarantine upload with metadata.</summary>
public sealed record CompleteVehicleMediaRequest(
    string StoredName,
    string? FileName,
    string? Alt,
    string? Angle,
    string? Credit,
    string? License,
    string? SourceUrl,
    string? LicenseExpiresAt);
