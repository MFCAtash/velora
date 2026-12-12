/* VELORA Design Lab — interactive prototype. No production imports. */

const fa = (n, options = {}) => Number(n).toLocaleString('fa-IR', { maximumFractionDigits: 1, ...options });
const price = (n) => fa(n) + ' دلار';
const money = (n) => fa(n) + ' <small>دلار</small>';

/* ------------------------------------------------------------------ */
/* Themes                                                              */
/* ------------------------------------------------------------------ */

const THEMES = [
  {
    id: 'obsidian', fa: 'اوبسیدین طلایی', en: 'Obsidian Gold', mood: 'شب گالری، فلز گرم روی سرمهٔ عمیق', badge: 'فعلی',
    a: '#0b0e14', b: '#05070b', glow: 'rgba(200,162,74,.32)', ink: '#f4f7fb', accentInk: '#0a0d12',
    tokens: { paper: '#070a0f', surface: '#0f141c', surface2: '#161e2a', line: 'rgba(255,255,255,.09)', ink: '#f4f7fb', inkSoft: '#c3ccdb', muted: '#8d9aae', accent: '#c8a24a', brand: '#c8a24a', ctaFrom: '#f1dea8', ctaTo: '#c8a24a', ctaInk: '#161003', onAccent: '#0a0d12', success: '#7fe3be', successBg: 'rgba(58,180,138,.16)' }
  },
  {
    id: 'ivory', fa: 'آتلیهٔ عاج', en: 'Ivory Atelier', mood: 'روشن، کاغذ گرم، مرکب سبز عمیق', badge: 'فعلی',
    a: '#f7f5f0', b: '#e7e1d4', glow: 'rgba(255,255,255,.8)', ink: '#161a1f', accentInk: '#fdfcf7',
    tokens: { paper: '#f6f3ec', surface: '#ffffff', surface2: '#ede7da', line: 'rgba(20,25,35,.12)', ink: '#161a1f', inkSoft: '#4a5361', muted: '#6b7380', accent: '#8a6a2f', brand: '#1d6b52', ctaFrom: '#1d5c46', ctaTo: '#12382c', ctaInk: '#fdfcf7', onAccent: '#fdfcf7', success: '#1d5c46', successBg: 'rgba(29,92,70,.12)' }
  },
  {
    id: 'sapphire', fa: 'سافایر نیمه‌شب', en: 'Midnight Sapphire', mood: 'آبی الکتریک برای خودروهای برقی و فناوری', badge: 'فعلی',
    a: '#0a1020', b: '#040812', glow: 'rgba(110,168,255,.35)', ink: '#eef3ff', accentInk: '#061020',
    tokens: { paper: '#070c18', surface: '#0d1526', surface2: '#132138', line: 'rgba(160,195,255,.14)', ink: '#eef3ff', inkSoft: '#b6c6e6', muted: '#8296ba', accent: '#6ea8ff', brand: '#6ea8ff', ctaFrom: '#8cc0ff', ctaTo: '#4c86e0', ctaInk: '#061020', onAccent: '#061020', success: '#7ff0dd', successBg: 'rgba(64,210,190,.16)' }
  },
  {
    id: 'rosso', fa: 'روسو کورسا', en: 'Rosso Corsa', mood: 'حرارت موتوراسپرت: سرخ، گرافیت، کهربا', badge: 'فعلی',
    a: '#1a0e0e', b: '#100808', glow: 'rgba(232,112,106,.32)', ink: '#fdf4f2', accentInk: '#140707',
    tokens: { paper: '#100808', surface: '#1a0e0e', surface2: '#261414', line: 'rgba(255,190,180,.12)', ink: '#fdf4f2', inkSoft: '#d9c3bf', muted: '#a88f8b', accent: '#f2b24a', brand: '#e8706a', ctaFrom: '#f0877f', ctaTo: '#c8453f', ctaInk: '#1a0808', onAccent: '#140707', success: '#9fe8b4', successBg: 'rgba(120,210,150,.16)' }
  },
  {
    id: 'emerald', fa: 'زمرد شب', en: 'Emerald Noir', mood: 'سبز عمیق + شامپاین؛ امضای تازهٔ VELORA', badge: 'تازه', recommended: true,
    a: '#0a241a', b: '#04100b', glow: 'rgba(53,201,142,.34)', ink: '#effaf4', accentInk: '#07130d',
    tokens: { paper: '#04100b', surface: '#081a13', surface2: '#0d241a', line: 'rgba(160,255,210,.12)', ink: '#effaf4', inkSoft: '#b9d8c8', muted: '#83a696', accent: '#d8b878', brand: '#35c98e', ctaFrom: '#f3e3b8', ctaTo: '#c9a55e', ctaInk: '#07130d', onAccent: '#07130d', success: '#7fe3be', successBg: 'rgba(53,201,142,.16)' }
  },
  {
    id: 'bronze', fa: 'برنز صحرا', en: 'Desert Bronze', mood: 'شن، گرافیت و مس؛ گرم و زمینی', badge: 'تازه',
    a: '#2a2016', b: '#100d09', glow: 'rgba(224,165,100,.3)', ink: '#fbf5ec', accentInk: '#1a0f05',
    tokens: { paper: '#100d09', surface: '#191510', surface2: '#221c15', line: 'rgba(255,205,160,.13)', ink: '#fbf5ec', inkSoft: '#d9c9b6', muted: '#a3907a', accent: '#e0a564', brand: '#d98a4d', ctaFrom: '#f0b777', ctaTo: '#c97f3f', ctaInk: '#1a0f05', onAccent: '#1a0f05', success: '#8fe0b0', successBg: 'rgba(143,224,176,.14)' }
  },
  {
    id: 'arctic', fa: 'کروم قطبی', en: 'Arctic Chrome', mood: 'روشن، یخی، فولاد آبی', badge: 'تازه',
    a: '#eef2f6', b: '#dce6ee', glow: 'rgba(255,255,255,.9)', ink: '#0f1d2b', accentInk: '#f7fbff',
    tokens: { paper: '#eef2f6', surface: '#ffffff', surface2: '#e2e9f0', line: 'rgba(20,45,70,.12)', ink: '#0f1d2b', inkSoft: '#3c556b', muted: '#6a8196', accent: '#2f6d9e', brand: '#2f6d9e', ctaFrom: '#3d7fae', ctaTo: '#1d4f77', ctaInk: '#f7fbff', onAccent: '#f7fbff', success: '#1d7a5c', successBg: 'rgba(29,122,92,.12)' }
  },
  {
    id: 'amethyst', fa: 'آمیتیست شب', en: 'Amethyst Night', mood: 'بنفش مخملی با روکش رزگلد', badge: 'تازه',
    a: '#1c1229', b: '#0b0712', glow: 'rgba(207,160,255,.32)', ink: '#f7f1ff', accentInk: '#170a26',
    tokens: { paper: '#0b0712', surface: '#140d1f', surface2: '#1c1229', line: 'rgba(210,170,255,.14)', ink: '#f7f1ff', inkSoft: '#d3c2e8', muted: '#a58fbf', accent: '#c9a0ff', brand: '#b183ff', ctaFrom: '#e9d6ff', ctaTo: '#b183ff', ctaInk: '#170a26', onAccent: '#170a26', success: '#8fe0c8', successBg: 'rgba(143,224,200,.14)' }
  },
  {
    id: 'monaco', fa: 'موناکو', en: 'Monaco Navy', mood: 'سرمهٔ مسابقه با طلای روشن', badge: 'تازه',
    a: '#0c1a2e', b: '#050c18', glow: 'rgba(77,124,255,.3)', ink: '#eef5ff', accentInk: '#061024',
    tokens: { paper: '#050c18', surface: '#0a1526', surface2: '#101d33', line: 'rgba(150,190,255,.14)', ink: '#eef5ff', inkSoft: '#b9cbe6', muted: '#8297b5', accent: '#f0c97a', brand: '#4d7cff', ctaFrom: '#ffe6ad', ctaTo: '#d8ac54', ctaInk: '#081326', onAccent: '#061024', success: '#7fe3be', successBg: 'rgba(127,227,190,.14)' }
  },
  {
    id: 'sage', fa: 'مریم‌گلی', en: 'Sage Atelier', mood: 'روشن و گیاهی؛ زیتونی با کاغذ گرم', badge: 'تازه',
    a: '#eef0e4', b: '#dde2cf', glow: 'rgba(255,255,255,.85)', ink: '#1d2218', accentInk: '#fbfaf3',
    tokens: { paper: '#f2f1e9', surface: '#fbfaf5', surface2: '#e6e4d6', line: 'rgba(60,70,40,.14)', ink: '#1d2218', inkSoft: '#4d5541', muted: '#78806b', accent: '#8a7a3f', brand: '#5f7040', ctaFrom: '#7a8a57', ctaTo: '#4e5c34', ctaInk: '#fbfaf3', onAccent: '#fbfaf3', success: '#3f7a58', successBg: 'rgba(63,122,88,.12)' }
  },
  {
    id: 'carbon', fa: 'کربن لایم', en: 'Carbon Lime', mood: 'مشکی مطلق با لیمویی برقی؛ جسورانه', badge: 'تازه',
    a: '#1a1d1f', b: '#08090a', glow: 'rgba(198,255,74,.28)', ink: '#f4f6f5', accentInk: '#101502',
    tokens: { paper: '#08090a', surface: '#101214', surface2: '#171a1d', line: 'rgba(255,255,255,.1)', ink: '#f4f6f5', inkSoft: '#c2c9c4', muted: '#8b948d', accent: '#c6ff4a', brand: '#c6ff4a', ctaFrom: '#e3ff9e', ctaTo: '#a8e02f', ctaInk: '#101502', onAccent: '#101502', success: '#7fe3be', successBg: 'rgba(127,227,190,.14)' }
  },
  {
    id: 'bordeaux', fa: 'بوردو مخملی', en: 'Bordeaux Velvet', mood: 'شرابی عمیق، طلای کهنه، تئاتری', badge: 'تازه',
    a: '#2a101b', b: '#12060b', glow: 'rgba(196,90,134,.3)', ink: '#fdf1f5', accentInk: '#1b0a10',
    tokens: { paper: '#12060b', surface: '#1c0b13', surface2: '#27101b', line: 'rgba(255,180,210,.12)', ink: '#fdf1f5', inkSoft: '#e0c2cf', muted: '#b08d9c', accent: '#e3b04b', brand: '#c45a86', ctaFrom: '#f7d695', ctaTo: '#c19435', ctaInk: '#1b0a10', onAccent: '#1b0a10', success: '#8fe0b0', successBg: 'rgba(143,224,176,.14)' }
  },
  {
    id: 'teal', fa: 'تیل اقیانوس', en: 'Ocean Teal', mood: 'فیروزهٔ عمیق با آجری طلایی', badge: 'تازه',
    a: '#0c2622', b: '#04100f', glow: 'rgba(63,209,192,.3)', ink: '#effcf9', accentInk: '#04130f',
    tokens: { paper: '#04100f', surface: '#081b19', surface2: '#0c2622', line: 'rgba(140,255,235,.13)', ink: '#effcf9', inkSoft: '#b8ded7', muted: '#82a8a1', accent: '#e6c27a', brand: '#3fd1c0', ctaFrom: '#f7e0b0', ctaTo: '#d3a852', ctaInk: '#04130f', onAccent: '#04130f', success: '#7fe3be', successBg: 'rgba(127,227,190,.14)' }
  }
];

