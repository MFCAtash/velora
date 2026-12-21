import { useEffect, useState } from 'react';
import { LanguageSwitch } from '../../i18n/LanguageSwitch';
import { useI18n } from '../../i18n/useI18n';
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
import { CurrencySwitcher } from './CurrencySwitcher';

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

/**
 * Compact display preferences popover. Everything here is a local-only
 * preference (cookie or media query); no profile or analytics event is created.
 */
export function PreferencePanel() {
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
  const [reducedMotion, setReducedMotion] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);

  return (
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
            <label className="pref-label" htmlFor="pref-reflect-angle">
              {t('preference.angle')}
            </label>
            <div className="pref-range-row">
              <input
                id="pref-reflect-angle"
                className="pref-range"
                type="range"
                min={0}
                max={345}
                step={reflectAngleStep}
                value={reflectAngle}
                onChange={(event) => setReflectAngle(Number(event.currentTarget.value))}
              />
              <output className="pref-range-value" htmlFor="pref-reflect-angle">
                {t('preference.angleValue', { value: reflectAngle })}
              </output>
            </div>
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
            <span className="pref-label">{t('preference.motion')}</span>
            <p className="pref-hint">
              {reducedMotion ? t('preference.motion.reduced') : t('preference.motion.full')}
            </p>
          </div>
        </div>
      ) : null}
    </details>
  );
}