import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { BrandMark } from './BrandMark';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import {
  contrastPairs,
  measureContrast,
  readTokenBlock,
  validateContrast,
  type ContrastResult
} from '../theme/contrast';
import {
  defaultReflectAngle,
  isLightTheme,
  themeIds,
  themeSwatches,
  type Finish,
  type HaloSpeed,
  type LightIntensity,
  type ThemeId
} from '../theme/themes';
import { lightRecipeNoteKeys, themeLabelKeys } from '../theme/themeLabels';
import {
  lightRecipeIds,
  lightRecipes,
  type LightRecipeId
} from '../theme/lightRecipes';
import { canonicalizePaletteShare } from '../theme/paletteShare';
import { themeOriginFromElement, useTheme } from '../theme/themeStore';

interface PreviewPaneProps {
  id: ThemeId;
  label: string;
  intensity: LightIntensity;
  finish: Finish;
  halo: HaloSpeed;
  angle: number;
  highContrast: boolean;
  recipeId?: LightRecipeId;
}

function PreviewPane({
  id,
  label,
  intensity,
  finish,
  halo,
  angle,
  highContrast,
  recipeId
}: PreviewPaneProps) {
  const { t, formatNumber } = useI18n();

  return (
    <div
      className="theme-preview"
      data-theme={id}
      data-theme-preview={id}
      data-light={intensity}
      data-finish={finish}
      data-halo={halo}
      data-recipe={recipeId}
      data-contrast={highContrast ? 'more' : undefined}
      style={{ '--reflect-angle': `${angle}deg` } as CSSProperties}
      role="group"
      aria-label={label}
    >
      <div className="theme-preview-head">
        <span className="theme-preview-chip">{label}</span>
        <BrandMark interactive={false} className="theme-preview-mark" />
      </div>
      <h3 className="theme-preview-title">{t('themeStudio.previewTitle')}</h3>
      <p className="theme-preview-body">{t('themeStudio.previewBody')}</p>
      <div className="theme-preview-row">
        <span className="theme-preview-price">
          {t('themeStudio.previewPrice', { amount: formatNumber(98500) })}
        </span>
        <span className="theme-preview-chip">{t('themeStudio.previewBadge')}</span>
      </div>
      <div className="theme-preview-field">{t('themeStudio.previewField')}</div>
      <span className="theme-preview-cta">{t('themeStudio.previewCta')}</span>
      <p className="theme-preview-note">{t('themeStudio.previewNote')}</p>
    </div>
  );
}

function paletteLabel(id: ThemeId): MessageKey {
  return themeLabelKeys[id];
}

const finishLabels: Record<Finish, MessageKey> = {
  matte: 'preference.finish.matte',
  glass: 'preference.finish.glass',
  chrome: 'preference.finish.chrome'
};

const intensityLabels: Record<LightIntensity, MessageKey> = {
  soft: 'preference.light.soft',
  balanced: 'preference.light.balanced',
  cinematic: 'preference.light.cinematic'
};

const haloLabels: Record<HaloSpeed, MessageKey> = {
  off: 'preference.halo.off',
  slow: 'preference.halo.slow',
  normal: 'preference.halo.normal',
  fast: 'preference.halo.fast'
};

function recipeSwatchStyle(id: LightRecipeId): CSSProperties {
  const swatch = themeSwatches[lightRecipes[id].palette];
  return {
    '--dot-core': swatch.core,
    '--dot-edge': swatch.edge,
    '--dot-accent': swatch.accent
  } as CSSProperties;
}

function statusKey(result: ContrastResult): MessageKey {
  if (result.ratio == null) return 'themeStudio.fail';
  if (result.ratio < result.minimum) return 'themeStudio.fail';
  return result.ratio >= 7 ? 'themeStudio.aaa' : 'themeStudio.pass';
}

/**
 * Theme Studio inside `/styleguide`: choose two palettes or a Light Recipe,
 * compare realistic surfaces side by side, read live contrast ratios computed
 * from the same CSS tokens the browser paints, share the comparison through
 * `?a=&b=&recipe=` and copy the token block. Nothing here changes the saved
 * theme or effects until "apply" is pressed.
 */
