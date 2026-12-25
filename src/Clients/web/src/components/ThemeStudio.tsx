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
import { isLightTheme, isThemeId, themeIds, type ThemeId } from '../theme/themes';
import { themeLabelKeys } from '../theme/themeLabels';
import { themeOriginFromElement, useTheme } from '../theme/themeStore';

interface PreviewPaneProps {
  id: ThemeId;
  label: string;
  reduceEffects: boolean;
  highContrast: boolean;
}

function PreviewPane({ id, label, reduceEffects, highContrast }: PreviewPaneProps) {
  const { t, formatNumber } = useI18n();

  return (
    <div
      className="theme-preview"
      data-theme={id}
      data-theme-preview={id}
      data-light={reduceEffects ? 'soft' : 'balanced'}
      data-finish={reduceEffects ? 'matte' : 'glass'}
      data-halo={reduceEffects ? 'off' : 'normal'}
      data-contrast={highContrast ? 'more' : undefined}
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

function statusKey(result: ContrastResult): MessageKey {
  if (result.ratio == null) return 'themeStudio.fail';
  if (result.ratio < result.minimum) return 'themeStudio.fail';
  return result.ratio >= 7 ? 'themeStudio.aaa' : 'themeStudio.pass';
}

/**
 * Theme Studio inside `/styleguide`: choose two palettes, compare realistic
 * surfaces side by side, read live contrast ratios computed from the same CSS
 * tokens the browser paints, share the comparison through `?a=&b=` and copy the
 * token block. Nothing here changes the saved theme until "apply" is pressed.
 */
export function ThemeStudio() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [results, setResults] = useState<ContrastResult[]>(() =>
    contrastPairs.map((pair) => ({ ...pair, ratio: null, passes: false }))
  );
  const [tokens, setTokens] = useState('');
  const [reduceEffects, setReduceEffects] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [copied, setCopied] = useState<'link' | 'tokens' | null>(null);

  const rawA = searchParams.get('a');
  const rawB = searchParams.get('b');
  const paletteA: ThemeId = isThemeId(rawA) ? rawA : theme;
  const fallbackB: ThemeId = isLightTheme(paletteA) ? 'obsidian' : 'pearl-daylight';
  const paletteB: ThemeId = isThemeId(rawB) ? rawB : fallbackB;

  function choose(slot: 'a' | 'b', value: ThemeId) {
    const next = new URLSearchParams(searchParams);
    next.set(slot, value);
    setSearchParams(next, { replace: true });
  }

  function swap() {
    const next = new URLSearchParams(searchParams);
    next.set('a', paletteB);
    next.set('b', paletteA);
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    const probe = probeRef.current;
    setResults(measureContrast(probe));
    setTokens(readTokenBlock(probe));
  }, [paletteA]);

  const shareLink =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}${window.location.pathname}?a=${paletteA}&b=${paletteB}`;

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
            onClick={(event) => setTheme(paletteA, themeOriginFromElement(event.currentTarget))}
          >
            {t('themeStudio.apply')}
          </button>
        </div>
      </div>

      <div className="theme-studio-pair">
        <PreviewPane
          id={paletteA}
          label={`${t('themeStudio.paletteA')} — ${t(paletteLabel(paletteA))}`}
          reduceEffects={reduceEffects}
          highContrast={highContrast || guardFailed}
        />
        <PreviewPane
          id={paletteB}
          label={`${t('themeStudio.paletteB')} — ${t(paletteLabel(paletteB))}`}
          reduceEffects={reduceEffects}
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
