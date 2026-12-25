import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminHasRole } from '../admin/adminMetrics';
import { fetchVehicleSuggestions, type VehicleSuggestion } from '../api/catalog';
import { useAuth } from '../auth/useAuth';
import { addRecentSearch, useDiscovery } from '../discovery/discoveryStore';
import { useExperience } from '../experience/experienceStore';
import { useI18n } from '../i18n/useI18n';
import { useLocalizedNavigate } from '../i18n/useLocalizedNavigate';
import { normalizeSearchText } from '../search/searchText';
import { themeIds, type ThemeId } from '../theme/themes';
import { themeLabelKeys } from '../theme/themeLabels';
import { setTheme, useTheme } from '../theme/themeStore';
import { CommandPalette, type CommandItem, type CommandStatus } from './ui/CommandPalette';

interface SuggestionState {
  key: string;
  items: VehicleSuggestion[];
  status: 'loading' | 'ready' | 'error';
}

const emptySuggestionState: SuggestionState = { key: '', items: [], status: 'ready' };

/**
 * Header launcher for the quick-navigation palette. Shortcut: Ctrl+K / Cmd+K.
 * Items are real routes and allowed local actions; product suggestions come from
 * the server catalog API (never a local Fuse index), recent searches come from
 * the first-party discovery cookie, and admin routes stay hidden from visitors
 * who lack the staff role (the server remains the authority for authorization).
 */
export function SiteCommandPalette() {
  const { t, language, setLanguage } = useI18n();
  const { user } = useAuth();
  const navigate = useLocalizedNavigate();
  const discovery = useDiscovery();
  const { theme } = useTheme();
  const { effectiveCalm, reducedMotion, setCalm } = useExperience();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestionState, setSuggestionState] = useState<SuggestionState>(emptySuggestionState);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  const openPalette = useCallback(() => {
    setQuery('');
    setOpen(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openPalette();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openPalette]);

  const trimmed = query.trim();
  const queryKey = normalizeSearchText(trimmed);

  // Server-backed product suggestions: debounced, aborted on edit/close, and
  // keyed by the normalized query so stale results are never displayed.
  useEffect(() => {
    if (!open || queryKey.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSuggestionState({ key: queryKey, items: [], status: 'loading' });
      fetchVehicleSuggestions(trimmed, controller.signal, 6)
        .then((items) => {
          if (!controller.signal.aborted) {
            setSuggestionState({ key: queryKey, items, status: 'ready' });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestionState({ key: queryKey, items: [], status: 'error' });
          }
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, queryKey, trimmed]);

  const currentSuggestions =
    queryKey.length >= 2 && suggestionState.key === queryKey ? suggestionState : null;
  const status: CommandStatus =
    queryKey.length >= 2 && (!currentSuggestions || currentSuggestions.status === 'loading')
      ? 'loading'
      : currentSuggestions?.status === 'error'
        ? 'error'
        : 'idle';
  const suggestions = useMemo(
    () => (currentSuggestions?.status === 'ready' ? currentSuggestions.items : []),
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
  }, [navigate, t, user]);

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
    () => [...routeItems, ...actionItems, ...suggestionItems, ...recentItems],
    [actionItems, recentItems, routeItems, suggestionItems]
  );

  return (
    <>
      <button
        type="button"
        className="header-command"
        onClick={openPalette}
        aria-label={t('command.open')}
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
        onQueryChange={setQuery}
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
