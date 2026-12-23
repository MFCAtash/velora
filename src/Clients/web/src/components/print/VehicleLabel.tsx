import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import { printDocument } from '../../print/printDocument';
import { QrCode } from './QrCode';

export interface VehicleLabelSpec {
  label: MessageKey;
  value: string | null;
}

interface VehicleLabelSheetProps {
  title: string;
  specs: VehicleLabelSpec[];
  priceText: string;
  priceIsReference: boolean;
  shareUrl: string;
}

/**
 * A5 showroom label: mono brand header, key vehicle specs, price and a real QR
 * code pointing at the vehicle's canonical page. It is a `.print-sheet`, so the
 * print system isolates it when `printDocument('vehicle-label')` runs.
 */
export function VehicleLabelSheet({
  title,
  specs,
  priceText,
  priceIsReference,
  shareUrl
}: VehicleLabelSheetProps) {
  const { t } = useI18n();
  const rows = specs.filter((spec) => spec.value != null);

  return (
    <article
      className="print-sheet brand-print-sheet exhibition-label-sheet"
      data-print-sheet="vehicle-label"
      aria-label={t('print.vehicleLabelHeading')}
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
        <span className="brand-print-doc">{t('print.vehicleLabelDoc')}</span>
      </header>

      <div className="exhibition-label-body">
        <div className="exhibition-label-main">
          <h3 className="exhibition-label-title">{title}</h3>
          <dl className="exhibition-label-specs">
            {rows.map((spec) => (
              <div key={spec.label}>
                <dt>{t(spec.label)}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
            <div className="exhibition-label-price">
              <dt>{priceIsReference ? t('vehicle.priceLabel') : t('brochure.price')}</dt>
              <dd>{priceText}</dd>
            </div>
          </dl>
        </div>

        <div className="exhibition-label-qr">
          <QrCode value={shareUrl} label={t('print.vehicleLabelQrAlt')} />
          <p className="exhibition-label-qr-hint">{t('print.vehicleLabelKicker')}</p>
          <span className="exhibition-label-url" dir="ltr">
            {shareUrl}
          </span>
        </div>
      </div>

      <footer className="brand-print-foot">
        <span>{t('print.vehicleLabelFootNote')}</span>
        <span>VELORA · {t('brand.wordmark.fa')}</span>
      </footer>
    </article>
  );
}

/** Vehicle-detail section with the label preview and its dedicated print action. */
export function VehicleLabelSection(props: VehicleLabelSheetProps) {
  const { t } = useI18n();

  return (
    <section className="detail-section vehicle-label-section" aria-labelledby="vehicle-label-title">
      <h2 id="vehicle-label-title">{t('print.vehicleLabelSectionTitle')}</h2>
      <div className="vehicle-label-grid">
        <VehicleLabelSheet {...props} />
        <div className="vehicle-label-actions">
          <div>
            <h3 className="vehicle-label-actions-title">{t('print.vehicleLabelHeading')}</h3>
            <p className="vehicle-label-actions-note">{t('print.vehicleLabelSectionNote')}</p>
          </div>
          <button
            type="button"
            className="button button-primary"
            onClick={() => printDocument('vehicle-label')}
          >
            {t('print.vehicleLabelAction')}
          </button>
          <p className="muted-note">{t('print.vehicleLabelHint')}</p>
        </div>
      </div>
    </section>
  );
}
