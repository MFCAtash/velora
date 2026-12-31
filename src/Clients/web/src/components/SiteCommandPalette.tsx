import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { adminHasRole } from '../admin/adminMetrics';
import { fetchVehicleSuggestions, type VehicleSuggestion } from '../api/catalog';
import { api, type PublicArticleSummaryDto } from '../api/sdk';
import { useAuth } from '../auth/useAuth';
import { addRecentSearch, useDiscovery } from '../discovery/discoveryStore';
import { useExperience } from '../experience/experienceStore';
import { isEditableTarget, isModalOpen } from '../experience/keyboard';
import { useFeatureFlags } from '../flags/featureFlags';
import { useI18n } from '../i18n/useI18n';
import { useLocalizedNavigate } from '../i18n/useLocalizedNavigate';
import { normalizeSearchText } from '../search/searchText';
import { detectSmartPaste, specsSearchParams, type DetectedSpecs, type SmartPasteResult } from '../search/smartPaste';
import { themeIds, type ThemeId } from '../theme/themes';
import { themeLabelKeys } from '../theme/themeLabels';
import { setTheme, useTheme } from '../theme/themeStore';
import { CommandPalette, type CommandItem, type CommandStatus } from './ui/CommandPalette';

interface SuggestionState {
  key: string;
  vehicles: VehicleSuggestion[];
  articles: PublicArticleSummaryDto[];
  status: 'loading' | 'ready' | 'error';
}

const emptySuggestionState: SuggestionState = {
  key: '',
  vehicles: [],
  articles: [],
  status: 'ready',
};

/**
 * Header launcher for the quick-navigation palette. Shortcut: Ctrl+K / Cmd+K.
 * Items are real routes and allowed local actions; product suggestions come from
 * the server catalog API (never a local Fuse index), recent searches come from
 * the first-party discovery cookie, and admin routes stay hidden from visitors
 * who lack the staff role (the server remains the authority for authorization).
 */
