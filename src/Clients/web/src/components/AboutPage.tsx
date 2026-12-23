import { Link } from '../i18n/LocalizedLink';
import { useI18n } from '../i18n/useI18n';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';
import { BrandEmblem } from './BrandMark';

const pillars = [
  { title: 'aboutPage.pillar1.title', body: 'aboutPage.pillar1.body' },
  { title: 'aboutPage.pillar2.title', body: 'aboutPage.pillar2.body' },
  { title: 'aboutPage.pillar3.title', body: 'aboutPage.pillar3.body' }
] as const;

export function AboutPage() {
  const { t } = useI18n();
  useStaticSeoHead();

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell about-page">
        <section className="page-head about-head">
          <span className="about-glyph" aria-hidden="true">
            <BrandEmblem className="about-glyph-svg" />
          </span>
          <p className="hero-kicker">{t('aboutPage.kicker')}</p>
          <h1>{t('aboutPage.title')}</h1>
          <p className="page-lead">{t('aboutPage.lead')}</p>
        </section>

        <ul className="pillar-grid">
          {pillars.map((pillar, index) => (
            <li key={pillar.title} className="pillar">
              <span className="pillar-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h2>{t(pillar.title)}</h2>
              <p>{t(pillar.body)}</p>
            </li>
          ))}
        </ul>

        <div className="about-cta">
          <Link className="button button-primary" to="/#catalog">{t('aboutPage.cta')}</Link>
        </div>
      </main>
    </>
  );
}