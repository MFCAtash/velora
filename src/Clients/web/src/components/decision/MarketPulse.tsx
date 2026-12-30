import { useEffect, useState } from 'react';
import { getMarketPulse, getStaffMarketPulse } from '../../api/decision';
import { ApiError } from '../../api/sdk';
import { enumLabel } from '../../i18n/enumLabels';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import { isDecisionFeatureDisabled } from '../../decision/apiMappers';
import {
  marketPulseFromDto,
  type MarketPulseDimension,
  type MarketPulseMissingKey,
  type MarketPulseSegmentView,
  type MarketPulseView
} from '../../decision/marketPulse';
import { useFeatureFlag } from '../../flags/featureFlags';
import { useHydrated } from '../../ssr/useHydrated';

const dimensionLabels: Record<MarketPulseDimension, MessageKey> = {
  bodyType: 'decision.market.dimension.bodyType',
  fuelType: 'decision.market.dimension.fuelType'
};

const missingLabels: Record<MarketPulseMissingKey, MessageKey> = {
  insufficient_data: 'decision.market.missing.insufficient_data',
  verified_price: 'decision.market.missing.verified_price',
  suppressed_small_samples: 'decision.market.missing.suppressed_small_samples',
  weekly_change_history: 'decision.market.missing.weekly_change_history'
};

type LoadState = 'loading' | 'ready' | 'error' | 'disabled' | 'denied';

interface MarketPulseLoaded {
  key: number;
  view: MarketPulseView | null;
  state: Exclude<LoadState, 'loading'>;
}

export type MarketPulseVariant = 'public' | 'staff';

interface MarketPulseProps {
  /**
   * `public` renders the Home section behind the public `decision.market-pulse` flag.
   * `staff` renders the same aggregate projection for staff inside the admin console; the
   * server enforces `Catalog:read` + the flag itself, so the client calls the endpoint
   * directly and surfaces 401/403 as `denied` and 404 as `disabled`.
   */
  variant?: MarketPulseVariant;
}

/**
 * Market pulse (F6A, ADR-037). The aggregate is computed on the server behind the
 * `decision.market-pulse` flag; this component only renders the returned segments when the
 * server reports sufficient data at k>=10, and otherwise states that no aggregate is
 * available (never zero, never an estimate). Every figure carries source, as-of, sample,
 * basis, calculation version and missing-data markers, with the table as the primary view.
 */
