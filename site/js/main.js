/* OlivElephant · UI behaviour (nav, reveals, pickers, gallery) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MAIL = 'kontakt@olivelephant.com';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- hero: topographic background ---- */
  const topo = $('.topo');
  if (topo) {
    const W = 1600, H = 900;
    topo.setAttribute('viewBox', `0 0 ${W} ${H}`);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const hills = [{ x: 1180, y: 380, n: 15, ph: rnd() * 6 }, { x: 120, y: 860, n: 11, ph: rnd() * 6 }, { x: 760, y: -60, n: 7, ph: rnd() * 6 }];
    let out = '<g class="topo-g">';
    hills.forEach(h => {
      for (let i = 1; i <= h.n; i++) {
        const R = 26 + i * 44;
        let d = '';
        for (let k = 0; k <= 96; k++) {
          const a = k / 96 * Math.PI * 2;
          const w = 1 + .16 * Math.sin(a * 3 + h.ph + i * .35) + .09 * Math.sin(a * 5 - h.ph * 1.7 + i * .2) + .05 * Math.sin(a * 9 + i);
          d += (k ? 'L' : 'M') + (h.x + Math.cos(a) * R * w * 1.25).toFixed(1) + ' ' + (h.y + Math.sin(a) * R * w * .82).toFixed(1);
        }
        out += `<path class="${i % 5 === 0 ? 'major' : ''}" d="${d}Z"/>`;
        if (i % 5 === 0) out += `<text x="${(h.x + R * 1.27).toFixed(0)}" y="${h.y}">${(180 + i * 10)} m</text>`;
      }
    });
    topo.innerHTML = out + '</g>';
  }

  /* ---- hero: bezel ticks ---- */
  const ticks = $('.bezel .ticks');
  if (ticks) {
    let t = '';
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2, long = i % 6 === 0;
      const r0 = long ? 222 : 228, r1 = 238;
      t += `<path d="M${(250 + Math.cos(a) * r0).toFixed(1)} ${(250 + Math.sin(a) * r0).toFixed(1)}L${(250 + Math.cos(a) * r1).toFixed(1)} ${(250 + Math.sin(a) * r1).toFixed(1)}"/>`;
      if (i % 18 === 0) t += `<text x="${(250 + Math.cos(a) * 208).toFixed(1)}" y="${(254 + Math.sin(a) * 208).toFixed(1)}" text-anchor="middle">${i / 18 * 25}</text>`;
    }
    ticks.innerHTML = t;
  }

  /* ---- hero: mouse parallax on collage layers (one rAF loop, eased) ---- */
  const hero = $('.hero');
  const layers = $$('.hero [data-depth]').map(n => ({ n, d: +n.dataset.depth || 10, x: 0, y: 0 }));
  if (hero && layers.length && !reduce && matchMedia('(pointer:fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      layers.forEach(l => { l.n.style.translate = `${(cx * l.d).toFixed(2)}px ${(cy * l.d).toFixed(2)}px`; });
      raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > .0005) ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width * 2 - 1;
      ty = (e.clientY - r.top) / r.height * 2 - 1;
      kick();
    });
    hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
  }

  /* ---- header ---- */
  const top = $('.top');
  if (top) {
    const onScroll = () => top.classList.toggle('scrolled', scrollY > 10);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  const menuBtn = $('.menu-btn'), nav = $('#nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') !== 'true';
      menuBtn.setAttribute('aria-expanded', open);
      nav.classList.toggle('open', open);
    });
    $$('#nav a').forEach(a => a.addEventListener('click', () => {
      menuBtn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open');
    }));
  }

  /* active nav link: the current page, plus in-page anchors on the home page */
  const pg = document.body.dataset.page;
  if (pg) $$('#nav a[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === pg));
  const links = $$('#nav a[href^="#"]');
  const secIO = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(l => { const s = $(l.getAttribute('href')); if (s) secIO.observe(s); });

  /* ---- reveal + animated icons start when in view ---- */
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
  $$('.aico').forEach(el => { if (!el.closest('.reveal')) io.observe(el); });

  /* ---- "who" tabs on range ---- */
  const tabs = $$('.who [role=tab]');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(o => {
      const on = o === t;
      o.setAttribute('aria-selected', on);
      $('#' + o.getAttribute('aria-controls')).hidden = !on;
    });
    dispatchEvent(new Event('layoutchange'));
  }));

  /* ---- vehicles ---- */
  const VEH = {
    quad:   { n: 'Quad', i: '01', img: 'media/quad4.webp', alt: 'Quad na livadi', t: 'Okretan i lagan. Za one koji žele osjetiti svaki zavoj i svaku kvrgu šumskog puta.' },
    buggy:  { n: 'Buggy', i: '02', img: 'media/quad1.webp', alt: 'Buggy na livadi', t: 'Krov iznad glave i mjesto za suvozača. Dobar izbor za prvu vožnju po šumskom putu.' },
    gclass: { n: 'G-Class', i: '03', img: null, alt: '', t: 'Terenac s karakterom, za udobnu vožnju kroz krajolik. Fotografiju vozila dodajemo uskoro.' }
  };
  const MODE = {
    'Vođena': 'Vodič vozi ispred i bira rutu prema tvom iskustvu.',
    'Samostalna': 'Vozilo i ruta se dogovaraju s centrom, a voziš svojim tempom.'
  };
  const mailto = (subject, body) => `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.OE = { MAIL, mailto };
  let veh = ($('[data-veh][aria-selected="true"]') || { dataset: { veh: 'buggy' } }).dataset.veh, mode = 'Vođena';
  const img = $('[data-veh-img]'), art = $('.gclass-art'), cta = $('[data-tour-cta]');
  const setText = (sel, v) => { const n = $(sel); if (n) n.textContent = v; };
  function renderVeh() {
    const v = VEH[veh];
    setText('[data-veh-name]', v.n);
    setText('[data-veh-text]', v.t);
    setText('[data-veh-badge]', `${v.i} / ${v.n}`);
    if (img) {
      if (v.img) {
        art && art.setAttribute('hidden', ''); img.hidden = false;
        if (!img.src.endsWith(v.img)) { img.src = v.img; img.alt = v.alt; img.classList.remove('swap'); void img.offsetWidth; img.classList.add('swap'); }
      } else { img.hidden = true; art && art.removeAttribute('hidden'); }
    }
    setText('[data-mode-text]', MODE[mode]);
    if (cta) cta.href = mailto(`Upit za 4×4 turu: ${v.n}`, `Zdravo,\n\nzanima me 4×4 tura.\nVozilo: ${v.n}\nTura: ${mode}\nŽeljeni datum: \nBroj osoba: \n\nHvala!`);
  }
  $$('[data-veh]').forEach(b => b.addEventListener('click', () => {
    if (veh === b.dataset.veh) return;
    veh = b.dataset.veh;
    $$('[data-veh]').forEach(o => o.setAttribute('aria-selected', o.dataset.veh === veh));
    renderVeh();
    document.dispatchEvent(new CustomEvent('vehicle:change', { detail: veh }));
  }));
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode;
    $$('[data-mode]').forEach(o => o.setAttribute('aria-checked', o.dataset.mode === mode));
    renderVeh();
  }));
  if ($('[data-veh]')) renderVeh();

  /* ---- "ask about" chips → mailto ---- */
  $$('[data-ask]').forEach(a => {
    const topic = a.dataset.ask;
    a.href = mailto(`Upit: ${topic}`, `Zdravo,\n\nzanima me: ${topic}.\nŽeljeni datum: \nBroj osoba: \n\nHvala!`);
  });

  /* ---- today in hours ---- */
  const dayIdx = (new Date().getDay() + 6) % 7; // Mon=0
  const days = $$('.hours .day');
  if (days[dayIdx]) days[dayIdx].classList.add('today');

  /* Begin the motion on approach so the shutters are already moving when the frame pins. */
  const windowMotion = matchMedia('(prefers-reduced-motion: no-preference)');
  $$('[data-winscene]').forEach(scene => {
    const frame = $('.win-sticky', scene);
    let raf = 0;
    function draw() {
      raf = 0;
      const stickyTop = parseFloat(getComputedStyle(frame).top);
      const frameHeight = frame.offsetHeight;
      const startTop = stickyTop + 32;
      const travel = Math.max(1, scene.offsetHeight - frameHeight + startTop - stickyTop);
      const progress = Math.max(0, Math.min(1, (startTop - scene.getBoundingClientRect().top) / travel));
      const open = Math.min(1, progress / .82);
      scene.style.setProperty('--open', open * (2 - open));
      scene.style.setProperty('--reveal', Math.max(0, Math.min(1, (progress - .5) / .45)));
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function syncMotion() {
      scene.classList.toggle('is-interactive', windowMotion.matches);
      if (windowMotion.matches) {
        addEventListener('scroll', schedule, { passive: true });
        addEventListener('resize', schedule);
        schedule();
      } else {
        removeEventListener('scroll', schedule);
        removeEventListener('resize', schedule);
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }
    syncMotion();
    windowMotion.addEventListener('change', syncMotion);
  });

  /* ---- gallery strips: drag to scroll + shared lightbox ---- */
  const lb = $('#lightbox');
  let lbItems = [], idx = 0;
  const show = i => {
    idx = (i + lbItems.length) % lbItems.length;
    const im = $('img', lb), it = lbItems[idx];
    im.src = it.dataset.full;
    im.alt = ($('img', it) || {}).alt || '';
  };
  $$('[data-strip]').forEach(strip => {
    const items = $$('.strip-item', strip);
    let down = false, sx = 0, sl = 0, moved = 0;
    strip.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = 0; sx = e.clientX; sl = strip.scrollLeft;
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx));
      if (moved > 4) strip.classList.add('drag');
      strip.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => { down = false; setTimeout(() => strip.classList.remove('drag'), 0); });
    /* custom controls instead of the native scrollbar */
    const ui = document.createElement('div');
    ui.className = 'strip-ui';
    ui.innerHTML = `<button class="strip-btn prev" type="button" aria-label="Prethodna slika"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg></button>
      <div class="strip-track"><span class="strip-thumb"></span></div>
      <span class="strip-count"><b>01</b> / ${String(items.length).padStart(2, '0')}</span>
      <button class="strip-btn next" type="button" aria-label="Sljedeća slika"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`;
    strip.after(ui);
    const track = $('.strip-track', ui), thumb = $('.strip-thumb', ui), cnt = $('b', ui);
    const prev = $('.prev', ui), next = $('.next', ui);
    const stepW = () => (items[1] ? items[1].offsetLeft - items[0].offsetLeft : strip.clientWidth);
    const cur = () => { let k = 0; items.forEach((it, j) => { if (it.offsetLeft - items[0].offsetLeft <= strip.scrollLeft + 10) k = j; }); return k; };
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      const vis = strip.clientWidth / strip.scrollWidth;
      const f = max > 0 ? strip.scrollLeft / max : 0;
      thumb.style.width = (vis * 100).toFixed(2) + '%';
      thumb.style.left = (f * (1 - vis) * 100).toFixed(2) + '%';
      const k = max > 0 && strip.scrollLeft >= max - 4 ? items.length - 1 : cur();
      cnt.textContent = String(k + 1).padStart(2, '0');
      prev.disabled = strip.scrollLeft <= 2; next.disabled = strip.scrollLeft >= max - 2;
      ui.hidden = max <= 2;
    };
    prev.addEventListener('click', () => strip.scrollBy({ left: -stepW(), behavior: 'smooth' }));
    next.addEventListener('click', () => strip.scrollBy({ left: stepW(), behavior: 'smooth' }));
    let tDown = false;
    const seek = e => {
      const r = track.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      strip.scrollLeft = f * (strip.scrollWidth - strip.clientWidth);
    };
    track.addEventListener('pointerdown', e => { tDown = true; track.setPointerCapture(e.pointerId); strip.classList.add('drag'); seek(e); });
    track.addEventListener('pointermove', e => { if (tDown) seek(e); });
    track.addEventListener('pointerup', () => { tDown = false; strip.classList.remove('drag'); });
    strip.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    strip.querySelectorAll('img').forEach(im => im.addEventListener('load', sync));
    sync();
    items.forEach((b, i) => b.addEventListener('click', e => {
      if (moved > 6) { e.preventDefault(); return; }
      if (!lb) return;
      lbItems = items; show(i); lb.showModal();
    }));
  });
  /* any [data-full] outside a strip (grids, galleries) also opens the lightbox */
  $$('[data-gallery]').forEach(g => {
    const items = $$('[data-full]', g);
    items.forEach((b, i) => b.addEventListener('click', () => { if (!lb) return; lbItems = items.filter(x => !x.closest('[hidden]')); show(lbItems.indexOf(b)); lb.showModal(); }));
  });
  if (lb) {
    $('.lb-close', lb).addEventListener('click', () => lb.close());
    $('.lb-prev', lb).addEventListener('click', () => show(idx - 1));
    $('.lb-next', lb).addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }
})();
