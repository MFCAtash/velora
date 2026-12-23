import { useI18n } from '../../i18n/useI18n';

const ENVELOPE_LINES = Array.from({ length: 8 }, (_, index) => index);

/**
 * 85×48 mm single-sided business-card template. Contact fields stay blank on
 * purpose: no real phone, address or email is invented for the sample.
 */
export function BusinessCardSheet() {
  const { t } = useI18n();

  return (
    <article
      className="print-sheet brand-print-sheet business-card-sheet"
      data-print-sheet="business-card"
      aria-label={t('print.businessCardHeading')}
    >
      <header className="business-card-head">
        <img
          className="brand-print-lockup business-card-lockup"
          src="/logo-mono.svg"
          alt={t('print.lockupAlt')}
          width={760}
          height={220}
        />
        <span className="business-card-tagline">{t('app.tagline')}</span>
      </header>
      <div className="business-card-fields">
        <p className="business-card-field">
          <span>{t('print.businessCardName')}</span>
          <span className="business-card-line" aria-hidden="true" />
        </p>
        <p className="business-card-field">
          <span>{t('print.businessCardPhone')}</span>
          <span className="business-card-line" aria-hidden="true" />
        </p>
        <p className="business-card-field">
          <span>{t('print.businessCardEmail')}</span>
          <span className="business-card-line" aria-hidden="true" />
        </p>
      </div>
    </article>
  );
}

/**
 * A4 official letterhead/envelope sheet with the mono brand header, watermark,
 * correspondence fields and writing lines. It prints through the shared A4
 * `@page` rule and `printDocument('envelope')`.
 */
export function EnvelopeSheet() {
  const { t } = useI18n();

  return (
    <article
      className="print-sheet brand-print-sheet envelope-sheet"
      data-print-sheet="envelope"
      aria-label={t('print.envelopeHeading')}
    >
      <img className="brand-print-watermark" src="/velora-watermark.svg" alt="" aria-hidden="true" />
      <header className="brand-print-letterhead">
        <img
          className="brand-print-lockup"
          src="/logo-mono.svg"
          alt={t('print.lockupAlt')}
          width={760}
          height={220}
        />
        <span className="brand-print-doc">{t('print.envelopeDoc')}</span>
      </header>

      <div className="envelope-meta">
        <p>
          <span>{t('print.envelopeReference')}</span>
          <span className="envelope-fill" aria-hidden="true" />
        </p>
        <p>
          <span>{t('print.envelopeDate')}</span>
          <span className="envelope-fill" aria-hidden="true" />
        </p>
      </div>

      <dl className="envelope-fields">
        <div>
          <dt>{t('print.envelopeTo')}</dt>
          <dd>
            <span className="envelope-fill" aria-hidden="true" />
          </dd>
        </div>
        <div>
          <dt>{t('print.envelopeAddress')}</dt>
          <dd>
            <span className="envelope-fill" aria-hidden="true" />
          </dd>
        </div>
        <div>
          <dt>{t('print.envelopeSubject')}</dt>
          <dd>
            <span className="envelope-fill" aria-hidden="true" />
          </dd>
        </div>
      </dl>

      <div className="envelope-body" role="group" aria-label={t('print.envelopeBody')}>
        {ENVELOPE_LINES.map((line) => (
          <span key={line} className="envelope-line" aria-hidden="true" />
        ))}
      </div>

      <div className="envelope-sign">
        <span>{t('print.envelopeSignature')}</span>
      </div>

      <footer className="brand-print-foot">
        <span>{t('print.envelopeFootNote')}</span>
        <span>VELORA · {t('brand.wordmark.fa')}</span>
      </footer>
    </article>
  );
}