export function MarketPulse({ variant = 'public' }: MarketPulseProps) {
  const { t, formatNumber, formatDateTime } = useI18n();
  const hydrated = useHydrated();
  const publicEnabled = useFeatureFlag('decision.market-pulse');
  const isStaff = variant === 'staff';
  const enabled = isStaff ? true : publicEnabled;
  const [loaded, setLoaded] = useState<MarketPulseLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!hydrated || !enabled) return;
    const controller = new AbortController();
    const key = reloadKey;

    void (isStaff ? getStaffMarketPulse(controller.signal) : getMarketPulse(controller.signal))
      .then((dto) => {
        if (controller.signal.aborted) return;
        setLoaded({ key, view: marketPulseFromDto(dto), state: 'ready' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const denied = isStaff && error instanceof ApiError && (error.status === 401 || error.status === 403);
        setLoaded({
          key,
          view: null,
          state: isDecisionFeatureDisabled(error) ? 'disabled' : denied ? 'denied' : 'error'
        });
      });

    return () => controller.abort();
  }, [hydrated, enabled, isStaff, reloadKey]);

  if (!hydrated || !enabled) return null;

  const current = loaded?.key === reloadKey ? loaded : null;
  const view = current?.view ?? null;
  const state: LoadState = current?.state ?? 'loading';
  const missingText = t('decision.missingValue');

  const formatMoney = (amount: number | null, currency: string): string =>
    amount == null ? missingText : `${formatNumber(amount)} ${currency}`.trim();

  const formatAge = (days: number | null): string =>
    days == null ? missingText : t('decision.market.daysValue', { days: formatNumber(days) });

  const formatWeeklyChange = (value: number | null): string =>
    value == null
      ? missingText
      : t('decision.market.percent', { value: formatNumber(value) });

  const segmentKeyLabel = (segment: MarketPulseSegmentView): string => {
    if (segment.key === 'Unknown') return missingText;
    return enumLabel(segment.key, t) ?? segment.key;
  };

  const priceBasisLabel = (segment: MarketPulseSegmentView): string =>
    segment.priceBasis === 'verified_listing_price'
      ? t('decision.market.priceBasis.verified')
      : segment.priceBasis || missingText;

  const ageBasisLabel = (segment: MarketPulseSegmentView): string =>
    segment.listingAgeBasis === 'listing_created_at'
      ? t('decision.market.ageBasis.createdAt')
      : segment.listingAgeBasis || missingText;

  const missingSummary = (keys: readonly MarketPulseMissingKey[]): string =>
    keys.length === 0
      ? t('decision.market.noMissing')
      : keys.map((key) => t(missingLabels[key])).join(' \u00b7 ');

  const formattedAsOf = view?.asOf ? formatDateTime(view.asOf) : '';

  return (
    <section
      className="decision-market"
      aria-labelledby={isStaff ? undefined : 'decision-market-title'}
      aria-label={isStaff ? t('decision.market.staffTitle') : undefined}
      aria-busy={state === 'loading'}
    >
      {isStaff ? (
        <div className="decision-market-staff-bar">
          <div>
            <p className="decision-subtitle">{t('decision.market.staffSubtitle')}</p>
            <p className="decision-note">{t('decision.market.staffNote')}</p>
          </div>
          <button
            type="button"
            className="button button-ghost"
            disabled={state === 'loading'}
            onClick={() => setReloadKey((key) => key + 1)}
          >
            {t('admin.cockpit.refresh')}
          </button>
        </div>
      ) : (
        <header className="decision-head">
          <p className="decision-eyebrow">{t('decision.eyebrow')}</p>
          <h2 id="decision-market-title">{t('decision.market.title')}</h2>
          <p className="decision-subtitle">{t('decision.market.subtitle')}</p>
        </header>
      )}

      <div className="decision-panel decision-market-panel">
        {state === 'loading' && !view ? (
          <p className="decision-note" role="status">
            {t('decision.status.loading')}
          </p>
        ) : null}
        {state === 'denied' ? (
          <div className="decision-warning" role="alert">
            <p>{t('decision.market.staffDenied')}</p>
          </div>
        ) : null}
        {state === 'disabled' || state === 'error' ? (
          <div className="decision-warning" role="alert">
            <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
            <button
              type="button"
              className="link-button"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              {t('decision.status.retry')}
            </button>
          </div>
        ) : null}
        {view ? (
          <>
            {!view.hasSufficientData ? (
              <div className="decision-warning decision-market-insufficient" role="status">
                <strong>{t('decision.market.insufficientTitle')}</strong>
                <p>
                  {t('decision.market.insufficientBody', {
                    minimum: formatNumber(view.minimumSample)
                  })}
                </p>
              </div>
            ) : (
              <div className="decision-table-wrap">
                <table className="decision-table decision-market-table">
                  <caption className="visually-hidden">
                    {t('decision.market.tableCaption', {
                      minimum: formatNumber(view.minimumSample)
                    })}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('decision.market.column.segment')}</th>
                      <th scope="col">{t('decision.market.column.sample')}</th>
                      <th scope="col">{t('decision.market.column.verifiedSample')}</th>
                      <th scope="col">{t('decision.market.column.medianPrice')}</th>
                      <th scope="col">{t('decision.market.column.medianAge')}</th>
                      <th scope="col">{t('decision.market.column.weeklyChange')}</th>
                      <th scope="col">{t('decision.market.column.basis')}</th>
                      <th scope="col">{t('decision.market.column.missing')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.segments.map((segment) => (
                      <tr key={`${segment.dimension}:${segment.key}`}>
                        <th scope="row">
                          {segmentKeyLabel(segment)}
                          <span className="decision-market-dimension">
                            {t(dimensionLabels[segment.dimension])}
                          </span>
                        </th>
                        <td>{formatNumber(segment.sampleSize)}</td>
                        <td className={segment.verifiedPriceSample == null ? 'is-missing' : undefined}>
                          {segment.verifiedPriceSample == null
                            ? missingText
                            : formatNumber(segment.verifiedPriceSample)}
                        </td>
                        <td className={segment.medianPrice == null ? 'is-missing' : undefined}>
                          {formatMoney(
                            segment.medianPrice,
                            segment.currency || view.currency
                          )}
                        </td>
                        <td className={segment.medianListingAgeDays == null ? 'is-missing' : undefined}>
                          {formatAge(segment.medianListingAgeDays)}
                        </td>
                        <td className={segment.weeklyChangePct == null ? 'is-missing' : undefined}>
                          {formatWeeklyChange(segment.weeklyChangePct)}
                        </td>
                        <td>
                          <span className="decision-market-basis">{priceBasisLabel(segment)}</span>
                          <span className="decision-market-basis">{ageBasisLabel(segment)}</span>
                        </td>
                        <td>{missingSummary(segment.missing)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <dl className="decision-metrics decision-market-meta">
              <div>
                <dt>{t('decision.market.sourceLabel')}</dt>
                <dd>
                  <code>{view.source || missingText}</code>
                </dd>
              </div>
              <div>
                <dt>{t('decision.market.asOfLabel')}</dt>
                <dd>{formattedAsOf || missingText}</dd>
              </div>
              <div>
                <dt>{t('decision.market.minimumSampleLabel')}</dt>
                <dd>
                  {t('decision.market.minimumSampleValue', {
                    count: formatNumber(view.minimumSample)
                  })}
                </dd>
              </div>
              <div>
                <dt>{t('decision.market.calculationVersionLabel')}</dt>
                <dd>
                  <code>{view.calculationVersion || missingText}</code>
                </dd>
              </div>
              <div>
                <dt>{t('decision.market.currencyLabel')}</dt>
                <dd>{view.currency || missingText}</dd>
              </div>
              <div>
                <dt>{t('decision.market.basisLabel')}</dt>
                <dd>
                  <code>{view.basis || missingText}</code>
                </dd>
              </div>
            </dl>

            {view.missing.length > 0 ? (
              <div className="decision-market-missing">
                <strong>{t('decision.market.missingLabel')}</strong>
                <ul className="decision-result-list decision-missing-list">
                  {view.missing.map((item) => (
                    <li key={item}>{t(missingLabels[item])}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="decision-note decision-basis">{t('decision.market.basisNote')}</p>
            <p className="decision-note">{t('decision.market.privacyNote')}</p>
          </>
        ) : null}
      </div>
    </section>
  );
}
