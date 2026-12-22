import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchInspection, type InspectionItem, type InspectionReport } from '../inspection/inspectionApi';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { printDocument } from '../print/printDocument';

/** The fixed checklist, in the order a technician walks it. */
const checklist: { code: string; label: MessageKey }[] = [
  { code: 'body_paint', label: 'inspection.item.body_paint' },
  { code: 'tires', label: 'inspection.item.tires' },
  { code: 'glass_mirrors', label: 'inspection.item.glass_mirrors' },
  { code: 'documents', label: 'inspection.item.documents' },
  { code: 'battery_electrics', label: 'inspection.item.battery_electrics' },
  { code: 'interior', label: 'inspection.item.interior' }
];

const statusLabel: Record<string, MessageKey> = {
  Ok: 'inspection.status.ok',
  Watch: 'inspection.status.watch',
  Attention: 'inspection.status.attention'
};

const statusClass: Record<string, string> = {
  Ok: 'is-ok',
  Watch: 'is-watch',
  Attention: 'is-attention'
};

type State =
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'error' }
  | { kind: 'ready'; report: InspectionReport };

interface InspectionReportProps {
  vehicleId: string;
  shareUrl?: string;
}

/**
 * Condition report for one physical unit (unit 4). Every value comes from the recorded
 * inspection; when there is none, the section states that plainly and lists what an
 * inspection covers instead of inventing a score. The PDF is the browser's own print
 * output, so the document is genuine.
 */
export function InspectionReport({ vehicleId, shareUrl }: InspectionReportProps) {
  const { t, language } = useI18n();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // The condition report is below the fold on the product page. Only request it
  // once the section approaches the viewport, so initial load stays light.
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (visible) return;
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();

    fetchInspection(vehicleId, controller.signal)
      .then((report) => {
        if (controller.signal.aborted) return;
        setState(report ? { kind: 'ready', report } : { kind: 'none' });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ kind: 'error' });
      });

    return () => controller.abort();
  }, [vehicleId, attempt, visible]);

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
    [language]
  );

  return (
    <section
      ref={sectionRef}
      className="detail-section inspection print-sheet"
      data-print-sheet="inspection"
      aria-labelledby="inspection-title"
    >
      <img className="print-watermark" src="/velora-watermark.svg" alt="" aria-hidden="true" />
      <header className="print-brand-head">
        <img
          className="print-brand-lockup"
          src="/logo-mono.svg"
          alt="VELORA"
          width={760}
          height={220}
        />
        <span className="print-brand-doc">{t('inspection.eyebrow')}</span>
      </header>
      <div className="inspection-head">
        <div>
          <p className="inspection-eyebrow">{t('inspection.eyebrow')}</p>
          <h2 id="inspection-title">{t('inspection.title')}</h2>
          <p className="inspection-subtitle">{t('inspection.subtitle')}</p>
        </div>
      </div>

      {state.kind === 'loading' ? (
        <p className="inspection-loading" role="status">
          {t('inspection.loading')}
        </p>
      ) : state.kind === 'error' ? (
        <div className="inspection-empty" role="alert">
          <h3>{t('inspection.error.title')}</h3>
          <p>{t('inspection.error.body')}</p>
          <button
            type="button"
            className="button button-ghost"
            onClick={() => {
              setState({ kind: 'loading' });
              setAttempt((value) => value + 1);
            }}
          >
            {t('inspection.retry')}
          </button>
        </div>
      ) : state.kind === 'none' ? (
        <div className="inspection-empty">
          <h3>{t('inspection.none.title')}</h3>
          <p>{t('inspection.none.body')}</p>
          <ul className="inspection-checklist">
            {checklist.map((entry) => (
              <li key={entry.code}>{t(entry.label)}</li>
            ))}
          </ul>
          <Link className="button button-ghost" to="/about">
            {t('inspection.none.cta')}
          </Link>
        </div>
      ) : (
        <InspectionBody report={state.report} dateFormat={dateFormat} />
      )}

      <footer className="print-brand-foot">
        <span>{t('inspection.printFooter')}</span>
        {shareUrl ? <span dir="ltr">{shareUrl}</span> : null}
      </footer>
    </section>
  );
}

