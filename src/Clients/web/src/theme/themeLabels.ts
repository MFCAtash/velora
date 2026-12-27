import type { MessageKey } from '../i18n/messages';
import type { LightRecipeId } from './lightRecipes';
import type { ThemeId } from './themes';

/** Message key for every palette name. Kept in catalogue order for the switcher and the studio. */
export const themeLabelKeys: Record<ThemeId, MessageKey> = {
  obsidian: 'theme.obsidian',
  sapphire: 'theme.sapphire',
  rosso: 'theme.rosso',
  emerald: 'theme.emerald',
  bronze: 'theme.bronze',
  amethyst: 'theme.amethyst',
  monaco: 'theme.monaco',
  carbon: 'theme.carbon',
  bordeaux: 'theme.bordeaux',
  teal: 'theme.teal',
  aurora: 'theme.aurora',
  nebula: 'theme.nebula',
  voltage: 'theme.voltage',
  ember: 'theme.ember',
  solar: 'theme.solar',
  magenta: 'theme.magenta',
  indigo: 'theme.indigo',
  copper: 'theme.copper',
  holo: 'theme.holo',
  solaris: 'theme.solaris',
  abyss: 'theme.abyss',
  titanium: 'theme.titanium',
  velvet: 'theme.velvet',
  'liquid-chrome': 'theme.liquid-chrome',
  'prism-refract': 'theme.prism-refract',
  'sakura-noir': 'theme.sakura-noir',
  'ocean-abyss': 'theme.ocean-abyss',
  'volcanic-ash': 'theme.volcanic-ash',
  'patina-copper': 'theme.patina-copper',
  'lunar-silver': 'theme.lunar-silver',
  'neon-grid': 'theme.neon-grid',
  'royal-garnet': 'theme.royal-garnet',
  'celestial-gold': 'theme.celestial-gold',
  'pearl-daylight': 'theme.pearl-daylight',
  'ivory-sand': 'theme.ivory-sand',
  'orosi-night': 'theme.orosi-night',
  'zarrin-qalam': 'theme.zarrin-qalam',
  'abnus-silver': 'theme.abnus-silver',
  'anar-yalda': 'theme.anar-yalda',
  'mah-kavir': 'theme.mah-kavir',
  'sahar-baran': 'theme.sahar-baran',
  'firouzeh-dawn': 'theme.firouzeh-dawn'
};

/** Short editorial note for every Light Recipe shown in Theme Studio. */
export const lightRecipeNoteKeys: Record<LightRecipeId, MessageKey> = {
  'orosi-night': 'recipe.orosi-night.note',
  'zarrin-qalam': 'recipe.zarrin-qalam.note',
  'abnus-silver': 'recipe.abnus-silver.note',
  'anar-yalda': 'recipe.anar-yalda.note',
  'mah-kavir': 'recipe.mah-kavir.note',
  'sahar-baran': 'recipe.sahar-baran.note',
  'firouzeh-dawn': 'recipe.firouzeh-dawn.note'
};
