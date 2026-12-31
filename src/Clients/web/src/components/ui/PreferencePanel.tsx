import { useState } from 'react';
import { LanguageSwitch } from '../../i18n/LanguageSwitch';
import { useI18n } from '../../i18n/useI18n';
import {
  densityIds,
  experiencePresetIds,
  type Density,
  type ExperiencePreset
} from '../../experience/experienceConfig';
import { useExperience } from '../../experience/experienceStore';
import { startTour } from '../../experience/onboarding';
import { openShortcuts } from '../../experience/shortcuts';
import {
  finishIds,
  haloSpeedIds,
  lightIntensityIds,
  reflectAngleStep,
  type Finish,
  type HaloSpeed,
  type LightIntensity
} from '../../theme/themes';
import { useTheme } from '../../theme/themeStore';
import { seasonIds, useSeason, type SeasonId } from '../../theme/seasonStore';
import { PrivacyCenter } from '../experience/PrivacyCenter';
import { CurrencySwitcher } from './CurrencySwitcher';
import { Range } from './Range';

interface PreferencePanelProps {
  initialOpen?: boolean;
}

const intensityKey: Record<LightIntensity, 'preference.light.soft' | 'preference.light.balanced' | 'preference.light.cinematic'> = {
  soft: 'preference.light.soft',
  balanced: 'preference.light.balanced',
  cinematic: 'preference.light.cinematic'
};

const finishKey: Record<Finish, 'preference.finish.matte' | 'preference.finish.glass' | 'preference.finish.chrome'> = {
  matte: 'preference.finish.matte',
  glass: 'preference.finish.glass',
  chrome: 'preference.finish.chrome'
};

const haloKey: Record<
  HaloSpeed,
  'preference.halo.off' | 'preference.halo.slow' | 'preference.halo.normal' | 'preference.halo.fast'
> = {
  off: 'preference.halo.off',
  slow: 'preference.halo.slow',
  normal: 'preference.halo.normal',
  fast: 'preference.halo.fast'
};

const experiencePresetKey: Record<
  ExperiencePreset,
  'experience.preset.calm' | 'experience.preset.balanced' | 'experience.preset.showcase'
> = {
  calm: 'experience.preset.calm',
  balanced: 'experience.preset.balanced',
  showcase: 'experience.preset.showcase'
};

const densityKey: Record<
  Density,
  'experience.density.comfortable' | 'experience.density.compact' | 'experience.density.spacious'
> = {
  comfortable: 'experience.density.comfortable',
  compact: 'experience.density.compact',
  spacious: 'experience.density.spacious'
};

const seasonKey: Record<
  SeasonId,
  | 'preference.season.off'
  | 'preference.season.spring'
  | 'preference.season.summer'
  | 'preference.season.autumn'
  | 'preference.season.winter'
> = {
  off: 'preference.season.off',
  spring: 'preference.season.spring',
  summer: 'preference.season.summer',
  autumn: 'preference.season.autumn',
  winter: 'preference.season.winter'
};

/**
 * Compact display preferences popover. Everything here is a local-only
 * preference (cookie or media query); no profile or analytics event is created.
 */
