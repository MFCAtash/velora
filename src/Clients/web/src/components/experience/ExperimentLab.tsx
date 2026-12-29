import { useEffect, useId, useRef, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import {
  densityIds,
  experiencePresetIds,
  experienceTierIds,
  type Density,
  type ExperiencePreset,
  type ExperienceTier
} from '../../experience/experienceConfig';
import { useExperience } from '../../experience/experienceStore';
import {
  contrastPairs,
  measureContrast,
  validateContrast,
  type ContrastResult
} from '../../theme/contrast';
import { Select } from '../ui/Select';
import { FocusModeController } from './FocusModeController';

export interface ExperimentLabProps {
  initialPreset?: ExperiencePreset;
  initialCalm?: boolean;
  initialDensity?: Density;
  initialTier?: ExperienceTier | null;
  initialFocusMode?: boolean;
}

const presetKeys: Record<
  ExperiencePreset,
  'experience.preset.calm' | 'experience.preset.balanced' | 'experience.preset.showcase'
> = {
  calm: 'experience.preset.calm',
  balanced: 'experience.preset.balanced',
  showcase: 'experience.preset.showcase'
};

const densityKeys: Record<
  Density,
  'experience.density.comfortable' | 'experience.density.compact' | 'experience.density.spacious'
> = {
  comfortable: 'experience.density.comfortable',
  compact: 'experience.density.compact',
  spacious: 'experience.density.spacious'
};

const tierKeys: Record<ExperienceTier, MessageKey> = {
  static: 'experience.tier.static',
  low: 'experience.tier.low',
  medium: 'experience.tier.medium',
  high: 'experience.tier.high'
};

function emptyResults(): ContrastResult[] {
  return contrastPairs.map((pair) => ({ ...pair, ratio: null, passes: false }));
}

/**
 * Storybook/QA-only exploration surface (I-19). It drives the real experience
 * store, tier resolution, density, focus mode and contrast guard so reviewers
 * can exercise presets and device tiers without touching production routes.
 */
export function ExperimentLab({
  initialPreset,
  initialCalm,
  initialDensity,
  initialTier,
  initialFocusMode
}: ExperimentLabProps = {}) {
  const { t } = useI18n();
  const titleId = useId();
  const probeRef = useRef<HTMLDivElement>(null);
  const {
    preset,
    calm,
    effectivePreset,
    effectiveCalm,
    density,
    focusMode,
    tier,
    explicitTier,
    reducedMotion,
    setPreset,
    setCalm,
    setDensity,
    setFocusMode,
    setTier
  } = useExperience();
  const [results, setResults] = useState<ContrastResult[]>(emptyResults);

  useEffect(() => {
    if (initialPreset) setPreset(initialPreset);
    if (initialCalm !== undefined) setCalm(initialCalm);
    if (initialDensity) setDensity(initialDensity);
    if (initialTier !== undefined) setTier(initialTier);
    if (initialFocusMode !== undefined) setFocusMode(initialFocusMode);
  }, [
    initialPreset,
    initialCalm,
    initialDensity,
    initialTier,
    initialFocusMode,
    setPreset,
    setCalm,
    setDensity,
    setTier,
    setFocusMode
  ]);

  useEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        probe.dataset.theme = document.documentElement.dataset.theme ?? 'obsidian';
        setResults(measureContrast(probe));
      });
    };
    measure();
    const observer = new MutationObserver(measure);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const validation = validateContrast(results);

  return (
    <section className="experiment-lab" aria-labelledby={titleId}>
      <header className="experiment-lab-head">
        <h2 id={titleId}>{t('experimentLab.title')}</h2>
        <p>{t('experimentLab.lead')}</p>
      </header>

      <div className="experiment-card">
        <h3>{t('experimentLab.controls')}</h3>

        <div className="experiment-actions" role="group" aria-label={t('preference.experience')}>
          {experiencePresetIds.map((id) => (
            <button
              key={id}
              type="button"
              data-lab-preset={id}
              className={preset === id ? 'is-active' : undefined}
              aria-pressed={preset === id}
              onClick={() => setPreset(id)}
            >
              {t(presetKeys[id])}
            </button>
          ))}
        </div>

        <div className="experiment-actions" role="group" aria-label={t('experience.density')}>
          {densityIds.map((id) => (
            <button
              key={id}
              type="button"
              data-lab-density={id}
              className={density === id ? 'is-active' : undefined}
              aria-pressed={density === id}
              onClick={() => setDensity(id)}
            >
              {t(densityKeys[id])}
            </button>
          ))}
        </div>

        <div className="experiment-actions">
          <button
            type="button"
            role="switch"
            aria-checked={effectiveCalm}
            data-lab-calm="true"
            disabled={reducedMotion}
            className={effectiveCalm ? 'is-active' : undefined}
            onClick={() => setCalm(!calm)}
          >
            {t('experience.calm')}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={focusMode}
            data-lab-focus="true"
            className={focusMode ? 'is-active' : undefined}
            onClick={() => setFocusMode(!focusMode)}
          >
            {t('experience.focus')}
          </button>
        </div>

        <Select
          id={`${titleId}-tier`}
          label={t('experimentLab.tier')}
          labelClassName="pref-label"
          fieldClassName="experiment-field"
          className="experiment-select"
          data-lab-tier="true"
          value={explicitTier ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setTier(value === '' ? null : (value as ExperienceTier));
          }}
          options={[
            { value: '', label: t('experimentLab.tierAuto') },
            ...experienceTierIds.map((id) => ({ value: id, label: t(tierKeys[id]) }))
          ]}
        />
        <p className="experiment-state">{t('experimentLab.tierHint')}</p>

        <p className="experiment-state" role="status" aria-live="polite" data-lab-state="true">
          {t('experimentLab.state', {
            preset: t(presetKeys[effectivePreset]),
            tier: t(tierKeys[tier]),
            density: t(densityKeys[density])
          })}
        </p>
      </div>

      <div className="experiment-lab-grid">
        <div className="experiment-preview">
          <h3>{t('experimentLab.previewTitle')}</h3>
          <p>{t('experimentLab.previewBody')}</p>
          <p>
            {t('experimentLab.vinLabel')}{' '}
            <span className="experiment-vin" dir="ltr">
              {t('experimentLab.vinValue')}
            </span>
          </p>
        </div>

        <div className="experiment-card">
          <h3>{t('experimentLab.typographyTitle')}</h3>
          <p>{t('experimentLab.typographyLead')}</p>
          <p className="experiment-vin" dir="ltr">
            {t('experimentLab.brandLine', { vin: t('experimentLab.vinValue') })}
          </p>
        </div>
      </div>

      <div className="experiment-card">
        <h3>{t('experimentLab.contrastTitle')}</h3>
        <p>{t('experimentLab.contrastHint')}</p>
        <p
          className={validation.ok ? 'experiment-contrast-pass' : 'experiment-contrast-fail'}
          role="status"
          aria-live="polite"
        >
          {validation.ok
            ? t('themeStudio.contrastAllPass')
            : t('themeStudio.contrastWarning', { count: validation.failures.length })}
        </p>
        <table className="experiment-contrast-table" data-lab-contrast="true">
          <thead>
            <tr>
              <th scope="col">{t('themeStudio.contrastPair')}</th>
              <th scope="col">{t('themeStudio.contrastRatio')}</th>
              <th scope="col">{t('themeStudio.contrastStatus')}</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => (
              <tr key={result.id} data-lab-contrast-pair={result.id}>
                <td>{t(result.labelKey)}</td>
                <td>{result.ratio == null ? '—' : `${result.ratio.toFixed(2)}:1`}</td>
                <td>
                  <span className={result.passes ? 'experiment-contrast-pass' : 'experiment-contrast-fail'}>
                    {result.passes ? t('experimentLab.pass') : t('experimentLab.fail')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        ref={probeRef}
        className="experiment-probe"
        data-theme="obsidian"
        aria-hidden="true"
      />
      <FocusModeController />
    </section>
  );
}
