import { isLightRecipeId, lightRecipes, type LightRecipeId } from './lightRecipes';
import { isThemeId, type ThemeId } from './themes';

const paletteKeys = new Set(['a', 'b', 'recipe']);

export interface CanonicalPaletteShare {
  recipe: LightRecipeId | null;
  paletteA: ThemeId | null;
  paletteB: ThemeId | null;
  search: URLSearchParams;
  changed: boolean;
}

/**
 * Canonicalize Theme Studio share parameters (`?a=&b=&recipe=`).
 * Mirrors the server guard in `scripts/lib/palette-guard.mjs`: unknown palette ids and
 * recipes are dropped, a valid recipe forces palette A to the recipe's palette, and all
 * other query parameters are preserved. The URL is rewritten in place when changed.
 */
export function canonicalizePaletteShare(input: URLSearchParams): CanonicalPaletteShare {
  const before = input.toString();
  const search = new URLSearchParams();
  for (const [key, value] of input.entries()) {
    if (!paletteKeys.has(key)) search.append(key, value);
  }

  const rawRecipe = input.get('recipe');
  const recipe = isLightRecipeId(rawRecipe) ? rawRecipe : null;
  let a = input.get('a');
  let b = input.get('b');

  if (recipe) a = lightRecipes[recipe].palette;
  else if (a !== null && !isThemeId(a)) a = null;
  if (b !== null && !isThemeId(b)) b = null;

  if (a !== null) search.set('a', a);
  if (b !== null) search.set('b', b);
  if (recipe) search.set('recipe', recipe);

  return {
    recipe,
    paletteA: isThemeId(a) ? a : null,
    paletteB: isThemeId(b) ? b : null,
    search,
    changed: search.toString() !== before
  };
}
