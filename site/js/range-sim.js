/* OlivElephant · interactive shooting range simulation */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const sim = $('#sim');
  if (!sim) return;
  const stage = $('.sim-stage', sim);
  const scene = $('#scene');
  const fx = $('#fx');
  const fp = $('#fp');
  const xh = $('.xhair', stage);
  const breathBar = $('.breath i', xh);
  const lens = $('.lens', stage);
  const lensSvg = $('svg', lens);
  const magEl = $('.mag', sim);
  const startOv = $('[data-start]', sim), endOv = $('[data-end]', sim);
  const ui = {
    score: $('[data-score]', sim), time: $('[data-time]', sim), acc: $('[data-acc]', sim), best: $('[data-best]', sim),
    scopeBtn: $('[data-scope]', sim), soundBtn: $('[data-sound]', sim)
  };
  const ROUNDS = 10;

  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  /* ================= AUDIO ================= */
  let ac = null, master = null, noise = null, soundOn = true;
  function audioInit() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = soundOn ? .8 : 0; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ac = null; }
  }
  function nz(type, f, g0, dur, delay = 0, fEnd) {
    if (!ac) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = noise;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
    if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(fl).connect(g).connect(master); s.start(t); s.stop(t + dur + .05);
  }
  function tone(f, g0, dur, delay = 0, type = 'sine', fEnd) {
    if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
  }
  const SFX = {
    shot() { nz('highpass', 2500, .7, .05); nz('lowpass', 4200, .95, .32, 0, 380); tone(150, .9, .18, 0, 'sine', 42); nz('lowpass', 900, .14, .7, .07); nz('lowpass', 600, .07, .8, .22); },
    ping(f, delay) { tone(f, .32, .9, delay, 'sine'); tone(f * 2.76, .12, .5, delay, 'sine'); tone(f * 5.4, .05, .25, delay, 'triangle'); },
    thud(delay) { nz('bandpass', 320, .55, .09, delay); },
    gong(delay) { [[150, .32], [238, .2], [372, .12], [540, .06]].forEach(([f, g]) => tone(f, g, 2.6, delay)); },
    tonk(delay) { tone(210, .3, .35, delay, 'triangle', 170); nz('bandpass', 900, .2, .06, delay); },
    dust(delay) { nz('lowpass', 500, .18, .12, delay); },
    dry() { nz('highpass', 3000, .35, .025); },
    rack() { nz('highpass', 1800, .4, .04); nz('highpass', 2400, .45, .05, .16); tone(900, .08, .05, .16, 'square'); }
  };

  /* ================= TARGETS ================= */
  const targets = [];
  // plate rack (50 m)
  const plates = $('#rack .plates');
  for (let i = 0; i < 5; i++) {
    const x = 500 + i * 50, y = 290, r = 12.5;
    const g = el('g', {}, plates);
    el('path', { d: `M${x} ${y + r} V304`, stroke: '#191C15', 'stroke-width': 3 }, g);
    const c = el('circle', { cx: x, cy: y, r, fill: '#EA5B26', stroke: '#191C15', 'stroke-width': 2.5, class: 'plate' }, g);
    targets.push({ type: 'plate', dist: 50, hit(p) { return Math.hypot(p.x - x, p.y - y) <= r + 1; }, node: c, group: g, pts: () => 15, down: false });
  }
  // moving paper target (25 m)
  const mover = $('#mover');
  const mv = el('g', { class: 'mv' }, mover);
  el('rect', { x: -16, y: 378, width: 32, height: 12, rx: 3, fill: '#3A3F33', stroke: '#191C15', 'stroke-width': 2.5 }, mv);
  el('path', { d: 'M0 378 V372', stroke: '#191C15', 'stroke-width': 4 }, mv);
  const mvT = el('g', {}, mv);
  [[34, '#F3EEE3'], [25, '#F3EEE3'], [16, '#191C15'], [7, '#EA5B26']].forEach(([r, f], i) => el('circle', { cx: 0, cy: 338, r, fill: f, stroke: i === 2 ? '#F3EEE3' : '#191C15', 'stroke-width': i === 0 ? 3 : 2 }, mvT));
  el('circle', { cx: 0, cy: 338, r: 34, fill: 'none', stroke: '#191C15', 'stroke-width': 3 }, mvT);
  let mvX = 600;
  const moverT = { type: 'mover', dist: 25, group: mvT, hit(p) { return Math.hypot(p.x - mvX, p.y - 338) <= 35; },
    local(p) { return { x: p.x - mvX, y: p.y }; },
    pts(p) { const d = Math.hypot(p.x - mvX, p.y - 338); return d <= 7 ? 20 : d <= 16 ? 16 : d <= 25 ? 12 : 8; } };
  targets.push(moverT);
  // poppers (15 m)
  /* layout: narrow stages show x 200..1000, so side targets move inward */
  const LAYOUT = { wide: { pop: [250, 950], gong: 1062, bar: [70, 1082] }, narrow: { pop: [300, 860], gong: 950, bar: [212, 922] } };
  const poppers = $('#poppers');
  const popperTs = [0, 1].map(() => {
    const g = el('g', {}, poppers);
    el('rect', { x: -26, y: 438, width: 52, height: 8, rx: 2, fill: '#3A3F33', stroke: '#191C15', 'stroke-width': 2.5 }, g);
    const body = el('g', { class: 'popper' }, g);
    el('path', { d: 'M-7 386 L-20 438 H20 L7 386Z', fill: '#DAD5C6', stroke: '#191C15', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, body);
    el('circle', { cx: 0, cy: 370, r: 18, fill: '#DAD5C6', stroke: '#191C15', 'stroke-width': 2.5 }, body);
    el('circle', { cx: 0, cy: 370, r: 7, fill: 'none', stroke: '#EA5B26', 'stroke-width': 3 }, body);
    const t = { type: 'popper', dist: 15, node: body, group: body, wrap: g, x: 0, down: false,
      hit(p) { const x = this.x; return Math.hypot(p.x - x, p.y - 370) <= 19 || (p.y >= 386 && p.y <= 438 && Math.abs(p.x - x) <= 7 + (p.y - 386) / 52 * 13); },
      pts(p) { return Math.hypot(p.x - this.x, p.y - 370) <= 19 ? 15 : 10; },
      local(p) { return { x: p.x - this.x, y: p.y }; } };
    targets.push(t);
    return t;
  });
  // gong (15 m), drawn around x = 0
  const gongG = $('#gong'), gongFrame = $('#gong-frame');
  gongFrame.innerHTML = '';
  el('path', { d: 'M-50 458 V346 H50 V458' }, gongFrame);
  const gs = el('g', { class: 'gong-swing', style: 'transform-origin:0px 346px' }, gongG);
  el('path', { d: 'M-16 346 L-10 386 M16 346 L10 386', stroke: '#191C15', 'stroke-width': 2.5, 'stroke-dasharray': '4 3' }, gs);
  el('circle', { cx: 0, cy: 414, r: 30, fill: '#C9873E', stroke: '#191C15', 'stroke-width': 3 }, gs);
  el('circle', { cx: 0, cy: 414, r: 18, fill: 'none', stroke: '#8A5522', 'stroke-width': 2.5 }, gs);
  el('circle', { cx: 0, cy: 414, r: 6, fill: '#8A5522' }, gs);
  const gongT = { type: 'gong', dist: 15, group: gs, node: gs, x: 0, hit(p) { return Math.hypot(p.x - this.x, p.y - 414) <= 31; }, pts: () => 5 };
  targets.push(gongT);
  const barrelEls = [...scene.querySelectorAll('.barrel')];
  const barrelDims = [{ y: 445, w: 62, h: 89, ty: 452 }, { y: 468, w: 56, h: 80, ty: 474 }];
  const barrels = barrelDims.map(b => ({ type: 'barrel', dist: 10, x: 0, hit(p) { return p.x >= this.x && p.x <= this.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }, pts: () => 0 }));
  let layoutName = '';
  function applyLayout() {
    const name = stage.clientWidth / stage.clientHeight < 1.6 ? 'narrow' : 'wide';
    if (name === layoutName) return;
    layoutName = name;
    const L = LAYOUT[name];
    popperTs.forEach((t, i) => { t.x = L.pop[i]; t.wrap.setAttribute('transform', `translate(${t.x} 0)`); });
    gongT.x = L.gong;
    gongG.setAttribute('transform', `translate(${L.gong} 0)`);
    gongFrame.setAttribute('transform', `translate(${L.gong} 0)`);
    barrels.forEach((b, i) => { b.x = L.bar[i]; barrelEls[i].setAttribute('transform', `translate(${L.bar[i]} ${barrelDims[i].ty})`); });
  }
  applyLayout();
  addEventListener('resize', applyLayout);
  // big paper (10 m)
  const paper = $('#paper');
  paper.setAttribute('transform', 'translate(600 450)');
  const pt = el('g', { class: 'paper-t' }, paper);
  el('rect', { x: -84, y: -92, width: 168, height: 186, rx: 4, fill: '#E2D4B4', stroke: '#191C15', 'stroke-width': 3 }, pt);
  const RINGS = [[84, '#F3EEE3', 5], [70, '#F3EEE3', 6], [56, '#F3EEE3', 7], [42, '#191C15', 8], [28, '#191C15', 9], [14, '#EA5B26', 10]];
  RINGS.forEach(([r, f], i) => el('circle', { cx: 0, cy: 0, r, fill: f, stroke: i >= 3 && i < 5 ? '#F3EEE3' : '#191C15', 'stroke-width': i === 0 ? 3 : 2 }, pt));
  [[5, 77], [6, 63], [7, 49], [8, 35]].forEach(([n, r]) => {
    const t = el('text', { x: 0, y: -r + 4, 'text-anchor': 'middle', 'font-family': 'JetBrains Mono, monospace', 'font-size': 9, 'font-weight': 700, fill: n === 8 ? '#F3EEE3' : '#191C15' }, pt); t.textContent = n;
  });
  const paperT = { type: 'paper', dist: 10, group: pt, hit(p) { return p.x >= 516 && p.x <= 684 && p.y >= 358 && p.y <= 544; },
    local(p) { return { x: p.x - 600, y: p.y - 450 }; },
    pts(p) { const d = Math.hypot(p.x - 600, p.y - 450); for (let i = RINGS.length - 1; i >= 0; i--) if (d <= RINGS[i][0]) return RINGS[i][2]; return 0; } };
  const ORDER = [paperT, ...barrels, ...popperTs, gongT, moverT, ...targets.filter(t => t.type === 'plate')];

  /* ================= STATE ================= */
  let state = 'idle', shots = 0, hits = 0, score = 0, t0 = 0, tEnd = 0, best = 0, scoped = false;
  try { best = +localStorage.getItem('oe-range-best') || 0; } catch {}
  ui.best.textContent = best;
  const aim = { x: 600, y: 420 }, kick = { x: 0, y: 0 };
  let isTouch = false, holding = false, stamina = 1, tiredUntil = 0;
  for (let i = 0; i < ROUNDS; i++) magEl.appendChild(document.createElement('i'));
  const mags = [...magEl.children];

  const ctm = () => scene.getScreenCTM();
  const toScene = (cx, cy) => new DOMPoint(cx, cy).matrixTransform(ctm().inverse());
  const toClient = (x, y) => new DOMPoint(x, y).matrixTransform(ctm());

  function swayNow(t) {
    if (isTouch) return { x: 0, y: 0 };
    const tired = performance.now() < tiredUntil;
    const A = holding && !tired ? 1.1 : tired ? 12 : 6.5;
    return { x: A * (Math.sin(t * 1.3) * .7 + Math.sin(t * 2.9 + 1) * .3), y: A * (Math.cos(t * 1.05) * .6 + Math.sin(t * 2.3) * .4) };
  }
  let sway = { x: 0, y: 0 };
  const shotPoint = () => ({ x: aim.x + sway.x + kick.x, y: aim.y + sway.y + kick.y });

  /* ================= FIRST-PERSON RIFLE ================= */
  const fpBarrel = $('#fp-barrel'), fpScope = $('#fp-scope'), fpStock = $('#fp-stock'), fpFlash = $('#fp-flash'), tracers = $('#tracers');
  let recoil = 0;
  function drawRifle(p) {
    const B = { x: 1070, y: 690 };
    let ux = p.x - B.x, uy = p.y - B.y; const len = Math.hypot(ux, uy); ux /= len; uy /= len;
    let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; }
    const back = recoil * 40;
    const Bx = B.x - ux * back, By = B.y - uy * back;
    const reach = Math.min(len * .42, 400);
    const M = { x: Bx + ux * reach, y: By + uy * reach };
    const P = (o, w, a) => `${(o.x + nx * w * a).toFixed(1)},${(o.y + ny * w * a).toFixed(1)}`;
    fpBarrel.setAttribute('points', [P({ x: Bx, y: By }, 36, 1), P(M, 11, 1), P(M, 11, -1), P({ x: Bx, y: By }, 36, -1)].join(' '));
    const s0 = { x: Bx + ux * 60 + nx * 56, y: By + uy * 60 + ny * 56 }, s1 = { x: Bx + ux * reach * .6 + nx * 28, y: By + uy * reach * .6 + ny * 28 };
    fpScope.setAttribute('points', [P(s0, 30, 1), P(s1, 14, 1), P(s1, 14, -1), P(s0, 30, -1)].join(' '));
    const k0 = { x: Bx + ux * 10, y: By + uy * 10 };
    fpStock.setAttribute('points', [P(k0, 80, 1), P({ x: k0.x + ux * 110, y: k0.y + uy * 110 }, 46, 1), P({ x: k0.x + ux * 110, y: k0.y + uy * 110 }, 44, -1), P(k0, 74, -1)].join(' '));
    return { M, ang: Math.atan2(uy, ux) * 180 / Math.PI };
  }

  /* ================= LOOP ================= */
  let lastT = performance.now();
  /* skip all drawing while the simulator is scrolled out of view */
  let onScreen = true;
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(sim);
  function frame(now) {
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    if (!onScreen) { requestAnimationFrame(frame); return; }
    const t = now / 1000;
    // moving target
    mvX = 600 + 330 * Math.sin(t * .85);
    mover.setAttribute('transform', `translate(${mvX.toFixed(1)} 0)`);
    // breath stamina
    const tired = now < tiredUntil;
    if (holding && !tired && state === 'live') { stamina -= dt * .42; if (stamina <= 0) { stamina = 0; tiredUntil = now + 1600; } }
    else stamina = Math.min(1, stamina + dt * (tired ? .15 : .3));
    breathBar.style.transform = `scaleX(${stamina.toFixed(3)})`;
    xh.classList.toggle('holding', holding && !tired);
    xh.classList.toggle('tired', tired);
    // recoil + sway
    kick.y *= Math.exp(-dt * 7); kick.x *= Math.exp(-dt * 7);
    recoil *= Math.exp(-dt * 12);
    sway = swayNow(t);
    const p = shotPoint();
    const c = toClient(p.x, p.y), r = stage.getBoundingClientRect();
    const lx = c.x - r.left, ly = c.y - r.top;
    xh.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
    if (scoped && state === 'live') {
      lens.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
      const w = (lens.offsetWidth || 230) / (ctm().a * 2.6);
      lensSvg.setAttribute('viewBox', `${(p.x - w / 2).toFixed(2)} ${(p.y - w / 2).toFixed(2)} ${w.toFixed(2)} ${w.toFixed(2)}`);
    }
    drawRifle(p);
    if (state === 'live' && shots > 0 && shots < ROUNDS) ui.time.textContent = ((now - t0) / 1000).toFixed(1);
    requestAnimationFrame(frame);
  }

  /* ================= SHOOTING ================= */
  function fx_puff(p, color) {
    const g = el('g', { class: 'puff' }, fx);
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI - Math.PI, d = 6 + Math.random() * 12;
      const c = el('circle', { cx: p.x, cy: p.y, r: 3 + Math.random() * 4 }, g);
      c.style.setProperty('--dx', `${Math.cos(a) * d}px`); c.style.setProperty('--dy', `${Math.sin(a) * d - 6}px`);
      if (color) c.style.fill = color;
      c.style.animationDelay = `${i * 12}ms`;
    }
    setTimeout(() => g.remove(), 900);
  }
  function fx_spark(p) {
    const g = el('g', { class: 'spark' }, fx);
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 10;
      el('path', { d: `M${p.x} ${p.y} l${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}` }, g);
    }
    setTimeout(() => g.remove(), 500);
  }
  function fx_pts(p, n, miss) {
    const t = el('text', { x: p.x, y: p.y - 16, 'text-anchor': 'middle', class: 'pts' + (miss ? ' miss' : '') }, fx);
    t.textContent = miss ? n : '+' + n;
    setTimeout(() => t.remove(), 1050);
  }
  function hole(group, lp) {
    el('circle', { cx: lp.x, cy: lp.y, r: 5.5, fill: 'none', stroke: '#F3EEE3', 'stroke-width': 1.5, 'stroke-dasharray': '2 2', class: 'decal' }, group);
    el('circle', { cx: lp.x, cy: lp.y, r: 3.4, fill: '#191C15', class: 'decal' }, group);
  }

  function fire() {
    if (state !== 'live') return;
    if (shots >= ROUNDS) { SFX.dry(); return; }
    if (isTouch) kick.x = kick.y = 0; // on touch the shot lands exactly where the crosshair rests
    const p = shotPoint();
    shots++;
    if (shots === 1) t0 = performance.now();
    mags[ROUNDS - shots].classList.add('spent');
    SFX.shot();
    // visuals: flash + tracer + recoil
    const { M, ang } = drawRifle(p);
    fpFlash.setAttribute('transform', `translate(${M.x.toFixed(1)} ${M.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    fpFlash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-out' });
    const ring = el('circle', { cx: p.x, cy: p.y, r: 6, class: 'impact' }, fx);
    setTimeout(() => ring.remove(), 450);
    const tr = el('line', { x1: M.x, y1: M.y, x2: p.x, y2: p.y, class: 'tracer' }, tracers);
    setTimeout(() => tr.remove(), 200);
    recoil = 1; kick.y -= 16 + Math.random() * 6; kick.x += (Math.random() - .5) * 8;
    stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
    xh.classList.remove('fire'); void xh.offsetWidth; xh.classList.add('fire');

    // hit test (nearest first)
    let got = null;
    for (const t of ORDER) { if (t.down) continue; if (t.hit(p)) { got = t; break; } }
    const delay = got ? got.dist / 340 : .05;
    setTimeout(() => resolve(got, p), Math.min(140, delay * 1000));

    if (shots >= ROUNDS) { tEnd = performance.now(); setTimeout(finish, 1000); }
  }

  function resolve(t, p) {
    if (!t) { // miss → dust
      fx_puff(p); SFX.dust(0); fx_pts(p, 'promašaj', true); updateHud(); return;
    }
    const pts = t.pts(p);
    switch (t.type) {
      case 'paper': {
        hole(t.group, t.local(p)); SFX.thud(0);
        t.group.classList.remove('hit'); void t.group.getBBox(); t.group.classList.add('hit');
        if (pts) { fx_pts(p, pts); } else { fx_pts(p, 'karton', true); }
        break;
      }
      case 'mover': hole(t.group, t.local(p)); SFX.thud(0); fx_pts(p, pts); break;
      case 'plate': t.down = true; t.node.classList.add('down'); t.node.style.fill = '#8A3A16'; fx_spark(p); SFX.ping(2150 + Math.random() * 300, 0); fx_pts(p, pts); break;
      case 'popper': t.down = true; t.node.classList.add('down'); fx_spark(p); SFX.ping(1250 + Math.random() * 150, 0); fx_pts(p, pts); break;
      case 'gong': t.node.classList.remove('hit'); void t.node.getBBox(); t.node.classList.add('hit'); fx_spark(p); SFX.gong(0); fx_pts(p, pts); break;
      case 'barrel': fx_puff(p, '#5E8A57'); SFX.tonk(0); fx_pts(p, 'bure', true); break;
    }
    if (pts > 0) { hits++; score += pts; }
    updateHud();
  }

  function updateHud() {
    ui.score.textContent = score;
    ui.acc.textContent = shots ? Math.round(hits / shots * 100) + '%' : '0%';
  }

  const RANKS = [
    [150, 'Snajperista Kruhara', 'Ovo je ozbiljan rezultat. Dođi na strelište i provjeri vrijedi li i na pravim metama.'],
    [110, 'Precizni strijelac', 'Mirna ruka i dobar tajming. Na strelištu bi ti instruktor pomogao da dođeš do vrha.'],
    [70, 'Strijelac', 'Solidna serija. Pokušaj zadržati dah prije svakog pucnja.'],
    [30, 'Rekreativac', 'Dobar početak. Pokretna meta nosi duple bodove, a gong uvijek zvoni.'],
    [0, 'Prvi dolazak', 'Svi su negdje počeli. Instruktor na strelištu pokaže kako za deset minuta.']
  ];
  function finish() {
    state = 'done';
    stage.classList.remove('live');
    fireBtn.disabled = true;
    const time = ((tEnd - t0) / 1000).toFixed(1);
    ui.time.textContent = time;
    const [, rank, note] = RANKS.find(r => score >= r[0]);
    $('[data-rank]', sim).textContent = rank;
    $('[data-r-score]', sim).textContent = score;
    $('[data-r-hits]', sim).textContent = `${hits}/${ROUNDS}`;
    $('[data-r-time]', sim).textContent = time + 's';
    $('[data-r-note]', sim).textContent = note + (score > best && best > 0 ? ' Novi rekord!' : '');
    if (score > best) { best = score; ui.best.textContent = best; try { localStorage.setItem('oe-range-best', best); } catch {} }
    endOv.hidden = false;
    $('[data-again]', endOv).focus({ preventScroll: true });
  }

  function reset() {
    shots = 0; hits = 0; score = 0; t0 = 0;
    scene.querySelectorAll('.decal').forEach(n => n.remove());
    targets.forEach(t => { if ('down' in t) { t.down = false; t.node.classList.remove('down'); t.node.style.fill = ''; } });
    mags.forEach(m => m.classList.remove('spent'));
    ui.time.textContent = '0.0';
    updateHud();
  }
  function start() {
    audioInit();
    reset();
    startOv.hidden = true; endOv.hidden = true;
    state = 'live';
    stage.classList.add('live');
    fireBtn.disabled = false;
    SFX.rack();
    stage.focus({ preventScroll: true });
  }

  /* ================= INPUT ================= */
  /* touch: dragging moves the crosshair like a trackpad (the finger never has to cover
     the target) and a separate button fires */
  const pad = document.createElement('div');
  pad.className = 'touch-pad';
  pad.innerHTML = '<p>Prevuci prstom po slici da nanišaniš, pa pritisni dugme.</p><button type="button" class="btn btn-signal fire-btn" disabled>Pali</button>';
  stage.after(pad);
  const fireBtn = $('.fire-btn', pad);
  function touchMode() { isTouch = true; sim.classList.add('touch'); }
  if (matchMedia('(pointer:coarse)').matches) touchMode();
  fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); touchMode(); fire(); });
  fireBtn.addEventListener('click', e => { if (e.detail === 0) fire(); }); // keyboard and screen readers
  /* keep the crosshair inside the part of the scene that is on screen */
  function moveAim(dx, dy) {
    const r = stage.getBoundingClientRect(), a = toScene(r.left, r.top), b = toScene(r.right, r.bottom);
    aim.x = Math.max(a.x, Math.min(b.x, aim.x + dx));
    aim.y = Math.max(a.y, Math.min(b.y, aim.y + dy));
  }
  let drag = null;
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') {
      if (!drag || e.pointerId !== drag.id || state !== 'live') return;
      const k = (scoped ? .5 : 1) / ctm().a; // finer aim through the scope
      moveAim((e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
      drag.x = e.clientX; drag.y = e.clientY;
      return;
    }
    isTouch = false;
    const p = toScene(e.clientX, e.clientY);
    aim.x = p.x; aim.y = p.y;
  });
  stage.addEventListener('pointerdown', e => {
    if (state !== 'live' || e.target.closest('.sim-overlay')) return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      touchMode();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stage.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button === 0) { e.preventDefault(); isTouch = false; fire(); }
  });
  const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('contextmenu', e => { if (state === 'live') { e.preventDefault(); if (!sim.classList.contains('touch')) setScope(!scoped); } });
  stage.addEventListener('keydown', e => {
    if (state !== 'live') return;
    const s = e.shiftKey ? 4 : 14;
    if (e.key === 'ArrowLeft') aim.x -= s; else if (e.key === 'ArrowRight') aim.x += s;
    else if (e.key === 'ArrowUp') aim.y -= s; else if (e.key === 'ArrowDown') aim.y += s;
    else if (e.key === 'Enter' || e.key === 'f' || e.key === 'F') fire();
    else if (e.key === 'o' || e.key === 'O') setScope(!scoped);
    else return;
    isTouch = false;
    e.preventDefault();
  });
  const overStage = () => stage.matches(':hover') || document.activeElement === stage;
  addEventListener('keydown', e => { if (e.key === 'Shift' && state === 'live' && overStage()) holding = true; });
  addEventListener('keyup', e => { if (e.key === 'Shift') holding = false; });
  addEventListener('blur', () => { holding = false; });

  function setScope(on) {
    scoped = on;
    stage.classList.toggle('scoped', on);
    ui.scopeBtn.setAttribute('aria-pressed', on);
  }
  ui.scopeBtn.addEventListener('click', () => setScope(!scoped));
  ui.soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    ui.soundBtn.setAttribute('aria-pressed', soundOn);
    if (master) master.gain.value = soundOn ? .8 : 0;
  });
  $('[data-restart]', sim).addEventListener('click', () => { if (state === 'idle') return; start(); });
  $('[data-go]', sim).addEventListener('click', start);
  $('[data-again]', sim).addEventListener('click', start);

  requestAnimationFrame(frame);
})();
