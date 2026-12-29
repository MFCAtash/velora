/**
 * Experience presets, density and persisted preference shape. These values are
 * local-only presentation choices stored in first-party cookies (no Web Storage).
 * The default is the safe calm preset: decorative effects stay off until the
 * visitor explicitly opts into balanced/showcase, while reduced motion and
 * Save-Data always collapse the effective preset to calm. Density stays
 * comfortable with spacious/compact as opt-in reading preferences. The SSR
 * tier stays conservative because the server never pretends a device capability
 * was detected.
 */

export const experienceTierIds = ['static', 'low', 'medium', 'high'] as const;
export type ExperienceTier = (typeof experienceTierIds)[number];

export const experiencePresetIds = ['calm', 'balanced', 'showcase'] as const;
export type ExperiencePreset = (typeof experiencePresetIds)[number];

export const densityIds = ['comfortable', 'compact', 'spacious'] as const;
export type Density = (typeof densityIds)[number];

export const experienceCookieName = 'velora_experience';
export const focusModeCookieName = 'velora_focus_mode';
export const experienceCookieVersion = 1;

export const defaultPreset: ExperiencePreset = 'calm';
export const defaultDensity: Density = 'comfortable';
export const defaultCalm = true;

export const experiencePresets = {
  calm: { particles: false, parallax: false, tilt: false, three: 'poster', ambient: false },
  balanced: { particles: true, parallax: false, tilt: false, three: 'poster', ambient: true },
  showcase: { particles: true, parallax: true, tilt: true, three: 'live', ambient: true }
} as const satisfies Record<
  ExperiencePreset,
  {
    particles: boolean;
    parallax: boolean;
    tilt: boolean;
    three: 'poster' | 'live';
    ambient: boolean;
  }
>;

export interface StoredExperience {
  preset: ExperiencePreset;
  calm: boolean;
  density: Density;
  tier: ExperienceTier | null;
  updatedAt: number;
  version: number;
}

export const defaultStoredExperience: StoredExperience = {
  preset: defaultPreset,
  calm: defaultCalm,
  density: defaultDensity,
  tier: null,
  updatedAt: 0,
  version: experienceCookieVersion
};

export function isExperiencePreset(value: unknown): value is ExperiencePreset {
  return typeof value === 'string' && (experiencePresetIds as readonly string[]).includes(value);
}

export function isExperienceTier(value: unknown): value is ExperienceTier {
  return typeof value === 'string' && (experienceTierIds as readonly string[]).includes(value);
}

export function isDensity(value: unknown): value is Density {
  return typeof value === 'string' && (densityIds as readonly string[]).includes(value);
}

export function parseStoredExperience(raw: string | null): StoredExperience | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== experienceCookieVersion) return null;
    if (!isExperiencePreset(record.preset) || !isDensity(record.density)) return null;
    return {
      preset: record.preset,
      calm: typeof record.calm === 'boolean' ? record.calm : record.preset === 'calm',
      density: record.density,
      tier: isExperienceTier(record.tier) ? record.tier : null,
      updatedAt: typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt) ? record.updatedAt : 0,
      version: experienceCookieVersion
    };
  } catch {
    return null;
  }
}

export function serializeStoredExperience(state: StoredExperience): string {
  const payload: Record<string, unknown> = {
    preset: state.preset,
    calm: state.calm,
    density: state.density,
    updatedAt: state.updatedAt,
    version: experienceCookieVersion
  };
  if (state.tier) payload.tier = state.tier;
  return JSON.stringify(payload);
}

export function effectivePreset(
  preset: ExperiencePreset,
  calm: boolean,
  reducedMotion: boolean
): ExperiencePreset {
  return calm || reducedMotion ? 'calm' : preset;
}
