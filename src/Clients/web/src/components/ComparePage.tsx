import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { specNumber } from '../api/specs';
import { MAX_COMPARE, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { clearCompareWithToast, removeCompareWithToast } from '../discovery/discoveryToasts';
import { useFeatureFlag } from '../flags/featureFlags';
import { localizePath } from '../i18n/locale';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { enumLabel } from '../i18n/enumLabels';
import type { MessageKey } from '../i18n/messages';
import { useHydrated } from '../ssr/useHydrated';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';
import { CompareDecisionPanel } from './decision/CompareDecisionPanel';
import { QrCode } from './print/QrCode';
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

function parseSharedIds(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw.split(',')) {
    const value = part.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    ids.push(value);
    if (ids.length >= MAX_COMPARE) break;
  }
  return ids;
}

export function ComparePage() {
  const { t, formatNumber, language } = useI18n();
  const showDecision = useFeatureFlag('decision.compare');
  useStaticSeoHead();
  const { compareIds } = useDiscovery();
  const [params, setParams] = useSearchParams();
  // The prerendered `/compare` document has no query string. Ignore query-driven ids until
  // after hydration so the first hydrated render matches that static shell (LCP element is
  // the static heading paragraph; the comparison loads immediately afterwards).
  const hydrated = useHydrated();
  const [result, setResult] = useState<{ key: string; details: VehicleDetail[]; failedIds: string[] }>({
    key: '',
    details: [],
    failedIds: [],
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [copyResult, setCopyResult] = useState<{ url: string; state: 'copied' | 'failed' } | null>(null);

  const sharedIds = useMemo(
    () => (hydrated ? parseSharedIds(params.get('ids')) : []),
    [params, hydrated]
  );
  const fromLink = sharedIds.length > 0;
  const diffOnly = hydrated && params.get('diff') === '1';
  const activeIds = useMemo(
    () => (hydrated ? (fromLink ? sharedIds : compareIds) : []),
    [hydrated, fromLink, sharedIds, compareIds]
  );
  const idsKey = activeIds.join(',');
  const requestKey = `${idsKey}#${reloadKey}`;

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    if (activeIds.length === 0) return;

    void Promise.allSettled(activeIds.map((id) => fetchVehicle(id, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;

      const loaded = results
        .filter((result): result is PromiseFulfilledResult<VehicleDetail> => result.status === 'fulfilled')
        .map((result) => result.value);
      const failedIds = activeIds.filter((_, index) => results[index]?.status === 'rejected');

      setResult({ key: requestKey, details: loaded, failedIds });
      trackEngagement('Compare');
    });

    return () => controller.abort();
    // requestKey + idsKey capture membership changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const loading = activeIds.length > 0 && result.key !== requestKey;
  const failedIds = loading ? [] : result.failedIds;
  const failed = failedIds.length > 0;
  const details = result.details;

  const vehicleLabel = (detail: VehicleDetail): string => {
    const parts = [card(detail).brandName, card(detail).modelName, card(detail).trimName].filter(Boolean);
    return parts.filter((part, index) => parts.indexOf(part) === index).join(' ');
  };

  const cellContext: CellContext = { formatNumber, t };
  const empty = activeIds.length === 0;

  const renderedRows = useMemo(
    () =>
      details.length === 0
        ? []
        : rows.map((row) => {
            const cells = details.map((detail) => renderCell(row, detail, cellContext));
            const different = new Set(cells.map((cell) => cell.text)).size > 1;
            return { row, cells, best: bestValue(row, details), different };
          }),
    // cellContext derives from t/formatNumber; details is the data input
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [details, formatNumber, t]
  );
  const multiple = details.length > 1;
  const diffRows = renderedRows.filter((entry) => entry.different);
  const visibleRows = diffOnly && multiple ? diffRows : renderedRows;
  const hasMissing = renderedRows.some((entry) => entry.cells.some((cell) => cell.missing));

  const shareUrl = useMemo(() => {
    const origin = typeof window === 'undefined' ? '' : window.location.origin;
    const query = new URLSearchParams();
    if (activeIds.length > 0) query.set('ids', activeIds.join(','));
    if (diffOnly) query.set('diff', '1');
    const search = query.toString();
    return `${origin}${localizePath('/compare', language)}${search ? `?${search}` : ''}`;
  }, [activeIds, diffOnly, language]);
  const copyState = copyResult?.url === shareUrl ? copyResult.state : 'idle';

  function updateParams(patch: Record<string, string | null>): void {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true }
    );
  }

  function toggleDiffOnly(next: boolean): void {
    updateParams({ diff: next ? '1' : null });
  }

  function removeVehicle(id: string, label: string): void {
    if (fromLink) {
      const remaining = sharedIds.filter((entry) => entry !== id);
      if (remaining.length > 0) {
        updateParams({ ids: remaining.join(',') });
        return;
      }
      // Removing the last shared vehicle must land on the empty compare state, not fall back
      // to a local selection that the link never showed.
      setParams(new URLSearchParams(), { replace: true });
      if (compareIds.length > 0) clearCompareWithToast(formatNumber);
      return;
    }
    removeCompareWithToast(id, label);
  }

  function clearAll(): void {
    if (fromLink) {
      setParams(new URLSearchParams(), { replace: true });
      // Without this, an existing local selection would silently replace the cleared
      // shared link as soon as the `ids` query parameter disappears.
      if (compareIds.length > 0) clearCompareWithToast(formatNumber);
      return;
    }
    clearCompareWithToast(formatNumber);
  }

  async function copyShareLink(): Promise<void> {
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(shareUrl);
      setCopyResult({ url: shareUrl, state: 'copied' });
    } catch {
      setCopyResult({ url: shareUrl, state: 'failed' });
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="catalog shell compare-page" aria-labelledby="compare-title">
      <div className="section-heading">
        <div>
          <h1 id="compare-title">{t('compare.title')}</h1>
          <p>{t('compare.subtitle')}</p>
        </div>
        <div className="compare-heading-action">
          {!hydrated ? (
            <span className="button button-ghost compare-action-placeholder" aria-hidden="true">
              {t('compare.clear')}
            </span>
          ) : empty ? (
            <Link className="button button-primary" to="/#catalog">{t('hero.cta.catalog')}</Link>
          ) : (
            <button type="button" className="button button-ghost" onClick={clearAll}>{t('compare.clear')}</button>
          )}
        </div>
      </div>

      {fromLink ? (
        <p className="compare-note" role="status">{t('compare.share.fromLink')}</p>
      ) : null}

      {!hydrated ? (
        <div className="compare-table-wrap">
          <Skeleton
            preset="table"
            count={12}
            columns={3}
            decorative
            delay={0}
            className="compare-skeleton"
          />
        </div>
      ) : empty ? (
        <div className="state-box">
          <p>{t('compare.empty')}</p>
        </div>
      ) : loading ? (
        <div className="compare-table-wrap">
          <Skeleton
            preset="table"
            count={12}
            columns={Math.min(5, activeIds.length + 1)}
            label={t('compare.loading')}
            className="compare-skeleton"
          />
        </div>
      ) : (
        <>
          {failed ? (
            <div className="state-box" role="alert">
              <p>{t('compare.failed')}</p>
              <ul className="compare-failed-list">
                {failedIds.map((id) => (
                  <li key={id}>
                    <code>{id.slice(0, 8)}</code>
                    <button
                      type="button"
                      className="link-button danger-link"
                      onClick={() => removeVehicle(id, id.slice(0, 8))}
                    >
                      {t('compare.remove')}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="button" onClick={reload}>{t('compare.retry')}</button>
            </div>
          ) : null}

          {details.length > 0 ? (
            <>
              <p className="compare-note">{t('compare.note')}</p>

              {multiple ? (
                <>
                  <div className="compare-toolbar">
                    <label className="compare-toggle">
                      <input
                        type="checkbox"
                        checked={diffOnly}
                        onChange={(event) => toggleDiffOnly(event.target.checked)}
                      />
                      <span>{t('compare.diffOnly')}</span>
                    </label>
                    {diffOnly ? <p className="compare-toggle-note">{t('compare.summary.onlyDiff')}</p> : null}
                  </div>

                  <section className="compare-summary" aria-labelledby="compare-summary-title">
                    <h2 id="compare-summary-title">{t('compare.summary.title')}</h2>
                    <p className="compare-summary-count">
                      {t('compare.summary.count', {
                        count: formatNumber(diffRows.length),
                        total: formatNumber(rows.length),
                      })}
                    </p>
                    {diffRows.length === 0 ? (
                      <p className="compare-summary-empty">{t('compare.noDifferences')}</p>
                    ) : (
                      <ul className="compare-summary-list">
                        {diffRows.map(({ row, cells, best }) => {
                          const label = t(row.label);
                          const bestCell = best == null ? null : cells.find((cell) => cell.numeric === best);
                          return (
                            <li key={row.key}>
                              {bestCell
                                ? t('compare.summary.best', { label, value: bestCell.text })
                                : t('compare.summary.diff', {
                                    label,
                                    values: cells.map((cell) => cell.text).join(' · '),
                                  })}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {hasMissing ? <p className="compare-summary-missing">{t('compare.summary.missing')}</p> : null}
                  </section>
                </>
              ) : null}

              {showDecision && multiple ? (
                <CompareDecisionPanel details={details} shareUrl={shareUrl} />
              ) : null}

              {diffOnly && multiple && visibleRows.length === 0 ? (
                <div className="state-box">
                  <p>{t('compare.noDifferences')}</p>
                </div>
              ) : (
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
                                <button type="button" className="link-button danger-link" onClick={() => removeVehicle(card(detail).id, vehicleLabel(detail))}>{t('compare.remove')}</button>
                                <Link className="link-button" to={`/vehicles/${card(detail).seo.slug}`}>{t('vehicle.view')}</Link>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map(({ row, cells, best }) => (
                        <tr key={row.key}>
                          <th scope="row">
                            {t(row.label)}
                            {best != null ? <span className="compare-best-hint"> {t('compare.best')}</span> : null}
                          </th>
                          {details.map((detail, index) => {
                            const cell = cells[index] ?? { text: '', missing: false, numeric: null };
                            const isBest = best != null && cell.numeric === best;
                            const className = isBest ? 'is-best' : cell.missing ? 'is-missing' : undefined;
                            return (
                              <td key={card(detail).id} className={className}>
                                {cell.text}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <section className="compare-share" aria-labelledby="compare-share-title">
                <div className="compare-share-copy">
                  <h2 id="compare-share-title">{t('compare.share.title')}</h2>
                  <p className="compare-share-note">{t('compare.share.note')}</p>
                  <div className="compare-share-row">
                    <input
                      className="compare-share-input"
                      type="text"
                      readOnly
                      value={shareUrl}
                      aria-label={t('compare.share.linkLabel')}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                    <button type="button" className="button button-primary" onClick={() => void copyShareLink()}>
                      {t('compare.share.copy')}
                    </button>
                  </div>
                  {copyState === 'copied' ? (
                    <p className="compare-share-status" role="status">{t('compare.share.copied')}</p>
                  ) : null}
                  {copyState === 'failed' ? (
                    <p className="compare-share-status is-error" role="alert">{t('compare.share.copyFailed')}</p>
                  ) : null}
                </div>
                <QrCode value={shareUrl} label={t('compare.share.qrLabel')} className="compare-share-qr" />
              </section>
            </>
          ) : null}
        </>
      )}
    </main>
  );
}
