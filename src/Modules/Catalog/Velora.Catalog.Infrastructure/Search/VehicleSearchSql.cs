using System.Data.Common;
using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure.Search;

/// <summary>
/// PostgreSQL read path for catalog search (ADR-032): FTS with prefix + one-edit brand correction,
/// a bounded single-token trigram fallback and a substring escape hatch for partial words. Ranking
/// and pagination happen in SQL; the repository only loads the page entities afterwards.
///
/// The endpoint cost (ADR-005, accepted with a scale envelope) is bounded by ranking a capped
/// candidate set instead of sorting every matching row, and by probing the cheap predicate first:
/// a selective query (at most <see cref="CatalogSearchOptions.DefaultCandidateCap"/> broad matches)
/// keeps an exact count and full trigram typo recovery, while a broad query ranks a bounded
/// candidate slice and reports the
/// cap honestly (<c>TotalCapped</c>).
///
/// The query never selects price/listing/VIN: the read model has none of those columns.
/// </summary>
internal static class VehicleSearchSql
{
    private const string NpgsqlProvider = "Npgsql.EntityFrameworkCore.PostgreSQL";
    private const double TrigramThreshold = 0.42;

    private const string CandidateColumns =
        "d.vehicle_id, d.search_text, v.model_year, v.brand_name, v.brand_slug, v.model_name, v.model_slug, v.power_hp";

    public static bool IsAvailable(CatalogDbContext dbContext) =>
        string.Equals(dbContext.Database.ProviderName, NpgsqlProvider, StringComparison.Ordinal);

