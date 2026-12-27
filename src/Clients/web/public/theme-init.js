// Apply the stored palette and light preferences before first paint to avoid a flash.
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
      'velvet',
      'liquid-chrome',
      'prism-refract',
      'sakura-noir',
      'ocean-abyss',
      'volcanic-ash',
      'patina-copper',
      'lunar-silver',
      'neon-grid',
      'royal-garnet',
      'celestial-gold',
      'pearl-daylight',
      'ivory-sand',
      'orosi-night',
      'zarrin-qalam',
      'abnus-silver',
      'anar-yalda',
      'mah-kavir',
      'sahar-baran',
      'firouzeh-dawn'
    ];
    var root = document.documentElement;

    // Match the URL-based locale rule in `I18nProvider` before hydration so
    // `/en` routes never paint with the template's Persian RTL attributes.
    var englishPath = /^\/en(\/|$)/.test(window.location.pathname);
    root.setAttribute('lang', englishPath ? 'en' : 'fa');
    root.setAttribute('dir', englishPath ? 'ltr' : 'rtl');

    var match = document.cookie.match(/(?:^|;\s*)velora_theme=([^;]+)/);
    var theme = match ? decodeURIComponent(match[1]) : '';
    var autoMatch = document.cookie.match(/(?:^|;\s*)velora_auto_theme=([^;]+)/);
    var autoTheme = autoMatch ? decodeURIComponent(autoMatch[1]) : '';

    if (autoTheme === '1') {
      var hour = new Date().getHours();
      theme = hour >= 7 && hour < 19 ? 'solar' : 'sapphire';
    } else if (autoTheme === 'system') {
      var light =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
      theme = light ? 'pearl-daylight' : 'obsidian';
    }

    if (themes.indexOf(theme) !== -1) {
      root.setAttribute('data-theme', theme);
    }

    var lightMatch = document.cookie.match(/(?:^|;\s*)velora_light=([^;]+)/);
    var lightValue = lightMatch ? decodeURIComponent(lightMatch[1]) : 'balanced';
    if (['soft', 'balanced', 'cinematic'].indexOf(lightValue) === -1) lightValue = 'balanced';
    root.setAttribute('data-light', lightValue);

    var finishMatch = document.cookie.match(/(?:^|;\s*)velora_finish=([^;]+)/);
    var finish = finishMatch ? decodeURIComponent(finishMatch[1]) : 'glass';
    if (['matte', 'glass', 'chrome'].indexOf(finish) === -1) finish = 'glass';
    root.setAttribute('data-finish', finish);

    var haloMatch = document.cookie.match(/(?:^|;\s*)velora_halo=([^;]+)/);
    var halo = haloMatch ? decodeURIComponent(haloMatch[1]) : 'normal';
    if (['off', 'slow', 'normal', 'fast'].indexOf(halo) === -1) halo = 'normal';
    root.setAttribute('data-halo', halo);

    var angleMatch = document.cookie.match(/(?:^|;\s*)velora_angle=([^;]+)/);
    var angle = angleMatch ? parseInt(decodeURIComponent(angleMatch[1]), 10) : 135;
    if (isNaN(angle)) angle = 135;
    angle = Math.min(345, Math.max(0, Math.round(angle / 15) * 15));
    root.style.setProperty('--reflect-angle', angle + 'deg');

    var contrastMatch = document.cookie.match(/(?:^|;\s*)velora_contrast=([^;]+)/);
    if (contrastMatch && decodeURIComponent(contrastMatch[1]) === '1') {
      root.setAttribute('data-contrast', 'more');
    }

    // Experience defaults are showcase/comfortable, with reduced motion and
    // Save-Data still forcing calm. The cookie is a versioned JSON payload;
    // malformed or unknown values fall back to those defaults.
    var experiencePreset = 'showcase';
    var experienceCalm = false;
    var experienceDensity = 'comfortable';
    var experienceMatch = document.cookie.match(/(?:^|;\s*)velora_experience=([^;]+)/);
    if (experienceMatch) {
      try {
        var experience = JSON.parse(decodeURIComponent(experienceMatch[1]));
        if (
          experience &&
          experience.version === 1 &&
          ['calm', 'balanced', 'showcase'].indexOf(experience.preset) !== -1 &&
          ['comfortable', 'compact'].indexOf(experience.density) !== -1
        ) {
          experiencePreset = experience.preset;
          experienceCalm =
            typeof experience.calm === 'boolean'
              ? experience.calm
              : experience.preset === 'calm';
          experienceDensity = experience.density;
        }
      } catch (experienceError) {
        /* Keep showcase/comfortable defaults. */
      }
    }
    var reducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.setAttribute(
      'data-experience',
      experienceCalm || reducedMotion ? 'calm' : experiencePreset
    );
    root.setAttribute('data-density', experienceDensity);

    var focusMatch = document.cookie.match(/(?:^|;\s*)velora_focus_mode=([^;]+)/);
    if (focusMatch && decodeURIComponent(focusMatch[1]) === '1') {
      root.setAttribute('data-focus-mode', 'on');
    }

    var seasonMatch = document.cookie.match(/(?:^|;\s*)velora_season=([^;]+)/);
    var season = seasonMatch ? decodeURIComponent(seasonMatch[1]) : 'off';
    if (['spring', 'summer', 'autumn', 'winter'].indexOf(season) !== -1) {
      root.setAttribute('data-season', season);
    }
  } catch (error) {
    /* A blocked cookie must never break rendering. */
  }
})();