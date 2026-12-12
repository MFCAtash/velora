/* VELORA Feature Gallery — standalone interactions (design lab only). */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const toFa = (value) => String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

  /* ---------------- toast ---------------- */
  const toast = $('#toast');
  let toastTimer;
  function pop(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2200);
  }

  /* ---------------- top tabs ---------------- */
  $$('.ft-tabs button').forEach((button) => {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.go);
      if (!target) return;
      $$('.ft-tabs button').forEach((b) => b.classList.toggle('is-active', b === button));
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------------- listing gallery ---------------- */
  const listingHero = $('#listingHero');
  $$('.ft-listing-thumbs img').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      if (!listingHero) return;
      listingHero.src = thumb.dataset.src || thumb.src;
      $$('.ft-listing-thumbs img').forEach((t) => t.classList.toggle('on', t === thumb));
    });
  });

  /* ---------------- 360 viewer ---------------- */
  const viewer = $('#viewer360');
  if (viewer) {
    const img = $('#viewer360Img');
    const degLabel = $('#viewer360Deg');
    const dotsWrap = $('#viewer360Dots');
    let frames = [];
    try {
      frames = JSON.parse(viewer.dataset.frames || '[]');
    } catch {
      frames = [];
    }
    let index = 0;
    let dragging = false;
    let startX = 0;
    let startIndex = 0;

    const dots = frames.map((_, i) => {
      const dot = document.createElement('i');
      if (i === 0) dot.className = 'on';
      dot.addEventListener('click', () => {
        index = i;
        render();
      });
      dotsWrap?.appendChild(dot);
      return dot;
    });

    function render() {
      if (!frames.length) return;
      index = (index + frames.length) % frames.length;
      img.src = frames[index];
      const deg = Math.round((index * 360) / frames.length);
      if (degLabel) degLabel.textContent = `${toFa(deg)}°`;
      dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
    }

    viewer.addEventListener('pointerdown', (event) => {
      dragging = true;
      startX = event.clientX;
      startIndex = index;
      try {
        viewer.setPointerCapture?.(event.pointerId);
      } catch {
        /* synthetic pointers in tests have no capture target */
      }
    });
    viewer.addEventListener('pointermove', (event) => {
      if (!dragging || !frames.length) return;
      const step = Math.round((event.clientX - startX) / 26);
      const next = (startIndex - step) % frames.length;
      if (next !== index) {
        index = next;
        render();
      }
    });
    const stop = () => {
      dragging = false;
    };
    viewer.addEventListener('pointerup', stop);
    viewer.addEventListener('pointercancel', stop);
    viewer.addEventListener('pointerleave', stop);

    viewer.tabIndex = 0;
    viewer.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        index += event.key === 'ArrowLeft' ? 1 : -1;
        render();
      }
    });

    render();
  }

  /* ---------------- color studio ---------------- */
  const studioCar = $('#studioCar');
  const studioBadge = $('#studioBadge');
  const studioName = $('#studioName');
  if (studioCar) {
    $$('.ft-swatch').forEach((swatch) => {
      swatch.addEventListener('click', () => {
        $$('.ft-swatch').forEach((s) => s.classList.toggle('on', s === swatch));
        const filter = swatch.dataset.filter || 'none';
        studioCar.style.filter = filter === 'none' ? '' : filter;
        if (studioBadge) studioBadge.textContent = `${swatch.dataset.name} · ${swatch.dataset.code}`;
        if (studioName) {
          studioName.innerHTML = `${swatch.dataset.name}<small>${swatch.dataset.code} · پیش‌نمایش</small>`;
        }
      });
    });

    $$('.ft-wheel').forEach((wheel) => {
      wheel.addEventListener('click', () => {
        $$('.ft-wheel').forEach((w) => w.classList.toggle('on', w === wheel));
        pop(`رینگ ${wheel.dataset.wheel === 'gold' ? 'طلایی' : wheel.dataset.wheel === 'black' ? 'مشکی' : 'نقره‌ای'} انتخاب شد`);
      });
    });
  }

  /* ---------------- notification center ---------------- */
  const bell = $('#ftBell');
  const panel = $('#ftNotifPanel');
  bell?.addEventListener('click', () => {
    if (!panel) return;
    panel.hidden = !panel.hidden;
  });
  $('#ftReadAll')?.addEventListener('click', () => {
    $$('.ft-notif-item.unread').forEach((item) => item.classList.remove('unread'));
    const dot = $('#ftBell .dot');
    if (dot) dot.style.display = 'none';
    pop('همهٔ اعلان‌ها خوانده شد');
  });

  /* ---------------- share buttons ---------------- */
  $$('[data-toast]').forEach((button) => {
    button.addEventListener('click', () => pop(button.dataset.toast || 'انجام شد'));
  });
})();
