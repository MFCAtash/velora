import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { I18nContext, type I18nValue, type Variables } from './I18nContext';
import { languageFromPath, switchLanguageLocation } from './locale';
import { messages, type Language } from './messages';
import { navigateWithViewTransition } from '../navigation/viewTransition';

function interpolate(template: string, variables?: Variables): string {
  if (!variables) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in variables ? String(variables[name]) : match
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  // The URL is the single source of truth: `/en/...` is English/LTR, everything else is
  // Persian/RTL. This keeps the prerendered language and the hydrated language identical.
  const language = languageFromPath(location.pathname);
  const dir: 'rtl' | 'ltr' = language === 'fa' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  // Legacy `?lang=` links and redundant `?lang=fa` normalize to the canonical path prefix.
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === null) return;
    const next: Language = requested.toLowerCase() === 'en' ? 'en' : 'fa';
    const target = switchLanguageLocation(location, next);
    navigateWithViewTransition(navigate, target, { replace: true });
  }, [location, navigate]);

  const setLanguage = useCallback(
    (next: Language) => {
      const target = switchLanguageLocation(location, next);
      const targetUrl = new URL(target, 'http://locale.local');
      const currentUrl = new URL(`${location.pathname}${location.search}${location.hash}`, 'http://locale.local');
      if (targetUrl.pathname === currentUrl.pathname && targetUrl.search === currentUrl.search) return;
      navigateWithViewTransition(navigate, target);
    },
    [location, navigate]
  );

  const t = useCallback(
    (key: keyof typeof messages.fa, variables?: Variables) =>
      interpolate(messages[language][key], variables),
    [language]
  );

  const formatNumber = useMemo(() => {
    const formatter = new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US');
    return (value: number) => formatter.format(value);
  }, [language]);

  const formatDate = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', {
      dateStyle: 'medium'
    });
    return (value: string | Date) => {
      const date = value instanceof Date ? value : new Date(value);
      return Number.isNaN(date.getTime()) ? '' : formatter.format(date);
    };
  }, [language]);

  const formatDateTime = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
    return (value: string | Date) => {
      const date = value instanceof Date ? value : new Date(value);
      return Number.isNaN(date.getTime()) ? '' : formatter.format(date);
    };
  }, [language]);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      dir,
      t,
      formatNumber,
      formatDate,
      formatDateTime,
      setLanguage
    }),
    [language, dir, t, formatNumber, formatDate, formatDateTime, setLanguage]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