const themeGrid = document.getElementById('themeGrid');
const themeStage = document.getElementById('themeStage');
const tsPalette = document.getElementById('tsPalette');

function applyTheme(theme, { silent = false } = {}) {
  const t = theme.tokens;
  const vars = {
    '--t-paper': t.paper,
    '--t-surface': t.surface,
    '--t-surface-2': t.surface2,
    '--t-line': t.line,
    '--t-ink': t.ink,
    '--t-ink-soft': t.inkSoft,
    '--t-muted': t.muted,
    '--t-accent': t.accent,
    '--t-brand': t.brand,
    '--t-cta-from': t.ctaFrom,
    '--t-cta-to': t.ctaTo,
    '--t-cta-ink': t.ctaInk,
    '--t-on-accent': t.onAccent,
    '--t-success': t.success,
    '--t-success-bg': t.successBg
  };
  for (const [key, value] of Object.entries(vars)) themeStage.style.setProperty(key, value);
  themeStage.dataset.theme = theme.id;

  document.querySelectorAll('.theme-card').forEach((card) => {
    card.classList.toggle('is-active', card.dataset.themeId === theme.id);
  });

  const keys = [
    ['paper', 'پس‌زمینه'], ['surface', 'سطح'], ['surface2', 'سطح ۲'], ['accent', 'اکسنت'],
    ['brand', 'برند'], ['ink', 'متن'], ['inkSoft', 'متن ۲'], ['success', 'موجود']
  ];
  tsPalette.innerHTML = keys
    .map(([token, label]) => `<span class="ts-token"><i style="background:${t[token]}"></i>${label}</span>`)
    .join('') + `<span class="ts-label">${theme.fa} · ${theme.en}</span>`;

  if (!silent) {
    toast(`تم «${theme.fa}» روی صحنه اعمال شد`);
  }
}

