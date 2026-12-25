import { useSyncExternalStore } from 'react';
import {
  defaultCalm,
  defaultDensity,
  defaultPreset,
  defaultStoredExperience,
  effectivePreset,
  experienceCookieName,
  experienceCookieVersion,
  focusModeCookieName,
  isDensity,
  parseStoredExperience,
  serializeStoredExperience,
  type Density,
  type ExperiencePreset,
  type ExperienceTier,
  type StoredExperience
} from './experienceConfig';
import { readDeviceSignals, resolveDeviceTier } from './deviceTier';

export interface ExperienceSnapshot {
  preset: ExperiencePreset;
  /** Explicit calm preference stored in the cookie. */
  calm: boolean;
  density: Density;
  focusMode: boolean;
  tier: ExperienceTier;
  explicitTier: ExperienceTier | null;
  reducedMotion: boolean;
  updatedAt: number;
  version: number;
}

/**
 * SSR snapshot uses the selected showcase default and a conservative static
 * tier: the server never guesses device capability. The client store adopts
 * cookies and media queries before React reads its snapshot, and `theme-init.js`
 * applies the effective reduced-motion override before first paint.
 */
const serverSnapshot: ExperienceSnapshot = Object.freeze({
  preset: defaultPreset,
  calm: defaultCalm,
  density: defaultDensity,
  focusMode: false,
  tier: 'static',
  explicitTier: null,
  reducedMotion: false,
  updatedAt: 0,
  version: experienceCookieVersion
});

const listeners = new Set<() => void>();

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1] ?? '');
  } catch {
    return null;
  }
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readStoredExperience(): StoredExperience {
  return parseStoredExperience(readCookie(experienceCookieName)) ?? defaultStoredExperience;
}

function readStoredFocusMode(): boolean {
  return readCookie(focusModeCookieName) === '1';
}

function computeInitialSnapshot(): ExperienceSnapshot {
  const stored = readStoredExperience();
  const reducedMotion = prefersReducedMotionNow();
  const tier = stored.tier ?? resolveDeviceTier(readDeviceSignals());
  return {
    preset: stored.preset,
    calm: stored.calm,
    density: stored.density,
    focusMode: readStoredFocusMode(),
    tier,
    explicitTier: stored.tier,
    reducedMotion,
    updatedAt: stored.updatedAt,
    version: experienceCookieVersion
  };
}

function pauseAutoplayMedia(): void {
  if (typeof document === 'undefined') return;
  for (const media of document.querySelectorAll<HTMLMediaElement>('video[autoplay], audio[autoplay]')) {
    try {
      media.pause();
    } catch {
      /* A media element without a loaded source must never break preference changes. */
    }
  }
}

function applyExperience(next: ExperienceSnapshot): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const preset = effectivePreset(next.preset, next.calm, next.reducedMotion);
  root.dataset.experience = preset;
  root.dataset.density = next.density;
  if (next.focusMode) root.dataset.focusMode = 'on';
  else delete root.dataset.focusMode;
  if (preset === 'calm') pauseAutoplayMedia();
}

let snapshot: ExperienceSnapshot =
  typeof document === 'undefined' ? serverSnapshot : computeInitialSnapshot();

if (typeof document !== 'undefined') {
  applyExperience(snapshot);
}

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMotionPreferenceChange = () => {
    const reducedMotion = media.matches;
    if (reducedMotion === snapshot.reducedMotion) return;
    const tier = snapshot.explicitTier ?? resolveDeviceTier(readDeviceSignals());
    snapshot = { ...snapshot, reducedMotion, tier };
    applyExperience(snapshot);
    notify();
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onMotionPreferenceChange);
  } else if (typeof media.addListener === 'function') {
    media.addListener(onMotionPreferenceChange);
  }
}

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ExperienceSnapshot {
  return snapshot;
}

function getServerSnapshot(): ExperienceSnapshot {
  return serverSnapshot;
}

function persistExperience(next: ExperienceSnapshot): void {
  const stored: StoredExperience = {
    preset: next.preset,
    calm: next.calm,
    density: next.density,
    tier: next.explicitTier,
    updatedAt: next.updatedAt,
    version: experienceCookieVersion
  };
  writeCookie(experienceCookieName, serializeStoredExperience(stored), 31_536_000);
}

function updateExperience(patch: Partial<Pick<ExperienceSnapshot, 'preset' | 'calm' | 'density'>>): void {
  const next: ExperienceSnapshot = {
    ...snapshot,
    ...patch,
    updatedAt: Date.now(),
    version: experienceCookieVersion
  };
  snapshot = next;
  persistExperience(next);
  applyExperience(next);
  notify();
}

export function getExperienceSnapshot(): ExperienceSnapshot {
  return snapshot;
}

export function setExperiencePreset(next: ExperiencePreset): void {
  if (next === snapshot.preset && snapshot.calm === (next === 'calm')) return;
  updateExperience({ preset: next, calm: next === 'calm' });
}

export function setCalm(enabled: boolean): void {
  if (enabled) {
    setExperiencePreset('calm');
    return;
  }
  if (snapshot.preset === 'calm' || snapshot.calm) {
    updateExperience({ preset: 'balanced', calm: false });
  }
}

export function setDensity(next: Density): void {
  if (!isDensity(next) || next === snapshot.density) return;
  updateExperience({ density: next });
}

export function setExplicitTier(next: ExperienceTier | null): void {
  const explicitTier = next;
  const tier = explicitTier ?? resolveDeviceTier(readDeviceSignals());
  if (tier === snapshot.tier && explicitTier === snapshot.explicitTier) return;
  const updated: ExperienceSnapshot = {
    ...snapshot,
    tier,
    explicitTier,
    updatedAt: Date.now(),
    version: experienceCookieVersion
  };
  snapshot = updated;
  persistExperience(updated);
  notify();
}

export function setFocusMode(enabled: boolean): void {
  if (enabled === snapshot.focusMode) return;
  snapshot = { ...snapshot, focusMode: enabled };
  if (enabled) writeCookie(focusModeCookieName, '1', 31_536_000);
  else deleteCookie(focusModeCookieName);
  applyExperience(snapshot);
  notify();
}

/** Remove every experience preference cookie and return to the SSR-safe defaults. */
export function resetExperiencePreferences(): void {
  deleteCookie(experienceCookieName);
  deleteCookie(focusModeCookieName);
  const reducedMotion = prefersReducedMotionNow();
  snapshot = {
    preset: defaultPreset,
    calm: defaultCalm,
    density: defaultDensity,
    focusMode: false,
    tier: reducedMotion ? 'static' : resolveDeviceTier(readDeviceSignals()),
    explicitTier: null,
    reducedMotion,
    updatedAt: 0,
    version: experienceCookieVersion
  };
  applyExperience(snapshot);
  notify();
}

/** Cookie-backed experience state exposed through one stable external store. */
export function useExperience() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const resolvedPreset = effectivePreset(state.preset, state.calm, state.reducedMotion);
  return {
    ...state,
    effectiveCalm: resolvedPreset === 'calm',
    effectivePreset: resolvedPreset,
    setPreset: setExperiencePreset,
    setCalm,
    setDensity,
    setFocusMode,
    setTier: setExplicitTier,
    resetPreferences: resetExperiencePreferences
  };
}
