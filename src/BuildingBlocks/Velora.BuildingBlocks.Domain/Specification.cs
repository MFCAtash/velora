using System.Linq.Expressions;

namespace Velora.BuildingBlocks.Domain;

/// <summary>
/// Encapsulated, composable business rule. Translatable to a query (expression) or evaluated
/// in memory; combine with And/Or/Not. Keeps predicates out of controllers and EF config.
/// </summary>
public interface ISpecification<T>
{
    Expression<Func<T, bool>> Criteria { get; }

    IReadOnlyList<Expression<Func<T, object>>> Includes { get; }

    string? OrderBy { get; }

    bool OrderByDescending { get; }

    bool IsSatisfiedBy(T candidate);
}

public abstract class Specification<T> : ISpecification<T>
{
    public abstract Expression<Func<T, bool>> Criteria { get; }

    public IReadOnlyList<Expression<Func<T, object>>> Includes { get; } = [];

    public string? OrderBy { get; protected set; }

    public bool OrderByDescending { get; protected set; }

    public bool IsSatisfiedBy(T candidate) => Criteria.Compile().Invoke(candidate);
}

public sealed class AndSpecification<T>(Specification<T> left, Specification<T> right) : Specification<T>
{
    public override Expression<Func<T, bool>> Criteria => Combine(left.Criteria, right.Criteria, Expression.AndAlso);

    internal static Expression<Func<T, bool>> Combine(
        Expression<Func<T, bool>> first,
        Expression<Func<T, bool>> second,
        Func<Expression, Expression, BinaryExpression> merge)
    {
        var parameter = Expression.Parameter(typeof(T), "x");
        var leftBody = new ReplaceParameterVisitor(first.Parameters[0], parameter).Visit(first.Body);
        var rightBody = new ReplaceParameterVisitor(second.Parameters[0], parameter).Visit(second.Body);
        return Expression.Lambda<Func<T, bool>>(merge(leftBody!, rightBody!), parameter);
    }

    private sealed class ReplaceParameterVisitor(ParameterExpression from, ParameterExpression to) : ExpressionVisitor
    {
        protected override Expression VisitParameter(ParameterExpression node) => node == from ? to : base.VisitParameter(node);
    }
}

public sealed class OrSpecification<T>(Specification<T> left, Specification<T> right) : Specification<T>
{
    public override Expression<Func<T, bool>> Criteria => AndSpecification<T>.Combine(left.Criteria, right.Criteria, Expression.OrElse);
}

public sealed class NotSpecification<T>(Specification<T> inner) : Specification<T>
{
    public override Expression<Func<T, bool>> Criteria
    {
        get
        {
            var innerCriteria = inner.Criteria;
            var parameter = Expression.Parameter(typeof(T), "x");
            var body = new NotParameterVisitor(innerCriteria.Parameters[0], parameter).Visit(innerCriteria.Body);
            return Expression.Lambda<Func<T, bool>>(Expression.Not(body!), parameter);
        }
    }

    private sealed class NotParameterVisitor(ParameterExpression from, ParameterExpression to) : ExpressionVisitor
    {
        protected override Expression VisitParameter(ParameterExpression node) => node == from ? to : base.VisitParameter(node);
    }
}

public static class SpecificationExtensions
{
    public static Specification<T> And<T>(this Specification<T> left, Specification<T> right) => new AndSpecification<T>(left, right);

    public static Specification<T> Or<T>(this Specification<T> left, Specification<T> right) => new OrSpecification<T>(left, right);

    public static Specification<T> Not<T>(this Specification<T> inner) => new NotSpecification<T>(inner);
}

/// <summary>Ready-made predicate specification.</summary>
public sealed class ExpressionSpecification<T>(Expression<Func<T, bool>> criteria) : Specification<T>
{
    public override Expression<Func<T, bool>> Criteria => criteria;
}