function renderThemes() {
  themeGrid.innerHTML = THEMES.map((theme) => {
    const isLight = theme.ink === '#161a1f' || theme.ink === '#0f1d2b' || theme.ink === '#1d2218';
    return `
      <button type="button" class="theme-card${theme.recommended ? ' is-recommended' : ''}" role="listitem"
        data-theme-id="${theme.id}" aria-pressed="false"
        style="--tc-a:${theme.a};--tc-b:${theme.b};--tc-glow:${theme.glow};--tc-accent:${theme.tokens.accent};--tc-ink:${theme.ink};--tc-accent-ink:${theme.accentInk}">
        <span class="tc-top">
          <span>
            <span class="tc-name">${theme.fa}</span>
            <span class="tc-en">${theme.en}</span>
          </span>
          <span class="tc-badge${theme.badge === 'تازه' ? ' new' : ''}">${theme.badge}</span>
        </span>
        <span class="tc-mood">${theme.mood}</span>
        <span class="tc-bottom">
          <span class="swatches">
            <i class="swatch" style="background:${theme.tokens.paper}"></i>
            <i class="swatch" style="background:${theme.tokens.surface2}"></i>
            <i class="swatch" style="background:${theme.tokens.brand}"></i>
            <i class="swatch" style="background:${theme.tokens.accent}"></i>
          </span>
          <span class="tc-apply">${isLight ? 'روشن' : 'تیره'} · اعمال ←</span>
        </span>
      </button>`;
  }).join('');

  themeGrid.querySelectorAll('.theme-card').forEach((card) => {
    card.addEventListener('click', () => {
      const theme = THEMES.find((item) => item.id === card.dataset.themeId);
      if (!theme) return;
      applyTheme(theme);
      card.setAttribute('aria-pressed', 'true');
      document.querySelectorAll('.theme-card').forEach((other) => {
        if (other !== card) other.setAttribute('aria-pressed', 'false');
      });
    });
  });

  applyTheme(THEMES.find((theme) => theme.recommended) ?? THEMES[0], { silent: true });
}

/* ------------------------------------------------------------------ */
/* Cars                                                                */
/* ------------------------------------------------------------------ */

const CARS = [
  { id: 'm5', brand: 'BMW', model: 'M5', trim: 'M5', year: 2026, price: 123300, hp: 717, torque: 1000, accel: 3.5, top: 250, fuel: 'پلاگین هیبرید', body: 'سدان اسپرت لوکس', drive: 'M xDrive', seats: 5, image: '/media/curated/bmw-m5-cover.jpg', note: 'جدید' },
  { id: 'm4', brand: 'BMW', model: 'M4', trim: 'Competition', year: 2026, price: 91700, hp: 503, torque: 650, accel: 3.9, top: 250, fuel: 'بنزینی', body: 'کوپهٔ اسپرت', drive: 'M xDrive', seats: 4, image: '/media/curated/bmw-m4-cover.jpg' },
  { id: 'x7', brand: 'BMW', model: 'X7', trim: 'xDrive40i', year: 2026, price: 120000, hp: 381, torque: 540, accel: 5.6, top: 250, fuel: 'بنزینی', body: 'شاسی‌بلند لوکس', drive: 'xDrive', seats: 7, image: '/media/curated/bmw-x7-cover.jpg' },
  { id: 'x5m', brand: 'BMW', model: 'X5 M', trim: 'Competition', year: 2026, price: null, hp: 617, torque: 750, accel: 3.8, top: 250, fuel: 'بنزینی پرمیوم', body: 'شاسی‌بلند اسپرت', drive: 'M xDrive', seats: 5, image: '/media/curated/bmw-x5m-cover.jpg', note: 'تازه' },
  { id: 'gt63', brand: 'Mercedes-Benz', model: 'AMG GT 63', trim: 'Coupe', year: 2026, price: 181350, hp: 577, torque: 800, accel: 3.1, top: null, fuel: 'بنزینی پرمیوم', body: 'کوپهٔ پرفورمنس', drive: '4MATIC+', seats: 2, image: '/media/curated/mercedes-gt63-cover.jpg' },
  { id: 'gls600', brand: 'Mercedes-Benz', model: 'Maybach GLS 600', trim: 'GLS 600', year: 2026, price: 180000, hp: 550, torque: 770, accel: 4.6, top: null, fuel: 'بنزینی + هیبرید ملایم', body: 'شاسی‌بلند اولترا لوکس', drive: '4MATIC', seats: 5, image: '/media/curated/mercedes-gls600-cover.jpg', note: 'لوکس' },
  { id: 'u8', brand: 'BYD', model: 'Yangwang U8', trim: 'U8', year: 2026, price: 155000, hp: 1197, torque: null, accel: 3.6, top: 200, fuel: 'بردافزا (EREV)', body: 'آفرود لوکس', drive: 'AWD', seats: 5, image: '/media/curated/byd-u8-cover.jpg', note: 'آفرود' },
  { id: 'n9', brand: 'Denza', model: 'N9', trim: 'N9', year: 2026, price: 62000, hp: null, torque: null, accel: null, top: null, fuel: 'پلاگین هیبرید', body: 'شاسی‌بلند خانوادگی', drive: 'AWD', seats: 6, image: '/media/curated/denza-n9-cover.jpg' },
  { id: 'nio', brand: 'NIO', model: 'ET9', trim: 'ET9', year: 2026, price: 112000, hp: 697, torque: null, accel: null, top: null, fuel: 'برقی', body: 'سدان پرچمدار برقی', drive: 'AWD', seats: 4, image: '/media/curated/nio-et9-cover.jpg', note: 'برقی' },
  { id: 'ghost', brand: 'Rolls-Royce', model: 'Ghost Series II', trim: 'Ghost', year: 2026, price: 400000, hp: 563, torque: 850, accel: 4.8, top: 250, fuel: 'بنزینی پرمیوم', body: 'سدان اولترا لوکس', drive: 'AWD', seats: 5, image: '/media/curated/rolls-ghost-cover.jpg' },
  { id: 'gt3rs', brand: 'Porsche', model: '911 GT3 RS', trim: 'GT3 RS', year: 2026, price: 250000, hp: 518, torque: 465, accel: 3.2, top: 296, fuel: 'بنزینی', body: 'اسپرت پیست‌محور', drive: 'RWD', seats: 2, image: '/media/curated/porsche-gt3rs-cover.jpg', note: 'ویژه' }
];