export function PreferencePanel({ initialOpen = false }: PreferencePanelProps = {}) {
  const { t } = useI18n();
  const {
    lightIntensity,
    setLightIntensity,
    autoTheme,
    setAutoTheme,
    systemTheme,
    setSystemTheme,
    finish,
    setFinish,
    halo,
    setHaloSpeed,
    reflectAngle,
    setReflectAngle
  } = useTheme();
  const {
    preset,
    calm,
    effectiveCalm,
    density,
    focusMode,
    reducedMotion,
    setPreset,
    setCalm,
    setDensity,
    setFocusMode
  } = useExperience();
  const { season, setSeason } = useSeason();
  const [open, setOpen] = useState(initialOpen);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <>
      <details
        className="pref-panel"
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className="pref-summary" aria-label={t('preference.open')} title={t('preference.open')}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M10 14v6" />
          </svg>
        </summary>
        {open ? (
          <div className="pref-pop" role="group" aria-label={t('preference.title')}>
            <p className="theme-panel-title">{t('preference.title')}</p>

            <div className="pref-block">
              <span className="pref-label">{t('preference.experience')}</span>
              <div className="pref-segment" role="group" aria-label={t('preference.experience')}>
                {experiencePresetIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-experience-option={id}
                    className={preset === id ? 'is-active' : undefined}
                    aria-pressed={preset === id}
                    onClick={() => setPreset(id)}
                  >
                    {t(experiencePresetKey[id])}
                  </button>
                ))}
              </div>
              <p className="pref-hint">{t('preference.experienceHint')}</p>
            </div>

            <div className="pref-block">
              <button
                type="button"
                role="switch"
                aria-checked={effectiveCalm}
                data-calm-toggle="true"
                disabled={reducedMotion}
                className={effectiveCalm ? 'pref-toggle is-active' : 'pref-toggle'}
                onClick={() => setCalm(!calm)}
              >
                <span>{t('experience.calm')}</span>
                <span className="pref-switch-track" aria-hidden="true"><i /></span>
              </button>
              <p className="pref-hint">
                {reducedMotion ? t('experience.calmReducedHint') : t('experience.calmHint')}
              </p>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('experience.density')}</span>
              <div className="pref-segment" role="group" aria-label={t('experience.density')}>
                {densityIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-density-option={id}
                    className={density === id ? 'is-active' : undefined}
                    aria-pressed={density === id}
                    onClick={() => setDensity(id)}
                  >
                    {t(densityKey[id])}
                  </button>
                ))}
              </div>
              <p className="pref-hint">{t('experience.densityHint')}</p>
            </div>

            <div className="pref-block">
              <button
                type="button"
                role="switch"
                aria-checked={focusMode}
                data-focus-toggle="true"
                className={focusMode ? 'pref-toggle is-active' : 'pref-toggle'}
                onClick={() => setFocusMode(!focusMode)}
              >
                <span>{t('experience.focus')}</span>
                <span className="pref-switch-track" aria-hidden="true"><i /></span>
              </button>
              <p className="pref-hint">{t('experience.focusHint')}</p>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('preference.light')}</span>
              <div className="pref-segment" role="group" aria-label={t('preference.light')}>
                {lightIntensityIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-light-option={id}
                    className={lightIntensity === id ? 'is-active' : undefined}
                    aria-pressed={lightIntensity === id}
                    onClick={() => setLightIntensity(id)}
                  >
                    {t(intensityKey[id])}
                  </button>
                ))}
              </div>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('preference.finish')}</span>
              <div className="pref-segment" role="group" aria-label={t('preference.finish')}>
                {finishIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-finish-option={id}
                    className={finish === id ? 'is-active' : undefined}
                    aria-pressed={finish === id}
                    onClick={() => setFinish(id)}
                  >
                    {t(finishKey[id])}
                  </button>
                ))}
              </div>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('preference.halo')}</span>
              <div className="pref-segment is-four" role="group" aria-label={t('preference.halo')}>
                {haloSpeedIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-halo-option={id}
                    className={halo === id ? 'is-active' : undefined}
                    aria-pressed={halo === id}
                    onClick={() => setHaloSpeed(id)}
                  >
                    {t(haloKey[id])}
                  </button>
                ))}
              </div>
            </div>

            <div className="pref-block">
              <Range
                id="pref-reflect-angle"
                label={t('preference.angle')}
                labelClassName="pref-label"
                fieldClassName="pref-range-field"
                className="pref-range"
                min={0}
                max={345}
                step={reflectAngleStep}
                value={reflectAngle}
                valueText={t('preference.angleValue', { value: reflectAngle })}
                onChange={(event) => setReflectAngle(Number(event.currentTarget.value))}
              />
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('preference.season')}</span>
              <div className="pref-segment is-five" role="group" aria-label={t('preference.season')}>
                {seasonIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-season-option={id}
                    className={season === id ? 'is-active' : undefined}
                    aria-pressed={season === id}
                    onClick={() => setSeason(id)}
                  >
                    {t(seasonKey[id])}
                  </button>
                ))}
              </div>
              <p className="pref-hint">{t('preference.seasonHint')}</p>
            </div>

            <div className="pref-block">
              <CurrencySwitcher />
            </div>

            <div className="pref-block">
              <button
                type="button"
                role="switch"
                aria-checked={autoTheme}
                data-auto-theme-toggle="true"
                className={autoTheme ? 'pref-toggle is-active' : 'pref-toggle'}
                onClick={() => setAutoTheme(!autoTheme)}
              >
                <span>{t('preference.auto')}</span>
                <span className="pref-switch-track" aria-hidden="true"><i /></span>
              </button>
              <p className="pref-hint">{t('preference.autoHint')}</p>
            </div>

            <div className="pref-block">
              <button
                type="button"
                role="switch"
                aria-checked={systemTheme}
                data-system-theme-toggle="true"
                className={systemTheme ? 'pref-toggle is-active' : 'pref-toggle'}
                onClick={() => setSystemTheme(!systemTheme)}
              >
                <span>{t('preference.system')}</span>
                <span className="pref-switch-track" aria-hidden="true"><i /></span>
              </button>
              <p className="pref-hint">{t('preference.systemHint')}</p>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('header.language.aria')}</span>
              <LanguageSwitch />
            </div>

            <div className="pref-block">
              <button
                type="button"
                className="pref-privacy-trigger"
                data-privacy-open="true"
                onClick={() => setPrivacyOpen(true)}
              >
                {t('preference.privacy.open')}
              </button>
            </div>

            <div className="pref-block pref-help-block">
              <span className="pref-label">{t('preference.help')}</span>
              <div className="pref-help-actions">
                <button
                  type="button"
                  data-tour-open="true"
                  onClick={(event) => {
                    setOpen(false);
                    event.currentTarget.closest('details')?.removeAttribute('open');
                    startTour();
                  }}
                >
                  {t('onboarding.open')}
                </button>
                <button
                  type="button"
                  data-shortcuts-open="true"
                  onClick={(event) => {
                    setOpen(false);
                    event.currentTarget.closest('details')?.removeAttribute('open');
                    openShortcuts();
                  }}
                >
                  {t('shortcuts.open')}
                </button>
              </div>
            </div>

            <div className="pref-block">
              <span className="pref-label">{t('preference.motion')}</span>
              <p className="pref-hint">
                {effectiveCalm ? t('preference.motion.reduced') : t('preference.motion.full')}
              </p>
            </div>
          </div>
        ) : null}
      </details>
      <PrivacyCenter open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </>
  );
}
