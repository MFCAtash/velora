import { useEffect, type ReactNode } from 'react';
import { applyStoredTheme, refreshAutoTheme, useTheme } from './themeStore';

/**
 * Themes are applied through `data-theme` on `<html>`, so every component reads the
 * same CSS custom properties. The store keeps the choice in a cookie (browser
 * storage APIs are blocked by the client security lint). Light intensity is a
 * separate cookie, and automatic mode re-evaluates the local hour once a minute.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, autoTheme } = useTheme();

  useEffect(() => {
    // Re-assert after hydration so the meta colour matches the server-rendered `data-theme`.
    applyStoredTheme();
  }, [theme]);

  useEffect(() => {
    if (!autoTheme) return;
    const timer = window.setInterval(refreshAutoTheme, 60_000);
    return () => window.clearInterval(timer);
  }, [autoTheme]);

  return <>{children}</>;
}
