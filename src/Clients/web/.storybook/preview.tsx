import { useEffect, type ReactNode } from 'react';
/* eslint-disable react-refresh/only-export-components -- Storybook preview config is not a Fast Refresh module. */
import { definePreview } from '@storybook/react-vite';
import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../src/i18n/I18nProvider';
import { themeIds } from '../src/theme/themes';
import '../src/styles.css';

type Locale = 'fa' | 'en';

function StorybookCanvas({ children, theme, locale }: { children: ReactNode; theme: string; locale: Locale }) {
  // The palette selectors live in styles.css under [data-theme="…"], so the
  // decorator sets the attribute directly instead of touching cookies. The
  // real theme store is still readable outside a provider for components that
  // call useTheme().
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'en' ? 'ltr' : 'rtl';
  }, [theme, locale]);

  return (
    <MemoryRouter key={locale} initialEntries={[locale === 'en' ? '/en' : '/']}>
      <I18nProvider>{children}</I18nProvider>
    </MemoryRouter>
  );
}

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  parameters: {
    layout: 'centered',
    a11y: {
      options: {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']
        }
      }
    }
  },
  globalTypes: {
    theme: {
      description: 'Theme palette',
      toolbar: { title: 'Theme', icon: 'circlehollow', items: themeIds.map((id) => ({ value: id, title: id })) }
    },
    locale: {
      description: 'Locale',
      toolbar: { title: 'Locale', icon: 'globe', items: ['fa', 'en'] }
    }
  },
  initialGlobals: { theme: 'obsidian', locale: 'fa' },
  decorators: [
    (Story, context) => {
      const theme = (context.globals as { theme?: string }).theme ?? 'obsidian';
      const locale = ((context.globals as { locale?: string }).locale ?? 'fa') as Locale;
      return (
        <StorybookCanvas theme={theme} locale={locale}>
          <Story />
        </StorybookCanvas>
      );
    }
  ]
});