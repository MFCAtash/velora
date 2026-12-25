import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { api } from '../api/sdk';
import { useI18n } from '../i18n/useI18n';
import { Skeleton } from './ui/Skeleton';

export interface AlertRule {
  id: string;
  name: string;
  params: Record<string, string>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertNotification {
  id: string;
  ruleId: string;
  vehicleId: string;
  title: string;
  body: string;
  eventType: string;
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}

const rulesPath = '/api/v1/catalog/me/alerts/rules';
const notificationsPath = '/api/v1/catalog/me/alerts/notifications';

export function AlertsPage() {
  const { t, formatDateTime } = useI18n();
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState('');
  const [bodyType, setBodyType] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [checking, setChecking] = useState(false);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const [loadedRules, loadedNotifications] = await Promise.all([
          api.get<AlertRule[]>(rulesPath, controller.signal),
          api.get<AlertNotification[]>(`${notificationsPath}?unreadOnly=${unreadOnly}&limit=100`, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setRules(loadedRules);
        setNotifications(loadedNotifications);
        setFailed(false);
        setLoginRequired(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = typeof error === 'object' && error !== null && 'status' in error ? (error as { status: number }).status : 0;
        if (status === 401) setLoginRequired(true);
        else setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [reloadKey, unreadOnly]);

  async function createRule(event: FormEvent): Promise<void> {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const params: Record<string, string> = {};
    if (query.trim()) params.search = query.trim();
    if (brand.trim()) params.brand = brand.trim();
    if (bodyType.trim()) params.bodyType = bodyType.trim();
    if (fuelType.trim()) params.fuelType = fuelType.trim();

    try {
      await api.post(rulesPath, { name: cleanName, params, isActive });
      setName('');
      setQuery('');
      setBrand('');
      setBodyType('');
      setFuelType('');
      setIsActive(true);
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function checkRule(ruleId?: string): Promise<void> {
    setChecking(true);
    try {
      if (ruleId) await api.post<number>(`${rulesPath}/${ruleId}/check`);
      else await api.post<number>('/api/v1/catalog/me/alerts/check');
      reload();
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  }

  async function setRuleActive(ruleId: string, active: boolean): Promise<void> {
    try {
      await api.put(`${rulesPath}/${ruleId}/active`, { isActive: active });
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function removeRule(ruleId: string): Promise<void> {
    try {
      await api.delete(`${rulesPath}/${ruleId}`);
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function markRead(notificationId: string): Promise<void> {
    try {
      await api.post(`${notificationsPath}/${notificationId}/read`);
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function markAllRead(): Promise<void> {
    try {
      await api.post<number>(`${notificationsPath}/read-all`);
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function removeNotification(notificationId: string): Promise<void> {
    try {
      await api.delete(`${notificationsPath}/${notificationId}`);
      reload();
    } catch {
      setFailed(true);
    }
  }

  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);

  if (loginRequired) {
    return (
      <>
        <main id="main-content" tabIndex={-1} className="catalog shell alerts-page" aria-labelledby="alerts-title">
          <div className="state-box">
            <h2 id="alerts-title">{t('alerts.title')}</h2>
            <p>{t('alerts.loginRequired')}</p>
            <Link className="button button-primary" to="/login?returnTo=%2Falerts">{t('auth.login.submit')}</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="catalog shell alerts-page" aria-labelledby="alerts-title">
      <div className="section-heading">
        <div>
          <h2 id="alerts-title">{t('alerts.title')}</h2>
          <p>{t('alerts.subtitle')}</p>
        </div>
        <button type="button" className="button" disabled={checking} onClick={() => void checkRule()}>{t('alerts.check')}</button>
      </div>

      {failed ? (
        <div className="state-box" role="alert">
          <p>{t('alerts.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('alerts.retry')}</button>
        </div>
      ) : null}

      {loading ? (
        <Skeleton label={t('alerts.loading')} className="alerts-skeleton">
          <Skeleton decorative preset="form" variant="inline" count={5} className="alerts-create" />
          <Skeleton decorative className="alerts-rules">
            <Skeleton decorative preset="text" count={1} className="alerts-skeleton-heading" />
            <Skeleton
              decorative
              preset="card"
              variant="compact"
              count={3}
              className="saved-list alerts-skeleton-list"
            />
          </Skeleton>
          <Skeleton decorative className="alerts-inbox">
            <Skeleton decorative preset="text" count={2} className="alerts-skeleton-heading" />
            <Skeleton
              decorative
              preset="card"
              variant="compact"
              count={3}
              className="saved-list alerts-skeleton-list"
            />
          </Skeleton>
        </Skeleton>
      ) : (
        <>
          <form className="alerts-create" onSubmit={(event) => void createRule(event)}>
            <label><span>{t('alerts.ruleName')}</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></label>
            <label><span>{t('filter.search.label')}</span><input value={query} maxLength={120} onChange={(event) => setQuery(event.target.value)} /></label>
            <label><span>{t('filter.suggestion.brand')}</span><input value={brand} maxLength={120} onChange={(event) => setBrand(event.target.value)} /></label>
            <label><span>{t('filter.bodyType')}</span><input value={bodyType} maxLength={120} onChange={(event) => setBodyType(event.target.value)} /></label>
            <label><span>{t('filter.fuelType')}</span><input value={fuelType} maxLength={120} onChange={(event) => setFuelType(event.target.value)} /></label>
            <label className="checkbox-field"><input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} /><span>{t('alerts.active')}</span></label>
            <button type="submit" className="button" disabled={!name.trim()}>{t('alerts.createRule')}</button>
          </form>

          <section className="alerts-rules" aria-label={t('alerts.rules')}>
            <h3>{t('alerts.rules')}</h3>
            {rules.length === 0 ? <p className="muted-note">{t('alerts.rulesEmpty')}</p> : null}
            <ul className="saved-list">
              {rules.map((rule) => (
                <li key={rule.id}>
                  <button type="button" className="link-button" disabled={!rule.isActive || checking} onClick={() => void checkRule(rule.id)}>{rule.name}</button>
                  <span className="saved-params">
                    {rule.isActive ? t('alerts.active') : t('alerts.inactive')} · {Object.entries(rule.params).map(([key, value]) => `${key}: ${value}`).join(' · ')}
                  </span>
                  <button type="button" className="link-button" onClick={() => void setRuleActive(rule.id, !rule.isActive)}>
                    {rule.isActive ? t('alerts.deactivate') : t('alerts.activate')}
                  </button>
                  <button type="button" className="link-button danger-link" onClick={() => void removeRule(rule.id)}>{t('filter.saved.remove')}</button>
                </li>
              ))}
            </ul>
          </section>

          <section className="alerts-inbox" aria-label={t('alerts.notifications')}>
            <div className="recent-header">
              <h3>{t('alerts.notifications')}</h3>
              <div className="garage-vehicle-actions">
                <label className="checkbox-field"><input type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} /><span>{t('alerts.unreadOnly')}</span></label>
                <button type="button" className="link-button" disabled={unreadOnly && unreadCount === 0} onClick={() => void markAllRead()}>{t('alerts.readAll')}</button>
              </div>
            </div>

            {notifications.length === 0 ? <p className="muted-note">{t('alerts.notificationsEmpty')}</p> : null}
            <ul className="saved-list notification-list">
              {notifications.map((notification) => (
                <li key={notification.id} className={notification.isRead ? 'is-read' : ''}>
                  <Link className="link-button" to={`/vehicles/${encodeURIComponent(notification.vehicleId)}`} onClick={() => void markRead(notification.id)}>
                    <strong>{notification.title}</strong>
                  </Link>
                  <span className="saved-params">{notification.body}</span>
                  <span className="saved-params">{formatDateTime(notification.createdAt)}</span>
                  <button type="button" className="link-button" disabled={notification.isRead} onClick={() => void markRead(notification.id)}>{t('alerts.markRead')}</button>
                  <button type="button" className="link-button danger-link" onClick={() => void removeNotification(notification.id)}>{t('filter.saved.remove')}</button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      </main>
    </>
  );
}
