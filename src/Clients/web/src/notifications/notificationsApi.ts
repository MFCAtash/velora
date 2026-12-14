import { api } from '../api/sdk';

/**
 * Per-user inbox rows from the existing Catalog alerts pipeline
 * (`/api/v1/catalog/me/alerts/notifications`, cookie session + CSRF).
 *
 * Shape mirrors the backend `UserNotificationDto`. The client never invents rows: an anonymous or
 * failed read yields an empty list, and only fields the API returns are displayed.
 */
export interface UserNotification {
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

export const notificationsPath = '/api/v1/catalog/me/alerts/notifications';

/** The API caps a page at 100 rows; fetch the widest honest window for the badge + drawer. */
export const NOTIFICATIONS_LIMIT = 100;

export function fetchNotifications(signal?: AbortSignal): Promise<UserNotification[]> {
  return api.get<UserNotification[]>(
    `${notificationsPath}?unreadOnly=false&limit=${NOTIFICATIONS_LIMIT}`,
    signal
  );
}

export function markNotificationRead(notificationId: string): Promise<void> {
  return api.post<void>(`${notificationsPath}/${encodeURIComponent(notificationId)}/read`);
}

export function markAllNotificationsRead(): Promise<number> {
  return api.post<number>(`${notificationsPath}/read-all`);
}
