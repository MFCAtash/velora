import { useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { responsiveImage } from '../media/media';

interface BrochureSpec {
  label: MessageKey;
  value: string | null;
}

interface BrochureSectionProps {
  title: string;
  image: string | null;
  specs: BrochureSpec[];
  priceText: string;
  priceIsReference: boolean;
  shareUrl: string;
}

/**
 * Builds a print-ready brochure from the vehicle's real data and offers share actions. The PDF is
 * produced through the browser's own print dialog (Save as PDF) rather than a generator, so the
 * output is genuine; the WhatsApp/e-mail/copy actions share the real page URL, never a fake short
 * link. Only data we actually hold is printed — delivery terms are flagged as confirmed later.
 */
export function BrochureSection({ title, image, specs, priceText, priceIsReference, shareUrl }: BrochureSectionProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');

  const rows = specs.filter((spec) => spec.value != null);
  const shareMessage = `${title} — ${t('brochure.shareMessage')} ${shareUrl}`;
  const cover = image ? responsiveImage(image) : null;

  async function copyLink(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(shareUrl);
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  }

  function whatsapp(): void {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank', 'noopener,noreferrer');
  }

  function email(): void {
    const subject = encodeURIComponent(title);
    const body = encodeURIComponent(shareMessage);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  return (
    <section className="detail-section brochure" aria-labelledby="brochure-title">
      <h2 id="brochure-title">{t('brochure.title')}</h2>

      <div className="brochure-grid">
        <article className="brochure-paper" aria-hidden="true">
          <span className="brochure-kicker">{t('brochure.kicker')}</span>
          <h3 className="brochure-paper-title">{title}</h3>
          {cover ? (
            <img
              className="brochure-paper-image"
              src={cover.src}
              srcSet={cover.srcSet}
              sizes="(max-width: 720px) calc(100vw - 32px), 520px"
              alt=""
              width={1000}
              height={625}
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <dl className="brochure-paper-specs">
            {rows.map((spec) => (
              <div key={spec.label}>
                <dt>{t(spec.label)}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
            <div className="brochure-paper-price">
              <dt>{priceIsReference ? t('vehicle.priceLabel') : t('brochure.price')}</dt>
              <dd>{priceText}</dd>
            </div>
          </dl>
          <p className="brochure-paper-foot">{t('brochure.paperNote')}</p>
        </article>

        <div className="brochure-actions">
          <div>
            <h3 className="brochure-actions-title">{t('brochure.ready')}</h3>
            <p className="brochure-actions-note">{t('brochure.readyNote')}</p>
          </div>

          <button type="button" className="button button-primary" onClick={() => window.print()}>
            {t('brochure.download')}
          </button>
          <p className="muted-note">{t('brochure.printHint')}</p>

          <div className="brochure-share">
            <span className="brochure-share-label">{t('brochure.share')}</span>
            <div className="brochure-share-row">
              <button type="button" className="button button-ghost" onClick={whatsapp}>
                <span aria-hidden="true">◍</span> {t('brochure.whatsapp')}
              </button>
              <button type="button" className="button button-ghost" onClick={() => void copyLink()}>
                <span aria-hidden="true">⧉</span> {t('brochure.copy')}
              </button>
              <button type="button" className="button button-ghost" onClick={email}>
                <span aria-hidden="true">✉</span> {t('brochure.email')}
              </button>
            </div>
          </div>

          <div className="brochure-link-box" dir="ltr">
            <span>{t('brochure.link')}</span>
            <code>{shareUrl}</code>
          </div>

          <p className="brochure-toast" role="status" aria-live="polite">
            {copied === 'done' ? t('brochure.copied') : copied === 'failed' ? t('brochure.copyFailed') : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
