import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchVehicle, type VehicleCard as Vehicle, type VehicleDetail } from '../api/catalog';
import { clearCompare, removeCompare, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';

interface CompareRow {
  key: string;
  label: MessageKey;
  value: (detail: VehicleDetail, formatNumber: (value: number) => string, t: (key: MessageKey) => string) => string;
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

function num(value: unknown, formatNumber: (value: number) => string, unit?: string): string {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) return '—';
  return unit ? `${formatNumber(parsed)} ${unit}` : formatNumber(parsed);
}

function str(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : value == null ? '—' : String(value);
}

const rows: CompareRow[] = [
  { key: 'brand', label: 'compare.row.brand', value: (d) => card(d).brandName || '—' },
  { key: 'model', label: 'compare.row.model', value: (d) => card(d).modelName || '—' },
  { key: 'trim', label: 'compare.row.trim', value: (d) => card(d).trimName || '—' },
  { key: 'year', label: 'compare.row.year', value: (d, f) => num(card(d).modelYear, f) },
  { key: 'body', label: 'compare.row.bodyType', value: (d) => card(d).bodyType || '—' },
  { key: 'fuel', label: 'compare.row.fuelType', value: (d) => card(d).fuelType || '—' },
  { key: 'transmission', label: 'compare.row.transmission', value: (d) => card(d).transmission || '—' },
  { key: 'drivetrain', label: 'compare.row.drivetrain', value: (d) => card(d).drivetrain || '—' },
  { key: 'power', label: 'compare.row.power', value: (d, f, t) => num(card(d).powerHp ?? spec(d, 'performance.power_hp'), f, t('compare.powerUnit')) },
  { key: 'torque', label: 'compare.row.torque', value: (d, f, t) => num(spec(d, 'performance.torque_nm'), f, t('compare.torqueUnit')) },
  { key: 'acceleration', label: 'compare.row.acceleration', value: (d, f, t) => num(spec(d, 'performance.acceleration_0_100_s'), f, t('compare.accelerationUnit')) },
  { key: 'topSpeed', label: 'compare.row.topSpeed', value: (d, f, t) => num(spec(d, 'performance.top_speed_kph'), f, t('compare.speedUnit')) },
  { key: 'seats', label: 'compare.row.seats', value: (d, f) => num(spec(d, 'capacity.seats'), f) },
  { key: 'doors', label: 'compare.row.doors', value: (d, f) => num(spec(d, 'capacity.doors'), f) },
  { key: 'length', label: 'compare.row.length', value: (d, f, t) => num(spec(d, 'dimensions.length_mm'), f, t('compare.dimensionUnit')) },
  { key: 'width', label: 'compare.row.width', value: (d, f, t) => num(spec(d, 'dimensions.width_mm'), f, t('compare.dimensionUnit')) },
  { key: 'height', label: 'compare.row.height', value: (d, f, t) => num(spec(d, 'dimensions.height_mm'), f, t('compare.dimensionUnit')) },
  { key: 'weight', label: 'compare.row.weight', value: (d, f, t) => num(spec(d, 'dimensions.weight_kg'), f, t('compare.weightUnit')) },
  { key: 'location', label: 'compare.row.location', value: (d) => str(card(d).location) },
  { key: 'availability', label: 'compare.row.availability', value: (d) => str(card(d).availability) },
  { key: 'verification', label: 'compare.row.verification', value: (d) => str(card(d).verificationStatus) },
  { key: 'concept', label: 'compare.row.concept', value: (d, _f, t) => (card(d).isConcept ? t('compare.yes') : t('compare.no')) },
];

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

  const vehicleLabel = (detail: VehicleDetail): string =>
    [card(detail).brandName, card(detail).modelName, card(detail).trimName].filter(Boolean).join(' ');

  if (compareIds.length === 0) {
    return (
      <section className="catalog shell compare-page" aria-labelledby="compare-title">
        <Header />
        <div className="state-box">
          <p>{t('compare.empty')}</p>
          <Link className="button" to="/#catalog">{t('hero.cta.catalog')}</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="catalog shell compare-page" aria-labelledby="compare-title">
      <div className="section-heading">
        <div>
          <h2 id="compare-title">{t('compare.title')}</h2>
          <p>{t('compare.subtitle')}</p>
        </div>
        <button type="button" className="button button-ghost" onClick={clearCompare}>{t('compare.clear')}</button>
      </div>

      {loading ? (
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
            <div className="compare-table-wrap">
              <table className="compare-table">
                <caption className="visually-hidden">{t('compare.title')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('compare.row.model')}</th>
                    {details.map((detail) => (
                      <th scope="col" key={card(detail).id}>
                        <div className="compare-vehicle-header">
                          {card(detail).image ? (
                            <img src={card(detail).image?.src} alt="" width={160} height={110} />
                          ) : null}
                          <strong>{vehicleLabel(detail)}</strong>
                          <span>{card(detail).modelYear}</span>
                          <button type="button" className="link-button danger-link" onClick={() => removeCompare(card(detail).id)}>{t('compare.remove')}</button>
                          <Link className="link-button" to={`/vehicles/${card(detail).seo.slug}`}>{t('vehicle.view')}</Link>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{t(row.label)}</th>
                      {details.map((detail) => (
                        <td key={card(detail).id}>{row.value(detail, formatNumber, t)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function Header() {
  const { t } = useI18n();
  return (
    <div className="section-heading">
      <div>
        <h2 id="compare-title">{t('compare.title')}</h2>
        <p>{t('compare.subtitle')}</p>
      </div>
      <Link className="button button-primary" to="/#catalog">{t('hero.cta.catalog')}</Link>
    </div>
  );
}
