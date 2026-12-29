import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiError } from '../api/sdk';
import {
  fetchNotifications,
  fetchSellerNotifications,
  markAllNotificationsRead,
  markAllSellerNotificationsRead,
  markNotificationRead,
  markSellerNotificationRead,
  type InboxNotification,
  type NotificationSource,
} from './notificationsApi';

export interface NotificationsValue {
  items: InboxNotification[];
  unreadCount: number;
  loading: boolean;
  failed: boolean;
  refresh: () => Promise<void>;
  markRead: (notification: { id: string; source: NotificationSource }) => Promise<void>;
  markAllRead: () => Promise<void>;
}

interface LoadedInbox {
  items: InboxNotification[];
  failed: boolean;
}

/** A role without seller-submission access simply has no seller inbox; never show an error. */
const SELLER_IGNORED_STATUSES = new Set([401, 403, 404]);

function statusOf(error: unknown): number {
  return typeof error === 'object' && error !== null && 'status' in error
    ? (error as ApiError).status
    : 0;
}

async function loadInbox(signal?: AbortSignal): Promise<LoadedInbox> {
  const [alertsResult, sellersResult] = await Promise.allSettled([
    fetchNotifications(signal),
    fetchSellerNotifications(signal),
  ]);

  let failed = false;
  let alerts: InboxNotification[] = [];
  if (alertsResult.status === 'fulfilled') {
    alerts = alertsResult.value.map((item) => ({ ...item, source: 'alert' as const }));
  } else if (statusOf(alertsResult.reason) !== 401) {
    failed = true;
  }

  let sellers: InboxNotification[] = [];
  if (sellersResult.status === 'fulfilled') {
    sellers = sellersResult.value.map((item) => ({ ...item, source: 'seller' as const }));
  } else if (!SELLER_IGNORED_STATUSES.has(statusOf(sellersResult.reason))) {
    failed = true;
  }

  const items = [...alerts, ...sellers].sort((left, right) => {
    const leftTime = Date.parse(left.createdAt);
    const rightTime = Date.parse(right.createdAt);
    if (Number.isNaN(leftTime) || Number.isNaN(rightTime)) return 0;
    return rightTime - leftTime;
  });

  return { items, failed };
}

/**
 * Reads the signed-in user's real inboxes: Catalog alert notifications and owner-scoped
 * Commerce seller-submission decisions. It mounts only for an authenticated session (the header
 * bell is hidden otherwise), so a 401 here means the session just expired: the list is emptied
 * rather than showing stale rows. A role without seller-submission access (403) still sees its
 * alerts without an error. Read/mark-all are optimistic and re-sync from the API on failure, so
 * the badge never claims a state the server rejected.
 */
export function useNotifications(): NotificationsValue {
  const [items, setItems] = useState<InboxNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Initial read mirrors the other data pages: async work resolves after await, never in render.
  useEffect(() => {
    const controller = new AbortController();
    loadInbox(controller.signal)
      .then((inbox) => {
        if (controller.signal.aborted || !mounted.current) return;
        setItems(inbox.items);
        setFailed(inbox.failed);
      })
      .catch(() => {
        if (controller.signal.aborted || !mounted.current) return;
        setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted && mounted.current) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const inbox = await loadInbox();
      if (!mounted.current) return;
      setItems(inbox.items);
      setFailed(inbox.failed);
    } catch {
      if (!mounted.current) return;
      setFailed(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  // Keep the counter fresh without a push channel: re-read when the tab regains focus and on a
  // slow interval. Both are cheap reads of the same endpoints the inbox pages already use.
  useEffect(() => {
    function onFocus(): void {
      void refresh();
    }
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(onFocus, 60_000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const markRead = useCallback(
    async (notification: { id: string; source: NotificationSource }): Promise<void> => {
      const { id, source } = notification;
      setItems((current) =>
        current.map((item) =>
          item.id === id && item.source === source && !item.isRead
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item
        )
      );
      try {
        if (source === 'seller') {
          await markSellerNotificationRead(id);
        } else {
          await markNotificationRead(id);
        }
      } catch (error) {
        if (!mounted.current) return;
        if (statusOf(error) === 401) {
          setItems([]);
          return;
        }
        await refresh();
      }
    },
    [refresh]
  );

  const markAllRead = useCallback(async (): Promise<void> => {
    const now = new Date().toISOString();
    setItems((current) =>
      current.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt: now }))
    );
    const results = await Promise.allSettled([
      markAllNotificationsRead(),
      markAllSellerNotificationsRead(),
    ]);
    const alertsFailed = results[0].status === 'rejected';
    const sellersFailed =
      results[1].status === 'rejected' &&
      !SELLER_IGNORED_STATUSES.has(statusOf(results[1].reason));
    if (alertsFailed || sellersFailed) {
      await refresh();
    }
  }, [refresh]);

  const unreadCount = useMemo(() => items.filter((item) => !item.isRead).length, [items]);

  return { items, unreadCount, loading, failed, refresh, markRead, markAllRead };
}
