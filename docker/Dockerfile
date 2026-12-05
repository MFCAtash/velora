# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore layer: copy only what restore needs so source edits do not invalidate it.
COPY Directory.Build.props Directory.Packages.props global.json NuGet.config ./
COPY src/BuildingBlocks/Velora.BuildingBlocks.Domain/Velora.BuildingBlocks.Domain.csproj src/BuildingBlocks/Velora.BuildingBlocks.Domain/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Application/Velora.BuildingBlocks.Application.csproj src/BuildingBlocks/Velora.BuildingBlocks.Application/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Infrastructure/Velora.BuildingBlocks.Infrastructure.csproj src/BuildingBlocks/Velora.BuildingBlocks.Infrastructure/
COPY src/BuildingBlocks/Velora.BuildingBlocks.Contracts/Velora.BuildingBlocks.Contracts.csproj src/BuildingBlocks/Velora.BuildingBlocks.Contracts/
COPY src/Modules/Catalog/Velora.Catalog.Domain/Velora.Catalog.Domain.csproj src/Modules/Catalog/Velora.Catalog.Domain/
COPY src/Modules/Catalog/Velora.Catalog.Application/Velora.Catalog.Application.csproj src/Modules/Catalog/Velora.Catalog.Application/
COPY src/Modules/Catalog/Velora.Catalog.Infrastructure/Velora.Catalog.Infrastructure.csproj src/Modules/Catalog/Velora.Catalog.Infrastructure/
COPY src/Modules/Catalog/Velora.Catalog.Api/Velora.Catalog.Api.csproj src/Modules/Catalog/Velora.Catalog.Api/
COPY src/Modules/Catalog/Velora.Catalog.Contracts/Velora.Catalog.Contracts.csproj src/Modules/Catalog/Velora.Catalog.Contracts/
COPY src/Host/Velora.Api/Velora.Api.csproj src/Host/Velora.Api/
RUN dotnet restore src/Host/Velora.Api/Velora.Api.csproj

COPY src/ src/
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
USER $APP_UID
ENTRYPOINT ["dotnet", "Velora.Api.dll"]