    public static async Task<(IReadOnlyList<string> Ids, long Total, bool TotalCapped)> SearchIdsAsync(
        CatalogDbContext dbContext,
        VehicleQuery query,
        bool requirePublished,
        int candidateCap,
        CancellationToken cancellationToken)
    {
        var normalized = VehicleSearchQuery.Normalize(query.Search);
        var tokens = VehicleSearchQuery.Tokens(query.Search);
        if (tokens.Count == 0) return ([], 0, false);

        var tsQuery = VehicleSearchQuery.BuildTsQuery(tokens);
        if (tsQuery is null) return ([], 0, false);

        var cap = Math.Max(1, candidateCap);
        var capSql = cap.ToString(CultureInfo.InvariantCulture);
        var probeCapSql = (cap + 1).ToString(CultureInfo.InvariantCulture);

        var singleToken = tokens.Count == 1;
        var broadWhere = BuildWhere(
            query, tsQuery, normalized, singleToken, includeTrigram: false, requirePublished, out var broadParameters);

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Max(1, query.PageSize);
        var paging = new List<QueryParameter>
        {
            new("@take", pageSize),
            new("@skip", (page - 1) * pageSize),
        };

        await dbContext.Database.OpenConnectionAsync(cancellationToken);
        try
        {
            var connection = dbContext.Database.GetDbConnection();

            // Phase 1: how many rows does the cheap predicate match? At or below the cap this is a
            // selective query and we keep the exact/relevance path; above it we bound the work.
            var probeSql =
                $"SELECT count(*) FROM (SELECT 1 FROM {FromClause} WHERE {broadWhere} LIMIT {probeCapSql}) t";
            var broadMatches = await ExecuteScalarLongAsync(connection, probeSql, broadParameters, cancellationToken);

            if (broadMatches > cap)
            {
                // Broad query: rank a bounded candidate slice (all matches share the query token, so
                // the slice is representative) and report the cap instead of counting every row.
                var broadPageSql = IsRelevanceSort(query.Sort)
                    ? $"""
                       WITH candidates AS (
                           SELECT {CandidateColumns}
                           FROM {FromClause}
                           WHERE {broadWhere}
                           ORDER BY v.vehicle_id ASC
                           LIMIT {capSql}
                       ),
                       ranked AS (
                           SELECT vehicle_id,
                               model_year,
                               row_number() OVER (
                                   ORDER BY ts_rank_cd(to_tsvector('simple', search_text), to_tsquery('simple', @tsquery)) DESC,
                                            vehicle_id ASC) AS lexical_rank,
                               row_number() OVER (
                                   ORDER BY word_similarity(@normalized, search_text) DESC,
                                            vehicle_id ASC) AS trigram_rank
                           FROM candidates
                       )
                       SELECT vehicle_id FROM ranked
                       ORDER BY (1.0 / (60.0 + lexical_rank) + 1.0 / (60.0 + trigram_rank)) DESC,
                                model_year DESC,
                                vehicle_id ASC
                       LIMIT @take OFFSET @skip
                       """
                    : $"""
                       WITH candidates AS (
                           SELECT {CandidateColumns}
                           FROM {FromClause}
                           WHERE {broadWhere}
                           ORDER BY v.vehicle_id ASC
                           LIMIT {capSql}
                       )
                       SELECT vehicle_id FROM candidates
                       ORDER BY {BuildCandidateOrder(query.Sort)}
                       LIMIT @take OFFSET @skip
                       """;
                var broadIds = await ExecuteIdsAsync(
                    connection, broadPageSql, PageParameters(broadParameters, paging, normalized), cancellationToken);
                return (broadIds, cap, true);
            }

            // Phase 2 (selective): exact count and the full predicate including the single-token
            // trigram branch, so typo recovery still applies and the total is exact.
            var fullWhere = BuildWhere(
                query, tsQuery, normalized, singleToken, includeTrigram: true, requirePublished, out var fullParameters);

            var total = await ExecuteScalarLongAsync(
                connection, $"SELECT count(*) FROM {FromClause} WHERE {fullWhere}", fullParameters, cancellationToken);
            if (total == 0) return ([], 0, false);

            var pageSql = IsRelevanceSort(query.Sort)
                ? $"""
                   WITH ranked AS (
                       SELECT d.vehicle_id,
                           v.model_year,
                           row_number() OVER (
                               ORDER BY ts_rank_cd(to_tsvector('simple', d.search_text), to_tsquery('simple', @tsquery)) DESC,
                                        d.vehicle_id ASC) AS lexical_rank,
                           row_number() OVER (
                               ORDER BY word_similarity(@normalized, d.search_text) DESC,
                                        d.vehicle_id ASC) AS trigram_rank
                       FROM {FromClause}
                       WHERE {fullWhere}
                   )
                   SELECT vehicle_id FROM ranked
                   ORDER BY (1.0 / (60.0 + lexical_rank) + 1.0 / (60.0 + trigram_rank)) DESC,
                            model_year DESC,
                            vehicle_id ASC
                   LIMIT @take OFFSET @skip
                   """
                : $"""
                   SELECT d.vehicle_id
                   FROM {FromClause}
                   WHERE {fullWhere}
                   ORDER BY {BuildOrder(query.Sort)}
                   LIMIT @take OFFSET @skip
                   """;
            var ids = await ExecuteIdsAsync(
                connection, pageSql, PageParameters(fullParameters, paging, normalized), cancellationToken);
            return (ids, total, false);
        }
        finally
        {
            await dbContext.Database.CloseConnectionAsync();
        }
    }

    private const string FromClause =
        "catalog.vehicle_search_documents d JOIN catalog.vehicles v ON v.vehicle_id = d.vehicle_id";

    private static List<QueryParameter> PageParameters(
        IReadOnlyList<QueryParameter> whereParameters,
        IReadOnlyList<QueryParameter> paging,
        string normalized)
    {
        var parameters = new List<QueryParameter>(whereParameters.Count + paging.Count + 1);
        parameters.AddRange(whereParameters);
        parameters.AddRange(paging);

        // The relevance ORDER BY references @normalized even when the WHERE clause does not.
        if (parameters.All(parameter => parameter.Name != "@normalized"))
        {
            parameters.Add(new("@normalized", normalized));
        }

        return parameters;
    }

