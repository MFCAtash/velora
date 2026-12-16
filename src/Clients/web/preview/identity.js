/* VELORA — Visual Identity Lab. Prototype only; no production imports. */

/* ------------------------------------------------------------------ marks  */

let markSeq = 0;

const marks = {
  aurelia(mono) {
    const id = `mk${markSeq++}`;
    const stroke = mono ? 'currentColor' : `url(#${id}-g)`;
    const beam = mono ? 'currentColor' : `url(#${id}-b)`;
    const defs = mono
      ? ''
      : `<defs>
          <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#F6E7BB"/><stop offset="0.55" stop-color="#D3AD5F"/><stop offset="1" stop-color="#8E6B22"/>
          </linearGradient>
          <linearGradient id="${id}-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#6FC3FF" stop-opacity="0"/><stop offset="0.5" stop-color="#CFEBFF" stop-opacity="1"/><stop offset="1" stop-color="#6FC3FF" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="${id}-h" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#F2DEA7" stop-opacity="0.55"/><stop offset="0.7" stop-color="#D3AD5F" stop-opacity="0.12"/><stop offset="1" stop-color="#D3AD5F" stop-opacity="0"/>
          </radialGradient>
        </defs>`;
    return `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${defs}
      <circle class="velo-halo-glow" cx="60" cy="62" r="42" fill="${mono ? 'none' : `url(#${id}-h)`}"/>
      <path class="velo-halo" d="M26 30 L60 92 L94 30" stroke="${stroke}" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${mono ? '' : `<path class="velo-beam" d="M41 30 L60 66" stroke="${beam}" stroke-width="4.5" stroke-linecap="round"/>`}
    </svg>`;
  },

  wing(mono) {
    const id = `mk${markSeq++}`;
    const stroke = mono ? 'currentColor' : `url(#${id}-g)`;
    const defs = mono
      ? ''
      : `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#F6E7BB"/><stop offset="0.55" stop-color="#D3AD5F"/><stop offset="1" stop-color="#8E6B22"/>
          </linearGradient></defs>`;
    const trails = mono
      ? ''
      : `<path class="velo-trail" d="M16 46 H34" stroke="#9BD6FF" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
         <path class="velo-trail" d="M86 46 H104" stroke="#9BD6FF" stroke-width="3" stroke-linecap="round" opacity="0.5"/>`;
    return `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${defs}
      ${trails}
      <path class="velo-wing" d="M22 32 C 36 66, 50 84, 60 90" stroke="${stroke}" stroke-width="9" stroke-linecap="round"/>
      <path class="velo-wing w2" d="M98 32 C 84 66, 70 84, 60 90" stroke="${stroke}" stroke-width="9" stroke-linecap="round"/>
    </svg>`;
  },

  prism(mono) {
    const id = `mk${markSeq++}`;
    const ring = mono ? 'currentColor' : `url(#${id}-r)`;
    const core = mono ? 'currentColor' : `url(#${id}-g)`;
    const defs = mono
      ? ''
      : `<defs>
          <linearGradient id="${id}-r" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#6FC3FF"/><stop offset="0.33" stop-color="#C9A0FF"/><stop offset="0.66" stop-color="#6FD9BC"/><stop offset="1" stop-color="#F1DEA8"/>
          </linearGradient>
          <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#F6E7BB"/><stop offset="1" stop-color="#D3AD5F"/>
          </linearGradient>
        </defs>`;
    return `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${defs}
      <g class="velo-prism-ring">
        <polygon points="60,10 103,35 103,85 60,110 17,85 17,35" stroke="${ring}" stroke-width="3" stroke-linejoin="round"/>
      </g>
      <path class="velo-prism-mono" d="M42 44 L60 84 L78 44" stroke="${core}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  },

  ribbon(mono) {
    const id = `mk${markSeq++}`;
    const stroke = mono ? 'currentColor' : `url(#${id}-g)`;
    const defs = mono
      ? ''
      : `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#F6E7BB"/><stop offset="0.55" stop-color="#D3AD5F"/><stop offset="1" stop-color="#8E6B22"/>
          </linearGradient></defs>`;
    return `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${defs}
      <path class="velo-ribbon" d="M28 26 C 44 62, 46 62, 60 92 C 74 62, 76 62, 92 26" stroke="${stroke}" stroke-width="8" stroke-linecap="round"/>
      <circle class="velo-node" cx="60" cy="92" r="7" fill="${mono ? 'currentColor' : '#F2DEA7'}"/>
    </svg>`;
  }
};

for (const host of document.querySelectorAll('[data-mark]')) {
  const kind = host.getAttribute('data-mark');
  const mono = host.getAttribute('data-mono') === 'true';
  if (marks[kind]) host.innerHTML = marks[kind](mono);
}

/* --------------------------------------------------------------- controls  */

const root = document.documentElement;

document.getElementById('glowRange')?.addEventListener('input', (event) => {
  root.style.setProperty('--glow-strength', event.target.value);
});

document.getElementById('reflectRange')?.addEventListener('input', (event) => {
  root.style.setProperty('--reflect-strength', event.target.value);
});

const groundButtons = document.querySelectorAll('[data-ground]');
groundButtons.forEach((button) => {
  button.addEventListener('click', () => {
    groundButtons.forEach((other) => other.classList.toggle('is-active', other === button));
    const light = button.getAttribute('data-ground') === 'light';
    document.querySelectorAll('.logo-stage').forEach((stage) => stage.classList.toggle('is-light', light));
  });
});

/* ------------------------------------------------------------- spotlight   */

for (const host of document.querySelectorAll('[data-spotlight]')) {
  host.addEventListener('pointermove', (event) => {
    const rect = host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    host.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    host.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
  });
  host.addEventListener('pointerleave', () => {
    host.style.setProperty('--spot-x', '50%');
    host.style.setProperty('--spot-y', '0%');
  });
}

/* -------------------------------------------------------------- nav/tabs   */

const tabButtons = [...document.querySelectorAll('[data-go]')];

function goTo(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

tabButtons.forEach((button) => {
  button.addEventListener('click', () => {
    tabButtons.forEach((other) => other.classList.toggle('is-active', other === button));
    goTo(button.getAttribute('data-go'));
  });
});

const sections = tabButtons
  .map((button) => document.getElementById(button.getAttribute('data-go')))
  .filter(Boolean);

if ('IntersectionObserver' in window && sections.length > 0) {
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      tabButtons.forEach((button) =>
        button.classList.toggle('is-active', button.getAttribute('data-go') === visible.target.id)
      );
    },
    { rootMargin: '-84px 0px -60% 0px', threshold: [0.15, 0.4, 0.7] }
  );
  sections.forEach((section) => observer.observe(section));
}
