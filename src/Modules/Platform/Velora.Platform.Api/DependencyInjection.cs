using Microsoft.AspNetCore.Routing;
using Velora.Platform.Api.Drafts;
using Velora.Platform.Api.FeatureFlags;
using Velora.Platform.Api.Operations;

namespace Velora.Platform.Api;

public static class DependencyInjection
{
    public static IEndpointRouteBuilder MapPlatformEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapFeatureFlagEndpoints();
        app.MapFormDraftEndpoints();
        app.MapOutboxAdminEndpoints();
        return app;
    }
}
