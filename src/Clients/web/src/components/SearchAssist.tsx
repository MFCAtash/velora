import { useEffect, useState } from 'react';
import { fetchVehicleSuggestions, type VehicleSuggestion } from '../api/catalog';
import { useI18n } from '../i18n/useI18n';
import { normalizeSearchText } from '../search/searchText';
import { assistSuggestions, relaxedQueries, type AssistSuggestion } from '../search/searchAssist';

interface SearchAssistProps {
  search: string;
  hasActiveFilter: boolean;
  onApplyBrand: (brandSlug: string) => void;
  onApplySearch: (query: string) => void;
}

/**
 * No-results search assist (D1): removable term chips live in FilterBar; this panel
 * offers server-backed spelling/alias suggestions, simpler queries with one term
 * dropped, and an honest filter-simplification hint. It never invents suggestions.
 */
export function SearchAssist({ search, hasActiveFilter, onApplyBrand, onApplySearch }: SearchAssistProps) {
  const { t } = useI18n();
  const trimmedSearch = search.trim();
  const assistKey = normalizeSearchText(trimmedSearch);
  const [assistState, setAssistState] = useState<{ key: string; suggestions: VehicleSuggestion[] }>({
    key: '',
    suggestions: [],
  });

  useEffect(() => {
    // With an active filter a query suggestion cannot explain the empty result set:
    // the honest help is a simpler query and a filter-simplification hint instead.
    if (hasActiveFilter || assistKey.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchVehicleSuggestions(trimmedSearch, controller.signal, 6)
        .then((items) => {
          if (!controller.signal.aborted) setAssistState({ key: assistKey, suggestions: items });
        })
        .catch(() => {
          if (!controller.signal.aborted) setAssistState({ key: assistKey, suggestions: [] });
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [assistKey, hasActiveFilter, trimmedSearch]);

  const assistItems =
    !hasActiveFilter && assistKey.length >= 2 && assistState.key === assistKey
      ? assistSuggestions(trimmedSearch, assistState.suggestions, 4)
      : [];
  const firstSpelling = assistItems.find((item) => item.kind === 'spelling');
  const topAssistLabel = assistItems[0]?.label;
  const remainingAssist = assistItems.filter((item) => item !== firstSpelling);
  const relaxations = relaxedQueries(trimmedSearch);

  if (assistItems.length === 0 && relaxations.length === 0 && !hasActiveFilter) return null;

  function applySuggestion(item: AssistSuggestion): void {
    if (item.suggestion.kind === 'brand') {
      onApplyBrand(item.suggestion.value);
      return;
    }
    onApplySearch(item.label);
  }

  return (
    <section className="search-assist" aria-labelledby="search-assist-title">
      <h3 id="search-assist-title" className="search-assist-title">
        {t('search.assist.title')}
      </h3>
      {firstSpelling ? (
        <p className="search-assist-didyoumean">
          {t('search.didYouMean', { suggestion: firstSpelling.label })}{' '}
          <button type="button" className="link-button" onClick={() => applySuggestion(firstSpelling)}>
            {t('search.applySuggestion', { suggestion: firstSpelling.label })}
          </button>
        </p>
      ) : null}
      {remainingAssist.length > 0 || relaxations.length > 0 ? (
        <ul className="search-assist-list">
          {remainingAssist.map((item) => (
            <li key={`${item.kind}-${item.label}`}>
              <span>
                {t(item.kind === 'alias' ? 'search.assist.alias' : 'search.assist.spelling', {
                  suggestion: item.label,
                })}
              </span>
              <button type="button" className="link-button" onClick={() => applySuggestion(item)}>
                {t('search.applySuggestion', { suggestion: item.label })}
              </button>
            </li>
          ))}
          {relaxations.map((relaxed) => (
            <li key={relaxed.query}>
              <span>{t('search.assist.relax', { suggestion: relaxed.query })}</span>
              <button
                type="button"
                className="link-button"
                aria-label={`${t('search.assist.removeToken', { term: relaxed.term })} — ${t('search.applySuggestion', { suggestion: relaxed.query })}`}
                onClick={() => onApplySearch(relaxed.query)}
              >
                {t('search.applySuggestion', { suggestion: relaxed.query })}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {topAssistLabel ? (
        <p className="search-assist-spellhint">
          {t('search.assist.spellHint', { suggestion: topAssistLabel })}
        </p>
      ) : null}
      {hasActiveFilter ? <p className="search-assist-filters">{t('search.assist.filters')}</p> : null}
    </section>
  );
}
