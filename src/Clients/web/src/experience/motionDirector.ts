import { readDeviceSignals } from './deviceTier';
import {
  canRunEffect,
  effectRegistry,
  type EffectContext,
  type EffectCost,
  type EffectDefinition,
  type EffectRegistry,
  type EffectRequirement
} from './effectRegistry';
import { effectivePreset } from './experienceConfig';
import { getExperienceSnapshot } from './experienceStore';

export interface MotionEffectStatus {
  id: string;
  priority: number;
  cost: EffectCost;
  requires: EffectRequirement[];
  runnable: boolean;
  mounted: boolean;
}

export interface MotionDirectorSnapshot {
  paused: boolean;
  hidden: boolean;
  context: EffectContext;
  effects: MotionEffectStatus[];
  mountedIds: string[];
}

interface EffectTarget {
  element: HTMLElement;
  overrides?: Partial<EffectContext>;
}

export interface MotionDirectorDebugApi {
  director: MotionDirector;
  snapshot(): MotionDirectorSnapshot;
  refresh(): MotionDirectorSnapshot;
  pause(): MotionDirectorSnapshot;
  resume(): MotionDirectorSnapshot;
}

declare global {
  interface Window {
    __veloraMotionDirector?: MotionDirectorDebugApi;
  }
}

/**
 * Motion Director (F3 capability 87). It resolves the single runtime effect
 * context from the cookie-backed experience store and device hints, enforces
 * the Effect Registry policy (calm/reduced-motion/Save-Data, tier ceiling,
 * at most one heavy effect), pauses everything when the tab is hidden and
 * exposes an inspectable snapshot for the Effect Inspector (capability 88).
 */
export class MotionDirector {
  private readonly targets = new Map<string, EffectTarget>();
  private readonly mounted = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private paused = false;

  constructor(private readonly registry: EffectRegistry = effectRegistry) {}

  private buildContext(overrides?: Partial<EffectContext>): EffectContext {
    const experience = getExperienceSnapshot();
    const signals = readDeviceSignals();
    const hidden = typeof document !== 'undefined' ? document.hidden : false;
    const finePointer =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : false;
    return {
      preset: effectivePreset(experience.preset, experience.calm, experience.reducedMotion),
      tier: experience.tier,
      reducedMotion: experience.reducedMotion || Boolean(signals.reducedMotion),
      saveData: Boolean(signals.saveData),
      hidden,
      visible: !hidden,
      finePointer,
      ...overrides
    };
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  context(overrides?: Partial<EffectContext>): EffectContext {
    return this.buildContext(overrides);
  }

  private applyOne(id: string): boolean {
    const effect = this.registry.get(id);
    const target = this.targets.get(id);
    if (!effect || !target) return false;

    const context = this.buildContext(target.overrides);
    const shouldRun =
      !this.paused &&
      !context.hidden &&
      context.visible &&
      canRunEffect(effect, context);

    if (shouldRun) {
      if (this.mounted.has(id)) return true;
      if (effect.cost === 'heavy') {
        for (const otherId of this.mounted) {
          if (otherId !== id && this.registry.get(otherId)?.cost === 'heavy') return false;
        }
      }
      const mounted = this.registry.mount(id, target.element, context);
      if (mounted) this.mounted.add(id);
      return mounted;
    }

    if (this.mounted.has(id)) {
      this.registry.unmount(id);
      this.mounted.delete(id);
    }
    return false;
  }

  mount(id: string, element: HTMLElement, overrides?: Partial<EffectContext>): boolean {
    this.targets.set(id, { element, overrides });
    const result = this.applyOne(id);
    this.notify();
    return result;
  }

  unmount(id: string): void {
    this.targets.delete(id);
    if (this.mounted.delete(id)) this.registry.unmount(id);
    this.notify();
  }

  unmountAll(): void {
    for (const id of Array.from(this.mounted)) this.registry.unmount(id);
    this.mounted.clear();
    this.targets.clear();
    this.notify();
  }

  pause(): MotionDirectorSnapshot {
    this.paused = true;
    for (const id of Array.from(this.mounted)) this.registry.unmount(id);
    this.mounted.clear();
    this.notify();
    return this.snapshot();
  }

  resume(): MotionDirectorSnapshot {
    this.paused = false;
    this.refresh();
    return this.snapshot();
  }

  /** Re-evaluate all targets after a preference, visibility or capability change. */
  refresh(): MotionDirectorSnapshot {
    for (const id of Array.from(this.targets.keys())) this.applyOne(id);
    this.notify();
    return this.snapshot();
  }

  snapshot(): MotionDirectorSnapshot {
    const context = this.buildContext();
    const effects = this.registry
      .list()
      .slice()
      .sort((a, b) => b.priority - a.priority)
      .map<MotionEffectStatus>((effect) => ({
        id: effect.id,
        priority: effect.priority,
        cost: effect.cost,
        requires: effect.requires ?? [],
        runnable:
          !this.paused &&
          !context.hidden &&
          context.visible &&
          canRunEffect(effect, context),
        mounted: this.mounted.has(effect.id)
      }));
    return {
      paused: this.paused,
      hidden: context.hidden,
      context,
      effects,
      mountedIds: Array.from(this.mounted)
    };
  }
}

export const motionDirector = new MotionDirector();

function debugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (import.meta.env.DEV) return true;
  try {
    return new URLSearchParams(window.location.search).has('motionDebug');
  } catch {
    return false;
  }
}

/**
 * Debug/QA-only Effect Inspector bridge. In production it is inert unless the
 * URL explicitly opts in with `?motionDebug=1`; it registers no network or
 * persistence work and cleans up its global and listeners on dispose.
 */
export function installMotionDirectorDebug(options: { force?: boolean } = {}): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined;
  if (!(options.force ?? debugEnabled())) return () => undefined;

  const api: MotionDirectorDebugApi = {
    director: motionDirector,
    snapshot: () => motionDirector.snapshot(),
    refresh: () => motionDirector.refresh(),
    pause: () => motionDirector.pause(),
    resume: () => motionDirector.resume()
  };
  window.__veloraMotionDirector = api;

  const onVisibility = () => {
    motionDirector.refresh();
  };
  document.addEventListener('visibilitychange', onVisibility);
  const media =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const onMotion = () => {
    motionDirector.refresh();
  };
  media?.addEventListener?.('change', onMotion);

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    media?.removeEventListener?.('change', onMotion);
    if (window.__veloraMotionDirector === api) delete window.__veloraMotionDirector;
  };
}

/** Convenience for tests/stories to describe an effect without side effects. */
export function createNoopEffect(
  id: string,
  options: {
    priority?: number;
    cost?: EffectCost;
    requires?: EffectRequirement[];
  } = {}
): EffectDefinition {
  return {
    id,
    priority: options.priority ?? 0,
    cost: options.cost ?? 'light',
    requires: options.requires,
    mount: () => undefined
  };
}
