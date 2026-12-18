// Apply the stored theme before first paint to avoid a flash of the wrong palette.
// Served as an external same-origin file so the strict document CSP (`script-src 'self'`)
// does not block it.
(function () {
  try {
    var match = document.cookie.match(/(?:^|;\s*)velora_theme=([^;]+)/);
    var theme = match ? decodeURIComponent(match[1]) : '';
    if (
      [
        'obsidian',
        'ivory',
        'sapphire',
        'rosso',
        'emerald',
        'bronze',
        'arctic',
        'amethyst',
        'monaco',
        'sage',
        'carbon',
        'bordeaux',
        'teal',
        'aurora',
        'nebula',
        'chrome',
        'rosegold',
        'voltage',
        'ember',
        'pearl',
        'glacier',
        'lagoon',
        'jade',
        'solar',
        'magenta',
        'indigo',
        'copper',
        'holo'
      ].indexOf(theme) !== -1
    ) {
      document.documentElement.setAttribute('data-theme', theme);
    }
  } catch (error) {
    /* A blocked cookie must never break rendering. */
  }
})();
