import { useEffect, useMemo, useState } from 'react';
import type { VehicleDetail } from '../../api/catalog';
import { estimateTco } from '../../api/decision';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import {
  isDecisionFeatureDisabled,
  tcoResultFromDto
} from '../../decision/apiMappers';
import { factsFromDetail } from '../../decision/facts';
import {
  DEFAULT_TCO_ASSUMPTIONS,
  type TcoAssumptions,
  type TcoBreakdownKey,
  type TcoEnergyKind,
  type TcoResult
} from '../../decision/tco';
import { Input } from '../ui/Input';

const breakdownLabels: Record<TcoBreakdownKey, MessageKey> = {
  depreciation: 'decision.tco.breakdown.depreciation',
  energy: 'decision.tco.breakdown.energy',
  insurance: 'decision.tco.breakdown.insurance',
  maintenance: 'decision.tco.breakdown.maintenance',
  inspection: 'decision.tco.breakdown.inspection'
};

const energyLabels: Record<TcoEnergyKind, MessageKey> = {
  electric: 'decision.tco.energyKind.electric',
  fuel: 'decision.tco.energyKind.fuel',
  unknown: 'decision.tco.energyKind.unknown'
};

const assumptionFields: {
  key: keyof TcoAssumptions;
  label: MessageKey;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: 'annualKm', label: 'decision.tco.annualKm', min: 0, max: 200_000, step: 1_000 },
  { key: 'years', label: 'decision.tco.years', min: 1, max: 10, step: 1 },
  { key: 'fuelPricePerLiter', label: 'decision.tco.fuelPrice', min: 0, max: 20, step: 0.05 },
  { key: 'electricityPricePerKwh', label: 'decision.tco.electricityPrice', min: 0, max: 5, step: 0.01 },
  { key: 'insuranceRatePct', label: 'decision.tco.insuranceRate', min: 0, max: 20, step: 0.1 },
  { key: 'maintenancePerYear', label: 'decision.tco.maintenance', min: 0, max: 50_000, step: 50 },
  { key: 'inspectionPerYear', label: 'decision.tco.inspection', min: 0, max: 10_000, step: 10 },
  { key: 'resaleRatePct', label: 'decision.tco.resale', min: 0, max: 100, step: 1 },
  { key: 'rangePct', label: 'decision.tco.range', min: 0, max: 60, step: 1 }
];

