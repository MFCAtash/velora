import { useEffect, type ReactNode } from 'react';
import { applyStoredTheme, useTheme } from './themeStore';

/**
 * Themes are applied through `data-theme` on `<html>`, so every component reads the
 * same CSS custom properties. The store keeps the choice in a cookie (browser
 * storage APIs are blocked by the client security lint).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme();

  useEffect(() => {
    // Re-assert after hydration so the meta colour matches the server-rendered `data-theme`.
    applyStoredTheme();
  }, [theme]);

  return <>{children}</>;
}