const byId = (id) => CARS.find((car) => car.id === id);
const trimOf = (car) => (car.trim && !car.model.includes(car.trim) ? car.trim : '');

const cardA = (car) => `
  <article class="pcard-a">
    <div class="pa-media">
      <img src="${car.image}" alt="${car.brand} ${car.model}" loading="lazy" />
      <div class="pa-veil"></div>
      <div class="pa-badges">
        <span class="badge-stock">موجود در نمایشگاه</span>
        <span class="badge-year">${fa(car.year)}</span>
        ${car.note ? `<span class="badge-new">${car.note}</span>` : ''}
      </div>
      <div class="pa-actions">
        <button type="button" class="pa-action" data-fav="${car.id}" aria-label="افزودن به علاقه‌مندی‌ها">♡</button>
        <button type="button" class="pa-action" data-compare="${car.id}" aria-label="افزودن به مقایسه">⇄</button>
      </div>
      <div class="pa-content">
        <p class="pa-brand">${car.brand} · ${car.trim}</p>
        <h3 class="pa-title">${car.model}${trimOf(car) ? ` <span>${trimOf(car)}</span>` : ''}</h3>
        <div class="pa-foot">
          <p class="pa-price">${car.price == null ? 'قیمت مرجع' : fa(car.price) + ' <small>دلار · قیمت مرجع</small>'}</p>
          <a class="pa-btn" href="#detail">مشاهده کامل ←</a>
        </div>
      </div>
    </div>
    <div class="pa-specs">
      <div><b>${car.hp ? fa(car.hp) + ' اسب' : '—'}</b><span>قدرت</span></div>
      <div><b>${car.accel ? fa(car.accel) + ' ثانیه' : '—'}</b><span>صفر تا ۱۰۰</span></div>
      <div><b>${car.fuel}</b><span>پیشرانه</span></div>
    </div>
  </article>`;

const cardB = (car) => `
  <article class="pcard-b">
    <div class="pb-media">
      <img src="${car.image}" alt="${car.brand} ${car.model}" loading="lazy" />
      <div class="pb-badges">
        <span class="badge-stock">موجود</span>
        <span class="badge-year">${fa(car.year)}</span>
      </div>
    </div>
    <div class="pb-body">
      <p class="pb-eyebrow"><b>${car.brand}</b> · ${car.body}</p>
      <h3 class="pb-title">${car.model} <span>${trimOf(car)}</span></h3>
      <div class="pb-specs">
        <div><b>${car.hp ? fa(car.hp) : '—'}</b><span>اسب بخار</span></div>
        <div><b>${car.torque ? fa(car.torque) : '—'}</b><span>نیوتون‌متر</span></div>
        <div><b>${car.accel ? fa(car.accel) : '—'}</b><span>ثانیه ۰–۱۰۰</span></div>
        <div><b>${car.seats ? fa(car.seats) : '—'}</b><span>سرنشین</span></div>
      </div>
      <div class="pb-foot">
        <p class="pb-price"><small>${car.price == null ? 'قیمت مرجع' : 'قیمت مرجع'}</small><b>${car.price == null ? 'استعلام' : price(car.price)}</b></p>
        <div style="display:flex;align-items:center;gap:6px">
          <div class="pb-icons">
            <button type="button" class="pa-action" data-fav="${car.id}" aria-label="علاقه‌مندی">♡</button>
          </div>
          <a class="pb-cta" href="#detail">مشاهده ←</a>
        </div>
      </div>
    </div>
  </article>`;

const cardC = (car) => `
  <article class="pcard-c">
    <div class="pc-media">
      <img src="${car.image}" alt="${car.brand} ${car.model}" loading="lazy" />
      <div class="pc-price-tag">
        <small>قیمت مرجع</small>
        <b>${car.price == null ? 'استعلام' : price(car.price)}</b>
      </div>
      <div class="pc-tools">
        <button type="button" class="pa-action" data-fav="${car.id}" aria-label="علاقه‌مندی">♡</button>
      </div>
    </div>
    <div class="pc-float">
      <div class="pc-float-top">
        <h3><span>${car.brand} · ${fa(car.year)}</span>${car.model}</h3>
        <a class="pc-arrow" href="#detail" aria-label="مشاهدهٔ کامل">↗</a>
      </div>
      <div class="pc-meta">
        <span>● موجود</span><i>·</i><span>${car.hp ? fa(car.hp) + ' اسب' : car.body}</span>
        ${car.accel ? `<i>·</i><span>${fa(car.accel)} ثانیه</span>` : ''}<i>·</i><span>${car.fuel}</span>
      </div>
      <div class="pc-chips"><span>${car.body}</span><span>${car.drive}</span><span>${fa(car.seats)} سرنشین</span></div>
    </div>
  </article>`;

function renderCards() {
  document.getElementById('cardsA').innerHTML = ['m5', 'gls600', 'u8'].map((id) => cardA(byId(id))).join('');
  document.getElementById('cardsB').innerHTML = ['x5m', 'nio', 'ghost'].map((id) => cardB(byId(id))).join('');
  document.getElementById('cardsC').innerHTML = ['gt3rs', 'm4', 'gt63'].map((id) => cardC(byId(id))).join('');
}

/* ------------------------------------------------------------------ */
/* Detail A — M5                                                       */
/* ------------------------------------------------------------------ */