function InspectionBody({
  report,
  dateFormat
}: {
  report: InspectionReport;
  dateFormat: Intl.DateTimeFormat;
}) {
  const { t, formatNumber } = useI18n();

  const byCode = new Map(report.items.map((item) => [item.code, item] as const));
  const rows = checklist.map((entry) => ({ ...entry, item: byCode.get(entry.code) }));
  const known = new Set(checklist.map((entry) => entry.code));
  const extra = report.items.filter((item) => !known.has(item.code));
  const checked = rows.filter((row) => row.item != null).length;

  const score = report.score == null ? null : Math.max(0, Math.min(100, report.score));
  const verdict = score == null ? null : verdictKey(score);

  return (
    <div className="inspection-grid">
      <div className="inspection-score">
        {score == null ? (
          <p className="inspection-score-missing">{t('inspection.scoreMissing')}</p>
        ) : (
          <>
            <Gauge score={score} label={verdict ? t(verdict) : ''} />
            <p className="inspection-score-caption">
              <span>{t('inspection.scoreLabel')}</span>
            </p>
          </>
        )}

        <dl className="inspection-meta">
          <div>
            <dt>{t('inspection.inspector')}</dt>
            <dd>{report.inspectorName}</dd>
          </div>
          <div>
            <dt>{t('inspection.inspectedOn')}</dt>
            <dd>{formatDate(report.inspectedOn, dateFormat)}</dd>
          </div>
          <div>
            <dt>{t('inspection.recordedAt')}</dt>
            <dd>{formatDate(report.recordedAt, dateFormat)}</dd>
          </div>
        </dl>

        <button
          type="button"
          className="button button-primary inspection-download"
          onClick={() => printDocument('inspection')}
        >
          <span aria-hidden="true">⤓</span> {t('inspection.download')}
        </button>
        <p className="inspection-print-hint">{t('inspection.printHint')}</p>
      </div>

      <div className="inspection-items">
        <div className="inspection-items-head">
          <h3>{t('inspection.items.title')}</h3>
          <span>
            {t('inspection.items.count', {
              count: formatNumber(checked),
              total: formatNumber(checklist.length)
            })}
          </span>
        </div>

        <ul className="inspection-list">
          {rows.map((row) => (
            <InspectionRow key={row.code} label={t(row.label)} item={row.item} />
          ))}
          {extra.map((item) => (
            <InspectionRow key={item.code} label={item.code} item={item} />
          ))}
        </ul>

        {report.note ? (
          <div className="inspection-note">
            <span>{t('inspection.note')}</span>
            <p>{report.note}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function InspectionRow({ label, item }: { label: string; item: InspectionItem | undefined }) {
  const { t } = useI18n();

  if (!item) {
    return (
      <li className="inspection-row is-not-checked">
        <span className="inspection-row-label">{label}</span>
        <span className="inspection-chip is-none">{t('inspection.status.notChecked')}</span>
      </li>
    );
  }

  // An unrecognised status is shown verbatim in a neutral chip: we never tint an
  // unknown value as if it were a verdict we produced.
  const chipKey = statusLabel[item.status];
  const cls = statusClass[item.status] ?? 'is-unknown';
  return (
    <li className={`inspection-row ${cls}`}>
      <span className="inspection-row-label">{label}</span>
      <span className="inspection-row-detail">{item.detail ?? ''}</span>
      <span className={`inspection-chip ${cls}`}>{chipKey ? t(chipKey) : item.status}</span>
    </li>
  );
}

function Gauge({ score, label }: { score: number; label: string }) {
  const { t, formatNumber } = useI18n();
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);
  const tone = score >= 90 ? 'is-excellent' : score >= 75 ? 'is-good' : score >= 60 ? 'is-fair' : 'is-attention';

  return (
    <div
      className={`inspection-gauge ${tone}`}
      role="img"
      aria-label={t('inspection.gaugeAria', { score: formatNumber(score) })}
    >
      <svg viewBox="0 0 140 140" aria-hidden="true" focusable="false">
        <circle className="inspection-gauge-track" cx="70" cy="70" r={radius} />
        <circle
          className="inspection-gauge-value"
          cx="70"
          cy="70"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 70 70)"
        />
      </svg>
      <span className="inspection-gauge-text">
        <b>{formatNumber(score)}</b>
        <small>{t('inspection.scoreOf', { max: formatNumber(100) })}</small>
        <em>{label}</em>
      </span>
    </div>
  );
}

function verdictKey(score: number): MessageKey {
  if (score >= 90) return 'inspection.verdict.excellent';
  if (score >= 75) return 'inspection.verdict.good';
  if (score >= 60) return 'inspection.verdict.fair';
  return 'inspection.verdict.attention';
}

function formatDate(value: string, formatter: Intl.DateTimeFormat): string {
  const date = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : formatter.format(date);
}