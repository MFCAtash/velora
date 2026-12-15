using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Vehicles;

public sealed record VehicleImportRowDto(
    int Line,
    string VehicleId,
    string Action,
    IReadOnlyList<string> ChangedFields,
    IReadOnlyList<string> Errors);

public sealed record VehicleImportPreviewDto(
    Guid BatchId,
    string Status,
    int TotalRows,
    int InsertCount,
    int UpdateCount,
    int UnchangedCount,
    int ErrorCount,
    IReadOnlyList<VehicleImportRowDto> Rows);

/// <summary>Two-phase vehicle CSV import service (B-07): preview/diff, apply, rollback.</summary>
public interface IVehicleImportService
{
    Task<Result<VehicleImportPreviewDto>> PreviewAsync(
        byte[] csvBytes,
        string fileName,
        CancellationToken cancellationToken = default);

    Task<Result<VehicleImportPreviewDto>> ApplyAsync(
        Guid batchId,
        CancellationToken cancellationToken = default);

    Task<Result<VehicleImportPreviewDto>> RollbackAsync(
        Guid batchId,
        CancellationToken cancellationToken = default);

    Task<VehicleImportPreviewDto?> GetAsync(
        Guid batchId,
        CancellationToken cancellationToken = default);
}

public sealed record PreviewVehicleImportCommand(byte[] CsvBytes, string FileName)
    : ICommand<Result<VehicleImportPreviewDto>>;

public sealed class PreviewVehicleImportHandler(IVehicleImportService imports)
    : ICommandHandler<PreviewVehicleImportCommand, Result<VehicleImportPreviewDto>>
{
    public Task<Result<VehicleImportPreviewDto>> HandleAsync(
        PreviewVehicleImportCommand command,
        CancellationToken cancellationToken = default) =>
        imports.PreviewAsync(command.CsvBytes, command.FileName, cancellationToken);
}

public sealed record ApplyVehicleImportCommand(Guid BatchId) : ICommand<Result<VehicleImportPreviewDto>>;

public sealed class ApplyVehicleImportHandler(IVehicleImportService imports)
    : ICommandHandler<ApplyVehicleImportCommand, Result<VehicleImportPreviewDto>>
{
    public Task<Result<VehicleImportPreviewDto>> HandleAsync(
        ApplyVehicleImportCommand command,
        CancellationToken cancellationToken = default) =>
        imports.ApplyAsync(command.BatchId, cancellationToken);
}

public sealed record RollbackVehicleImportCommand(Guid BatchId) : ICommand<Result<VehicleImportPreviewDto>>;

public sealed class RollbackVehicleImportHandler(IVehicleImportService imports)
    : ICommandHandler<RollbackVehicleImportCommand, Result<VehicleImportPreviewDto>>
{
    public Task<Result<VehicleImportPreviewDto>> HandleAsync(
        RollbackVehicleImportCommand command,
        CancellationToken cancellationToken = default) =>
        imports.RollbackAsync(command.BatchId, cancellationToken);
}

public sealed record GetVehicleImportQuery(Guid BatchId) : IQuery<Result<VehicleImportPreviewDto>>;

public sealed class GetVehicleImportHandler(IVehicleImportService imports)
    : IQueryHandler<GetVehicleImportQuery, Result<VehicleImportPreviewDto>>
{
    public async Task<Result<VehicleImportPreviewDto>> HandleAsync(
        GetVehicleImportQuery query,
        CancellationToken cancellationToken = default)
    {
        var preview = await imports.GetAsync(query.BatchId, cancellationToken);
        return preview is null
            ? Result.Failure<VehicleImportPreviewDto>(Error.NotFound("vehicle_import.not_found", "Import batch was not found."))
            : Result.Success(preview);
    }
}
