# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

# Restore layer: copy only what restore needs so source edits do not invalidate it.
COPY Directory.Build.props Directory.Packages.props global.json NuGet.config .editorconfig ./
COPY src/BuildingBlocks/Velora.BuildingBlocks.Domain/Velora.BuildingBlocks.Domain.csproj src/BuildingBlocks/Velora.BuildingBlocks.Domain/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Application/Velora.BuildingBlocks.Application.csproj src/BuildingBlocks/Velora.BuildingBlocks.Application/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Infrastructure/Velora.BuildingBlocks.Infrastructure.csproj src/BuildingBlocks/Velora.BuildingBlocks.Infrastructure/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Contracts/Velora.BuildingBlocks.Contracts.csproj src/BuildingBlocks/Velora.BuildingBlocks.Contracts/
COPY src/Modules/Catalog/Velora.Catalog.Domain/Velora.Catalog.Domain.csproj src/Modules/Catalog/Velora.Catalog.Domain/
COPY src/Modules/Catalog/Velora.Catalog.Application/Velora.Catalog.Application.csproj src/Modules/Catalog/Velora.Catalog.Application/
COPY src/Modules/Catalog/Velora.Catalog.Infrastructure/Velora.Catalog.Infrastructure.csproj src/Modules/Catalog/Velora.Catalog.Infrastructure/
COPY src/Modules/Catalog/Velora.Catalog.Api/Velora.Catalog.Api.csproj src/Modules/Catalog/Velora.Catalog.Api/
COPY src/Modules/Catalog/Velora.Catalog.Contracts/Velora.Catalog.Contracts.csproj src/Modules/Catalog/Velora.Catalog.Contracts/
# Commerce module (ADR-006): owns Listing + PriceBook + ListingImage.
COPY src/Modules/Commerce/Velora.Commerce.Domain/Velora.Commerce.Domain.csproj src/Modules/Commerce/Velora.Commerce.Domain/
COPY src/Modules/Commerce/Velora.Commerce.Application/Velora.Commerce.Application.csproj src/Modules/Commerce/Velora.Commerce.Application/
COPY src/Modules/Commerce/Velora.Commerce.Contracts/Velora.Commerce.Contracts.csproj src/Modules/Commerce/Velora.Commerce.Contracts/
COPY src/Modules/Commerce/Velora.Commerce.Infrastructure/Velora.Commerce.Infrastructure.csproj src/Modules/Commerce/Velora.Commerce.Infrastructure/
COPY src/Modules/Commerce/Velora.Commerce.Api/Velora.Commerce.Api.csproj src/Modules/Commerce/Velora.Commerce.Api/
COPY src/Modules/Inventory/Velora.Inventory.Domain/Velora.Inventory.Domain.csproj src/Modules/Inventory/Velora.Inventory.Domain/
COPY src/Modules/Inventory/Velora.Inventory.Application/Velora.Inventory.Application.csproj src/Modules/Inventory/Velora.Inventory.Application/
COPY src/Modules/Inventory/Velora.Inventory.Contracts/Velora.Inventory.Contracts.csproj src/Modules/Inventory/Velora.Inventory.Contracts/
COPY src/Modules/Inventory/Velora.Inventory.Infrastructure/Velora.Inventory.Infrastructure.csproj src/Modules/Inventory/Velora.Inventory.Infrastructure/
COPY src/Modules/Inventory/Velora.Inventory.Api/Velora.Inventory.Api.csproj src/Modules/Inventory/Velora.Inventory.Api/
COPY src/Modules/Identity/Velora.Identity.Domain/Velora.Identity.Domain.csproj src/Modules/Identity/Velora.Identity.Domain/
COPY src/Modules/Identity/Velora.Identity.Application/Velora.Identity.Application.csproj src/Modules/Identity/Velora.Identity.Application/
COPY src/Modules/Identity/Velora.Identity.Contracts/Velora.Identity.Contracts.csproj src/Modules/Identity/Velora.Identity.Contracts/
COPY src/Modules/Identity/Velora.Identity.Infrastructure/Velora.Identity.Infrastructure.csproj src/Modules/Identity/Velora.Identity.Infrastructure/
COPY src/Modules/Identity/Velora.Identity.Api/Velora.Identity.Api.csproj src/Modules/Identity/Velora.Identity.Api/
# Platform and Content modules are referenced by Velora.Api; their csproj files must be in the
# restore layer or `dotnet restore` fails inside the image build.
COPY src/Modules/Platform/Velora.Platform.Domain/Velora.Platform.Domain.csproj src/Modules/Platform/Velora.Platform.Domain/
COPY src/Modules/Platform/Velora.Platform.Application/Velora.Platform.Application.csproj src/Modules/Platform/Velora.Platform.Application/
COPY src/Modules/Platform/Velora.Platform.Contracts/Velora.Platform.Contracts.csproj src/Modules/Platform/Velora.Platform.Contracts/
COPY src/Modules/Platform/Velora.Platform.Infrastructure/Velora.Platform.Infrastructure.csproj src/Modules/Platform/Velora.Platform.Infrastructure/
COPY src/Modules/Platform/Velora.Platform.Api/Velora.Platform.Api.csproj src/Modules/Platform/Velora.Platform.Api/
COPY src/Modules/Content/Velora.Content.Domain/Velora.Content.Domain.csproj src/Modules/Content/Velora.Content.Domain/
COPY src/Modules/Content/Velora.Content.Application/Velora.Content.Application.csproj src/Modules/Content/Velora.Content.Application/
COPY src/Modules/Content/Velora.Content.Contracts/Velora.Content.Contracts.csproj src/Modules/Content/Velora.Content.Contracts/
COPY src/Modules/Content/Velora.Content.Infrastructure/Velora.Content.Infrastructure.csproj src/Modules/Content/Velora.Content.Infrastructure/
COPY src/Modules/Content/Velora.Content.Api/Velora.Content.Api.csproj src/Modules/Content/Velora.Content.Api/
COPY src/Host/Velora.Api/Velora.Api.csproj src/Host/Velora.Api/
RUN dotnet restore src/Host/Velora.Api/Velora.Api.csproj

COPY src/ src/
# Reference data consumed by the publish output copy below and by seeders.
COPY data/ data/
RUN dotnet publish src/Host/Velora.Api/Velora.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
# curl is needed by the compose/Kubernetes health probes; keep the image otherwise minimal.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app ./
# Reference data for idempotent seeders (Catalog vehicles + Commerce listings)
# and the DB-apply marker directory read by Commerce publish gating (ADR-006).
COPY --from=build /src/data /app/data
RUN mkdir -p /app/artifacts /var/velora/dp-keys \
    && chown -R $APP_UID /var/velora
USER $APP_UID
ENTRYPOINT ["dotnet", "Velora.Api.dll"]