function parseNumber(raw: string): number {
  if (raw.trim() === '') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

type LoadState = 'loading' | 'ready' | 'error' | 'disabled';

interface TcoLoaded {
  key: string;
  result: TcoResult | null;
  state: Exclude<LoadState, 'loading'>;
}

interface TcoExplorerProps {
  detail: VehicleDetail;
}

/**
 * Total-cost-of-ownership explorer (F6A). Every figure comes from the server-side
 * `/api/v1/catalog/tco/estimate` endpoint: the reference price is the catalogue card's,
 * every other assumption is editable and sent explicitly, and the server's sanitised
 * assumptions and as-of metadata are what the UI displays. When the request fails (or
 * the server-side decision flag is off) the explorer states that honestly instead of
 * inventing a local total.
 */
export function TcoExplorer({ detail }: TcoExplorerProps) {
  const { t, formatNumber } = useI18n();
  const facts = useMemo(() => factsFromDetail(detail), [detail]);
  const [assumptions, setAssumptions] = useState<TcoAssumptions>(() => ({ ...DEFAULT_TCO_ASSUMPTIONS }));
  const [loaded, setLoaded] = useState<TcoLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const vehicleId = detail.card.id;
  const requestKey = `${vehicleId}|${reloadKey}|${JSON.stringify(assumptions)}`;

  useEffect(() => {
    const controller = new AbortController();

    void estimateTco({ vehicleId, assumptions }, controller.signal)
      .then((dto) => {
        if (controller.signal.aborted) return;
        setLoaded({ key: requestKey, result: tcoResultFromDto(dto), state: 'ready' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          result: null,
          state: isDecisionFeatureDisabled(error) ? 'disabled' : 'error'
        });
      });

    return () => controller.abort();
    // requestKey captures vehicleId, assumptions and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const result = current?.result ?? null;
  const state: LoadState = current?.state ?? 'loading';

  const currency = result?.currency ?? facts.currency;
  const money = (value: number | null): string =>
    value == null ? t('decision.missingValue') : `${formatNumber(value)} ${currency}`;

  function updateAssumption(key: keyof TcoAssumptions, raw: string): void {
    setAssumptions((previous) => ({ ...previous, [key]: parseNumber(raw) }));
  }

  function resetAssumptions(): void {
    setAssumptions({ ...DEFAULT_TCO_ASSUMPTIONS });
  }

  return (
    <section className="detail-section decision-tco" aria-labelledby="decision-tco-title" aria-busy={state === 'loading'}>
      <header className="decision-head">
        <p className="decision-eyebrow">{t('decision.eyebrow')}</p>
        <h2 id="decision-tco-title">{t('decision.tco.title')}</h2>
        <p className="decision-subtitle">{t('decision.tco.subtitle')}</p>
      </header>

      <div className="decision-tco-layout">
        <div className="decision-panel">
          <div className="decision-panel-head">
            <h3>{t('decision.tco.assumptionsTitle')}</h3>
            <button type="button" className="link-button" onClick={resetAssumptions}>
              {t('decision.tco.reset')}
            </button>
          </div>
          <p className="decision-note">{t('decision.tco.currencyNote', { currency })}</p>
          <div className="decision-form-grid">
            {assumptionFields.map((field) => (
              <Input
                key={field.key}
                id={`decision-tco-${field.key}`}
                type="number"
                inputMode="decimal"
                min={field.min}
                max={field.max}
                step={field.step}
                label={t(field.label)}
                value={Number.isFinite(assumptions[field.key]) ? assumptions[field.key] : ''}
                onChange={(event) => updateAssumption(field.key, event.target.value)}
              />
            ))}
          </div>
          <p className="decision-note">{t('decision.tco.sourceNote')}</p>
        </div>

        <div className="decision-panel decision-tco-results">
          <h3>{t('decision.tco.total')}</h3>
          {state === 'loading' && !result ? (
            <p className="decision-note" role="status">{t('decision.status.loading')}</p>
          ) : null}
          {state === 'disabled' || state === 'error' ? (
            <div className="decision-warning" role="alert">
              <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
              <button type="button" className="link-button" onClick={() => setReloadKey((key) => key + 1)}>
                {t('decision.status.retry')}
              </button>
            </div>
          ) : null}
          {result ? (
            <>
              <p className="decision-tco-total">
                <strong>{money(result.total)}</strong>
              </p>
              <p className="decision-tco-period">
                {t('decision.tco.period', {
                  years: formatNumber(result.assumptions.years),
                  km: formatNumber(result.assumptions.annualKm)
                })}
                {' \u00b7 '}
                {t('decision.tco.energyNote', { kind: t(energyLabels[result.energyKind]) })}
              </p>

              <dl className="decision-metrics">
                <div>
                  <dt>{t('decision.tco.priceLabel')}</dt>
                  <dd>{money(result.price)}</dd>
                </div>
                <div>
                  <dt>{t('decision.tco.rangeLabel')}</dt>
                  <dd>
                    {result.low == null || result.high == null
                      ? t('decision.missingValue')
                      : `${formatNumber(result.low)} \u2013 ${formatNumber(result.high)} ${result.currency}`}
                  </dd>
                </div>
                <div>
                  <dt>{t('decision.tco.annual')}</dt>
                  <dd>{money(result.annual)}</dd>
                </div>
                <div>
                  <dt>{t('decision.tco.perKm')}</dt>
                  <dd>{money(result.perKm)}</dd>
                </div>
              </dl>

              {result.missing.length > 0 ? (
                <div className="decision-warning">
                  <strong>{t('decision.tco.missingLabel')}</strong>
                  <ul>
                    {result.missing.map((item) => (
                      <li key={item}>
                        {item === 'price' ? t('decision.tco.missing.price') : t('decision.tco.missing.energy')}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="decision-table-wrap">
                <table className="decision-table">
                  <caption className="visually-hidden">{t('decision.tco.breakdownTitle')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('decision.tco.column.cost')}</th>
                      <th scope="col">{t('decision.tco.column.amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.breakdown.map((item) => (
                      <tr key={item.key}>
                        <th scope="row">{t(breakdownLabels[item.key])}</th>
                        <td className={item.amount == null ? 'is-missing' : undefined}>
                          {money(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="decision-note decision-basis">{t('decision.tco.basis')}</p>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
