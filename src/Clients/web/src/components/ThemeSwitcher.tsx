import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { themeIds, themeSwatches, type ThemeId } from '../theme/themes';
import { useTheme } from '../theme/themeStore';

const labelKeys: Record<ThemeId, MessageKey> = {
  obsidian: 'theme.obsidian',
  ivory: 'theme.ivory',
  sapphire: 'theme.sapphire',
  rosso: 'theme.rosso'
};

export function ThemeSwitcher() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();

  return (
    <div className="theme-switch" role="group" aria-label={t('theme.aria')}>
      <span className="theme-switch-label" aria-hidden="true">
        {t('theme.label')}
      </span>
      {themeIds.map((id) => {
        const swatch = themeSwatches[id];
        const style = {
          '--dot-core': swatch.core,
          '--dot-edge': swatch.edge,
          '--dot-accent': swatch.accent
        } as CSSProperties;

        return (
          <button
            key={id}
            type="button"
            className={theme === id ? 'theme-dot is-active' : 'theme-dot'}
            style={style}
            aria-pressed={theme === id}
            aria-label={t(labelKeys[id])}
            title={t(labelKeys[id])}
            onClick={() => setTheme(id)}
          >
            <span aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
