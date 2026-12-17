import { useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { responsiveImage } from '../media/media';

interface BodyColor {
  id: string;
  label: MessageKey;
  /** Approximate tint target, shown as a preview code — never claimed as a factory paint code. */
  hex: string;
  /** CSS filter that tints the existing photo as a rough preview. */
  filter: string;
}

/** Plain colour words + an approximate filter. No manufacturer colour code is asserted. */
const BODY_COLORS: BodyColor[] = [
  { id: 'white', label: 'studio.color.white', hex: '#F2F2F2', filter: 'saturate(.15) brightness(1.35)' },
  { id: 'black', label: 'studio.color.black', hex: '#111418', filter: 'brightness(.45) contrast(1.2) saturate(.35)' },
  { id: 'silver', label: 'studio.color.silver', hex: '#C9C9CF', filter: 'grayscale(.9) brightness(1.2)' },
  { id: 'grey', label: 'studio.color.grey', hex: '#8B8F94', filter: 'grayscale(1) brightness(.95)' },
  { id: 'blue', label: 'studio.color.blue', hex: '#1F5F9E', filter: 'hue-rotate(80deg) saturate(1.2)' },
  { id: 'green', label: 'studio.color.green', hex: '#3F6B4A', filter: 'hue-rotate(-40deg) saturate(1.1)' },
  { id: 'red', label: 'studio.color.red', hex: '#8E2F2F', filter: 'hue-rotate(-130deg) saturate(1.5)' },
  { id: 'gold', label: 'studio.color.gold', hex: '#B9A06A', filter: 'sepia(.5) saturate(1.1) brightness(1.05)' },
];

interface WheelFinish {
  id: string;
  label: MessageKey;
}

const WHEEL_FINISHES: WheelFinish[] = [
  { id: 'silver', label: 'studio.wheel.silver' },
  { id: 'black', label: 'studio.wheel.black' },
  { id: 'gold', label: 'studio.wheel.gold' },
];

/**
 * Interactive colour studio: tints the existing cover photo as an approximate preview and lets
 * the visitor mark a wheel-finish preference. It is deliberately labelled as an approximation —
 * no factory colour code is asserted and the wheel choice does not alter the picture.
 */
export function ColorStudio({ image, alt }: { image: string; alt: string }) {
  const { t } = useI18n();
  const [colorId, setColorId] = useState<string>('original');
  const [wheelId, setWheelId] = useState<string>('silver');

  const color = BODY_COLORS.find((entry) => entry.id === colorId) ?? null;
  const badge = color ? `${t(color.label)} · ${color.hex}` : t('studio.original');
  const preview = responsiveImage(image);

  return (
    <section className="detail-section studio" aria-labelledby="studio-title">
      <h2 id="studio-title">{t('studio.title')}</h2>
      <p className="studio-lead">{t('studio.lead')}</p>

      <div className="studio-grid">
        <div className="studio-stage">
          <img
            src={preview.src}
            srcSet={preview.srcSet}
            sizes="(max-width: 720px) calc(100vw - 32px), 701px"
            alt={alt}
            width={1280}
            height={800}
            loading="lazy"
            decoding="async"
            style={color ? { filter: color.filter } : undefined}
          />
          <span className="studio-badge">{badge}</span>
        </div>

        <div className="studio-side">
          <div className="studio-name">
            {color ? t(color.label) : t('studio.original')}
            <small>{color ? t('studio.approx') : t('studio.originalNote')}</small>
          </div>

          <div className="studio-swatches" role="group" aria-label={t('studio.swatches')}>
            <button
              type="button"
              className={colorId === 'original' ? 'studio-swatch is-original is-on' : 'studio-swatch is-original'}
              aria-pressed={colorId === 'original'}
              onClick={() => setColorId('original')}
            >
              {t('studio.original')}
            </button>
            {BODY_COLORS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={colorId === entry.id ? 'studio-swatch is-on' : 'studio-swatch'}
                style={{ background: entry.hex }}
                aria-pressed={colorId === entry.id}
                aria-label={`${t(entry.label)} ${entry.hex}`}
                title={`${t(entry.label)} · ${entry.hex}`}
                onClick={() => setColorId(entry.id)}
              />
            ))}
          </div>

          <div className="studio-wheels">
            <span className="studio-wheels-label">{t('studio.wheels')}</span>
            <div className="studio-wheel-row" role="group" aria-label={t('studio.wheels')}>
              {WHEEL_FINISHES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={wheelId === entry.id ? `studio-wheel is-${entry.id} is-on` : `studio-wheel is-${entry.id}`}
                  aria-pressed={wheelId === entry.id}
                  onClick={() => setWheelId(entry.id)}
                >
                  {t(entry.label)}
                </button>
              ))}
            </div>
            <p className="studio-note">{t('studio.wheel.note')}</p>
          </div>

          <p className="studio-note">{t('studio.note')}</p>
        </div>
      </div>
    </section>
  );
}
