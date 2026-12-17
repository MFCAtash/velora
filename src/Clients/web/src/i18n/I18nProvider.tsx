import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nContext, type I18nValue, type Variables } from './I18nContext';
import { messages, type Language } from './messages';

function readInitialLanguage(): Language {
  // SSR/SSG-safe: no `window` on the server. `lang` query is read client-side after hydration.
  if (typeof window === 'undefined') return 'fa';
  const requested = new URLSearchParams(window.location.search).get('lang');
  return requested === 'en' ? 'en' : 'fa';
}

function interpolate(template: string, variables?: Variables): string {
  if (!variables) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in variables ? String(variables[name]) : match
  );
}

export function I18nProvider({ children, initialLanguage }: { children: ReactNode; initialLanguage?: Language }) {
  const [language, setLanguage] = useState<Language>(initialLanguage ?? readInitialLanguage);

  useEffect(() => {
    // Hydration starts in the server-rendered language; honour `?lang=` right afterwards
    // so the first client render still matches the prerendered markup.
    if (!initialLanguage || typeof window === 'undefined') return;
    const requested = new URLSearchParams(window.location.search).get('lang');
    const next: Language = requested === 'en' ? 'en' : 'fa';
    if (next === initialLanguage) return;
    const timer = window.setTimeout(() => setLanguage(next), 0);
    return () => window.clearTimeout(timer);
  }, [initialLanguage]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    const url = new URL(window.location.href);
    url.searchParams.set('lang', language);
    window.history.replaceState(null, '', url);
  }, [language]);

  const t = useCallback(
    (key: keyof typeof messages.fa, variables?: Variables) =>
      interpolate(messages[language][key], variables),
    [language]
  );

  const formatNumber = useMemo(() => {
    const formatter = new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US');
    return (value: number) => formatter.format(value);
  }, [language]);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      dir: language === 'fa' ? 'rtl' : 'ltr',
      t,
      formatNumber,
      setLanguage
    }),
    [language, t, formatNumber]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