const M5_GALLERY = [
  { src: '/media/curated/bmw-m5-front.jpg', caption: 'نمای سه‌چهارم جلو · سبز آیل اوگ مینا' },
  { src: '/media/curated/bmw-m5-cover.jpg', caption: 'نمای جلو · مشکی متالیک' },
  { src: '/media/curated/bmw-m5-side.jpg', caption: 'نمای جانبی · سبز آیل اوگ مینا' },
  { src: '/media/curated/bmw-m5-interior.jpg', caption: 'کابین · چرم مرینو روشن' }
];

const M5_FEATURES = {
  'پیشرانه و دینامیک': ['پلاگین هیبرید', 'V8 توئین‌توربو + موتور برقی', 'گیربکس ۸ سرعتهٔ M Steptronic', 'M xDrive', 'دیفرانسیل فعال M', 'تعلیق تطبیقی M', 'ترمز کامپوزیت M', 'فرمان M Servotronic', 'کنترل پایداری DSC'],
  'راحتی و کابین': ['نمایشگر خمیدهٔ BMW', 'iDrive', 'Apple CarPlay', 'Android Auto', 'صندلی‌های M', 'صندلی‌های گرم‌کن', 'فرمان M', 'نورپردازی محیطی', 'تهویهٔ چندناحیه‌ای', 'سیستم صوتی پرمیوم', 'نمایشگر Head-Up'],
  'ایمنی و کمک‌راننده': ['دستیار فعال رانندگی', 'هشدار برخورد از جلو', 'ترمز اضطراری خودکار', 'هشدار خروج از خط', 'پایش نقطهٔ کور', 'کروز کنترل تطبیقی', 'دوربین عقب', 'دوربین ۳۶۰', 'سنسور پارک', 'کنترل کشش']
};

function renderDetailA() {
  const car = byId('m5');
  document.getElementById('detailA').innerHTML = `
    <p class="detail-breadcrumb"><a href="#cards">کاتالوگ</a><i>/</i><a href="#cards">BMW</a><i>/</i><span>M5</span></p>
    <div class="detail-grid">
      <div class="gal">
        <div class="gal-stage">
          <img id="galAImg" src="${M5_GALLERY[0].src}" alt="BMW M5" />
          <span class="gal-count" id="galACount">۱ / ۴</span>
          <div class="gal-top-badges">
            <span class="badge-stock">موجود در نمایشگاه</span>
            <span class="badge-year">${fa(car.year)}</span>
          </div>
          <button type="button" class="gal-btn prev" id="galAPrev" aria-label="تصویر قبلی">‹</button>
          <button type="button" class="gal-btn next" id="galANext" aria-label="تصویر بعدی">›</button>
          <span class="gal-caption" id="galACaption">${M5_GALLERY[0].caption}</span>
          <button type="button" class="gal-expand" id="galAExpand">⛶ تمام‌صفحه</button>
        </div>
        <div class="gal-thumbs" id="galAThumbs">
          ${M5_GALLERY.map((img, index) => `
            <button type="button" class="gal-thumb${index === 0 ? ' is-active' : ''}" data-index="${index}" aria-label="تصویر ${fa(index + 1)}">
              <img src="${img.src}" alt="${img.caption}" loading="lazy" />
            </button>`).join('')}
        </div>
        <div class="gal-progress" id="galAProgress">
          ${M5_GALLERY.map((_, index) => `<i class="${index === 0 ? 'on' : ''}"></i>`).join('')}
        </div>
      </div>

      <div class="buy">
        <div class="brandline">
          <span class="brand-chip">BMW · M DIVISION</span>
          <span class="ref-chip">دادهٔ مرجع · ۲۰۲۶</span>
        </div>
        <h1 class="detail-title">BMW M5 <span>نسخهٔ M5 · سدان پرفورمنس پلاگین هیبرید</span></h1>
        <p class="detail-meta"><span>${fa(car.year)}</span><i>·</i><span>${car.body}</span><i>·</i><span>${car.fuel}</span><i>·</i><span>${car.drive}</span><i>·</i><span>${fa(car.seats)} سرنشین</span></p>

        <div class="price-block">
          <p class="price-label">قیمت مرجع · غیرقطعی تا تأیید کارشناس</p>
          <div class="price-value"><b>${fa(car.price)}</b><small>دلار</small></div>
          <span class="stock-line"><span class="stock-dot"></span> موجود در نمایشگاه · آمادهٔ بازدید</span>
        </div>

        <div class="cta-row">
          <button type="button" class="btn-buy" data-add="m5">افزودن به سبد خرید <span aria-hidden="true">＋</span></button>
          <button type="button" class="btn-consult" data-toast="درخواست مشاوره ثبت شد؛ کارشناس تماس می‌گیرد.">درخواست مشاوره</button>
        </div>

        <div class="trust-row">
          <div><i>✓</i><b>بازرسی فنی</b>گزارش وضعیت</div>
          <div><i>◷</i><b>زمان‌بندی تحویل</b>با کارشناس</div>
          <div><i>◇</i><b>مدارک و گارانتی</b>طبق شرایط برند</div>
        </div>

        <div class="quick-specs">
          <div class="qs"><b>${fa(car.hp)}</b><span>اسب بخار</span></div>
          <div class="qs"><b>${fa(car.torque)}</b><span>نیوتون‌متر</span></div>
          <div class="qs"><b>${fa(car.accel)}″</b><span>صفر تا ۱۰۰</span></div>
          <div class="qs"><b>${fa(car.top)}</b><span>حداکثر سرعت</span></div>
        </div>

        <div class="color-row">
          <p>رنگ بدنه:</p>
          <span class="color-dot is-active" style="background:#15181c" title="مشکی متالیک"></span>
          <span class="color-dot" style="background:#e8e6df" title="سفید صدفی"></span>
          <span class="color-dot" style="background:#37414c" title="خاکستری گرافیت"></span>
          <span class="color-dot" style="background:#1f4f86" title="آبی متالیک"></span>
          <span style="font-size:9px;color:var(--lab-muted)">نمونهٔ نمایشی</span>
        </div>
      </div>
    </div>

    <div class="detail-tabs">
      <div class="tabs" role="tablist" aria-label="اطلاعات خودرو">
        <button type="button" class="tab is-active" role="tab" aria-selected="true" data-tab="specs">مشخصات فنی</button>
        <button type="button" class="tab" role="tab" aria-selected="false" data-tab="features">امکانات و تجهیزات</button>
        <button type="button" class="tab" role="tab" aria-selected="false" data-tab="delivery">تحویل و گارانتی</button>
      </div>

      <div class="tab-panel is-active" data-panel="specs">
        <div class="stat-grid">
          <div class="stat"><b>${fa(car.hp)}</b><span>اسب بخار</span></div>
          <div class="stat"><b>${fa(car.torque)}</b><span>نیوتون‌متر</span></div>
          <div class="stat"><b>${fa(car.accel)}</b><span>ثانیه · ۰ تا ۱۰۰</span></div>
          <div class="stat"><b>${fa(car.top)}</b><span>کیلومتر بر ساعت</span></div>
        </div>
        <div class="spec-columns">
          <div class="spec-block">
            <h4><i>⚙</i> پیشرانه و انتقال قدرت</h4>
            <dl>
              <div class="spec-row"><dt>پیشرانه</dt><dd>۴٫۴ لیتر V8 توئین‌توربو + موتور برقی</dd></div>
              <div class="spec-row"><dt>حجم موتور</dt><dd>${fa(4395)} سی‌سی</dd></div>
              <div class="spec-row"><dt>گیربکس</dt><dd>۸ سرعتهٔ M Steptronic</dd></div>
              <div class="spec-row"><dt>دیفرانسیل</dt><dd>M xDrive چهارچرخ محرک</dd></div>
              <div class="spec-row"><dt>باتری</dt><dd>${fa(18.6)} کیلووات‌ساعت</dd></div>
              <div class="spec-row"><dt>نوع سوخت</dt><dd>پلاگین هیبرید</dd></div>
            </dl>
          </div>
          <div class="spec-block">
            <h4><i>▭</i> ابعاد، وزن و ظرفیت</h4>
            <dl>
              <div class="spec-row"><dt>طول</dt><dd>${fa(5096)} میلی‌متر</dd></div>
              <div class="spec-row"><dt>عرض</dt><dd>${fa(1970)} میلی‌متر</dd></div>
              <div class="spec-row"><dt>ارتفاع</dt><dd>${fa(1510)} میلی‌متر</dd></div>
              <div class="spec-row"><dt>فاصلهٔ محورها</dt><dd>${fa(3005)} میلی‌متر</dd></div>
              <div class="spec-row"><dt>وزن</dt><dd>${fa(2435)} کیلوگرم</dd></div>
              <div class="spec-row"><dt>صندوق / سرنشین</dt><dd>${fa(60)} لیتر · ${fa(5)} نفر</dd></div>
            </dl>
          </div>
        </div>
      </div>

      <div class="tab-panel" data-panel="features">
        <div class="feature-groups">
          ${Object.entries(M5_FEATURES).map(([group, items]) => `
            <div class="feature-group">
              <h4>${group}</h4>
              <div class="feature-chips">${items.map((item) => `<span class="feature-chip">${item}</span>`).join('')}</div>
            </div>`).join('')}
        </div>
      </div>

      <div class="tab-panel" data-panel="delivery">
        <div class="delivery-grid">
          <div class="delivery-card"><i>⌖</i><b>تحویل نمایشگاه</b><p>بازدید حضوری، بررسی مدارک و تحویل در محل نمایشگاه شریک؛ زمان‌بندی با کارشناس.</p></div>
          <div class="delivery-card"><i>⇢</i><b>ارسال به مقصد</b><p>حمل بسته به شهر مقصد، با بیمهٔ حمل و رهگیری مرحله‌به‌مرحله.</p></div>
          <div class="delivery-card"><i>◇</i><b>گارانتی و مدارک</b><p>مدارک گمرکی، مبدأ و گارانتی برند طبق شرایط بازار مقصد؛ شفاف و مکتوب.</p></div>
        </div>
      </div>
    </div>

    <p class="detail-footnote"><b>یادآوری:</b> مشخصات از فایل دادهٔ یکپارچهٔ کاتالوگ خوانده شده‌اند؛ قیمت «مرجع» است و تا تأیید انسانی، قیمت فروش قطعی محسوب نمی‌شود.</p>
  `;

  initGalleryA();
  initTabs(document.getElementById('detailA'));
}

