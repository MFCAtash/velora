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
/// The query never selects price/listing/VIN: the read model has none of those columns.
/// </summary>
internal static class VehicleSearchSql
{
    private const string NpgsqlProvider = "Npgsql.EntityFrameworkCore.PostgreSQL";
    private const double TrigramThreshold = 0.42;

    public static bool IsAvailable(CatalogDbContext dbContext) =>
        string.Equals(dbContext.Database.ProviderName, NpgsqlProvider, StringComparison.Ordinal);

    public static async Task<(IReadOnlyList<string> Ids, long Total)> SearchIdsAsync(
        CatalogDbContext dbContext,
        VehicleQuery query,
        bool requirePublished,
        CancellationToken cancellationToken)
    {
        var normalized = SearchTextNormalizer.Normalize(query.Search);
        var tokens = Tokenize(normalized);
        if (tokens.Count == 0) return ([], 0);

        var tsQuery = BuildTsQuery(tokens);
        if (tsQuery is null) return ([], 0);

        var singleToken = tokens.Count == 1;
        var where = BuildWhere(query, tsQuery, normalized, singleToken, requirePublished, out var whereParameters);
        var order = BuildOrder(query.Sort);

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Max(1, query.PageSize);
        var pageParameters = new List<QueryParameter>(whereParameters)
        {
            new("@take", pageSize),
            new("@skip", (page - 1) * pageSize),
        };

        // The relevance ORDER BY references @normalized even when the WHERE clause does not.
        if (pageParameters.All(parameter => parameter.Name != "@normalized"))
        {
            pageParameters.Add(new("@normalized", normalized));
        }

        await dbContext.Database.OpenConnectionAsync(cancellationToken);
        try
        {
            var connection = dbContext.Database.GetDbConnection();

            await ExecuteNonQueryAsync(
                connection,
                $"SET pg_trgm.word_similarity_threshold = {TrigramThreshold.ToString(CultureInfo.InvariantCulture)}",
                [],
                cancellationToken);

            var countSql = $"SELECT count(*) FROM {FromClause} WHERE {where}";
            var total = await ExecuteScalarLongAsync(connection, countSql, whereParameters, cancellationToken);
            if (total == 0) return ([], 0);

            var pageSql = $"""
                SELECT d.vehicle_id
                FROM {FromClause}
                WHERE {where}
                ORDER BY {order}
                LIMIT @take OFFSET @skip
                """;
            var ids = await ExecuteIdsAsync(connection, pageSql, pageParameters, cancellationToken);
            return (ids, total);
        }
        finally
        {
            await dbContext.Database.CloseConnectionAsync();
        }
    }

    private const string FromClause =
        "catalog.vehicle_search_documents d JOIN catalog.vehicles v ON v.vehicle_id = d.vehicle_id";

    private static string BuildWhere(
        VehicleQuery query,
        string tsQuery,
        string normalized,
        bool singleToken,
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

        if (singleToken)
        {
            // Typo recovery for short single-token queries ("M55", "پورش"). Multi-token queries
            // deliberately skip this: word_similarity would otherwise match every brand sibling
            // of a query like "BMW M4" because the brand token is an exact substring.
            sql.Append(" OR @normalized <% d.search_text");
            parameters.Add(new("@normalized", normalized));
        }

        sql.Append(')');

        // ADR-027 public visibility: Archived is never public; production requires Published.
        sql.Append(requirePublished
            ? " AND v.publication_status = 'Published'"
            : " AND v.publication_status <> 'Archived'");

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

        return sql.ToString();
    }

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

    private static List<string> Tokenize(string normalized)
    {
        var tokens = new List<string>();
        foreach (var raw in normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            var cleaned = new string(raw.Where(ch => char.IsLetterOrDigit(ch) || ch == '-').ToArray()).Trim('-');
            if (cleaned.Length > 0) tokens.Add(cleaned);
        }

        return tokens;
    }

    private static string? BuildTsQuery(List<string> tokens)
    {
        var groups = new List<string>(tokens.Count);
        foreach (var token in tokens)
        {
            var alternatives = VehicleSearchVocabulary.TokenAlternatives(token);
            if (alternatives.Count == 0) continue;

            var lexemes = alternatives
                .Select(alternative => $"'{EscapeTsQuery(alternative)}':*")
                .ToList();
            groups.Add(lexemes.Count == 1
                ? lexemes[0]
                : $"({string.Join(" | ", lexemes)})");
        }

        return groups.Count == 0 ? null : string.Join(" & ", groups);
    }

    private static string EscapeTsQuery(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("'", "''", StringComparison.Ordinal);

    private static string EscapeLike(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    private static async Task ExecuteNonQueryAsync(
        DbConnection connection,
        string sql,
        IReadOnlyList<QueryParameter> parameters,
        CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(connection, sql, parameters);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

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
