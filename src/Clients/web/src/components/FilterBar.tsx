import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fetchVehicleSuggestions, type VehicleSuggestion } from '../api/catalog';
import type { Brand } from '../api/catalog';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import {
  addRecentSearch,
  clearRecentSearches,
  trackEngagement,
  useDiscovery,
  type SavedSearch,
} from '../discovery/discoveryStore';
import {
  clearSavedSearchesWithToast,
  removeSavedSearchWithToast,
  saveSearchWithToast
} from '../discovery/discoveryToasts';
import type { SearchSegment, StructuredSearchResult } from '../search/structuredSearch';

export type ViewMode = 'grid' | 'list';
export type SortOrder = 'relevance' | 'brand' | 'model' | 'year' | 'power';

interface FilterBarProps {
  brands: Brand[];
  activeBrand: string;
  search: string;
  bodyType: string;
  fuelType: string;
  structured: StructuredSearchResult;
  explicitSegments: SearchSegment[];
  onRemoveSegment: (segment: SearchSegment) => void;
  onReplaceSegment: (segment: SearchSegment, value: string) => void;
  bodyTypeOptions: string[];
  fuelTypeOptions: string[];
  onBrandChange: (slug: string) => void;
  onSearchChange: (value: string) => void;
  onBodyTypeChange: (value: string) => void;
  onFuelTypeChange: (value: string) => void;
  sort: SortOrder;
  onSortChange: (value: SortOrder) => void;
  view: ViewMode;
  onViewChange: (value: ViewMode) => void;
  currentParams: Record<string, string>;
  onRestoreSaved: (saved: SavedSearch) => void;
  onClearFilters: () => void;
}

const suggestionLabelKeys: Record<string, MessageKey> = {
  brand: 'filter.suggestion.brand',
  model: 'filter.suggestion.model',
  trim: 'filter.suggestion.trim',
  vehicle: 'filter.suggestion.vehicle',
};

const segmentKindKeys: Record<SearchSegment['kind'], MessageKey> = {
  brand: 'search.structured.kind.brand',
  model: 'search.structured.kind.model',
  year: 'search.structured.kind.year',
  price: 'search.structured.kind.price',
  body: 'search.structured.kind.body',
  fuel: 'search.structured.kind.fuel',
  transmission: 'search.structured.kind.transmission',
  unknown: 'search.structured.kind.unknown',
};

