import { useSyncExternalStore } from 'react';

/**
 * Onboarding tour state. Like the rest of the experience preferences, the
 * completion marker lives in a first-party cookie (no Web Storage). The tour is
 * opt-in/replayable and never auto-opens as a blocking dialog on first paint,
 * so it cannot interfere with LCP or keyboard-only navigation.
 */
export const onboardingCookieName = 'velora_onboarding';

export type OnboardingResult = 'done' | 'skipped';

export interface TourState {
  open: boolean;
  step: number;
}

const closedState: TourState = Object.freeze({ open: false, step: 0 });
const serverState: TourState = Object.freeze({ open: false, step: 0 });

let state: TourState = closedState;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1] ?? '') : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function readOnboardingResult(): OnboardingResult | null {
  const raw = readCookie(onboardingCookieName);
  return raw === 'done' || raw === 'skipped' ? raw : null;
}

export function hasCompletedOnboarding(): boolean {
  return readOnboardingResult() !== null;
}

/** Opens the tour from step 0. Safe to call while another modal is closed. */
export function startTour(): void {
  state = { open: true, step: 0 };
  emit();
}

export function setTourStep(step: number): void {
  state = { ...state, step: Math.max(0, step) };
  emit();
}

/** Finishes the tour and records completion; replaying overwrites this cookie. */
export function completeOnboarding(): void {
  writeCookie(onboardingCookieName, 'done');
  state = closedState;
  emit();
}

/** Dismisses the tour without completing it; still remembered as seen. */
export function skipOnboarding(): void {
  writeCookie(onboardingCookieName, 'skipped');
  state = closedState;
  emit();
}

export function useTourState(): TourState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => serverState
  );
}

/** Test helper: resets in-memory state without touching the cookie store. */
export function resetTourStateForTests(): void {
  state = closedState;
  emit();
}
