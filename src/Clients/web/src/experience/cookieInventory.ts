import type { MessageKey } from '../i18n/messages';
import { currencyCookieName, resetDisplayCurrency } from '../currency/currencyStore';
import { discoveryCookieNames, resetDiscoverySlices } from '../discovery/discoveryStore';
import {
  autoThemeCookieName,
  contrastCookieName,
  finishCookieName,
  haloCookieName,
  lightCookieName,
  reflectAngleCookieName,
  themeCookieName
} from '../theme/themes';
import { resetThemePreferences } from '../theme/themeStore';
import { resetSeasonPreference, seasonCookieName } from '../theme/seasonStore';
import {
  experienceCookieName,
  focusModeCookieName
} from './experienceConfig';
import { resetExperiencePreferences } from './experienceStore';
import { onboardingCookieName } from './onboarding';
import { ALERT_RULE_DRAFT_COOKIE, resetDraftPreferences } from '../forms/formDraft';

export type PreferenceCategoryId =
  | 'appearance'
  | 'experience'
  | 'compare'
  | 'favorites'
  | 'recentViews'
  | 'recentSearches'
  | 'savedSearches'
  | 'drafts';

export interface PreferenceCategory {
  id: PreferenceCategoryId;
  cookieNames: readonly string[];
  labelKey: MessageKey;
  descriptionKey: MessageKey;
}

const appearanceCookies = [
  themeCookieName,
  autoThemeCookieName,
  lightCookieName,
  finishCookieName,
  haloCookieName,
  reflectAngleCookieName,
  contrastCookieName,
  seasonCookieName,
  currencyCookieName
] as const;

const experienceCookies = [experienceCookieName, focusModeCookieName, onboardingCookieName] as const;

/**
 * Complete allowlist of browser preference cookies VELORA writes on the client.
 * Auth/session cookies are HttpOnly and server-managed, so they are intentionally
 * outside this inventory and cannot be read or cleared here.
 */
export const preferenceCategories: readonly PreferenceCategory[] = [
  {
    id: 'appearance',
    cookieNames: appearanceCookies,
    labelKey: 'privacy.category.appearance',
    descriptionKey: 'privacy.category.appearanceHint'
  },
  {
    id: 'experience',
    cookieNames: experienceCookies,
    labelKey: 'privacy.category.experience',
    descriptionKey: 'privacy.category.experienceHint'
  },
  {
    id: 'compare',
    cookieNames: [discoveryCookieNames.compareIds],
    labelKey: 'privacy.category.compare',
    descriptionKey: 'privacy.category.compareHint'
  },
  {
    id: 'favorites',
    cookieNames: [discoveryCookieNames.favoriteIds],
    labelKey: 'privacy.category.favorites',
    descriptionKey: 'privacy.category.favoritesHint'
  },
  {
    id: 'recentViews',
    cookieNames: [discoveryCookieNames.recentIds],
    labelKey: 'privacy.category.recentViews',
    descriptionKey: 'privacy.category.recentViewsHint'
  },
  {
    id: 'recentSearches',
    cookieNames: [discoveryCookieNames.recentSearches],
    labelKey: 'privacy.category.recentSearches',
    descriptionKey: 'privacy.category.recentSearchesHint'
  },
  {
    id: 'savedSearches',
    cookieNames: [discoveryCookieNames.savedSearches],
    labelKey: 'privacy.category.savedSearches',
    descriptionKey: 'privacy.category.savedSearchesHint'
  },
  {
    id: 'drafts',
    cookieNames: [ALERT_RULE_DRAFT_COOKIE],
    labelKey: 'privacy.category.drafts',
    descriptionKey: 'privacy.category.draftsHint'
  }
];

export const allPreferenceCookieNames: readonly string[] = Array.from(
  new Set(preferenceCategories.flatMap((category) => category.cookieNames))
);

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

const categoryResets: Record<PreferenceCategoryId, () => void> = {
  appearance: () => {
    resetThemePreferences();
    resetSeasonPreference();
    resetDisplayCurrency();
  },
  experience: () => {
    resetExperiencePreferences();
  },
  compare: () => resetDiscoverySlices(['compareIds']),
  favorites: () => resetDiscoverySlices(['favoriteIds']),
  recentViews: () => resetDiscoverySlices(['recentIds']),
  recentSearches: () => resetDiscoverySlices(['recentSearches']),
  savedSearches: () => resetDiscoverySlices(['savedSearches']),
  drafts: () => resetDraftPreferences()
};

export function clearPreferenceCategory(id: PreferenceCategoryId): void {
  const category = preferenceCategories.find((entry) => entry.id === id);
  if (!category) return;
  categoryResets[id]();
  for (const cookieName of category.cookieNames) deleteCookie(cookieName);
}

export function clearAllPreferences(): void {
  for (const category of preferenceCategories) {
    clearPreferenceCategory(category.id);
  }
}

export function isPreferenceCookiePresent(name: string): boolean {
  if (typeof document === 'undefined') return false;
  return new RegExp(`(?:^|;\\s*)${name}=`).test(document.cookie);
}

export function presentPreferenceCookies(): string[] {
  return allPreferenceCookieNames.filter((name) => isPreferenceCookiePresent(name));
}
