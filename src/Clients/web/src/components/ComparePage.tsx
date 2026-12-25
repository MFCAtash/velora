import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { specNumber } from '../api/specs';
import { trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { clearCompareWithToast, removeCompareWithToast } from '../discovery/discoveryToasts';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { enumLabel } from '../i18n/enumLabels';
import type { MessageKey } from '../i18n/messages';
import { Skeleton } from './ui/Skeleton';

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

/**
 * Fair comparison: only key, verifiable rows. Numeric rows with a `better` direction
 * highlight the winning value in gold; a row where every vehicle is equal is never
 * "best". Missing data is always shown as `compare.missing`, never as a blank or a guess.
 */
const rows: CompareRow[] = [
  { key: 'body', label: 'compare.row.bodyType', text: (d, ctx) => enumLabel(card(d).bodyType, ctx.t) },
  { key: 'fuel', label: 'compare.row.fuelType', text: (d, ctx) => enumLabel(card(d).fuelType, ctx.t) },
  { key: 'transmission', label: 'compare.row.transmission', text: (d, ctx) => enumLabel(card(d).transmission, ctx.t) },
  { key: 'drivetrain', label: 'compare.row.drivetrain', text: (d, ctx) => enumLabel(card(d).drivetrain, ctx.t) },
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
  { key: 'availability', label: 'compare.row.availability', text: (d, ctx) => enumLabel(card(d).availability, ctx.t) },
  { key: 'verification', label: 'compare.row.verification', text: (d, ctx) => enumLabel(card(d).verificationStatus, ctx.t) },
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
    <main id="main-content" tabIndex={-1} className="catalog shell compare-page" aria-labelledby="compare-title">
      <div className="section-heading">
        <div>
          <h2 id="compare-title">{t('compare.title')}</h2>
          <p>{t('compare.subtitle')}</p>
        </div>
        {empty ? (
          <Link className="button button-primary" to="/#catalog">{t('hero.cta.catalog')}</Link>
        ) : (
          <button type="button" className="button button-ghost" onClick={() => clearCompareWithToast(formatNumber)}>{t('compare.clear')}</button>
        )}
      </div>

      {empty ? (
        <div className="state-box">
          <p>{t('compare.empty')}</p>
        </div>
      ) : loading ? (
        <div className="compare-table-wrap">
          <Skeleton
            preset="table"
            count={12}
            columns={Math.min(5, compareIds.length + 1)}
            label={t('compare.loading')}
            className="compare-skeleton"
          />
        </div>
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
                                <img
                                  src={responsiveImage(card(detail).image?.src ?? '', [320]).src}
                                  alt=""
                                  width={160}
                                  height={110}
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : null}
                              <strong>{vehicleLabel(detail)}</strong>
                              <span className="compare-vehicle-meta">
                                <span>{formatNumber(card(detail).modelYear)}</span>
                                {reference ? <span className="compare-ref-chip">{t('compare.reference')}</span> : null}
                              </span>
                              <button type="button" className="link-button danger-link" onClick={() => removeCompareWithToast(card(detail).id, vehicleLabel(detail))}>{t('compare.remove')}</button>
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
