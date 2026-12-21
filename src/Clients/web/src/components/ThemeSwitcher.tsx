import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { themeIds, themeSwatches, type ThemeId } from '../theme/themes';
import { useTheme } from '../theme/themeStore';

const labelKeys: Record<ThemeId, MessageKey> = {
  obsidian: 'theme.obsidian',
  sapphire: 'theme.sapphire',
  rosso: 'theme.rosso',
  emerald: 'theme.emerald',
  bronze: 'theme.bronze',
  amethyst: 'theme.amethyst',
  monaco: 'theme.monaco',
  carbon: 'theme.carbon',
  bordeaux: 'theme.bordeaux',
  teal: 'theme.teal',
  aurora: 'theme.aurora',
  nebula: 'theme.nebula',
  voltage: 'theme.voltage',
  ember: 'theme.ember',
  solar: 'theme.solar',
  magenta: 'theme.magenta',
  indigo: 'theme.indigo',
  copper: 'theme.copper',
  holo: 'theme.holo',
  solaris: 'theme.solaris',
  abyss: 'theme.abyss',
  titanium: 'theme.titanium',
  velvet: 'theme.velvet'
};

function swatchStyle(id: ThemeId): CSSProperties {
  const swatch = themeSwatches[id];
  return {
    '--dot-core': swatch.core,
    '--dot-edge': swatch.edge,
    '--dot-accent': swatch.accent
  } as CSSProperties;
}

export function ThemeSwitcher() {
  const { t } = useI18n();
  const { theme, setTheme, previewTheme, clearThemePreview } = useTheme();

  return (
    <details className="theme-switch">
      <summary className="theme-switch-summary" title={t('theme.aria')}>
        <span className="theme-dot-current" style={swatchStyle(theme)} aria-hidden="true" />
        <span className="theme-switch-label">{t(labelKeys[theme])}</span>
        <span className="theme-switch-caret" aria-hidden="true">▾</span>
        <span className="visually-hidden">{t('theme.aria')}</span>
      </summary>
      <div className="theme-panel" role="group" aria-label={t('theme.aria')}>
        <p className="theme-panel-title">{t('theme.label')}</p>
        <div className="theme-panel-grid">
          {themeIds.map((id) => (
            <button
              key={id}
              type="button"
              data-theme-option={id}
              className={theme === id ? 'theme-option is-active' : 'theme-option'}
              aria-pressed={theme === id}
              onPointerEnter={() => previewTheme(id)}
              onPointerLeave={clearThemePreview}
              onFocus={() => previewTheme(id)}
              onBlur={clearThemePreview}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  clearThemePreview();
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  event.currentTarget.blur();
                }
              }}
              onClick={(event) => {
                setTheme(id);
                event.currentTarget.closest('details')?.removeAttribute('open');
              }}
            >
              <span className="theme-dot" style={swatchStyle(id)} aria-hidden="true" />
              <span className="theme-option-name">{t(labelKeys[id])}</span>
            </button>
          ))}
        </div>
        <p className="theme-panel-hint">{t('theme.previewHint')}</p>
      </div>
    </details>
  );
}