export function ThemeStudio() {
  const { t, formatNumber } = useI18n();
  const { theme, activeLightRecipe, setTheme, applyLightRecipe } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [results, setResults] = useState<ContrastResult[]>(() =>
    contrastPairs.map((pair) => ({ ...pair, ratio: null, passes: false }))
  );
  const [tokens, setTokens] = useState('');
  const [reduceEffects, setReduceEffects] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [copied, setCopied] = useState<'link' | 'tokens' | null>(null);

  const canonical = canonicalizePaletteShare(searchParams);
  const selectedRecipe = canonical.recipe ? lightRecipes[canonical.recipe] : null;
  const paletteA: ThemeId = selectedRecipe
    ? selectedRecipe.palette
    : canonical.paletteA ?? theme;
  const fallbackB: ThemeId = isLightTheme(paletteA) ? 'obsidian' : 'pearl-daylight';
  const paletteB: ThemeId = canonical.paletteB ?? fallbackB;

  // Shared links are untrusted input: strip unknown ids and canonicalize the URL in place,
  // matching the server-side guard so both layers agree.
  useEffect(() => {
    const next = canonicalizePaletteShare(searchParams);
    if (next.changed) setSearchParams(next.search, { replace: true });
  }, [searchParams, setSearchParams]);

  function choose(slot: 'a' | 'b', value: ThemeId) {
    const next = new URLSearchParams(searchParams);
    next.set(slot, value);
    if (slot === 'a') next.delete('recipe');
    setSearchParams(next, { replace: true });
  }

  function chooseRecipe(id: LightRecipeId) {
    const next = new URLSearchParams(searchParams);
    next.set('a', lightRecipes[id].palette);
    next.set('recipe', id);
    setSearchParams(next, { replace: true });
  }

  function swap() {
    const next = new URLSearchParams(searchParams);
    next.set('a', paletteB);
    next.set('b', paletteA);
    next.delete('recipe');
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    const probe = probeRef.current;
    setResults(measureContrast(probe));
    setTokens(readTokenBlock(probe));
  }, [paletteA]);

  const recipeQuery = selectedRecipe ? `&recipe=${selectedRecipe.id}` : '';
  const shareLink =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}${window.location.pathname}?a=${paletteA}&b=${paletteB}${recipeQuery}`;

  async function copy(kind: 'link' | 'tokens') {
    const text =
      kind === 'link' ? shareLink : tokens || readTokenBlock(probeRef.current);
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2200);
    } catch {
      setCopied(null);
    }
  }

  const validation = validateContrast(results);
  const guardFailed = !validation.ok;
  const light = themeIds.filter((id) => isLightTheme(id));
  const dark = themeIds.filter((id) => !isLightTheme(id));

  const defaultEffects: { intensity: LightIntensity; finish: Finish; halo: HaloSpeed } = {
    intensity: 'balanced',
    finish: 'glass',
    halo: 'normal'
  };
  const reducedEffects: { intensity: LightIntensity; finish: Finish; halo: HaloSpeed } = {
    intensity: 'soft',
    finish: 'matte',
    halo: 'off'
  };
  const previewAEffects = reduceEffects
    ? reducedEffects
    : selectedRecipe
      ? {
          intensity: selectedRecipe.intensity,
          finish: selectedRecipe.finish,
          halo: selectedRecipe.halo
        }
      : defaultEffects;
  const previewBEffects = reduceEffects ? reducedEffects : defaultEffects;
  const previewAAngle = selectedRecipe ? selectedRecipe.angle : defaultReflectAngle;

  function renderOptions() {
    return (
      <>
        <optgroup label={t('theme.group.dark')}>
          {dark.map((id) => (
            <option key={id} value={id}>
              {t(paletteLabel(id))}
            </option>
          ))}
        </optgroup>
        <optgroup label={t('theme.group.light')}>
          {light.map((id) => (
            <option key={id} value={id}>
              {t(paletteLabel(id))}
            </option>
          ))}
        </optgroup>
      </>
    );
  }

  return (
    <section className="theme-studio" aria-labelledby="theme-studio-title">
      <div className="page-head">
        <p className="hero-kicker">{t('themeStudio.kicker')}</p>
        <h2 id="theme-studio-title">{t('themeStudio.title')}</h2>
        <p className="page-lead">{t('themeStudio.lead')}</p>
      </div>

      <div className="card theme-studio-controls">
        <Select
          id="theme-studio-palette-a"
          label={t('themeStudio.paletteA')}
          labelClassName="theme-studio-label"
          fieldClassName="theme-studio-field"
          value={paletteA}
          data-studio-palette="a"
          onChange={(event) => choose('a', event.currentTarget.value as ThemeId)}
        >
          {renderOptions()}
        </Select>
        <Select
          id="theme-studio-palette-b"
          label={t('themeStudio.paletteB')}
          labelClassName="theme-studio-label"
          fieldClassName="theme-studio-field"
          value={paletteB}
          data-studio-palette="b"
          onChange={(event) => choose('b', event.currentTarget.value as ThemeId)}
        >
          {renderOptions()}
        </Select>
        <div className="theme-studio-actions">
          <button type="button" data-studio-action="swap" onClick={swap}>
            {t('themeStudio.swap')}
          </button>
          <button
            type="button"
            data-studio-action="apply"
            onClick={(event) => {
              const origin = themeOriginFromElement(event.currentTarget);
              if (selectedRecipe) applyLightRecipe(selectedRecipe.id, origin);
              else setTheme(paletteA, origin);
            }}
          >
            {selectedRecipe
              ? t('themeStudio.applyRecipe', { name: t(paletteLabel(selectedRecipe.palette)) })
              : t('themeStudio.apply')}
          </button>
        </div>
      </div>

      <div className="card theme-studio-recipes">
        <h3 className="theme-studio-subtitle">{t('themeStudio.recipesTitle')}</h3>
        <p className="theme-preview-note">{t('themeStudio.recipesHint')}</p>
        <div
          className="theme-recipe-grid"
          role="group"
          aria-label={t('themeStudio.recipesTitle')}
        >
          {lightRecipeIds.map((id) => {
            const recipe = lightRecipes[id];
            const selected = selectedRecipe?.id === id;
            const active = activeLightRecipe === id;
            return (
              <button
                key={id}
                type="button"
                data-studio-recipe={id}
                data-recipe-active={active ? 'true' : undefined}
                className={selected ? 'theme-recipe-card is-selected' : 'theme-recipe-card'}
                aria-pressed={selected}
                onClick={() => chooseRecipe(id)}
              >
                <span
                  className="theme-recipe-swatch"
                  style={recipeSwatchStyle(id)}
                  aria-hidden="true"
                />
                <span className="theme-recipe-name">{t(paletteLabel(recipe.palette))}</span>
                <span className="theme-recipe-note">{t(lightRecipeNoteKeys[id])}</span>
                <span className="theme-recipe-meta">
                  {t(finishLabels[recipe.finish])} · {t(intensityLabels[recipe.intensity])} ·{' '}
                  {formatNumber(recipe.angle)}° · {t(haloLabels[recipe.halo])}
                </span>
                {active ? (
                  <span className="theme-recipe-active">{t('recipe.active')}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="theme-studio-pair">
        <PreviewPane
          id={paletteA}
          label={`${t('themeStudio.paletteA')} — ${t(paletteLabel(paletteA))}`}
          intensity={previewAEffects.intensity}
          finish={previewAEffects.finish}
          halo={previewAEffects.halo}
          angle={previewAAngle}
          highContrast={highContrast || guardFailed}
          recipeId={selectedRecipe?.id}
        />
        <PreviewPane
          id={paletteB}
          label={`${t('themeStudio.paletteB')} — ${t(paletteLabel(paletteB))}`}
          intensity={previewBEffects.intensity}
          finish={previewBEffects.finish}
          halo={previewBEffects.halo}
          angle={defaultReflectAngle}
          highContrast={highContrast}
        />
      </div>

      <div className="card theme-studio-controls">
        <div className="theme-studio-actions" role="group" aria-label={t('themeStudio.title')}>
          <button
            type="button"
            data-studio-toggle="reduce"
            className={reduceEffects ? 'is-active' : undefined}
            aria-pressed={reduceEffects}
            onClick={() => setReduceEffects((value) => !value)}
          >
            {t('themeStudio.reduce')}
          </button>
          <button
            type="button"
            data-studio-toggle="contrast"
            className={highContrast ? 'is-active' : undefined}
            aria-pressed={highContrast}
            onClick={() => setHighContrast((value) => !value)}
          >
            {t('themeStudio.highContrast')}
          </button>
        </div>
        <p className="theme-preview-note">{t('themeStudio.effectsHint')}</p>
      </div>

      <div className="theme-studio-pair">
        <div className="card" data-theme={paletteA}>
          <h3 className="theme-studio-subtitle">
            {t('themeStudio.contrast')} — {t(paletteLabel(paletteA))}
          </h3>
          <p
            className={guardFailed ? 'theme-studio-warning' : 'theme-studio-ok'}
            role="status"
            aria-live="polite"
            data-contrast-guard={guardFailed ? 'fail' : 'pass'}
          >
            {guardFailed
              ? t('themeStudio.contrastWarning', {
                  count: validation.failures.length
                })
              : t('themeStudio.contrastAllPass')}
          </p>
          <table className="theme-studio-table">
            <thead>
              <tr>
                <th scope="col">{t('themeStudio.contrastPair')}</th>
                <th scope="col">{t('themeStudio.contrastRatio')}</th>
                <th scope="col">{t('themeStudio.contrastStatus')}</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result) => {
                const pass = result.ratio != null && result.passes;
                const swatchCell = (token: string) => (
                  <span
                    className="theme-studio-chip"
                    style={{ background: `var(${token})` } as CSSProperties}
                    aria-hidden="true"
                  />
                );
                return (
                  <tr key={result.id} data-contrast-pair={result.id}>
                    <td>
                      <span className="theme-studio-swatch-cell">
                        {swatchCell(result.foreground)}
                        {swatchCell(result.background)}
                        {t(result.labelKey)}
                      </span>
                    </td>
                    <td className="theme-studio-ratio">
                      {result.ratio == null ? '—' : `${result.ratio.toFixed(2)}:1`}
                    </td>
                    <td>
                      <span className={pass ? 'theme-studio-pass' : 'theme-studio-fail'}>
                        {t(statusKey(result))}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3 className="theme-studio-subtitle">{t('themeStudio.tokenLabel')}</h3>
          <pre className="theme-studio-tokens" data-studio-tokens="true">
            {tokens}
          </pre>
          <div className="theme-studio-actions">
            <button
              type="button"
              data-studio-action="copy-tokens"
              onClick={() => copy('tokens')}
            >
              {copied === 'tokens' ? t('themeStudio.tokensCopied') : t('themeStudio.copyTokens')}
            </button>
          </div>

          <h3 className="theme-studio-subtitle">{t('themeStudio.share')}</h3>
          <div className="theme-studio-share">
            <Input
              id="theme-studio-share-link"
              label={t('themeStudio.share')}
              hideLabel
              fieldClassName="theme-studio-share-field"
              className="theme-studio-input"
              type="text"
              readOnly
              value={shareLink}
              onFocus={(event) => event.currentTarget.select()}
            />
            <div className="theme-studio-actions">
              <button
                type="button"
                data-studio-action="copy-link"
                onClick={() => copy('link')}
              >
                {copied === 'link' ? t('themeStudio.copied') : t('themeStudio.copy')}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={probeRef}
        className="theme-studio-probe"
        data-theme={paletteA}
        aria-hidden="true"
      />
    </section>
  );
}
