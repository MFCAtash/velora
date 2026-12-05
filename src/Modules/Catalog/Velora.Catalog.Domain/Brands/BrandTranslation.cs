using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Brands;

public sealed class BrandTranslation : Entity<Guid>
{
    private BrandTranslation()
    {
    }

    private BrandTranslation(Guid id, string languageCode, string name, string? description)
        : base(id)
    {
        LanguageCode = languageCode;
        Name = name;
        Description = description;
    }

    public string LanguageCode { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string? Description { get; private set; }

    internal static BrandTranslation Create(string languageCode, string name, string? description) =>
        new(Guid.CreateVersion7(), languageCode, name, description);

    internal void Update(string name, string? description)
    {
        Name = name;
        Description = description;
    }
}