let galleryIndex = 0;

function showGalleryImage(index) {
  const total = M5_GALLERY.length;
  galleryIndex = (index + total) % total;
  const image = M5_GALLERY[galleryIndex];
  const img = document.getElementById('galAImg');
  img.src = image.src;
  img.alt = image.caption;
  document.getElementById('galACount').textContent = `${fa(galleryIndex + 1)} / ${fa(total)}`;
  document.getElementById('galACaption').textContent = image.caption;
  document.querySelectorAll('#galAThumbs .gal-thumb').forEach((thumb, i) => thumb.classList.toggle('is-active', i === galleryIndex));
  document.querySelectorAll('#galAProgress i').forEach((bar, i) => bar.classList.toggle('on', i === galleryIndex));
}

function initGalleryA() {
  document.getElementById('galAPrev').addEventListener('click', () => showGalleryImage(galleryIndex - 1));
  document.getElementById('galANext').addEventListener('click', () => showGalleryImage(galleryIndex + 1));
  document.getElementById('galAThumbs').addEventListener('click', (event) => {
    const thumb = event.target.closest('.gal-thumb');
    if (thumb) showGalleryImage(Number(thumb.dataset.index));
  });
  document.getElementById('galAExpand').addEventListener('click', () => openLightbox(galleryIndex));
  document.addEventListener('keydown', (event) => {
    if (document.getElementById('lightbox').classList.contains('is-open')) return;
    if (event.key === 'ArrowLeft') showGalleryImage(galleryIndex + 1);
    if (event.key === 'ArrowRight') showGalleryImage(galleryIndex - 1);
  });
}

function initTabs(root) {
  root.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      root.querySelectorAll('.tab').forEach((other) => {
        other.classList.toggle('is-active', other === tab);
        other.setAttribute('aria-selected', String(other === tab));
      });
      root.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('is-active', panel.dataset.panel === tab.dataset.tab);
      });
    });
  });
}

/* lightbox */
let lightboxIndex = 0;

