import type { ExperienceTier } from './experienceConfig';

export interface DeviceSignals {
  reducedMotion?: boolean;
  saveData?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  devicePixelRatio?: number;
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

/**
 * Conservative client-side tier detection. It only uses capability hints that
 * are already exposed by the browser; no fingerprint is stored or sent.
 * Reduced motion or Save-Data always collapses to `static`.
 */
export function resolveDeviceTier(signals: DeviceSignals = {}): ExperienceTier {
  if (signals.reducedMotion || signals.saveData) return 'static';

  const memory = signals.deviceMemory;
  const cores = signals.hardwareConcurrency;
  if ((memory != null && memory <= 2) || (cores != null && cores <= 2)) return 'low';

  if ((memory ?? 4) >= 8 && (cores ?? 4) >= 8 && (signals.devicePixelRatio ?? 1) >= 1) {
    return 'high';
  }

  return 'medium';
}

export function readDeviceSignals(): DeviceSignals {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return {};
  const nav = navigator as NavigatorWithHints;
  return {
    reducedMotion:
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: Boolean(nav.connection?.saveData),
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    hardwareConcurrency:
      typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    devicePixelRatio: typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1
  };
}

/**
 * Explicit user selection wins; otherwise reduced motion/Save-Data and device
 * hints determine the initial tier.
 */
export function resolveInitialTier(options: {
  explicit?: ExperienceTier | null;
  signals?: DeviceSignals;
} = {}): ExperienceTier {
  if (options.explicit) return options.explicit;
  return resolveDeviceTier(options.signals ?? readDeviceSignals());
}

/**
 * Small hysteresis helper for runtime tier changes (for example dropped FPS).
 * A candidate must stay stable for the configured number of samples before it
 * replaces the current tier, avoiding rapid oscillation.
 */
export class TierHysteresis {
  private candidate: ExperienceTier;
  private stableSamples = 0;

  constructor(
    private current: ExperienceTier,
    private readonly stableThreshold = 6
  ) {
    this.candidate = current;
  }

  get tier(): ExperienceTier {
    return this.current;
  }

  observe(candidate: ExperienceTier): ExperienceTier {
    if (candidate === this.current) {
      this.candidate = this.current;
      this.stableSamples = 0;
      return this.current;
    }

    if (candidate === this.candidate) {
      this.stableSamples += 1;
    } else {
      this.candidate = candidate;
      this.stableSamples = 1;
    }

    if (this.stableSamples >= this.stableThreshold) {
      this.current = candidate;
      this.candidate = candidate;
      this.stableSamples = 0;
    }

    return this.current;
  }
}