export function SiteCommandPalette() {
  const { t, language, setLanguage, formatNumber } = useI18n();
  const { user } = useAuth();
  const navigate = useLocalizedNavigate();
  const discovery = useDiscovery();
  const { theme } = useTheme();
  const { effectiveCalm, reducedMotion, setCalm } = useExperience();
  const flags = useFeatureFlags().flags;
  const articlesEnabled = flags['content.articles'];
  const offlineEnabled = flags['content.offline-pack'];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestionState, setSuggestionState] = useState<SuggestionState>(emptySuggestionState);
  const [smart, setSmart] = useState<{ text: string; result: SmartPasteResult } | null>(null);
  const [vinCopied, setVinCopied] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setSmart(null);
    setVinCopied(false);
  }, []);

  const openPalette = useCallback(() => {
    setQuery('');
    setSmart(null);
    setVinCopied(false);
    setOpen(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      // Never steal the shortcut from text entry or another open modal (nested focus traps).
      if (isEditableTarget(event.target)) return;
      if (!open && isModalOpen()) return;
      event.preventDefault();
      if (open) close();
      else openPalette();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [close, open, openPalette]);

  // Reset the copied confirmation after a short delay; the effect cleanup cancels the timer
  // when the palette closes or unmounts.
  useEffect(() => {
    if (!vinCopied) return;
    const timer = window.setTimeout(() => setVinCopied(false), 2400);
    return () => window.clearTimeout(timer);
  }, [vinCopied]);

  const trimmed = query.trim();
  const queryKey = normalizeSearchText(trimmed);

  // Server-backed product and editorial suggestions: debounced, aborted on edit/close,
  // and keyed by the normalized query so stale results are never displayed. Article
  // search is requested only when the public content flag is enabled server-side.
  useEffect(() => {
    if (!open || queryKey.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSuggestionState({ key: queryKey, vehicles: [], articles: [], status: 'loading' });
      const vehicleRequest = fetchVehicleSuggestions(trimmed, controller.signal, 6);
      const articleRequest = articlesEnabled
        ? api.listPublicArticles(
            { locale: language, search: trimmed, page: 1, pageSize: 5 },
            controller.signal,
          )
        : Promise.resolve(null);
      void Promise.allSettled([vehicleRequest, articleRequest]).then(([vehicleResult, articleResult]) => {
        if (controller.signal.aborted) return;
        const vehicleFailed = vehicleResult.status === 'rejected';
        const articleFailed = articleResult.status === 'rejected';
        setSuggestionState({
          key: queryKey,
          vehicles: vehicleResult.status === 'fulfilled' ? vehicleResult.value : [],
          articles:
            articleResult.status === 'fulfilled' && articleResult.value
              ? articleResult.value.items
              : [],
          status: vehicleFailed || articleFailed ? 'error' : 'ready',
        });
      });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [articlesEnabled, language, open, queryKey, trimmed]);

  const currentSuggestions =
    queryKey.length >= 2 && suggestionState.key === queryKey ? suggestionState : null;
  const status: CommandStatus =
    queryKey.length >= 2 && (!currentSuggestions || currentSuggestions.status === 'loading')
      ? 'loading'
      : currentSuggestions?.status === 'error'
        ? 'error'
        : 'idle';
  const suggestions = useMemo(
    () => (currentSuggestions ? currentSuggestions.vehicles : []),
    [currentSuggestions]
  );
  const articleSuggestions = useMemo(
    () => (currentSuggestions ? currentSuggestions.articles : []),
    [currentSuggestions]
  );

  const routeItems = useMemo<CommandItem[]>(() => {
    const routes: { to: string; label: string; hint?: string; keywords: string[] }[] = [
      { to: '/', label: t('header.nav.home'), hint: '/', keywords: ['home', 'summer'] },
      { to: '/catalog', label: t('header.nav.catalog'), hint: '/catalog', keywords: ['catalog', 'brands'] },
      { to: '/favorites', label: t('header.nav.favorites'), hint: '/favorites', keywords: ['favorites', 'wishlist'] },
      { to: '/compare', label: t('compare.title'), hint: '/compare', keywords: ['compare'] },
      { to: '/garage', label: t('garage.title'), hint: '/garage', keywords: ['garage', 'collections'] },
      { to: '/cart', label: t('header.nav.cart'), hint: '/cart', keywords: ['cart'] },
      { to: '/sales', label: t('sales.title'), hint: '/sales', keywords: ['sales', 'quotation'] },
      { to: '/orders', label: t('orders.title'), hint: '/orders', keywords: ['orders', 'tracking'] },
      { to: '/alerts', label: t('alerts.title'), hint: '/alerts', keywords: ['alerts', 'notifications'] },
      { to: '/styleguide', label: t('command.route.styleguide'), hint: '/styleguide', keywords: ['styleguide', 'theme', 'studio', 'palette', 'contrast'] },
      { to: '/about', label: t('header.nav.about'), hint: '/about', keywords: ['about'] }
    ];
    if (articlesEnabled) {
      routes.push({ to: '/articles', label: t('command.route.articles'), hint: '/articles', keywords: ['articles', 'guides', 'content'] });
    }
    if (offlineEnabled) {
      routes.push({ to: '/offline', label: t('command.route.offline'), hint: '/offline', keywords: ['offline', 'pack', 'content'] });
    }
    if (user) {
      if (adminHasRole(user.roles)) {
        routes.push({ to: '/admin', label: t('admin.nav'), hint: '/admin', keywords: ['admin', 'staff'] });
      }
    } else {
      routes.push({ to: '/login', label: t('header.nav.account'), hint: '/login', keywords: ['login', 'register'] });
    }

    return routes.map((route) => ({
      id: `route:${route.to}`,
      label: route.label,
      hint: route.hint,
      keywords: route.keywords,
      group: t('command.group'),
      icon: route.to === '/' ? '⌂' : '›',
      run: () => navigate(route.to)
    }));
  }, [articlesEnabled, navigate, offlineEnabled, t, user]);

  const actionItems = useMemo<CommandItem[]>(() => {
    const nextTheme: ThemeId = themeIds[(themeIds.indexOf(theme) + 1) % themeIds.length] ?? themeIds[0];
    const actions: CommandItem[] = [
      {
        id: 'action:theme-next',
        label: t('command.action.themeNext', { theme: t(themeLabelKeys[nextTheme]) }),
        hint: t('command.hint.theme'),
        keywords: ['theme', 'palette', 'color', 'sunrise'],
        group: t('command.group.actions'),
        icon: '◐',
        run: () =>
          setTheme(
            nextTheme,
            typeof window === 'undefined' ? undefined : { x: window.innerWidth / 2, y: 28 }
          )
      },
      {
        id: 'action:language',
        label: language === 'fa' ? t('command.action.languageEn') : t('command.action.languageFa'),
        hint: t('command.hint.language'),
        keywords: ['language', 'locale', 'english', 'persian', 'farsi'],
        group: t('command.group.actions'),
        icon: 'A',
        run: () => setLanguage(language === 'fa' ? 'en' : 'fa')
      }
    ];
    if (!reducedMotion) {
      actions.push({
        id: 'action:calm',
        label: effectiveCalm ? t('command.action.calmOff') : t('command.action.calmOn'),
        hint: t('command.hint.calm'),
        keywords: ['calm', 'motion', 'reduce', 'animation'],
        group: t('command.group.actions'),
        icon: '◌',
        run: () => setCalm(!effectiveCalm)
      });
    }
    return actions;
  }, [effectiveCalm, language, reducedMotion, setCalm, setLanguage, t, theme]);

  const suggestionItems = useMemo<CommandItem[]>(
    () =>
      suggestions.map((suggestion, index) => {
        const isBrand = suggestion.kind === 'brand';
        const target = isBrand
          ? `/?brand=${encodeURIComponent(suggestion.value)}#catalog`
          : `/?search=${encodeURIComponent(suggestion.label)}#catalog`;
        return {
          id: `suggestion:${suggestion.kind}:${suggestion.value}:${index}`,
          label: suggestion.label,
          hint: suggestion.subtitle || t(isBrand ? 'command.hint.brand' : 'command.hint.vehicle'),
          keywords: [suggestion.kind, suggestion.brandSlug, suggestion.modelSlug ?? ''],
          group: t('command.group.products'),
          icon: isBrand ? '◆' : '›',
          serverMatched: true,
          run: () => {
            if (!isBrand) addRecentSearch(suggestion.label);
            navigate(target);
          }
        };
      }),
    [navigate, suggestions, t]
  );

  const articleItems = useMemo<CommandItem[]>(
    () =>
      articlesEnabled
        ? articleSuggestions.map((article) => ({
            id: `article:${article.id}`,
            label: article.title,
            hint: article.summary || t('command.hint.article'),
            keywords: [article.slug, article.locale],
            group: t('command.group.articles'),
            icon: '¶',
            serverMatched: true,
            run: () => navigate(`/articles/${article.slug}`),
          }))
        : [],
    [articleSuggestions, articlesEnabled, navigate, t]
  );

  const recentItems = useMemo<CommandItem[]>(
    () =>
      discovery.recentSearches.slice(0, 5).map((recent, index) => ({
        id: `recent:${index}:${recent}`,
        label: recent,
        hint: t('command.hint.recent'),
        keywords: ['recent', recent],
        group: t('command.group.recent'),
        icon: '↺',
        run: () => navigate(`/?search=${encodeURIComponent(recent)}#catalog`)
      })),
    [discovery.recentSearches, navigate, t]
  );

  const items = useMemo(
    () => [...routeItems, ...actionItems, ...suggestionItems, ...articleItems, ...recentItems],
    [actionItems, articleItems, recentItems, routeItems, suggestionItems]
  );

  function handleSmartPaste(raw: string): void {
    const result = detectSmartPaste(raw);
    setVinCopied(false);
    setSmart(result ? { text: raw, result } : null);
  }

  async function copyVin(vin: string): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(vin);
      setVinCopied(true);
    } catch {
      /* Clipboard is optional; the VIN remains visible for manual copy. */
    }
  }

  function applySpecs(specs: DetectedSpecs, raw: string): void {
    const params = specsSearchParams(specs, raw);
    close();
    navigate(params ? `/?${params}#catalog` : '/#catalog');
  }

  function renderSmartNotice(): ReactNode {
    if (!smart) return null;
    const { result, text } = smart;

    if (result.kind === 'vin') {
      return (
        <section className="command-smart" aria-label={t('command.smart.vin.title')}>
          <div className="command-smart-head">
            <strong>{t('command.smart.vin.title')}</strong>
            <code className="command-smart-vin">{result.vin}</code>
          </div>
          <p
            className={result.valid ? 'command-smart-status is-ok' : 'command-smart-status is-error'}
            role="status"
          >
            {!result.lengthOk
              ? t('command.smart.vin.invalidLength', { count: formatNumber(result.vin.length) })
              : !result.charsOk
                ? t('command.smart.vin.invalidChars')
                : t('command.smart.vin.valid')}
          </p>
          {result.valid ? (
            <p className="command-smart-status" role="status">
              {result.checksum === 'ok'
                ? t('command.smart.vin.checksumOk')
                : t('command.smart.vin.checksumWarn')}
            </p>
          ) : null}
          <p className="command-smart-note">{t('command.smart.vin.note')}</p>
          {result.valid ? (
            <div className="command-smart-actions">
              <button type="button" className="button" onClick={() => void copyVin(result.vin)}>
                {t('command.smart.vin.copy')}
              </button>
              {vinCopied ? (
                <span className="command-smart-status" role="status">
                  {t('command.smart.vin.copied')}
                </span>
              ) : null}
            </div>
          ) : null}
        </section>
      );
    }

    return (
      <section className="command-smart" aria-label={t('command.smart.specs.title')}>
        <div className="command-smart-head">
          <strong>{t('command.smart.specs.title')}</strong>
        </div>
        {result.none ? (
          <p className="command-smart-status" role="status">
            {t('command.smart.specs.none')}
          </p>
        ) : (
          <>
            <dl className="command-smart-list">
              {result.brand ? (
                <div>
                  <dt>{t('command.smart.specs.brand')}</dt>
                  <dd>{result.brand}</dd>
                </div>
              ) : null}
              {result.model ? (
                <div>
                  <dt>{t('command.smart.specs.model')}</dt>
                  <dd>{result.model}</dd>
                </div>
              ) : null}
              {result.year != null ? (
                <div>
                  <dt>{t('command.smart.specs.year')}</dt>
                  <dd>{result.year}</dd>
                </div>
              ) : null}
              {result.powerHp != null ? (
                <div>
                  <dt>{t('command.smart.specs.power')}</dt>
                  <dd>
                    {formatNumber(result.powerHp)} {t('command.smart.specs.powerUnit')}
                  </dd>
                </div>
              ) : null}
              {result.mileageKm != null ? (
                <div>
                  <dt>{t('command.smart.specs.mileage')}</dt>
                  <dd>
                    {formatNumber(result.mileageKm)} {t('command.smart.specs.mileageUnit')}
                  </dd>
                </div>
              ) : null}
              {result.fuel ? (
                <div>
                  <dt>{t('command.smart.specs.fuel')}</dt>
                  <dd>{result.fuel}</dd>
                </div>
              ) : null}
            </dl>
            <div className="command-smart-actions">
              <button type="button" className="button button-primary" onClick={() => applySpecs(result, text)}>
                {t('command.smart.specs.apply')}
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <>
      <button
        type="button"
        className="header-command"
        onClick={openPalette}
        aria-label={t('command.open')}
        aria-keyshortcuts="Control+K Meta+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${t('command.open')} (${t('command.shortcut')})`}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 4.5 4.5" />
        </svg>
      </button>
      <CommandPalette
        open={open}
        onClose={close}
        onQueryChange={(next) => {
          setQuery(next);
          if (
            smart &&
            normalizeSearchText(next).replace(/\s+/g, '') !==
              normalizeSearchText(smart.text).replace(/\s+/g, '')
          ) {
            setSmart(null);
            setVinCopied(false);
          }
        }}
        onPaste={handleSmartPaste}
        notice={renderSmartNotice()}
        items={items}
        status={status}
        label={t('command.title')}
        placeholder={t('command.placeholder')}
        empty={t('command.empty')}
        emptyHint={t('command.emptyHint')}
        loadingLabel={t('command.loading')}
        errorLabel={t('command.error')}
        closeLabel={t('command.close')}
        groupLabel={t('command.group')}
      />
    </>
  );
}
