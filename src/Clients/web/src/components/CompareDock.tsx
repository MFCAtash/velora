import { Link } from '../i18n/LocalizedLink';
import { MAX_COMPARE, useDiscovery } from '../discovery/discoveryStore';
import { clearCompareWithToast, removeCompareWithToast } from '../discovery/discoveryToasts';
import { useVehicleSummaries } from '../discovery/useVehicleSummaries';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';

/**
 * Sticky compare dock: real covers and names instead of raw catalog ids, a slot meter
 * (filled / empty) and keyboard-accessible remove/clear actions. It stays hidden when
 * no vehicle is selected. Membership lives in the discovery cookie store; nothing here
 * is persisted separately.
 */
export function CompareDock() {
  const { t, formatNumber } = useI18n();
  const { compareIds } = useDiscovery();
  const summaries = useVehicleSummaries(compareIds);

  if (compareIds.length === 0) return null;

  return (
    <aside className="compare-tray compare-dock" aria-label={t('discovery.compareTray')}>
      <div className="compare-tray-inner shell">
        <div className="compare-tray-summary compare-dock-summary">
          <strong>{t('discovery.compareTray')}</strong>
          <span className="compare-dock-count">
            {formatNumber(compareIds.length)} / {formatNumber(MAX_COMPARE)}
          </span>
          <span
            className="compare-dock-meter"
            role="progressbar"
            aria-label={t('discovery.compareTray')}
            aria-valuemin={0}
            aria-valuemax={MAX_COMPARE}
            aria-valuenow={compareIds.length}
            aria-valuetext={`${formatNumber(compareIds.length)} / ${formatNumber(MAX_COMPARE)}`}
          >
            {Array.from({ length: MAX_COMPARE }, (_, slot) => (
              <i key={slot} className={slot < compareIds.length ? 'is-filled' : undefined} aria-hidden="true" />
            ))}
          </span>
        </div>

        <ul className="compare-tray-list">
          {compareIds.map((id) => {
            const summary = summaries[id];
            const name = summary?.label ?? t('discovery.compareTrayLoading');
            const image = summary?.image ? responsiveImage(summary.image, [320]) : null;

            return (
              <li key={id}>
                {image ? (
                  <img className="compare-tray-thumb" src={image.src} alt="" width={44} height={30} loading="lazy" decoding="async" />
                ) : (
                  <span className="compare-tray-thumb" aria-hidden="true" />
                )}
                {summary ? (
                  <Link className="compare-tray-name" to={summary.slug ? `/vehicles/${summary.slug}` : '/compare'}>
                    {name}
                  </Link>
                ) : (
                  <span className="compare-tray-name is-loading">{name}</span>
                )}
                <button
                  type="button"
                  className="link-button danger-link compare-dock-remove"
                  onClick={() => removeCompareWithToast(id, summary?.label)}
                  aria-label={`${t('discovery.compareRemove')}: ${name}`}
                >
                  {t('compare.remove')}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="compare-tray-actions">
          <button type="button" className="button button-ghost" onClick={() => clearCompareWithToast(formatNumber)}>
            {t('discovery.compareClear')}
          </button>
          <Link className="button button-primary" to="/compare">
            {t('discovery.compareTrayOpen')}
          </Link>
        </div>
      </div>
    </aside>
  );
}
