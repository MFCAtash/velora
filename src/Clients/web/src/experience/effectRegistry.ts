import type { ExperiencePreset, ExperienceTier } from './experienceConfig';

export type EffectCost = 'light' | 'medium' | 'heavy';
export type EffectRequirement = 'fine-pointer' | 'motion' | 'visibility';

export interface EffectContext {
  preset: ExperiencePreset;
  tier: ExperienceTier;
  reducedMotion: boolean;
  saveData: boolean;
  hidden: boolean;
  visible: boolean;
  finePointer: boolean;
}

export interface EffectDefinition {
  id: string;
  priority: number;
  cost: EffectCost;
  requires?: EffectRequirement[];
  /** Mount an effect and return an optional cleanup function. */
  mount(element: HTMLElement, context: EffectContext): void | (() => void);
}

/**
 * Central runtime policy for optional effects. Calm/reduced-motion/Save-Data
 * allow only light, non-motion work; medium/heavy effects are excluded. The
 * showcase preset intentionally ignores the device-tier ceiling so all effects
 * stay active when chosen, while balanced still honors static/low tier limits.
 * At most one heavy effect may run in the viewport at a time.
 */
export function canRunEffect(effect: EffectDefinition, context: EffectContext): boolean {
  const quiet = context.reducedMotion || context.saveData;
  const calm = context.preset === 'calm';
  if ((quiet || calm) && effect.cost !== 'light') return false;

  if (context.preset !== 'showcase') {
    if (context.tier === 'static' && effect.cost !== 'light') return false;
    if (context.tier === 'low' && effect.cost === 'heavy') return false;
  }

  const requirements = effect.requires ?? [];
  for (const requirement of requirements) {
    if (requirement === 'visibility' && (context.hidden || !context.visible)) return false;
    if (requirement === 'fine-pointer' && !context.finePointer) return false;
    if (requirement === 'motion' && (quiet || calm)) return false;
    if (requirement === 'motion' && context.preset !== 'showcase' && context.tier === 'static') {
      return false;
    }
  }
  return true;
}

export function selectRunnableEffects(
  effects: readonly EffectDefinition[],
  context: EffectContext
): EffectDefinition[] {
  const sorted = effects
    .filter((effect) => canRunEffect(effect, context))
    .sort((a, b) => b.priority - a.priority);
  const selected: EffectDefinition[] = [];
  let heavyCount = 0;

  for (const effect of sorted) {
    if (effect.cost === 'heavy') {
      if (heavyCount >= 1) continue;
      heavyCount += 1;
    }
    selected.push(effect);
  }

  return selected;
}

export class EffectRegistry {
  private readonly effects = new Map<string, EffectDefinition>();
  private readonly cleanups = new Map<string, () => void>();

  register(effect: EffectDefinition): () => void {
    this.effects.set(effect.id, effect);
    return () => {
      this.unregister(effect.id);
    };
  }

  unregister(id: string): void {
    const cleanup = this.cleanups.get(id);
    if (cleanup) {
      cleanup();
      this.cleanups.delete(id);
    }
    this.effects.delete(id);
  }

  get(id: string): EffectDefinition | undefined {
    return this.effects.get(id);
  }

  list(): EffectDefinition[] {
    return Array.from(this.effects.values());
  }

  runnable(context: EffectContext): EffectDefinition[] {
    return selectRunnableEffects(this.list(), context);
  }

  mount(id: string, element: HTMLElement, context: EffectContext): boolean {
    const effect = this.effects.get(id);
    if (!effect || !canRunEffect(effect, context)) return false;
    this.unmount(id);
    const cleanup = effect.mount(element, context);
    if (typeof cleanup === 'function') this.cleanups.set(id, cleanup);
    return true;
  }

  unmount(id: string): void {
    const cleanup = this.cleanups.get(id);
    if (!cleanup) return;
    cleanup();
    this.cleanups.delete(id);
  }

  unmountAll(): void {
    for (const id of Array.from(this.cleanups.keys())) this.unmount(id);
  }
}

export const effectRegistry = new EffectRegistry();
