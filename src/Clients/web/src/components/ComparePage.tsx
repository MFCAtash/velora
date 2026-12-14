import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { clearCompare, removeCompare, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';

interface CellContext {
  formatNumber: (value: number) => string;
  t: (key: MessageKey) => string;
}

interface CompareRow {
  key: string;
  label: MessageKey;
  /** `higher`/`lower` marks the row as a "best value" line; absent = neutral. */
  better?: 'higher' | 'lower';
  /** Unit shown after a numeric value. */
  unit?: MessageKey;
  /** Numeric metric for best-value highlighting; `null` when the catalog has no data. */
  metric?: (detail: VehicleDetail) => number | null;
  /** Text value; return `null` when there is no data so the honest "unknown" label shows. */
  text?: (detail: VehicleDetail, ctx: CellContext) => string | null;
}

function card(detail: VehicleDetail): Vehicle {
  return detail.card;
}

function spec(detail: VehicleDetail, path: string): unknown {
  let current: unknown = detail.specs;
  for (const segment of path.split('.')) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function specNumber(detail: VehicleDetail, path: string): number | null {
  const raw = spec(detail, path);
  const parsed = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/** Raw backend enum value -> catalogue label. Unknown values fall through unchanged (never invented). */
const enumKeys: Record<string, MessageKey> = {
  InStock: 'compare.value.inStock',
  OutOfStock: 'compare.value.outOfStock',
  PreOrder: 'compare.value.preOrder',
  ComingSoon: 'compare.value.comingSoon',
  Verified: 'compare.value.verified',
  Unverified: 'compare.value.unverified',
  Sedan: 'compare.value.sedan',
  SUV: 'compare.value.suv',
  Coupe: 'compare.value.coupe',
  Hatchback: 'compare.value.hatchback',
  Convertible: 'compare.value.convertible',
  Crossover: 'compare.value.crossover',
  'Shooting Brake': 'compare.value.shootingBrake',
  Petrol: 'compare.value.petrol',
  Diesel: 'compare.value.diesel',
  Hybrid: 'compare.value.hybrid',
  Electric: 'compare.value.electric',
  EREV: 'compare.value.erev',
  'Petrol / Hybrid': 'compare.value.petrolHybrid',
  'Plug-in Hybrid': 'compare.value.plugInHybrid',
  Automatic: 'compare.value.automatic',
  Manual: 'compare.value.manual',
  AWD: 'compare.value.awd',
  RWD: 'compare.value.rwd',
  FWD: 'compare.value.fwd',
  'FWD/AWD': 'compare.value.fwdAwd',
  'RWD/AWD': 'compare.value.rwdAwd',
};

function localize(value: string | null | undefined, ctx: CellContext): string | null {
  if (value == null || value.trim() === '') return null;
  const key = enumKeys[value];
  return key ? ctx.t(key) : value;
}

/**
 * Fair comparison: only key, verifiable rows. Numeric rows with a `better` direction
 * highlight the winning value in gold; a row where every vehicle is equal is never
 * "best". Missing data is always shown as `compare.missing`, never as a blank or a guess.
 */
const rows: CompareRow[] = [
  { key: 'body', label: 'compare.row.bodyType', text: (d, ctx) => localize(card(d).bodyType, ctx) },
  { key: 'fuel', label: 'compare.row.fuelType', text: (d, ctx) => localize(card(d).fuelType, ctx) },
  { key: 'transmission', label: 'compare.row.transmission', text: (d, ctx) => localize(card(d).transmission, ctx) },
  { key: 'drivetrain', label: 'compare.row.drivetrain', text: (d, ctx) => localize(card(d).drivetrain, ctx) },
  {
    key: 'power',
    label: 'compare.row.power',
    better: 'higher',
    unit: 'compare.powerUnit',
    metric: (d) => (typeof card(d).powerHp === 'number' ? card(d).powerHp : specNumber(d, 'performance.power_hp')),
  },
  { key: 'torque', label: 'compare.row.torque', better: 'higher', unit: 'compare.torqueUnit', metric: (d) => specNumber(d, 'performance.torque_nm') },
  { key: 'acceleration', label: 'compare.row.acceleration', better: 'lower', unit: 'compare.accelerationUnit', metric: (d) => specNumber(d, 'performance.acceleration_0_100_s') },
  { key: 'topSpeed', label: 'compare.row.topSpeed', better: 'higher', unit: 'compare.speedUnit', metric: (d) => specNumber(d, 'performance.top_speed_kph') },
  { key: 'seats', label: 'compare.row.seats', metric: (d) => specNumber(d, 'capacity.seats') },
  { key: 'length', label: 'compare.row.length', unit: 'compare.dimensionUnit', metric: (d) => specNumber(d, 'dimensions.length_mm') },
  { key: 'width', label: 'compare.row.width', unit: 'compare.dimensionUnit', metric: (d) => specNumber(d, 'dimensions.width_mm') },
  { key: 'height', label: 'compare.row.height', unit: 'compare.dimensionUnit', metric: (d) => specNumber(d, 'dimensions.height_mm') },
  { key: 'weight', label: 'compare.row.weight', better: 'lower', unit: 'compare.weightUnit', metric: (d) => specNumber(d, 'dimensions.weight_kg') },
  { key: 'availability', label: 'compare.row.availability', text: (d, ctx) => localize(card(d).availability, ctx) },
  { key: 'verification', label: 'compare.row.verification', text: (d, ctx) => localize(card(d).verificationStatus, ctx) },
  { key: 'concept', label: 'compare.row.concept', text: (d, ctx) => (card(d).isConcept ? ctx.t('compare.yes') : ctx.t('compare.no')) },
];

interface RenderedCell {
  text: string;
  missing: boolean;
  numeric: number | null;
}

function renderCell(row: CompareRow, detail: VehicleDetail, ctx: CellContext): RenderedCell {
  if (row.metric) {
    const value = row.metric(detail);
    if (value == null) return { text: ctx.t('compare.missing'), missing: true, numeric: null };
    const text = row.unit ? `${ctx.formatNumber(value)} ${ctx.t(row.unit)}` : ctx.formatNumber(value);
    return { text, missing: false, numeric: value };
  }

  const raw = row.text?.(detail, ctx) ?? null;
  return raw == null ? { text: ctx.t('compare.missing'), missing: true, numeric: null } : { text: raw, missing: false, numeric: null };
}

/** Winning value for a row, or `null` when there is nothing to highlight (missing or all equal). */
function bestValue(row: CompareRow, details: VehicleDetail[]): number | null {
  if (!row.metric || !row.better) return null;
  const present = details.map(row.metric).filter((value): value is number => value != null);
  if (present.length < 2 || new Set(present).size < 2) return null;
  return row.better === 'higher' ? Math.max(...present) : Math.min(...present);
}

export function ComparePage() {
  const { t, formatNumber } = useI18n();
  const { compareIds } = useDiscovery();
  const [result, setResult] = useState<{ key: string; details: VehicleDetail[]; failed: boolean }>({
    key: '',
    details: [],
    failed: false,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const idsKey = useMemo(() => compareIds.join(','), [compareIds]);
  const requestKey = `${idsKey}#${reloadKey}`;

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    if (compareIds.length === 0) return;

    void Promise.allSettled(compareIds.map((id) => fetchVehicle(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;

      const loaded = results
        .filter((result): result is PromiseFulfilledResult<VehicleDetail> => result.status === 'fulfilled')
        .map((result) => result.value);
      const anyRejected = results.some((result) => result.status === 'rejected');
      const failed = anyRejected || loaded.length !== compareIds.length;

      setResult({ key: requestKey, details: loaded, failed });
      trackEngagement('Compare');
    });

    return () => controller.abort();
    // requestKey + idsKey capture membership changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const loading = compareIds.length > 0 && result.key !== requestKey;
  const failed = !loading && result.failed;
  const details = result.details;

  const vehicleLabel = (detail: VehicleDetail): string => {
    const parts = [card(detail).brandName, card(detail).modelName, card(detail).trimName].filter(Boolean);
    return parts.filter((part, index) => parts.indexOf(part) === index).join(' ');
  };

  const cellContext: CellContext = { formatNumber, t };
  const empty = compareIds.length === 0;

  return (
    <main className="catalog shell compare-page" aria-labelledby="compare-title">
      <div className="section-heading">
        <div>
          <h2 id="compare-title">{t('compare.title')}</h2>
          <p>{t('compare.subtitle')}</p>
        </div>
        {empty ? (
          <Link className="button button-primary" to="/#catalog">{t('hero.cta.catalog')}</Link>
        ) : (
          <button type="button" className="button button-ghost" onClick={clearCompare}>{t('compare.clear')}</button>
        )}
      </div>

      {empty ? (
        <div className="state-box">
          <p>{t('compare.empty')}</p>
        </div>
      ) : loading ? (
        <div className="state-box" role="status">{t('compare.loading')}</div>
      ) : (
        <>
          {failed ? (
            <div className="state-box" role="alert">
              <p>{t('compare.failed')}</p>
              <button type="button" className="button" onClick={reload}>{t('compare.retry')}</button>
            </div>
          ) : null}

          {details.length > 0 ? (
            <>
              <p className="compare-note">{t('compare.note')}</p>
              <div className="compare-table-wrap">
                <table className="compare-table">
                  <caption className="visually-hidden">{t('compare.title')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('compare.attribute')}</th>
                      {details.map((detail) => {
                        const reference = card(detail).verificationStatus !== 'Verified';
                        return (
                          <th scope="col" key={card(detail).id}>
                            <div className="compare-vehicle-header">
                              {card(detail).image ? (
                                <img src={card(detail).image?.src} alt="" width={160} height={110} />
                              ) : null}
                              <strong>{vehicleLabel(detail)}</strong>
                              <span className="compare-vehicle-meta">
                                <span>{formatNumber(card(detail).modelYear)}</span>
                                {reference ? <span className="compare-ref-chip">{t('compare.reference')}</span> : null}
                              </span>
                              <button type="button" className="link-button danger-link" onClick={() => removeCompare(card(detail).id)}>{t('compare.remove')}</button>
                              <Link className="link-button" to={`/vehicles/${card(detail).seo.slug}`}>{t('vehicle.view')}</Link>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const best = bestValue(row, details);
                      return (
                        <tr key={row.key}>
                          <th scope="row">
                            {t(row.label)}
                            {best != null ? <span className="compare-best-hint"> {t('compare.best')}</span> : null}
                          </th>
                          {details.map((detail) => {
                            const cell = renderCell(row, detail, cellContext);
                            const isBest = best != null && cell.numeric === best;
                            const className = isBest ? 'is-best' : cell.missing ? 'is-missing' : undefined;
                            return (
                              <td key={card(detail).id} className={className}>
                                {cell.text}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </>
      )}
    </main>
  );
}
