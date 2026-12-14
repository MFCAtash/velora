import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiError } from '../api/sdk';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type UserNotification,
} from './notificationsApi';

export interface NotificationsValue {
  items: UserNotification[];
  unreadCount: number;
  loading: boolean;
  failed: boolean;
  refresh: () => Promise<void>;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

function statusOf(error: unknown): number {
  return typeof error === 'object' && error !== null && 'status' in error
    ? (error as ApiError).status
    : 0;
}

/**
 * Reads the signed-in user's existing alerts inbox. It mounts only for an authenticated session
 * (the header bell is hidden otherwise), so a 401 here means the session just expired: the list is
 * emptied rather than showing stale rows. Read/mark-all are optimistic and re-sync from the API on
 * failure, so the badge never claims a state the server rejected.
 */
export function useNotifications(): NotificationsValue {
  const [items, setItems] = useState<UserNotification[]>([]);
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
    fetchNotifications(controller.signal)
      .then((list) => {
        if (controller.signal.aborted || !mounted.current) return;
        setItems(list);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || !mounted.current) return;
        if (statusOf(error) === 401) setItems([]);
        else setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted && mounted.current) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const list = await fetchNotifications();
      if (!mounted.current) return;
      setItems(list);
      setFailed(false);
    } catch (error) {
      if (!mounted.current) return;
      if (statusOf(error) === 401) setItems([]);
      else setFailed(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  // Keep the counter fresh without a push channel: re-read when the tab regains focus and on a
  // slow interval. Both are cheap reads of the same endpoint the inbox page already uses.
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
    async (notificationId: string): Promise<void> => {
      setItems((current) =>
        current.map((item) =>
          item.id === notificationId && !item.isRead
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item
        )
      );
      try {
        await markNotificationRead(notificationId);
      } catch {
        if (mounted.current) setFailed(true);
        await refresh();
      }
    },
    [refresh]
  );

  const markAllRead = useCallback(async (): Promise<void> => {
    const now = new Date().toISOString();
    setItems((current) => current.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt: now })));
    try {
      await markAllNotificationsRead();
    } catch {
      if (mounted.current) setFailed(true);
      await refresh();
    }
  }, [refresh]);

  const unreadCount = useMemo(() => items.filter((item) => !item.isRead).length, [items]);

  return { items, unreadCount, loading, failed, refresh, markRead, markAllRead };
}
