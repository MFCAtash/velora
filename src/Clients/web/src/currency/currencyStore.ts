import { useSyncExternalStore } from 'react';

/**
 * Display-currency preference. This is a local-only presentation setting backed
 * by a cookie (no Web Storage). Conversion uses a fixed, indicative table for
 * approximate display only; it is not an FX quote and never changes the amount
 * sent to the server or the settlement currency.
 */
export const displayCurrencies = ['source', 'USD', 'EUR', 'AED'] as const;
export type DisplayCurrency = (typeof displayCurrencies)[number];

export const currencyCookieName = 'velora_display_currency';
export const defaultDisplayCurrency: DisplayCurrency = 'source';

/** Indicative units per 1 USD, used strictly for approximate display. */
const indicativeUnitsPerUsd: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  AED: 3.6725
};

const listeners = new Set<() => void>();
let current: DisplayCurrency = defaultDisplayCurrency;

function isDisplayCurrency(value: string | null | undefined): value is DisplayCurrency {
  return value != null && (displayCurrencies as readonly string[]).includes(value);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1] ?? '') : null;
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

if (typeof document !== 'undefined') {
  const stored = readCookie(currencyCookieName);
  current = isDisplayCurrency(stored) ? stored : defaultDisplayCurrency;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): DisplayCurrency {
  return current;
}

function getServerSnapshot(): DisplayCurrency {
  return defaultDisplayCurrency;
}

export function getDisplayCurrency(): DisplayCurrency {
  return current;
}

export function setDisplayCurrency(next: DisplayCurrency): void {
  if (!isDisplayCurrency(next) || next === current) return;
  current = next;
  writeCookie(currencyCookieName, next, 31_536_000);
  for (const listener of listeners) listener();
}

/** Remove the currency display cookie and restore the source-currency default. */
export function resetDisplayCurrency(): void {
  deleteCookie(currencyCookieName);
  if (current === defaultDisplayCurrency) return;
  current = defaultDisplayCurrency;
  for (const listener of listeners) listener();
}

export function useDisplayCurrency() {
  const displayCurrency = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { displayCurrency, setDisplayCurrency };
}

/**
 * Convert between supported currencies through the fixed USD pivot. Returns
 * `null` when the source or target is unsupported, so callers can honestly show
 * the original amount instead of inventing a rate.
 */
export function convertIndicativeAmount(
  amount: number,
  sourceCurrency: string | null | undefined,
  targetCurrency: DisplayCurrency
): number | null {
  if (targetCurrency === 'source' || !Number.isFinite(amount)) return null;
  const source = (sourceCurrency ?? '').toUpperCase();
  if (!(source in indicativeUnitsPerUsd) || !(targetCurrency in indicativeUnitsPerUsd)) return null;
  const inUsd = amount / indicativeUnitsPerUsd[source]!;
  return inUsd * indicativeUnitsPerUsd[targetCurrency]!;
}
