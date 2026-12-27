import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';
import { themeIds, themeSwatches, type ThemeId } from '../theme/themes';
import { themeLabelKeys } from '../theme/themeLabels';
import { lightRecipeIds, lightRecipes } from '../theme/lightRecipes';
import { themeOriginFromElement, useTheme } from '../theme/themeStore';

const labelKeys = themeLabelKeys;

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
  const {
    theme,
    activeLightRecipe,
    setTheme,
    applyLightRecipe,
    previewTheme,
    clearThemePreview
  } = useTheme();

  return (
    <details className="theme-switch">
      <summary className="theme-switch-summary" title={t('theme.aria')}>
        <span className="theme-dot-current" style={swatchStyle(theme)} aria-hidden="true" />
        <span className="theme-switch-label">{t(labelKeys[theme])}</span>
        <span className="theme-switch-caret" aria-hidden="true">▾</span>
        <span className="visually-hidden">{t('theme.aria')}</span>
      </summary>
      <div className="theme-panel" role="group" aria-label={t('theme.aria')}>
        <p className="theme-panel-title">{t('recipe.label')}</p>
        <div className="recipe-panel-grid" role="group" aria-label={t('recipe.label')}>
          {lightRecipeIds.map((id) => {
            const active = activeLightRecipe === id;
            const palette = lightRecipes[id].palette;
            return (
              <button
                key={id}
                type="button"
                data-recipe-option={id}
                className={active ? 'recipe-option is-active' : 'recipe-option'}
                aria-pressed={active}
                onClick={(event) => {
                  applyLightRecipe(id, themeOriginFromElement(event.currentTarget));
                  event.currentTarget.closest('details')?.removeAttribute('open');
                }}
              >
                <span className="theme-dot" style={swatchStyle(palette)} aria-hidden="true" />
                <span className="recipe-option-name">{t(labelKeys[palette])}</span>
              </button>
            );
          })}
        </div>
        <p className="theme-panel-hint">{t('recipe.switcherHint')}</p>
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
                setTheme(id, themeOriginFromElement(event.currentTarget));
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