function openLightbox(index) {
  lightboxIndex = index;
  updateLightbox();
  document.getElementById('lightbox').classList.add('is-open');
}
function updateLightbox() {
  const image = M5_GALLERY[lightboxIndex];
  document.getElementById('lbImg').src = image.src;
  document.getElementById('lbImg').alt = image.caption;
  document.getElementById('lbCaption').textContent = `${image.caption} · ${fa(lightboxIndex + 1)} از ${fa(M5_GALLERY.length)}`;
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('is-open');
}
document.getElementById('lbClose').addEventListener('click', closeLightbox);
document.getElementById('lbPrev').addEventListener('click', () => { lightboxIndex = (lightboxIndex - 1 + M5_GALLERY.length) % M5_GALLERY.length; updateLightbox(); });
document.getElementById('lbNext').addEventListener('click', () => { lightboxIndex = (lightboxIndex + 1) % M5_GALLERY.length; updateLightbox(); });
document.getElementById('lightbox').addEventListener('click', (event) => { if (event.target.id === 'lightbox') closeLightbox(); });
document.addEventListener('keydown', (event) => {
  if (!document.getElementById('lightbox').classList.contains('is-open')) return;
  if (event.key === 'Escape') closeLightbox();
  if (event.key === 'ArrowLeft') { lightboxIndex = (lightboxIndex + 1) % M5_GALLERY.length; updateLightbox(); }
  if (event.key === 'ArrowRight') { lightboxIndex = (lightboxIndex - 1 + M5_GALLERY.length) % M5_GALLERY.length; updateLightbox(); }
});

/* ------------------------------------------------------------------ */
/* Detail B — GT3 RS, editorial                                        */
/* ------------------------------------------------------------------ */

const GT3_GALLERY = [
  '/media/curated/porsche-gt3rs-cover.jpg',
  '/media/curated/porsche-gt3rs-2.jpg',
  '/media/curated/porsche-gt3rs-3.jpg',
  '/media/curated/porsche-gt3rs-4.jpg',
  '/media/curated/porsche-gt3rs-5.jpg'
];

function renderDetailB() {
  const car = byId('gt3rs');
  document.getElementById('detailB').innerHTML = `
    <div class="db-hero">
      <img id="dbHeroImg" src="${GT3_GALLERY[0]}" alt="Porsche 911 GT3 RS" />
      <div class="db-thumbs" id="dbThumbs">
        ${GT3_GALLERY.map((src, index) => `<button type="button" class="db-thumb${index === 0 ? ' is-active' : ''}" data-index="${index}"><img src="${src}" alt="تصویر ${fa(index + 1)}" loading="lazy" /></button>`).join('')}
      </div>
      <div class="db-hero-info">
        <div>
          <small>PORSCHE · TRACK SERIES</small>
          <h3>911 GT3 RS</h3>
          <p>${fa(car.year)} · ${car.body} · ${car.fuel} · ${car.drive}</p>
        </div>
        <div class="db-hero-price">
          <small>قیمت مرجع</small>
          <b>${fa(car.price)} دلار</b>
          <span class="badge-stock">موجود در نمایشگاه</span>
        </div>
      </div>
    </div>

    <div class="db-body">
      <div class="db-main">
        <div class="acc is-open">
          <button type="button" class="acc-head">عملکرد و پیشرانه <span>＋</span></button>
          <div class="acc-body">
            <div class="stat-grid">
              <div class="stat"><b>${fa(car.hp)}</b><span>اسب بخار</span></div>
              <div class="stat"><b>${fa(car.torque)}</b><span>نیوتون‌متر</span></div>
              <div class="stat"><b>${fa(car.accel)}</b><span>ثانیه · ۰ تا ۱۰۰</span></div>
              <div class="stat"><b>${fa(car.top)}</b><span>کیلومتر بر ساعت</span></div>
            </div>
          </div>
        </div>
        <div class="acc">
          <button type="button" class="acc-head">ابعاد و ساختار <span>＋</span></button>
          <div class="acc-body">
            <div class="spec-columns">
              <div class="spec-block"><h4>ابعاد</h4><dl>
                <div class="spec-row"><dt>طول</dt><dd>${fa(4572)} میلی‌متر</dd></div>
                <div class="spec-row"><dt>عرض</dt><dd>${fa(1900)} میلی‌متر</dd></div>
                <div class="spec-row"><dt>ارتفاع</dt><dd>${fa(1322)} میلی‌متر</dd></div>
                <div class="spec-row"><dt>فاصلهٔ محورها</dt><dd>${fa(2457)} میلی‌متر</dd></div>
              </dl></div>
              <div class="spec-block"><h4>مشخصات کلیدی</h4><dl>
                <div class="spec-row"><dt>موتور</dt><dd>۴٫۰ لیتر تخت ۶ سیلندر</dd></div>
                <div class="spec-row"><dt>گیربکس</dt><dd>۷ سرعتهٔ PDK</dd></div>
                <div class="spec-row"><dt>سرنشین</dt><dd>${fa(2)} نفر</dd></div>
                <div class="spec-row"><dt>دیفرانسیل</dt><dd>دیفرانسیل عقب</dd></div>
              </dl></div>
            </div>
          </div>
        </div>
        <div class="acc">
          <button type="button" class="acc-head">تجهیزات پیست <span>＋</span></button>
          <div class="acc-body">
            <div class="feature-chips">
              ${['بال عقب فعال DRS', 'تعلیق تطبیقی', 'ترمز سرامیکی PCCB', 'لاستیک میشلن پایلوت اسپرت', 'رول‌کیج', 'صندلی مسابقه', 'دوربین پیست', 'حالت ترک'].map((item) => `<span class="feature-chip">${item}</span>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <aside class="db-buy">
        <div class="price-block">
          <p class="price-label">قیمت مرجع · غیرقطعی</p>
          <div class="price-value"><b>${fa(car.price)}</b><small>دلار</small></div>
          <span class="stock-line"><span class="stock-dot"></span> موجود · آمادهٔ بازدید</span>
        </div>
        <div class="cta-row">
          <button type="button" class="btn-buy" data-add="gt3rs">افزودن به سبد خرید ＋</button>
          <button type="button" class="btn-consult" data-toast="درخواست مشاوره ثبت شد.">مشاوره</button>
        </div>
        <div class="qs-grid">
          <div class="qs"><b>${fa(car.hp)} اسب</b><span>قدرت</span></div>
          <div class="qs"><b>${fa(car.accel)} ثانیه</b><span>۰ تا ۱۰۰</span></div>
          <div class="qs"><b>${fa(car.top)} km/h</b><span>حداکثر سرعت</span></div>
          <div class="qs"><b>${fa(car.seats)} نفر</b><span>سرنشین</span></div>
        </div>
        <div class="trust-row">
          <div><i>✓</i><b>بازرسی</b></div>
          <div><i>◷</i><b>تحویل</b></div>
          <div><i>◇</i><b>گارانتی</b></div>
        </div>
      </aside>
    </div>
  `;

  const thumbs = document.getElementById('dbThumbs');
  const hero = document.getElementById('dbHeroImg');
  thumbs.addEventListener('click', (event) => {
    const thumb = event.target.closest('.db-thumb');
    if (!thumb) return;
    hero.src = GT3_GALLERY[Number(thumb.dataset.index)];
    thumbs.querySelectorAll('.db-thumb').forEach((other) => other.classList.toggle('is-active', other === thumb));
  });

  document.querySelectorAll('#detailB .acc-head').forEach((head) => {
    head.addEventListener('click', () => head.closest('.acc').classList.toggle('is-open'));
  });
}

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

let cart = [
  { id: 'm5', qty: 1 },
  { id: 'x5m', qty: 1 }
];

function renderCart() {
  const items = document.getElementById('cartItems');
  const empty = document.getElementById('cartEmpty');
  const count = cart.reduce((sum, item) => sum + item.qty, 0);

  document.getElementById('cartCount').textContent = count ? `${fa(count)} خودرو` : 'خالی';
  document.getElementById('cartReopenCount').textContent = fa(count);
  empty.style.display = cart.length ? 'none' : 'block';

  items.innerHTML = cart.map(({ id, qty }) => {
    const car = byId(id);
    const unit = car.price ?? 0;
    return `
      <div class="cart-item" data-cart-id="${id}">
        <img src="${car.image}" alt="${car.brand} ${car.model}" />
        <div>
          <div class="cart-item-top">
            <div><h5>${car.brand} ${car.model}</h5><p>${fa(car.year)} · ${car.trim} · قیمت مرجع</p></div>
            <button type="button" class="cart-remove" data-remove="${id}" aria-label="حذف">×</button>
          </div>
          <div class="cart-item-foot">
            <div class="qty">
              <button type="button" data-qty="${id}" data-delta="-1" aria-label="کاهش">−</button>
              <span>${fa(qty)}</span>
              <button type="button" data-qty="${id}" data-delta="1" aria-label="افزایش">＋</button>
            </div>
            <span class="cart-item-price">${unit ? price(unit * qty) : 'استعلام'}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  const subtotal = cart.reduce((sum, { id, qty }) => sum + (byId(id).price ?? 0) * qty, 0);
  document.getElementById('cartSubtotal').textContent = subtotal ? price(subtotal) : '—';
  document.getElementById('cartTotal').textContent = subtotal ? price(subtotal) : '—';
}

