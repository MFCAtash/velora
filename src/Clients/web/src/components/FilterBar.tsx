import type { Brand } from '../api/catalog';
import { useI18n } from '../i18n/useI18n';

interface FilterBarProps {
  brands: Brand[];
  activeBrand: string;
  search: string;
  onBrandChange: (slug: string) => void;
  onSearchChange: (value: string) => void;
}

export function FilterBar({
  brands,
  activeBrand,
  search,
  onBrandChange,
  onSearchChange
}: FilterBarProps) {
  const { t } = useI18n();

  return (
    <div className="filter-bar">
      <div className="brand-chips" role="group" aria-label={t('filter.brandGroup.aria')}>
        <button
          type="button"
          className={activeBrand === '' ? 'chip is-active' : 'chip'}
          aria-pressed={activeBrand === ''}
          onClick={() => onBrandChange('')}
        >
          {t('filter.all')}
        </button>
        {brands.map((brand) => (
          <button
            key={brand.slug}
            type="button"
            className={activeBrand === brand.slug ? 'chip is-active' : 'chip'}
            aria-pressed={activeBrand === brand.slug}
            onClick={() => onBrandChange(brand.slug)}
          >
            {brand.name}
          </button>
        ))}
      </div>

      <label className="search-field">
        <span className="visually-hidden">{t('filter.search.label')}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
          <path
            d="M10.5 3a7.5 7.5 0 1 0 4.55 13.46l4.24 4.25 1.42-1.42-4.25-4.24A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"
            fill="currentColor"
          />
        </svg>
        <input
          type="search"
          value={search}
          placeholder={t('filter.search.placeholder')}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
    </div>
  );
}
