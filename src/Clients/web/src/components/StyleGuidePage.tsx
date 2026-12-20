import { useI18n } from '../i18n/useI18n';
import { BrandEmblem, BrandMark } from './BrandMark';
import { FocusField } from './ui/FocusField';
import { GlassPanel } from './ui/GlassPanel';
import { GlowButton } from './ui/GlowButton';
import { HaloBadge } from './ui/HaloBadge';
import { PrismSheen } from './ui/PrismSheen';

/**
 * Internal design-system gallery for the luminous component set. It is not part
 * of the public menu; it exists so the primitives can be reviewed against every
 * one of the 19 themes and verified end to end.
 */
export function StyleGuidePage() {
  const { t } = useI18n();

  return (
    <main className="shell style-guide">
      <section className="page-head">
        <p className="hero-kicker">{t('styleGuide.kicker')}</p>
        <h1>{t('styleGuide.title')}</h1>
        <p className="page-lead">{t('styleGuide.lead')}</p>
      </section>

      <div className="ui-gallery">
        <div className="ui-cell ui-cell-wide">
          <span className="ui-cell-label">{t('styleGuide.logo.label')}</span>
          <GlassPanel>
            <h3 className="ui-cell-title">{t('styleGuide.logo.title')}</h3>
            <p className="ui-cell-body">{t('styleGuide.logo.body')}</p>
            <div className="brand-logo-row">
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandMark />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.title')}</strong>
                  <span>{t('styleGuide.logo.hint')}</span>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandMark mono className="brand-logo-mono" />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.mono')}</strong>
                </span>
              </div>
              <div className="brand-logo-item">
                <span className="brand-logo-tile">
                  <BrandEmblem />
                </span>
                <span className="brand-logo-caption">
                  <strong>{t('styleGuide.logo.emblem')}</strong>
                </span>
              </div>
            </div>
          </GlassPanel>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.glass.label')}</span>
          <GlassPanel>
            <h3 className="ui-cell-title">{t('styleGuide.glass.title')}</h3>
            <p className="ui-cell-body">{t('styleGuide.glass.body')}</p>
          </GlassPanel>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.button.label')}</span>
          <div className="ui-row">
            <GlowButton>{t('styleGuide.button.solid')}</GlowButton>
            <GlowButton variant="outline">{t('styleGuide.button.outline')}</GlowButton>
          </div>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.field.label')}</span>
          <FocusField
            type="search"
            label={t('styleGuide.field.label')}
            placeholder={t('styleGuide.field.placeholder')}
            leading={
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  d="M10.5 3a7.5 7.5 0 1 0 4.55 13.46l4.24 4.25 1.42-1.42-4.25-4.24A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"
                  fill="currentColor"
                />
              </svg>
            }
          />
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.badge.label')}</span>
          <div className="ui-row">
            <HaloBadge>{t('styleGuide.badge.verified')}</HaloBadge>
            <HaloBadge>{t('styleGuide.badge.reference')}</HaloBadge>
          </div>
        </div>

        <div className="ui-cell">
          <span className="ui-cell-label">{t('styleGuide.prism.label')}</span>
          <PrismSheen>
            <strong>{t('styleGuide.prism.text')}</strong>
          </PrismSheen>
        </div>
      </div>

      <p className="ui-note">{t('styleGuide.note')}</p>
    </main>
  );
}
