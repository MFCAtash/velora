import type { ReactNode } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import {
  BrandAperture,
  BrandEmblem,
  BrandLockup,
  BrandMark,
  BrandRibbon,
  BrandVelocity
} from './BrandMark';

interface Concept {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  nameKey: MessageKey;
  ideaKey: MessageKey;
  statusKey: MessageKey;
  mark: ReactNode;
}

/**
 * Brand Playground: compares concepts A–E, the horizontal / vertical lockups
 * (Latin + Persian wordmarks) and the single-colour lockup. The recorded
 * outcome — Aurelia V stays primary — is echoed here and in the brand book.
 */
export function BrandPlayground() {
  const { t } = useI18n();

  const concepts: Concept[] = [
    {
      id: 'A',
      nameKey: 'brand.concept.a',
      ideaKey: 'styleGuide.brand.aIdea',
      statusKey: 'styleGuide.brand.statusPrimary',
      mark: <BrandMark interactive={false} />
    },
    {
      id: 'B',
      nameKey: 'brand.concept.b',
      ideaKey: 'styleGuide.brand.bIdea',
      statusKey: 'styleGuide.brand.statusIcon',
      mark: <BrandEmblem interactive={false} />
    },
    {
      id: 'C',
      nameKey: 'brand.concept.c',
      ideaKey: 'styleGuide.brand.cIdea',
      statusKey: 'styleGuide.brand.statusAlternative',
      mark: <BrandRibbon />
    },
    {
      id: 'D',
      nameKey: 'brand.concept.d',
      ideaKey: 'styleGuide.brand.dIdea',
      statusKey: 'styleGuide.brand.statusGallery',
      mark: <BrandAperture interactive={false} />
    },
    {
      id: 'E',
      nameKey: 'brand.concept.e',
      ideaKey: 'styleGuide.brand.eIdea',
      statusKey: 'styleGuide.brand.statusGallery',
      mark: <BrandVelocity interactive={false} />
    }
  ];

  return (
    <section className="brand-playground" aria-labelledby="brand-playground-title">
      <div className="page-head">
        <p className="hero-kicker">{t('styleGuide.brand.kicker')}</p>
        <h2 id="brand-playground-title">{t('styleGuide.brand.title')}</h2>
        <p className="page-lead">{t('styleGuide.brand.body')}</p>
      </div>

      <div className="card">
        <h3 className="theme-studio-subtitle">{t('styleGuide.brand.playground')}</h3>
        <div className="brand-playground-grid">
          {concepts.map((concept) => (
            <article
              key={concept.id}
              className="brand-playground-card"
              data-brand-concept={concept.id.toLowerCase()}
            >
              <div className="brand-playground-mark">{concept.mark}</div>
              <p className="brand-playground-name">{t(concept.nameKey)}</p>
              <p className="brand-playground-body">{t(concept.ideaKey)}</p>
              <span className="theme-preview-chip">{t(concept.statusKey)}</span>
            </article>
          ))}
        </div>
        <p className="theme-preview-note">{t('styleGuide.brand.primaryNote')}</p>
      </div>

      <div className="card">
        <div className="brand-lockup-row">
          <div className="brand-lockup-frame">
            <BrandLockup
              orientation="horizontal"
              wordmark={t('app.name')}
              nativeWordmark={t('brand.wordmark.fa')}
              tagline={t('app.tagline')}
            />
            <span className="theme-preview-note">{t('styleGuide.brand.lockupH')}</span>
          </div>
          <div className="brand-lockup-frame">
            <BrandLockup
              orientation="vertical"
              wordmark={t('app.name')}
              nativeWordmark={t('brand.wordmark.fa')}
              tagline={t('app.tagline')}
            />
            <span className="theme-preview-note">{t('styleGuide.brand.lockupV')}</span>
          </div>
          <div className="brand-lockup-frame">
            <BrandLockup
              orientation="horizontal"
              mono
              wordmark={t('app.name')}
              nativeWordmark={t('brand.wordmark.fa')}
            />
            <span className="theme-preview-note">{t('styleGuide.brand.monoLockup')}</span>
          </div>
        </div>
        <p className="theme-preview-note">{t('styleGuide.brand.assets')}</p>
      </div>
    </section>
  );
}
