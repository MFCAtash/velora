import { useI18n } from '../i18n/useI18n';
import { MarketPulse } from './decision/MarketPulse';

/**
 * Staff aggregate market pulse panel (ADR-037). The server endpoint enforces `Catalog:read`
 * plus the `decision.market-pulse` flag and returns the same k>=10, non-identifying projection
 * as the public view; no raw listing rows, seller data or VIN are exposed in this panel.
 */
export function AdminMarketPulsePanel() {
  const { t } = useI18n();
  return (
    <section
      id="admin-market-pulse"
      className="admin-table-card card"
      aria-labelledby="admin-market-pulse-title"
    >
      <header className="admin-card-head">
        <div>
          <h3 id="admin-market-pulse-title">{t('admin.marketPulse.title')}</h3>
          <p className="admin-muted">{t('admin.marketPulse.note')}</p>
        </div>
      </header>
      <MarketPulse variant="staff" />
    </section>
  );
}
