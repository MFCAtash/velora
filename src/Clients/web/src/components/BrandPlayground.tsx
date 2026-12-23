import type { ReactNode } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { printDocument } from '../print/printDocument';
import {
  BrandAperture,
  BrandEmblem,
  BrandLockup,
  BrandMark,
  BrandRibbon,
  BrandVelocity
} from './BrandMark';
import { BusinessCardSheet, EnvelopeSheet } from './print/StationerySheets';
import { VehicleLabelSheet, type VehicleLabelSpec } from './print/VehicleLabel';

const SAMPLE_VEHICLE_URL = 'https://velora.example/vehicles/sample-gt';

interface Concept {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  nameKey: MessageKey;
  ideaKey: MessageKey;
  statusKey: MessageKey;
  mark: ReactNode;
}

interface BrandAsset {
  id: 'favicon-light' | 'favicon-dark' | 'monogram' | 'logo-horizontal' | 'logo-mono';
  file: string;
  width: number;
  height: number;
  labelKey: MessageKey;
}

const brandAssets: BrandAsset[] = [
  {
    id: 'favicon-light',
    file: 'favicon-light.svg',
    width: 48,
    height: 48,
    labelKey: 'styleGuide.brand.assetFaviconLight'
  },
  {
    id: 'favicon-dark',
    file: 'favicon-dark.svg',
    width: 48,
    height: 48,
    labelKey: 'styleGuide.brand.assetFaviconDark'
  },
  {
    id: 'monogram',
    file: 'monogram.svg',
    width: 48,
    height: 48,
    labelKey: 'styleGuide.brand.assetMonogram'
  },
  {
    id: 'logo-horizontal',
    file: 'logo-horizontal.svg',
    width: 760,
    height: 220,
    labelKey: 'styleGuide.brand.assetLockupH'
  },
  {
    id: 'logo-mono',
    file: 'logo-mono.svg',
    width: 760,
    height: 220,
    labelKey: 'styleGuide.brand.assetMono'
  }
];

/**
 * Brand Playground: compares concepts A–E, the horizontal / vertical lockups
 * (Latin + Persian wordmarks), the single-colour lockup, the ready-made asset
 * gallery, the email header, the A4 print letterhead kit and the exhibition
 * print kit (vehicle QR label, business card and A4 letterhead). The recorded
 * outcome — Aurelia V stays primary — is echoed here and in the brand book.
 */
