import { useEffect, type ReactNode } from 'react';
import { applyStoredTheme, refreshAutoTheme, refreshSystemTheme, useTheme } from './themeStore';

/**
 * Themes are applied through `data-theme` on `<html>`, so every component reads the
 * same CSS custom properties. The store keeps the choice in a cookie (browser
 * storage APIs are blocked by the client security lint). Light intensity, finish,
 * halo speed, reflection angle and high contrast are separate cookies; automatic
 * mode re-evaluates the local hour once a minute and the OS scheme on change.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, autoTheme, systemTheme } = useTheme();

  useEffect(() => {
    // Re-assert after hydration so the meta colour matches the server-rendered `data-theme`.
    applyStoredTheme();
  }, [theme]);

  useEffect(() => {
    if (!autoTheme) return;
    const timer = window.setInterval(refreshAutoTheme, 60_000);
    return () => window.clearInterval(timer);
  }, [autoTheme]);

  useEffect(() => {
    if (!systemTheme) return;
    const query = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!query) return;
    const sync = () => refreshSystemTheme();
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, [systemTheme]);

  return <>{children}</>;
}