    private static string BuildWhere(
        VehicleQuery query,
        string tsQuery,
        string normalized,
        bool singleToken,
        bool includeTrigram,
        bool requirePublished,
        out List<QueryParameter> parameters)
    {
        parameters =
        [
            new("@tsquery", tsQuery),
            new("@like", $"%{EscapeLike(normalized)}%"),
        ];

        var sql = new StringBuilder();
        sql.Append("(to_tsvector('simple', d.search_text) @@ to_tsquery('simple', @tsquery)");
        sql.Append(" OR d.search_text LIKE @like ESCAPE '\\'");

        if (singleToken && includeTrigram)
        {
            // Typo recovery for short single-token queries ("M55", "پورش"). Multi-token queries
            // deliberately skip this: word_similarity would otherwise match every brand sibling
            // of a query like "BMW M4" because the brand token is an exact substring. The broad
            // phase also skips it: the read model indexes trigrams with GIN, so the OR forces a
            // scan that a capped/broad query does not need. The threshold is compared explicitly
            // instead of using the session-scoped `SET pg_trgm.word_similarity_threshold` so a
            // pooled connection can never leak state across requests.
            sql.Append(" OR word_similarity(@normalized, d.search_text) >= @trigram_threshold");
            parameters.Add(new("@normalized", normalized));
            parameters.Add(new("@trigram_threshold", TrigramThreshold));
        }

        sql.Append(')');

        // ADR-027 public visibility: Archived is never public; production requires Published.
        sql.Append(requirePublished
            ? " AND v.publication_status = 'Published'"
            : " AND v.publication_status <> 'Archived'");

        // Public cards require a usable cover image, matching VehicleRepository.PublicVisible.
        sql.Append(
            " AND EXISTS (SELECT 1 FROM catalog.vehicle_media m" +
            " WHERE m.vehicle_id = v.vehicle_id AND m.type = 'image'" +
            " AND m.status IN ('Referenced', 'Processed') AND btrim(m.file) <> '')");

        if (!string.IsNullOrWhiteSpace(query.Brand))
        {
            sql.Append(" AND (v.brand_slug = @brand OR v.brand_name = @brand)");
            parameters.Add(new("@brand", query.Brand.Trim()));
        }

        if (!string.IsNullOrWhiteSpace(query.BodyType))
        {
            sql.Append(" AND v.body_type = @body_type");
            parameters.Add(new("@body_type", query.BodyType.Trim()));
        }

        if (!string.IsNullOrWhiteSpace(query.FuelType))
        {
            sql.Append(" AND v.fuel_type = @fuel_type");
            parameters.Add(new("@fuel_type", query.FuelType.Trim()));
        }

        if (!string.IsNullOrWhiteSpace(query.Model))
        {
            var model = query.Model.Trim().ToLowerInvariant();
            sql.Append(" AND (v.model_slug = @model_slug OR lower(v.model_name) = @model_slug)");
            parameters.Add(new("@model_slug", model));
        }

        if (query.Year is int year)
        {
            sql.Append(" AND v.model_year = @model_year");
            parameters.Add(new("@model_year", year));
        }

        if (!string.IsNullOrWhiteSpace(query.Transmission))
        {
            var transmission = query.Transmission.Trim();
            var kind = VehicleTransmissionFilter.NormalizeKind(transmission);
            if (kind is not null)
            {
                sql.Append(
                    " AND CASE" +
                    " WHEN lower(v.transmission) LIKE '%single-speed%' THEN 'single-speed'" +
                    " WHEN lower(v.transmission) LIKE '%manual%' THEN 'manual'" +
                    " WHEN lower(v.transmission) LIKE '%dual-clutch%'" +
                    " OR lower(v.transmission) LIKE '%pdk%'" +
                    " OR lower(v.transmission) LIKE '%m steptronic%' THEN 'dual-clutch'" +
                    " ELSE 'automatic' END = @transmission_kind");
                parameters.Add(new("@transmission_kind", kind));
            }
            else
            {
                sql.Append(" AND position(lower(@transmission_value) in lower(v.transmission)) > 0");
                parameters.Add(new("@transmission_value", transmission.ToLowerInvariant()));
            }
        }

        return sql.ToString();
    }

