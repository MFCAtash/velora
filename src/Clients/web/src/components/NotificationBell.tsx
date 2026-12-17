import { useEffect, useRef, useState } from 'react';
import { Link } from '../i18n/LocalizedLink';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { useNotifications } from '../notifications/useNotifications';
import type { UserNotification } from '../notifications/notificationsApi';

/** How many inbox rows the drawer previews; the full inbox stays on /alerts. */
const DRAWER_LIMIT = 6;

/**
 * Backend event types we can label truthfully. Anything not listed falls back to a generic
 * "update for this vehicle" line; the UI never guesses an event's meaning.
 */
const eventKeys: Record<string, MessageKey> = {
  MatchingVehicle: 'notify.event.matchingVehicle',
};

function eventLabel(eventType: string, t: (key: MessageKey) => string): string {
  const key = eventKeys[eventType];
  return key ? t(key) : t('notify.event.generic');
}

/**
 * Header bell with the unread counter and the notification drawer. It renders only inside an
 * authenticated session (see Header), so the counter is always derived from the signed-in user's
 * real inbox via useNotifications — there are no seeded or invented notifications.
 */
export function NotificationBell() {
  const { t, formatNumber } = useI18n();
  const { items, unreadCount, loading, failed, refresh, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close on Escape and on a click outside the widget.
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') setOpen(false);
    }
    function onPointer(event: MouseEvent): void {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  function toggle(): void {
    const next = !open;
    setOpen(next);
    // Re-sync the inbox each time the drawer opens so the counter matches the server.
    if (next) void refresh();
  }

  const visible = items.slice(0, DRAWER_LIMIT);

  return (
    <div className="notif" ref={rootRef}>
      <button
        type="button"
        className="header-bell"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unreadCount > 0 ? `${t('notify.open')} (${formatNumber(unreadCount)})` : t('notify.open')}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
          <path d="M10 18a2 2 0 0 0 4 0" />
        </svg>
        {unreadCount > 0 ? (
          <span className="header-bell-count" aria-hidden="true">{formatNumber(unreadCount)}</span>
        ) : null}
      </button>

      {open ? (
        <div className="notif-panel" role="dialog" aria-label={t('notify.title')}>
          <div className="notif-head">
            <b>{t('notify.title')}</b>
            <button
              type="button"
              className="link-button"
              disabled={unreadCount === 0}
              onClick={() => void markAllRead()}
            >
              {t('notify.readAll')}
            </button>
          </div>

          {loading ? (
            <p className="notif-state" role="status">{t('notify.loading')}</p>
          ) : failed ? (
            <p className="notif-state" role="alert">{t('notify.failed')}</p>
          ) : items.length === 0 ? (
            <p className="notif-state">{t('notify.empty')}</p>
          ) : (
            <ul className="notif-list">
              {visible.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  onOpen={() => void markRead(notification.id)}
                />
              ))}
            </ul>
          )}

          <Link className="notif-all" to="/alerts" onClick={() => setOpen(false)}>
            {t('notify.viewAll')}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function NotificationRow({ notification, onOpen }: { notification: UserNotification; onOpen: () => void }) {
  const { t, formatNumber } = useI18n();
  const time = relativeTime(notification.createdAt, t, formatNumber);

  return (
    <li className={notification.isRead ? 'notif-item is-read' : 'notif-item'}>
      <span className="notif-icon" aria-hidden="true">✓</span>
      <Link
        className="notif-body"
        to={`/vehicles/${encodeURIComponent(notification.vehicleId)}`}
        onClick={onOpen}
      >
        <strong className="notif-title">{notification.title}</strong>
        <span className="notif-meta">
          {eventLabel(notification.eventType, t)}
          {time ? ` · ${time}` : ''}
        </span>
      </Link>
      {notification.isRead ? null : <span className="notif-dot" aria-label={t('notify.unread')} />}
    </li>
  );
}

/** Coarse, honest relative time from the row's real createdAt; older rows fall back to a date. */
function relativeTime(
  iso: string,
  t: (key: MessageKey, variables?: Record<string, string | number>) => string,
  formatNumber: (value: number) => string
): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((Date.now() - then) / 60_000);
  if (minutes < 1) return t('notify.time.now');
  if (minutes < 60) return t('notify.time.minutes', { count: formatNumber(minutes) });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('notify.time.hours', { count: formatNumber(hours) });
  const days = Math.floor(hours / 24);
  if (days < 30) return t('notify.time.days', { count: formatNumber(days) });
  return new Date(iso).toLocaleDateString();
}
