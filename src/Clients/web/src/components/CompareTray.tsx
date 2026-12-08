import { Link } from 'react-router-dom';
import { useDiscovery, clearCompare, removeCompare } from '../discovery/discoveryStore';
import { useI18n } from '../i18n/useI18n';

export function CompareTray() {
  const { t, formatNumber } = useI18n();
  const { compareIds } = useDiscovery();

  return (
    <aside className="compare-tray" aria-label={t('discovery.compareTray')}>
      <div className="compare-tray-inner shell">
        <div className="compare-tray-summary">
          <strong>{t('discovery.compareTray')}</strong>
          <span>{formatNumber(compareIds.length)} / 4</span>
        </div>

        {compareIds.length === 0 ? (
          <p className="muted-note">{t('discovery.compareEmpty')}</p>
        ) : (
          <ul className="compare-tray-list">
            {compareIds.map((id) => (
              <li key={id}>
                <span className="compare-tray-id">{id}</span>
                <button type="button" className="link-button danger-link" onClick={() => removeCompare(id)} aria-label={t('discovery.compareRemove')}>
                  {t('compare.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="compare-tray-actions">
          {compareIds.length > 0 ? (
            <button type="button" className="button button-ghost" onClick={clearCompare}>{t('discovery.compareClear')}</button>
          ) : null}
          <Link className="button button-primary" to="/compare">{t('discovery.openCompare')}</Link>
        </div>
      </div>
    </aside>
  );
}
