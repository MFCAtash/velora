import type { Finish, HaloSpeed, LightIntensity, ThemeId } from './themes';

/**
 * Light Recipes are curated combinations of a palette and the four existing
 * light/display preferences. Applying one writes the same cookie-backed state
 * as the individual controls (playlist, finish, intensity, angle and halo), so
 * the user can keep adjusting any control afterwards.
 */
export const lightRecipeIds = [
  'orosi-night',
  'zarrin-qalam',
  'abnus-silver',
  'anar-yalda',
  'mah-kavir',
  'sahar-baran',
  'firouzeh-dawn'
] as const;

export type LightRecipeId = (typeof lightRecipeIds)[number];

export interface LightRecipe {
  id: LightRecipeId;
  palette: ThemeId;
  finish: Finish;
  intensity: LightIntensity;
  angle: number;
  halo: HaloSpeed;
}

export const lightRecipes: Record<LightRecipeId, LightRecipe> = {
  'orosi-night': {
    id: 'orosi-night',
    palette: 'orosi-night',
    finish: 'glass',
    intensity: 'balanced',
    angle: 135,
    halo: 'slow'
  },
  'zarrin-qalam': {
    id: 'zarrin-qalam',
    palette: 'zarrin-qalam',
    finish: 'matte',
    intensity: 'soft',
    angle: 105,
    halo: 'off'
  },
  'abnus-silver': {
    id: 'abnus-silver',
    palette: 'abnus-silver',
    finish: 'chrome',
    intensity: 'balanced',
    angle: 135,
    halo: 'normal'
  },
  'anar-yalda': {
    id: 'anar-yalda',
    palette: 'anar-yalda',
    finish: 'glass',
    intensity: 'balanced',
    angle: 150,
    halo: 'normal'
  },
  'mah-kavir': {
    id: 'mah-kavir',
    palette: 'mah-kavir',
    finish: 'glass',
    intensity: 'soft',
    angle: 135,
    halo: 'off'
  },
  'sahar-baran': {
    id: 'sahar-baran',
    palette: 'sahar-baran',
    finish: 'glass',
    intensity: 'cinematic',
    angle: 120,
    halo: 'slow'
  },
  'firouzeh-dawn': {
    id: 'firouzeh-dawn',
    palette: 'firouzeh-dawn',
    finish: 'glass',
    intensity: 'balanced',
    angle: 135,
    halo: 'slow'
  }
};

export const lightRecipeList: LightRecipe[] = lightRecipeIds.map((id) => lightRecipes[id]);

export interface LightRecipeState {
  theme: ThemeId;
  finish: Finish;
  lightIntensity: LightIntensity;
  reflectAngle: number;
  halo: HaloSpeed;
}

export function isLightRecipeId(value: string | null | undefined): value is LightRecipeId {
  return value != null && (lightRecipeIds as readonly string[]).includes(value);
}

export function findMatchingLightRecipe(state: LightRecipeState): LightRecipe | null {
  for (const recipe of lightRecipeList) {
    if (
      recipe.palette === state.theme &&
      recipe.finish === state.finish &&
      recipe.intensity === state.lightIntensity &&
      recipe.angle === state.reflectAngle &&
      recipe.halo === state.halo
    ) {
      return recipe;
    }
  }
  return null;
}