function addToCart(id) {
  const existing = cart.find((item) => item.id === id);
  if (existing) existing.qty += 1;
  else cart.push({ id, qty: 1 });
  renderCart();
  toast('خودرو به سبد خرید اضافه شد');
}

document.getElementById('cartItems').addEventListener('click', (event) => {
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    cart = cart.filter((item) => item.id !== remove.dataset.remove);
    renderCart();
    toast('خودرو از سبد حذف شد');
    return;
  }
  const qtyButton = event.target.closest('[data-qty]');
  if (qtyButton) {
    const item = cart.find((entry) => entry.id === qtyButton.dataset.qty);
    if (!item) return;
    item.qty = Math.max(1, item.qty + Number(qtyButton.dataset.delta));
    renderCart();
  }
});

document.getElementById('cartCheckout').addEventListener('click', () => {
  if (!cart.length) return toast('سبد خالی است');
  toast('درخواست خرید ثبت شد (نمونهٔ نمایشی)');
});
document.getElementById('cartClose').addEventListener('click', () => {
  document.querySelector('.cart-scene').classList.add('is-closed');
});
document.getElementById('cartReopen').addEventListener('click', () => {
  document.querySelector('.cart-scene').classList.remove('is-closed');
});

/* ------------------------------------------------------------------ */
/* Global interactions                                                 */
/* ------------------------------------------------------------------ */

document.addEventListener('click', (event) => {
  const fav = event.target.closest('[data-fav]');
  if (fav) {
    fav.classList.toggle('is-on');
    fav.textContent = fav.classList.contains('is-on') ? '★' : '♡';
    toast(fav.classList.contains('is-on') ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد');
  }

  const compare = event.target.closest('[data-compare]');
  if (compare) {
    compare.classList.toggle('is-on');
    toast(compare.classList.contains('is-on') ? 'به مقایسه اضافه شد' : 'از مقایسه حذف شد');
  }

  const add = event.target.closest('[data-add]');
  if (add) {
    addToCart(add.dataset.add);
    add.classList.add('is-added');
    add.textContent = 'به سبد اضافه شد ✓';
    window.setTimeout(() => {
      add.classList.remove('is-added');
      add.innerHTML = 'افزودن به سبد خرید <span aria-hidden="true">＋</span>';
    }, 1800);
  }

  const simple = event.target.closest('[data-toast]');
  if (simple) toast(simple.dataset.toast);

  const go = event.target.closest('[data-go]');
  if (go) {
    const target = document.getElementById(go.dataset.go);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.querySelectorAll('.lab-tabs button').forEach((button) => button.classList.toggle('is-active', button === go));
    go.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
});

/* Toast */
let toastTimer;
function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('is-on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('is-on'), 2200);
}

/* Scroll spy */
const sections = [...document.querySelectorAll('.lab-section')];
const tabButtons = [...document.querySelectorAll('.lab-tabs button')];
const spy = new IntersectionObserver((entries) => {
  const visible = entries
    .filter((entry) => entry.isIntersecting)
    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (!visible) return;
  const active = tabButtons.find((button) => button.dataset.go === visible.target.id);
  if (!active || active.classList.contains('is-active')) return;
  tabButtons.forEach((button) => button.classList.toggle('is-active', button === active));
  active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}, { rootMargin: '-30% 0px -55% 0px', threshold: [0.05, 0.25, 0.6] });
sections.forEach((section) => spy.observe(section));

/* Boot */
renderThemes();
renderCards();
renderDetailA();
renderDetailB();
renderCart();