    private static bool IsRelevanceSort(string? sort) =>
        string.IsNullOrWhiteSpace(sort) || string.Equals(sort.Trim(), "relevance", StringComparison.OrdinalIgnoreCase);

    /// <summary>Relevance/explicit order over the joined read model (selective, uncapped path).</summary>
    private static string BuildOrder(string? sort) =>
        (sort?.Trim().ToLowerInvariant()) switch
        {
            "brand" => "v.brand_name ASC, v.model_name ASC, v.model_year DESC, v.vehicle_id ASC",
            "model" => "v.model_name ASC, v.brand_name ASC, v.model_year DESC, v.vehicle_id ASC",
            "year" => "v.model_year DESC, v.brand_slug ASC, v.model_slug ASC, v.vehicle_id ASC",
            "power" => "v.power_hp DESC NULLS LAST, v.brand_slug ASC, v.model_slug ASC, v.vehicle_id ASC",
            _ =>
                """
                CASE WHEN to_tsvector('simple', d.search_text) @@ to_tsquery('simple', @tsquery) THEN 1 ELSE 0 END DESC,
                ts_rank_cd(to_tsvector('simple', d.search_text), to_tsquery('simple', @tsquery)) DESC,
                word_similarity(@normalized, d.search_text) DESC,
                v.model_year DESC,
                v.vehicle_id ASC
                """,
        };

    /// <summary>Same ordering, but over the projected candidate columns of the broad CTE.</summary>
    private static string BuildCandidateOrder(string? sort) =>
        (sort?.Trim().ToLowerInvariant()) switch
        {
            "brand" => "brand_name ASC, model_name ASC, model_year DESC, vehicle_id ASC",
            "model" => "model_name ASC, brand_name ASC, model_year DESC, vehicle_id ASC",
            "year" => "model_year DESC, brand_slug ASC, model_slug ASC, vehicle_id ASC",
            "power" => "power_hp DESC NULLS LAST, brand_slug ASC, model_slug ASC, vehicle_id ASC",
            _ =>
                """
                CASE WHEN to_tsvector('simple', search_text) @@ to_tsquery('simple', @tsquery) THEN 1 ELSE 0 END DESC,
                ts_rank_cd(to_tsvector('simple', search_text), to_tsquery('simple', @tsquery)) DESC,
                word_similarity(@normalized, search_text) DESC,
                model_year DESC,
                vehicle_id ASC
                """,
        };

    private static string EscapeLike(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    private static async Task<long> ExecuteScalarLongAsync(
        DbConnection connection,
        string sql,
        IReadOnlyList<QueryParameter> parameters,
        CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(connection, sql, parameters);
        var value = await command.ExecuteScalarAsync(cancellationToken);
        return value is null or DBNull ? 0 : Convert.ToInt64(value, CultureInfo.InvariantCulture);
    }

    private static async Task<IReadOnlyList<string>> ExecuteIdsAsync(
        DbConnection connection,
        string sql,
        IReadOnlyList<QueryParameter> parameters,
        CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(connection, sql, parameters);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var ids = new List<string>();
        while (await reader.ReadAsync(cancellationToken))
        {
            ids.Add(reader.GetString(0));
        }

        return ids;
    }

    private static DbCommand CreateCommand(
        DbConnection connection,
        string sql,
        IReadOnlyList<QueryParameter> parameters)
    {
        var command = connection.CreateCommand();
        command.CommandText = sql;

        foreach (var parameter in parameters)
        {
            var dbParameter = command.CreateParameter();
            dbParameter.ParameterName = parameter.Name;
            dbParameter.Value = parameter.Value;
            command.Parameters.Add(dbParameter);
        }

        return command;
    }

    private readonly record struct QueryParameter(string Name, object Value);
}
