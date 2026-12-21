// Apply the stored palette and light intensity before first paint to avoid a flash.
// Served as an external same-origin file so the strict document CSP (`script-src 'self'`)
// does not block it.
(function () {
  try {
    var themes = [
      'obsidian',
      'sapphire',
      'rosso',
      'emerald',
      'bronze',
      'amethyst',
      'monaco',
      'carbon',
      'bordeaux',
      'teal',
      'aurora',
      'nebula',
      'voltage',
      'ember',
      'solar',
      'magenta',
      'indigo',
      'copper',
      'holo',
      'solaris',
      'abyss',
      'titanium',
      'velvet'
    ];
    var match = document.cookie.match(/(?:^|;\s*)velora_theme=([^;]+)/);
    var theme = match ? decodeURIComponent(match[1]) : '';
    var autoMatch = document.cookie.match(/(?:^|;\s*)velora_auto_theme=([^;]+)/);
    var autoTheme = autoMatch ? decodeURIComponent(autoMatch[1]) === '1' : false;

    if (autoTheme) {
      var hour = new Date().getHours();
      theme = hour >= 7 && hour < 19 ? 'solar' : 'sapphire';
    }

    if (themes.indexOf(theme) !== -1) {
      document.documentElement.setAttribute('data-theme', theme);
    }

    var lightMatch = document.cookie.match(/(?:^|;\s*)velora_light=([^;]+)/);
    var light = lightMatch ? decodeURIComponent(lightMatch[1]) : 'balanced';
    if (['soft', 'balanced', 'cinematic'].indexOf(light) === -1) light = 'balanced';
    document.documentElement.setAttribute('data-light', light);
  } catch (error) {
    /* A blocked cookie must never break rendering. */
  }
})();
