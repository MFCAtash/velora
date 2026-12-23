using System.Security.Cryptography;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.WebUtilities;
using Velora.BuildingBlocks.Api;
using Velora.Commerce.Application.Listings;

namespace Velora.Commerce.Api.Cart;

/// <summary>
/// A single session cart line. Vehicles are unique stock, so a line is always quantity 1.
/// </summary>
public sealed record CartLineDto(string VehicleId, int Quantity);

public sealed record CartDto(IReadOnlyList<CartLineDto> Items, int Count);

public static class CartEndpoints
{
    private const string Tag = "Commerce - Cart";
    private const string CookieName = "velora_cart";
    private static readonly TimeSpan CookieMaxAge = TimeSpan.FromDays(30);

    public static IEndpointRouteBuilder MapCartEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/cart")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapGet("/", async (HttpContext http, ICartSessionStore store, CancellationToken cancellationToken) =>
            {
                var sessionId = ReadSessionId(http);
                var items = sessionId is null
                    ? []
                    : await store.GetAsync(sessionId, cancellationToken);
                return TypedResults.Ok(ToDto(items));
            })
            .WithName("GetCart")
            .WithSummary("Returns the current session cart. Anonymous visitors get an empty cart.")
            .Produces<CartDto>();

        group.MapPost("/items", async Task<IResult> (
                AddCartItemRequest request,
                HttpContext http,
                ICartSessionStore store,
                IVehicleInfoLookup vehicles,
                CancellationToken cancellationToken) =>
            {
                var vehicleId = request.VehicleId?.Trim();
                if (string.IsNullOrWhiteSpace(vehicleId) || vehicleId.Length > 120)
                {
                    return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                    {
                        ["vehicleId"] = ["A catalog vehicle id is required."],
                    });
                }

                var info = await vehicles.GetAsync(vehicleId, cancellationToken);
                if (info is null)
                {
                    return TypedResults.Problem(VeloraProblems.Build(
                        StatusCodes.Status404NotFound,
                        "cart.vehicle_not_found",
                        "No catalog vehicle with this id.",
                        exposeInternalDetail: false));
                }

                if (info.IsConcept)
                {
                    return TypedResults.Problem(VeloraProblems.Build(
                        StatusCodes.Status409Conflict,
                        "cart.vehicle_not_sellable",
                        "Concept vehicles are never sellable.",
                        exposeInternalDetail: false));
                }

                var sessionId = EnsureSessionId(http);
                var items = await store.AddAsync(sessionId, vehicleId, cancellationToken);
                return TypedResults.Ok(ToDto(items));
            })
            .WithName("AddCartItem")
            .WithSummary("Adds a catalog vehicle to the session cart (idempotent, quantity 1).")
            .Produces<CartDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesValidationProblem();

        group.MapDelete("/items/{vehicleId}", async (string vehicleId, HttpContext http, ICartSessionStore store, CancellationToken cancellationToken) =>
            {
                var sessionId = ReadSessionId(http);
                var items = sessionId is null
                    ? []
                    : await store.RemoveAsync(sessionId, vehicleId, cancellationToken);
                return TypedResults.Ok(ToDto(items));
            })
            .WithName("RemoveCartItem")
            .WithSummary("Removes one vehicle from the session cart.")
            .Produces<CartDto>();

        group.MapDelete("/", async (HttpContext http, ICartSessionStore store, CancellationToken cancellationToken) =>
            {
                var sessionId = ReadSessionId(http);
                if (sessionId is not null)
                {
                    await store.ClearAsync(sessionId, cancellationToken);
                }

                return TypedResults.Ok(ToDto([]));
            })
            .WithName("ClearCart")
            .WithSummary("Empties the session cart.")
            .Produces<CartDto>();

        return app;
    }

    private static string? ReadSessionId(HttpContext http) =>
        http.Request.Cookies.TryGetValue(CookieName, out var value) && !string.IsNullOrWhiteSpace(value)
            ? value
            : null;

    private static string EnsureSessionId(HttpContext http)
    {
        var existing = ReadSessionId(http);
        if (existing is not null) return existing;

        var id = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(18));
        http.Response.Cookies.Append(CookieName, id, new CookieOptions
        {
            HttpOnly = true,
            IsEssential = true,
            MaxAge = CookieMaxAge,
            Path = "/",
            SameSite = SameSiteMode.Lax,
            Secure = http.Request.IsHttps,
        });
        return id;
    }

    private static CartDto ToDto(IReadOnlyList<string> vehicleIds) =>
        new(vehicleIds.Select(id => new CartLineDto(id, 1)).ToArray(), vehicleIds.Count);

    public sealed record AddCartItemRequest(string? VehicleId);
}