export function FilterBar({
  brands,
  activeBrand,
  search,
  bodyType,
  fuelType,
  structured,
  explicitSegments,
  onRemoveSegment,
  onReplaceSegment,
  bodyTypeOptions,
  fuelTypeOptions,
  onBrandChange,
  onSearchChange,
  onBodyTypeChange,
  onFuelTypeChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  currentParams,
  onRestoreSaved,
  onClearFilters,
}: FilterBarProps) {
  const { t, formatNumber } = useI18n();
  const discovery = useDiscovery();
  const fieldPrefix = useId();
  const [saveName, setSaveName] = useState('');
  const [suggestions, setSuggestions] = useState<VehicleSuggestion[]>([]);
  const [suggestionsQuery, setSuggestionsQuery] = useState('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const editDoneRef = useRef(false);

  const trimmedSearch = search.trim();
  const allSegments = useMemo(
    () => [...structured.segments, ...explicitSegments],
    [explicitSegments, structured.segments]
  );
  const structuredHints = structured.segments.filter((segment) => segment.suggestions.length > 0);

  function beginEdit(segment: SearchSegment): void {
    editDoneRef.current = false;
    setEditing({ id: segment.id, value: segment.raw });
    window.requestAnimationFrame(() => {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    });
  }

  function cancelEdit(): void {
    editDoneRef.current = true;
    setEditing(null);
  }

  function commitEdit(segment: SearchSegment): void {
    if (!editing || editDoneRef.current) return;
    editDoneRef.current = true;
    const nextValue = editing.value.trim();
    setEditing(null);
    if (nextValue !== segment.raw) onReplaceSegment(segment, nextValue);
  }

  // Suggestions are only valid for the query they were fetched for. Deriving the visible list
  // (rather than clearing state inside the effect) keeps it honest while typing and avoids a
  // synchronous set-state-in-effect.
  const suggestionItems =
    trimmedSearch.length >= 2 && suggestionsQuery === trimmedSearch ? suggestions : [];
  const activeIndex =
    activeSuggestion >= 0 && activeSuggestion < suggestionItems.length ? activeSuggestion : -1;

  useEffect(() => {
    if (trimmedSearch.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchVehicleSuggestions(trimmedSearch, controller.signal, 8)
        .then((items) => {
          if (!controller.signal.aborted) {
            setSuggestions(items);
            setSuggestionsQuery(trimmedSearch);
            setActiveSuggestion(-1);
            setSuggestionsOpen(searchInputRef.current === document.activeElement);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setSuggestionsQuery(trimmedSearch);
            setActiveSuggestion(-1);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedSearch]);

  const suggestionKindLabel = useMemo(
    () => (kind: string) => t(suggestionLabelKeys[kind] ?? 'filter.suggestion.vehicle'),
    [t],
  );

  const segmentKindLabel = useMemo(
    () => (kind: SearchSegment['kind']) => t(segmentKindKeys[kind]),
    [t],
  );

  function rememberSearch(value: string): void {
    if (value.trim().length >= 2) addRecentSearch(value);
  }

  function applySuggestion(suggestion: VehicleSuggestion): void {
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
    trackEngagement('Suggestion', suggestion.kind === 'vehicle' ? suggestion.value : undefined);

    if (suggestion.kind === 'brand') {
      onBrandChange(suggestion.value);
      onSearchChange('');
      return;
    }

    onSearchChange(suggestion.label);
    rememberSearch(suggestion.label);
  }

  function moveActiveSuggestion(direction: 1 | -1): void {
    if (suggestionItems.length === 0) return;
    setSuggestionsOpen(true);
    setActiveSuggestion((current) => {
      if (direction === 1) return current < 0 ? 0 : (current + 1) % suggestionItems.length;
      return current <= 0 ? suggestionItems.length - 1 : current - 1;
    });
  }

  function handleSaveSearch(): void {
    const name = saveName.trim() || trimmedSearch || t('filter.saved.name');
    saveSearchWithToast(name, currentParams);
    trackEngagement('SavedSearch');
    setSaveName('');
  }

  return (
    <div className="filter-panel">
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

        <div className="search-wrap">
          <Input
            ref={searchInputRef}
            id={`${fieldPrefix}-search`}
            type="search"
            hideLabel
            label={t('filter.search.label')}
            fieldClassName="search-field"
            className="search-input"
            leading={
              <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
                <path
                  d="M10.5 3a7.5 7.5 0 1 0 4.55 13.46l4.24 4.25 1.42-1.42-4.25-4.24A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"
                  fill="currentColor"
                />
              </svg>
            }
            value={search}
            placeholder={t('filter.search.placeholder')}
            onChange={(event) => onSearchChange(event.target.value)}
            onFocus={() => suggestionItems.length > 0 && setSuggestionsOpen(true)}
            onBlur={() => {
              rememberSearch(trimmedSearch);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                if (suggestionsOpen) {
                  // Dismiss the list without letting the browser clear the search field.
                  event.preventDefault();
                }
                setSuggestionsOpen(false);
                setActiveSuggestion(-1);
                return;
              }
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                if (suggestionItems.length === 0) return;
                event.preventDefault();
                moveActiveSuggestion(event.key === 'ArrowDown' ? 1 : -1);
                return;
              }
              if (event.key === 'Enter' && suggestionsOpen && activeIndex >= 0) {
                const suggestion = suggestionItems[activeIndex];
                if (suggestion) {
                  event.preventDefault();
                  applySuggestion(suggestion);
                }
              }
            }}
            aria-label={t('filter.search.label')}
            aria-expanded={suggestionsOpen}
            aria-controls={
              suggestionsOpen && suggestionItems.length > 0 ? 'vehicle-search-suggestions' : undefined
            }
            aria-activedescendant={
              suggestionsOpen && activeIndex >= 0 ? `vehicle-search-suggestion-${activeIndex}` : undefined
            }
            role="combobox"
            dir="auto"
            autoComplete="off"
            spellCheck={false}
          />

          {allSegments.length > 0 ? (
            <div className="search-chips" role="group" aria-label={t('search.chips.aria')}>
              {allSegments.map((segment) =>
                editing?.id === segment.id ? (
                  <span key={segment.id} className="search-chip-editor">
                    <input
                      ref={editInputRef}
                      type="text"
                      className="search-chip-input"
                      aria-label={t('search.chips.editInput', { term: segment.raw })}
                      value={editing.value}
                      onChange={(event) =>
                        setEditing((current) =>
                          current ? { ...current, value: event.target.value } : current
                        )
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          commitEdit(segment);
                        } else if (event.key === 'Escape') {
                          event.preventDefault();
                          cancelEdit();
                        }
                      }}
                      onBlur={() => commitEdit(segment)}
                      dir="auto"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </span>
                ) : (
                  <span key={segment.id} className="search-chip-item">
                    <span className="search-chip-kind">{segmentKindLabel(segment.kind)}</span>
                    <button
                      type="button"
                      className="chip search-chip"
                      aria-label={t('search.chips.remove', { term: segment.raw })}
                      onClick={() => onRemoveSegment(segment)}
                    >
                      <span>{segment.raw}</span>
                      <svg
                        className="search-chip-close"
                        viewBox="0 0 12 12"
                        width="10"
                        height="10"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 2l8 8M10 2l-8 8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="search-chip-edit"
                      aria-label={t('search.chips.edit', { term: segment.raw })}
                      onClick={() => beginEdit(segment)}
                    >
                      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
                        <path
                          d="M11.5 1.5l3 3-8.5 8.5-3.5.5.5-3.5 8.5-8.5z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </span>
                )
              )}
            </div>
          ) : null}

          {structuredHints.length > 0 ? (
            <div className="search-structured-hints">
              {structuredHints.map((segment) => (
                <div
                  key={segment.id}
                  className="search-structured-hint"
                  role="group"
                  aria-label={t('search.structured.suggestions.aria', { term: segment.raw })}
                >
                  <span className="search-structured-hint-term">{segment.raw}</span>
                  <span className="search-structured-suggestions">
                    {segment.suggestions.map((suggestion) => (
                      <button
                        key={`${suggestion.kind}-${suggestion.value}`}
                        type="button"
                        className="chip"
                        aria-label={t('search.structured.suggestApply', {
                          suggestion: suggestion.label,
                        })}
                        onClick={() => onReplaceSegment(segment, suggestion.replacement)}
                      >
                        {suggestion.label}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {structured.price ? (
            <p className="search-structured-note" role="note">
              {t('search.structured.priceNote', { query: structured.price.raw })}
            </p>
          ) : null}

          {suggestionsOpen && suggestionItems.length > 0 ? (
            <ul className="suggestion-list" id="vehicle-search-suggestions" role="listbox" aria-label={t('filter.autocomplete.aria')}>
              {suggestionItems.map((suggestion, index) => (
                <li
                  key={`${suggestion.kind}-${suggestion.value}-${index}`}
                  role="presentation"
                  className={index === activeIndex ? 'is-active' : undefined}
                >
                  <button
                    type="button"
                    id={`vehicle-search-suggestion-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveSuggestion(index)}
                    onClick={() => applySuggestion(suggestion)}
                  >
                    <span className="suggestion-kind">{suggestionKindLabel(suggestion.kind)}</span>
                    <strong>{suggestion.label}</strong>
                    {suggestion.subtitle ? <small>{suggestion.subtitle}</small> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="filter-row filter-row-advanced">
        <Select
          id={`${fieldPrefix}-body-type`}
          label={t('filter.bodyType')}
          fieldClassName="select-field"
          value={bodyType}
          options={[
            { value: '', label: t('filter.allBodyTypes') },
            ...bodyTypeOptions.map((option) => ({ value: option, label: option }))
          ]}
          onChange={(event) => onBodyTypeChange(event.target.value)}
        />

        <Select
          id={`${fieldPrefix}-fuel-type`}
          label={t('filter.fuelType')}
          fieldClassName="select-field"
          value={fuelType}
          options={[
            { value: '', label: t('filter.allFuelTypes') },
            ...fuelTypeOptions.map((option) => ({ value: option, label: option }))
          ]}
          onChange={(event) => onFuelTypeChange(event.target.value)}
        />

        <Select
          id={`${fieldPrefix}-sort`}
          label={t('filter.sort')}
          fieldClassName="select-field"
          value={sort}
          options={[
            { value: 'relevance', label: t('filter.sort.relevance') },
            { value: 'brand', label: t('filter.sort.brand') },
            { value: 'model', label: t('filter.sort.model') },
            { value: 'year', label: t('filter.sort.year') },
            { value: 'power', label: t('filter.sort.power') }
          ]}
          onChange={(event) => onSortChange(event.target.value as SortOrder)}
        />

        <div className="view-toggle" role="group" aria-label={t('filter.view')}>
          <span className="view-toggle-label">{t('filter.view')}</span>
          <button type="button" className={view === 'grid' ? 'is-active' : ''} aria-pressed={view === 'grid'} onClick={() => { setSuggestionsOpen(false); onViewChange('grid'); }}>
            {t('filter.view.grid')}
          </button>
          <button type="button" className={view === 'list' ? 'is-active' : ''} aria-pressed={view === 'list'} onClick={() => { setSuggestionsOpen(false); onViewChange('list'); }}>
            {t('filter.view.list')}
          </button>
        </div>
      </div>

      <div className="filter-row discovery-search">
        {discovery.recentSearches.length > 0 ? (
          <section className="recent-searches" aria-label={t('filter.recent')}>
            <div className="recent-header">
              <span>{t('filter.recent')}</span>
              <button type="button" className="link-button" onClick={clearRecentSearches}>{t('filter.recent.clear')}</button>
            </div>
            <div className="chip-row">
              {discovery.recentSearches.map((recent) => (
                <button key={recent} type="button" className="chip" onClick={() => { onSearchChange(recent); rememberSearch(recent); }}>
                  {recent}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="saved-searches" aria-label={t('filter.saved')}>
          <div className="saved-header">
            <span>{t('filter.saved')}</span>
            {discovery.savedSearches.length > 0 ? (
              <button
                type="button"
                className="link-button"
                onClick={() => clearSavedSearchesWithToast(formatNumber)}
              >
                {t('filter.saved.clear')}
              </button>
            ) : null}
          </div>
          <form
            className="save-search-form"
            onSubmit={(event) => { event.preventDefault(); handleSaveSearch(); }}
          >
            <Input
              id={`${fieldPrefix}-save-name`}
              label={t('filter.saved.name')}
              hideLabel
              value={saveName}
              placeholder={t('filter.saved.namePlaceholder')}
              onChange={(event) => setSaveName(event.target.value)}
            />
            <button type="submit" className="button" disabled={!trimmedSearch && !saveName.trim()}>{t('filter.saved.save')}</button>
          </form>

          {discovery.savedSearches.length === 0 ? (
            <p className="muted-note">{t('filter.saved.empty')}</p>
          ) : (
            <ul className="saved-list">
              {discovery.savedSearches.map((saved) => (
                <li key={saved.id}>
                  <button type="button" className="link-button saved-restore" onClick={() => { onRestoreSaved(saved); trackEngagement('SavedSearch'); }}>
                    {saved.name}
                  </button>
                  <span className="saved-params">
                    {Object.entries(saved.params).map(([key, value]) => `${key}: ${value}`).join(' · ')}
                  </span>
                  <button type="button" className="link-button danger-link" onClick={() => removeSavedSearchWithToast(saved.id)}>{t('filter.saved.remove')}</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button type="button" className="button button-ghost clear-filters" onClick={onClearFilters}>{t('filter.clear')}</button>
      </div>
    </div>
  );
}
