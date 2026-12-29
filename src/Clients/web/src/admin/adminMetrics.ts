/**
 * Pure derivations for the admin console. No data is invented: every number here comes from a
 * real timestamp already returned by the API, and buckets that fall outside the window are dropped.
 */

/**
 * Role names that grant staff access, mirroring Velora.Identity `Roles.Staff`. A user holds only
 * `Customer` until an admin assigns a role, so any role in this set means the console may open.
 */
const STAFF_ROLES = [
  'SalesAgent',
  'SalesManager',
  'InventoryManager',
  'ContentEditor',
  'Finance',
  'Support',
  'Admin',
  'DataReviewer',
  'ContentManager',
] as const;

export function adminHasRole(roles: string[]): boolean {
  return roles.some((role) => (STAFF_ROLES as readonly string[]).includes(role));
}

/**
 * Role hints for the publication workflow, mirroring Identity `AuthorizationService`:
 * `Catalog:update` (submit/reject) and `Catalog:publish` (publish/archive). The server still
 * enforces every call; these only avoid rendering actions that are certain to be refused.
 */
const CATALOG_UPDATE_ROLES = ['ContentEditor', 'ContentManager', 'Admin', 'DataReviewer', 'SalesManager'] as const;
const CATALOG_PUBLISH_ROLES = ['ContentEditor', 'ContentManager', 'Admin'] as const;

export function adminCanUpdateCatalog(roles: string[]): boolean {
  return roles.some((role) => (CATALOG_UPDATE_ROLES as readonly string[]).includes(role));
}

export function adminCanPublishCatalog(roles: string[]): boolean {
  return roles.some((role) => (CATALOG_PUBLISH_ROLES as readonly string[]).includes(role));
}

/**
 * Content workflow hints mirroring Identity `AuthorizationService`: `Content:write`/`Content:submit`
 * for editors and `Content:publish` for managers/admins. The server remains the source of truth.
 */
const CONTENT_WRITE_ROLES = ['ContentEditor', 'ContentManager', 'Admin'] as const;
const CONTENT_PUBLISH_ROLES = ['ContentManager', 'Admin'] as const;

export function adminCanWriteContent(roles: string[]): boolean {
  return roles.some((role) => (CONTENT_WRITE_ROLES as readonly string[]).includes(role));
}

export function adminCanPublishContent(roles: string[]): boolean {
  return roles.some((role) => (CONTENT_PUBLISH_ROLES as readonly string[]).includes(role));
}

/**
 * Staff cockpit hints mirroring Identity `AuthorizationService`: `Outbox:read` for Support/Admin,
 * `Outbox:replay` for Admin, and `Media:read|update` for editors/managers/Admin. The server
 * remains the source of truth; these only hide actions that would certainly be refused.
 */
const OUTBOX_REPLAY_ROLES = ['Admin'] as const;
const MEDIA_MANAGE_ROLES = ['ContentEditor', 'ContentManager', 'Admin'] as const;

export function adminCanReplayOutbox(roles: string[]): boolean {
  return roles.some((role) => (OUTBOX_REPLAY_ROLES as readonly string[]).includes(role));
}

export function adminCanManageMedia(roles: string[]): boolean {
  return roles.some((role) => (MEDIA_MANAGE_ROLES as readonly string[]).includes(role));
}

/**
 * Seller submission review hints mirroring Identity `AuthorizationService`:
 * `SellerSubmission:read` for Support/SalesAgent/SalesManager/InventoryManager/Admin and
 * `SellerSubmission:review` for SalesManager/Admin. The server remains the source of truth.
 */
const SELLER_SUBMISSION_READ_ROLES = [
  'SalesAgent',
  'SalesManager',
  'InventoryManager',
  'Support',
  'Admin',
] as const;
const SELLER_SUBMISSION_REVIEW_ROLES = ['SalesManager', 'Admin'] as const;

export function adminCanReadSellerSubmissions(roles: string[]): boolean {
  return roles.some((role) => (SELLER_SUBMISSION_READ_ROLES as readonly string[]).includes(role));
}

export function adminCanReviewSellerSubmissions(roles: string[]): boolean {
  return roles.some((role) => (SELLER_SUBMISSION_REVIEW_ROLES as readonly string[]).includes(role));
}

const DAY_MS = 86_400_000;

export interface WeeklyBucket {
  /** Approximate start of the seven-day window (for the bar's accessible label only). */
  start: Date;
  count: number;
}

/**
 * Buckets ISO timestamps into `weeks` seven-day windows ending at `now`, oldest first. Timestamps
 * before the window (or in the future) are ignored rather than folded into the nearest bar.
 */
export function weeklyBuckets(isoDates: string[], weeks: number, now: Date = new Date()): WeeklyBucket[] {
  const buckets: WeeklyBucket[] = Array.from({ length: weeks }, (_, index) => {
    const weeksAgo = weeks - 1 - index; // index 0 is the oldest window
    return { start: new Date(now.getTime() - (weeksAgo * 7 + 6) * DAY_MS), count: 0 };
  });

  for (const iso of isoDates) {
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) continue;
    const ageDays = Math.floor((now.getTime() - ts) / DAY_MS);
    if (ageDays < 0 || ageDays >= weeks * 7) continue;
    const index = weeks - 1 - Math.floor(ageDays / 7);
    const bucket = buckets[index];
    if (bucket) bucket.count += 1;
  }

  return buckets;
}

/** Count of timestamps within the last `days` days (inclusive of today), ignoring unparseable values. */
export function countWithinDays(isoDates: string[], days: number, now: Date = new Date()): number {
  const cutoff = now.getTime() - days * DAY_MS;
  return isoDates.reduce((total, iso) => {
    const ts = Date.parse(iso);
    return !Number.isNaN(ts) && ts >= cutoff && ts <= now.getTime() ? total + 1 : total;
  }, 0);
}
