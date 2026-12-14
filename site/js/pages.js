/* OlivElephant · inner-page widgets (lane progress, booking builders, tabbed gallery, day/night) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MAIL = 'kontakt@olivelephant.com';
  const mailto = (subject, body) => `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const fmt = v => { if (!v) return ''; const [y, m, d] = v.split('-'); return `${+d}. ${+m}. ${y}.`; };

  /* ---- visit lane: fill grows as the section scrolls through ---- */
  $$('[data-lane]').forEach(lane => {
    const items = $$('li', lane);
    let raf = 0;
    const upd = () => {
      raf = 0;
      const r = lane.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * .8 - r.top) / (r.height + innerHeight * .3)));
      lane.style.setProperty('--lp', p.toFixed(3));
      items.forEach((li, i) => li.classList.toggle('on', p >= (i + .35) / items.length));
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    upd();
  });

  /* ---- div-based radios (vođena / samostalna) answer to Enter and Space ---- */
  $$('div[role="radio"][tabindex]').forEach(d => d.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.click(); }
  }));

  /* ---- people stepper ---- */
  $$('[data-stepper]').forEach(st => {
    const out = $('output', st), min = +st.dataset.min || 1, max = +st.dataset.max || 12;
    $$('button', st).forEach(b => b.addEventListener('click', () => {
      out.value = Math.max(min, Math.min(max, (+out.value || min) + (+b.dataset.d)));
      st.dispatchEvent(new Event('change', { bubbles: true }));
    }));
  });

  /* ---- tour booking (ture.html): vehicle + mode come from the shared [data-veh] / [data-mode] pickers ---- */
  const tour = $('[data-tour-builder]');
  if (tour) {
    const NAMES = { quad: 'Quad', buggy: 'Buggy', gclass: 'G-Class' };
    const sum = $('[data-sum]', tour), go = $('[data-send]', tour);
    const read = () => {
      const v = ($('[data-veh][aria-selected="true"]') || {}).dataset?.veh || 'buggy';
      const m = ($('[data-mode][aria-checked="true"]') || {}).dataset?.mode || 'Vođena';
      const d = $('[name=date]', tour).value, n = $('output', tour).value, msg = $('[name=msg]', tour).value.trim();
      return { v: NAMES[v], m, d, n, msg };
    };
    const render = () => {
      const o = read();
      sum.innerHTML = `Vozilo: <b>${o.v}</b> · Tura: <b>${o.m}</b><br>Datum: <b>${o.d ? fmt(o.d) : 'po dogovoru'}</b> · Osoba: <b>${o.n}</b>`;
      go.href = mailto(`Upit za 4×4 turu: ${o.v}`, `Zdravo,\n\nzanima me 4×4 tura.\nVozilo: ${o.v}\nTura: ${o.m}\nŽeljeni datum: ${o.d ? fmt(o.d) : 'po dogovoru'}\nBroj osoba: ${o.n}\n${o.msg ? '\n' + o.msg + '\n' : ''}\nHvala!`);
    };
    const dt = $('[name=date]', tour); if (dt) dt.min = new Date().toISOString().slice(0, 10);
    tour.addEventListener('input', render); tour.addEventListener('change', render);
    document.addEventListener('click', e => { if (e.target.closest('[data-veh],[data-mode]')) setTimeout(render, 0); });
    render();
  }

  /* ---- stay booking (prenoćište.html) ---- */
  const stay = $('[data-stay-builder]');
  if (stay) {
    const a = $('[name=arrive]', stay), d = $('[name=leave]', stay), sum = $('[data-sum]', stay), go = $('[data-send]', stay);
    const today = new Date().toISOString().slice(0, 10);
    a.min = today; d.min = today;
    const nights = () => (a.value && d.value) ? Math.round((new Date(d.value) - new Date(a.value)) / 864e5) : 0;
    const render = () => {
      if (a.value) d.min = a.value;
      if (a.value && d.value && d.value <= a.value) d.value = '';
      const n = nights(), g = $('output', stay).value, msg = $('[name=msg]', stay).value.trim();
      sum.innerHTML = `Dolazak: <b>${a.value ? fmt(a.value) : '?'}</b> · Odlazak: <b>${d.value ? fmt(d.value) : '?'}</b><br>${n ? `Noćenja: <b>${n}</b> · ` : ''}Gostiju: <b>${g}</b>`;
      go.href = mailto('Upit za smještaj', `Zdravo,\n\nzanima me smještaj u apartmanu.\nDolazak: ${a.value ? fmt(a.value) : ''}\nOdlazak: ${d.value ? fmt(d.value) : ''}\n${n ? 'Broj noćenja: ' + n + '\n' : ''}Broj gostiju: ${g}\n${msg ? '\n' + msg + '\n' : ''}\nHvala!`);
    };
    stay.addEventListener('input', render); stay.addEventListener('change', render);
    render();
  }

  /* ---- tabbed photo grid ---- */
  $$('[data-gtabs]').forEach(tabs => {
    const grid = $('#' + tabs.dataset.gtabs);
    const btns = $$('button', tabs);
    const show = cat => {
      btns.forEach(b => b.setAttribute('aria-selected', b.dataset.cat === cat));
      $$('[data-cat]', grid).forEach(it => {
        const on = cat === 'all' || it.dataset.cat === cat;
        it.hidden = !on;
        if (on) { it.style.animation = 'none'; void it.offsetWidth; it.style.animation = ''; }
      });
      dispatchEvent(new Event('layoutchange'));
    };
    btns.forEach(b => {
      if (b.dataset.cat !== 'all') { const s = b.querySelector('span'); if (s) s.textContent = $$(`[data-cat="${b.dataset.cat}"]`, grid).length; }
      b.addEventListener('click', () => show(b.dataset.cat));
    });
    show(btns[0].dataset.cat);
  });

  /* ---- day / night comparison ---- */
  $$('[data-daynight]').forEach(box => {
    const range = $('input', box);
    const set = v => box.style.setProperty('--dn', v + '%');
    range.addEventListener('input', () => set(range.value));
    set(range.value);
    /* a gentle hint sweep the first time it scrolls into view */
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io.disconnect();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const t0 = performance.now();
      const anim = now => {
        const k = Math.min(1, (now - t0) / 1600);
        const v = 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k);
        set(v.toFixed(1)); range.value = v;
        if (k < 1) requestAnimationFrame(anim);
      };
      requestAnimationFrame(anim);
    }, { threshold: .6 });
    io.observe(box);
  });
})();

/* static end target (kontakt page): stamp the hit when it scrolls into view */
(() => {
  const els = document.querySelectorAll('[data-static-hit]');
  if (!els.length) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('hit'); io.unobserve(e.target); }
  }), { threshold: .5 });
  els.forEach(el => io.observe(el));
})();