export function BrandPlayground() {
  const { t } = useI18n();

  const sampleLabelSpecs: VehicleLabelSpec[] = [
    { label: 'vehicle.spec.power', value: t('print.labelSamplePowerValue') },
    { label: 'detail.spec.accel', value: t('print.labelSampleAccelValue') },
    { label: 'vehicle.spec.fuel', value: t('print.labelSampleFuelValue') }
  ];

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

      <div className="card" data-brand-assets>
        <h3 className="theme-studio-subtitle">{t('styleGuide.brand.assetsTitle')}</h3>
        <div className="brand-asset-grid">
          {brandAssets.map((asset) => (
            <figure key={asset.id} className="brand-asset-card">
              <span className="brand-asset-tile">
                <img
                  src={`/${asset.file}`}
                  alt=""
                  width={asset.width}
                  height={asset.height}
                  loading="lazy"
                  data-brand-asset={asset.id}
                />
              </span>
              <figcaption>{t(asset.labelKey)}</figcaption>
            </figure>
          ))}
        </div>

        <div className="brand-email-preview">
          <h4 className="theme-studio-subtitle">{t('styleGuide.brand.emailTitle')}</h4>
          <img
            src="/email-header.png"
            alt={t('styleGuide.brand.emailAlt')}
            width={1200}
            height={300}
            loading="lazy"
            data-brand-asset="email-header"
          />
          <p className="theme-preview-note">{t('styleGuide.brand.emailNote')}</p>
        </div>

        <ul className="brand-usage-list">
          <li>{t('styleGuide.brand.usageProduct')}</li>
          <li>{t('styleGuide.brand.usagePrint')}</li>
          <li>{t('styleGuide.brand.usageEmail')}</li>
        </ul>
      </div>

      <div className="card brand-print-kit" data-brand-print-kit>
        <div className="brand-print-kit-head">
          <div>
            <h3 className="theme-studio-subtitle">{t('styleGuide.brand.printTitle')}</h3>
            <p className="theme-preview-note">{t('styleGuide.brand.printNote')}</p>
          </div>
          <div className="brand-print-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => printDocument('brand-sheet')}
            >
              {t('styleGuide.brand.printAction')}
            </button>
            <span className="theme-preview-note">{t('styleGuide.brand.printHint')}</span>
          </div>
        </div>

        <article
          className="print-sheet brand-print-sheet"
          data-print-sheet="brand-sheet"
          data-print-default
          aria-label={t('styleGuide.brand.printHeading')}
        >
          <img
            className="brand-print-watermark"
            src="/velora-watermark.svg"
            alt=""
            aria-hidden="true"
          />
          <header className="brand-print-letterhead">
            <img
              className="brand-print-lockup"
              src="/logo-mono.svg"
              alt={t('styleGuide.brand.printLockupAlt')}
              width={760}
              height={220}
              data-brand-print-lockup
            />
            <span className="brand-print-doc">{t('styleGuide.brand.printDocLabel')}</span>
          </header>
          <div className="brand-print-body">
            <p className="brand-print-kicker">{t('styleGuide.brand.printKicker')}</p>
            <h4 className="brand-print-heading">{t('styleGuide.brand.printHeading')}</h4>
            <p className="brand-print-text">{t('styleGuide.brand.printBody')}</p>
            <dl className="brand-print-specs">
              <div>
                <dt>{t('styleGuide.brand.printSpecPaper')}</dt>
                <dd dir="ltr">A4 · 210 × 297 mm</dd>
              </div>
              <div>
                <dt>{t('styleGuide.brand.printSpecMargin')}</dt>
                <dd dir="ltr">14 mm / 12 mm</dd>
              </div>
              <div>
                <dt>{t('styleGuide.brand.printSpecLockup')}</dt>
                <dd>{t('styleGuide.brand.printSpecLockupValue')}</dd>
              </div>
              <div>
                <dt>{t('styleGuide.brand.printSpecWatermark')}</dt>
                <dd>{t('styleGuide.brand.printSpecWatermarkValue')}</dd>
              </div>
            </dl>
          </div>
          <footer className="brand-print-foot">
            <span>VELORA · {t('brand.wordmark.fa')}</span>
            <span>{t('styleGuide.brand.printFootNote')}</span>
          </footer>
        </article>
      </div>

      <div className="card brand-exhibition-kit" data-brand-exhibition-kit>
        <div className="brand-print-kit-head">
          <div>
            <h3 className="theme-studio-subtitle">{t('styleGuide.brand.exhibitionTitle')}</h3>
            <p className="theme-preview-note">{t('styleGuide.brand.exhibitionNote')}</p>
          </div>
        </div>

        <div className="brand-exhibition-grid">
          <section className="brand-exhibition-item" data-brand-exhibition="vehicle-label">
            <div className="brand-exhibition-item-head">
              <h4 className="brand-exhibition-title">{t('print.vehicleLabelHeading')}</h4>
              <p className="theme-preview-note">{t('styleGuide.brand.exhibitionLabelNote')}</p>
              <button
                type="button"
                className="button button-ghost"
                onClick={() => printDocument('vehicle-label')}
              >
                {t('print.vehicleLabelAction')}
              </button>
            </div>
            <VehicleLabelSheet
              title={t('print.labelSampleTitle')}
              specs={sampleLabelSpecs}
              priceText={t('print.labelSamplePrice')}
              priceIsReference={false}
              shareUrl={SAMPLE_VEHICLE_URL}
            />
          </section>

          <section className="brand-exhibition-item" data-brand-exhibition="business-card">
            <div className="brand-exhibition-item-head">
              <h4 className="brand-exhibition-title">{t('print.businessCardHeading')}</h4>
              <p className="theme-preview-note">{t('styleGuide.brand.exhibitionCardNote')}</p>
              <button
                type="button"
                className="button button-ghost"
                onClick={() => printDocument('business-card')}
              >
                {t('print.businessCardAction')}
              </button>
            </div>
            <BusinessCardSheet />
          </section>

          <section
            className="brand-exhibition-item brand-exhibition-item-wide"
            data-brand-exhibition="envelope"
          >
            <div className="brand-exhibition-item-head">
              <h4 className="brand-exhibition-title">{t('print.envelopeHeading')}</h4>
              <p className="theme-preview-note">{t('styleGuide.brand.exhibitionEnvelopeNote')}</p>
              <button
                type="button"
                className="button button-ghost"
                onClick={() => printDocument('envelope')}
              >
                {t('print.envelopeAction')}
              </button>
            </div>
            <EnvelopeSheet />
          </section>
        </div>
      </div>
    </section>
  );
}
