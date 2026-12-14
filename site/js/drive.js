/* OlivElephant · side-view off-road drive scene with a short route story.
   The route loops: Start, Makadam, Šuma, Lokva, Uspon, Čistina. Each stage has a
   signpost, its own pace and a caption; the vehicle pauses on the Čistina.
   Listens for `vehicle:change` (detail: 'quad' | 'buggy' | 'gclass'):
   the current vehicle drives off, the chosen one drives in. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#191C15';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const MODELS = {
    quad: { name: 'Quad', wb: 96, r: 24, rim: '#EA5B26', body: `
      <rect x="-18" y="-26" width="36" height="14" rx="3" fill="#3A3F33" stroke="${INK}" stroke-width="3"/>
      <path d="M-70 -18 C-70 -40 -48 -46 -28 -42 H22 C44 -46 70 -42 74 -20 L66 -12 C60 -30 36 -34 28 -14 H-24 C-32 -34 -58 -32 -62 -12Z" fill="#2B3024" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M-36 -44 C-36 -56 10 -56 14 -46 L12 -40 H-34Z" fill="${INK}"/>
      <path d="M26 -44 L38 -68 M30 -68 H50" stroke="${INK}" stroke-width="4.5" stroke-linecap="round" fill="none"/>
      <path d="M-74 -48 H-44 M-70 -48 V-40 M-48 -48 V-40" stroke="${INK}" stroke-width="3" fill="none"/>
      <rect x="64" y="-38" width="10" height="7" rx="2" fill="#FFD36B" stroke="${INK}" stroke-width="2"/>` },
    buggy: { name: 'Buggy', wb: 122, r: 26, rim: '#9AA08C', body: `
      <path d="M-64 -42 L-50 -94 H34 L60 -42" stroke="${INK}" stroke-width="5" fill="none" stroke-linejoin="round"/>
      <path d="M-8 -94 L-2 -42" stroke="${INK}" stroke-width="4"/>
      <rect x="-56" y="-101" width="96" height="9" rx="3" fill="${INK}"/>
      <path d="M-36 -42 L-31 -74 H-19 L-22 -42Z" fill="${INK}"/>
      <path d="M2 -44 L20 -64" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M-88 -14 L-80 -38 L-40 -46 L-22 -40 H58 L90 -28 L94 -12 L82 -6 H-82 Z" fill="#5E8A3A" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M-60 -24 H44" stroke="#3F6B2A" stroke-width="3"/>
      <rect x="86" y="-32" width="9" height="8" rx="2" fill="#FFD36B" stroke="${INK}" stroke-width="2"/>
      <rect x="88" y="-18" width="12" height="7" rx="2" fill="${INK}"/>` },
    gclass: { name: 'G-Class', wb: 130, r: 26, rim: '#9AA08C', body: `
      <circle cx="-104" cy="-48" r="19" fill="${INK}"/><circle cx="-104" cy="-48" r="8" fill="#9AA08C" stroke="${INK}" stroke-width="2"/>
      <path d="M-72 -112 H42 M-62 -112 V-104 M30 -112 V-104" stroke="${INK}" stroke-width="3" fill="none"/>
      <path d="M-96 -14 V-50 L-90 -54 L-82 -104 H50 L58 -56 H94 C100 -56 104 -50 104 -44 V-14 Z" fill="#4E5D33" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M-72 -96 H-16 V-60 H-78Z M-6 -96 H42 L48 -60 H-6Z" fill="#CFE1E6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-11 -100 V-18" stroke="${INK}" stroke-width="2"/>
      <circle cx="94" cy="-44" r="5" fill="#FFD36B" stroke="${INK}" stroke-width="2"/>
      <rect x="94" y="-26" width="16" height="9" rx="2" fill="${INK}"/>` }
  };

  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const H = wx => 238 + 15 * Math.sin(wx * .0062) + 9 * Math.sin(wx * .017 + 1.3) + 4 * Math.sin(wx * .045 + .5);
  const hillsFar = wx => 150 + 26 * Math.sin(wx * .0031 + 2) + 12 * Math.sin(wx * .009);
  const hillsMid = wx => 186 + 20 * Math.sin(wx * .0047 + .7) + 9 * Math.sin(wx * .013 + 2.2);

  const LOOP = 7400;
  const STAGES = [
    { at: 0,    n: 'Start',   t: 'Kreće se ispred Klubhausa. Prvih par metara polako.', pace: 120 },
    { at: 900,  n: 'Makadam', t: 'Šljunak pod točkovima i prvi zavoji.', pace: 160 },
    { at: 2200, n: 'Šuma',    t: 'Put se suzi među stablima. Pazi na granje.', pace: 140 },
    { at: 3500, n: 'Lokva',   t: 'Blato do glavčina. Uđi polako, gas na izlazu.', pace: 80 },
    { at: 4300, n: 'Uspon',   t: 'Brdo ispred. Drži gas i ne staj na pola.', pace: 100 },
    { at: 6000, n: 'Čistina', t: 'Vrh i pogled na brda. Kratka pauza.', pace: 140 }
  ];
  const POOL = [3620, 3840];
  const mod = (v, m) => ((v % m) + m) % m;
  const ss = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const hill = rel => 52 * ss((rel - 4500) / 900) * (1 - ss((rel - 6700) / 500));
  const stageAt = rel => { let i = 0; STAGES.forEach((s, k) => { if (rel >= s.at) i = k; }); return i; };

  function mount(root) {
    const svg = root.querySelector('svg');
    const W = 1100, HH = 320, CX = 540;
    const G = wx => H(wx) - hill(mod(wx - CX, LOOP));
    svg.setAttribute('viewBox', `0 0 ${W} ${HH}`);
    svg.innerHTML = '';
    el('rect', { width: W, height: HH, fill: '#ECE3CF' }, svg);
    const sun = el('g', {}, svg);
    el('circle', { cx: 820, cy: 78, r: 44, fill: '#EA5B26', stroke: INK, 'stroke-width': 3 }, sun);
    el('circle', { cx: 820, cy: 78, r: 58, fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '3 7' }, sun);
    const clouds = [0, 1, 2].map(i => {
      const g = el('g', {}, svg);
      el('path', { d: 'M0 0 h70 a14 14 0 0 0 -10 -24 a20 20 0 0 0 -34 -6 a14 14 0 0 0 -26 10 a10 10 0 0 0 0 20Z', fill: '#F7F2E6', stroke: INK, 'stroke-width': 2.5 }, g);
      return { g, x: i * 420 + 80, y: 40 + i * 22, s: 8 + i * 4 };
    });
    const far = el('path', { fill: '#B7BE97', stroke: INK, 'stroke-width': 2.5 }, svg);
    const mid = el('path', { fill: '#8D9A66', stroke: INK, 'stroke-width': 2.5 }, svg);
    const treeG = el('g', {}, svg);
    const trees = [];
    for (let i = 0; i < 9; i++) {
      const g = el('g', {}, treeG);
      const big = i % 3 === 0;
      if (i % 2) {
        el('path', { d: `M0 0 V-${big ? 40 : 26}`, stroke: INK, 'stroke-width': 4 }, g);
        el('circle', { cx: 0, cy: big ? -58 : -42, r: big ? 26 : 19, fill: '#4E5D33', stroke: INK, 'stroke-width': 2.5 }, g);
      } else {
        el('path', { d: `M0 0 V-14 M-22 -14 L0 -${big ? 84 : 64} L22 -14Z`, fill: '#3F5A2E', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
      }
      trees.push({ g, x: i * 165 + (i * 53) % 70 });
    }
    const ground = el('path', { fill: '#B98B5E', stroke: INK, 'stroke-width': 3 }, svg);
    const grass = el('path', { fill: 'none', stroke: '#6F7E4C', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    const ruts = el('path', { fill: 'none', stroke: '#9C7048', 'stroke-width': 3, 'stroke-dasharray': '14 18' }, svg);
    const rockG = el('g', {}, svg);
    const rocks = [];
    for (let i = 0; i < 7; i++) {
      const g = el('g', {}, rockG);
      if (i % 2) el('path', { d: 'M-10 0 Q-8 -12 0 -13 Q10 -12 11 0Z', fill: '#9AA08C', stroke: INK, 'stroke-width': 2 }, g);
      else el('path', { d: 'M-8 0 L-6 -12 M0 0 V-16 M7 0 L9 -11', stroke: '#4E5D33', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      rocks.push({ g, x: i * 190 + 40 });
    }
    const propG = el('g', {}, svg);
    const props = [];
    const prop = (rel, markup, dy = 0) => { const g = el('g', {}, propG); g.innerHTML = markup; props.push({ g, rel, dy }); return g; };
    prop(LOOP - 230, `<path d="M-70 0 V-58 L0 -96 L70 -58 V0Z" fill="#C9873E" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-82 -52 L0 -104 L82 -52" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M-62 -40 H62 M-62 -24 H62" stroke="#9A6430" stroke-width="2"/>
      <rect x="-48" y="-50" width="30" height="22" fill="#FFD36B" stroke="${INK}" stroke-width="2.5"/><rect x="14" y="-50" width="30" height="22" fill="#FFD36B" stroke="${INK}" stroke-width="2.5"/>
      <rect x="-10" y="-26" width="20" height="26" fill="#6B4423" stroke="${INK}" stroke-width="2.5"/>
      <text x="0" y="-66" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="${INK}">KLUBHAUS</text>`, 2);
    STAGES.forEach(st => {
      const w = Math.max(64, st.n.length * 10 + 24);
      prop(st.at + 140, `<path d="M0 2 V-60" stroke="#6B4423" stroke-width="6"/>
        <path d="M-${w / 2} -84 H${w / 2 - 6} L${w / 2 + 6} -72 L${w / 2 - 6} -60 H-${w / 2}Z" fill="#B97A43" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
        <text x="-2" y="-67" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="#F3EEE3">${st.n.toUpperCase()}</text>`, 2);
    });
    prop(6420, `<path d="M0 2 V-110" stroke="${INK}" stroke-width="4"/>
      <path d="M2 -110 h44 v28 h-44z" fill="#F3EEE3" stroke="${INK}" stroke-width="2.5"/>
      <path d="M2 -110h11v7h-11zM24 -110h11v7h-11zM13 -103h11v7h-11zM35 -103h11v7h-11zM2 -96h11v7h-11zM24 -96h11v7h-11zM13 -89h11v7h-11zM35 -89h11v7h-11z" fill="${INK}"/>`, 2);
    const pool = el('path', { fill: '#6B4423', stroke: INK, 'stroke-width': 2.5 }, propG);
    const poolHi = el('path', { fill: 'none', stroke: '#9C7048', 'stroke-width': 3, 'stroke-linecap': 'round' }, propG);
    const dustG = el('g', {}, svg);
    const dust = [];
    for (let i = 0; i < 26; i++) dust.push({ c: el('circle', { r: 0, fill: '#D8C49E', stroke: INK, 'stroke-width': 1.5, opacity: 0 }, dustG), life: 0 });
    const car = el('g', {}, svg);
    const bodyG = el('g', {}, car);
    const wheels = [el('g', {}, car), el('g', {}, car)];
    const fore = el('g', {}, svg);
    const canopy = el('g', { opacity: 0 }, svg);
    const trunks = [];
    for (let i = 0; i < 5; i++) {
      const g = el('g', {}, canopy);
      el('path', { d: 'M-9 40 V-170 M9 40 V-170', stroke: INK, 'stroke-width': 3 }, g);
      el('rect', { x: -9, y: -170, width: 18, height: 210, fill: '#5A3E25' }, g);
      el('circle', { cx: 0, cy: -190, r: 70, fill: '#2F4524', stroke: INK, 'stroke-width': 3 }, g);
      trunks.push({ g, x: i * 300 + 90 });
    }
    const flash = el('rect', { width: W, height: HH, fill: '#FFFFFF', opacity: 0, 'pointer-events': 'none' }, svg);
    /* story overlay (caption + route bar) */
    const story = document.createElement('div');
    story.className = 'drive-story';
    story.innerHTML = '<span class="ds-k"></span><b class="ds-n"></b><span class="ds-t"></span>';
    root.appendChild(story);
    const route = document.createElement('div');
    route.className = 'drive-route';
    route.innerHTML = '<span class="dr-fill"></span>' + STAGES.map((st, i) => `<i style="left:${(st.at / LOOP * 100).toFixed(2)}%"><em>${st.n}</em></i>`).join('') + '<span class="dr-car"></span>';
    root.appendChild(route);
    const dsK = story.querySelector('.ds-k'), dsN = story.querySelector('.ds-n'), dsT = story.querySelector('.ds-t');
    const rFill = route.querySelector('.dr-fill'), rCar = route.querySelector('.dr-car'), rDots = [...route.querySelectorAll('i')];
    let curStage = -1, stopT = 0, stoppedLap = -1, flashV = 0, canopyV = 0, splashing = false;
    const blades = [];
    for (let i = 0; i < 6; i++) {
      const g = el('g', {}, fore);
      el('path', { d: 'M-14 0 C-12 -18 -8 -26 -4 -30 M0 0 C0 -16 2 -26 6 -34 M10 0 C10 -14 14 -20 18 -24', stroke: '#4E5D33', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, g);
      blades.push({ g, x: i * 230 + 60 });
    }

    let model = null, name = root.dataset.veh || 'buggy';
    function setModel(key) {
      model = MODELS[key] || MODELS.buggy;
      bodyG.innerHTML = model.body;
      wheels.forEach(w => {
        w.innerHTML = `<circle r="${model.r}" fill="${INK}"/><circle r="${model.r * .52}" fill="${model.rim}" stroke="${INK}" stroke-width="2.5"/>
          <path d="M0 -${model.r * .5} V${model.r * .5} M-${model.r * .5} 0 H${model.r * .5}" stroke="${INK}" stroke-width="3"/>
          <circle r="${model.r * .14}" fill="${INK}"/>
          <path d="M0 -${model.r} v6 M0 ${model.r} v-6 M-${model.r} 0 h6 M${model.r} 0 h-6" stroke="#55594C" stroke-width="3"/>`;
      });
      const tag = root.querySelector('[data-drive-name]');
      if (tag) tag.textContent = `${model.name} · šumski put`;
    }
    setModel(name);

    let dist = 0, speed = 150, target = 150, vx = CX, phase = 'drive', pending = null, gas = false, bobV = 0, bob = 0, lastCy = 0, emit = 0, visible = false;
    document.addEventListener('vehicle:change', e => {
      if (e.detail === name && phase === 'drive') return;
      pending = e.detail; name = e.detail;
      if (phase !== 'leave') phase = 'leave';
    });
    const gasBtn = root.querySelector('[data-gas]');
    if (gasBtn) {
      const on = e => { e.preventDefault(); gas = true; gasBtn.classList.add('on'); };
      const off = () => { gas = false; gasBtn.classList.remove('on'); };
      gasBtn.addEventListener('pointerdown', on);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => gasBtn.addEventListener(t, off));
      gasBtn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') on(e); });
      gasBtn.addEventListener('keyup', off);
    }

    const pathFrom = (fn, off, base) => {
      let d = `M-10 ${base}`;
      for (let x = -10; x <= W + 10; x += 20) d += ` L${x} ${fn(x + off).toFixed(1)}`;
      return d + ` L${W + 10} ${base} Z`;
    };
    const lineFrom = (fn, off, dy) => {
      let d = '';
      for (let x = -10; x <= W + 10; x += 14) d += `${d ? ' L' : 'M'}${x} ${(fn(x + off) + dy).toFixed(1)}`;
      return d;
    };
    const wrap = (x, span) => ((x % span) + span) % span;

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (visible) step(dt);
      requestAnimationFrame(frame);
    }
    function step(dt) {
      const rel = mod(dist, LOOP), lap = Math.floor(dist / LOOP);
      const si = stageAt(rel);
      if (si !== curStage) {
        curStage = si;
        const st = STAGES[si];
        dsK.textContent = `Etapa ${si + 1} / ${STAGES.length}`;
        dsN.textContent = st.n; dsT.textContent = st.t;
        story.classList.remove('swap'); void story.offsetWidth; story.classList.add('swap');
        rDots.forEach((d, k) => d.classList.toggle('on', k <= si));
      }
      if (STAGES[si].n === 'Čistina' && stoppedLap !== lap && rel > STAGES[si].at + 260 && phase === 'drive') { stoppedLap = lap; stopT = 2.6; flashV = 1; dsT.textContent = 'Pauza za fotku. Drži gas kad želiš dalje.'; }
      if (stopT > 0) { stopT -= dt; if (gas) stopT = 0; }
      const pace = stopT > 0 ? 0 : STAGES[si].pace;
      target = gas ? (STAGES[si].n === 'Lokva' ? 220 : 460) : pace;
      speed += (target - speed) * Math.min(1, dt * (gas ? 2.2 : 1.6));
      dist += speed * dt;
      flashV = Math.max(0, flashV - dt * 2.4); flash.setAttribute('opacity', (flashV * .85).toFixed(2));
      canopyV += ((STAGES[si].n === 'Šuma' ? 1 : 0) - canopyV) * Math.min(1, dt * 2); canopy.setAttribute('opacity', canopyV.toFixed(2));
      rFill.style.width = (rel / LOOP * 100).toFixed(2) + '%'; rCar.style.left = (rel / LOOP * 100).toFixed(2) + '%';
      if (phase === 'leave') { vx += (420 + speed) * dt * 2; if (vx > W + 220) { setModel(pending || name); vx = -220; phase = 'enter'; } }
      else if (phase === 'enter') { vx += (CX - vx) * Math.min(1, dt * 3.2) + 60 * dt; if (vx >= CX - 2) { vx = CX; phase = 'drive'; } }
      else vx = CX + Math.sin(dist * .002) * 18 + (speed - 150) * .1;

      props.forEach(pr => {
        let x = CX + pr.rel - rel; x = mod(x + 400, LOOP) - 400;
        pr.g.setAttribute('transform', `translate(${x.toFixed(1)} ${(G(x + dist) + pr.dy).toFixed(1)})`);
        pr.g.style.display = x > W + 200 ? 'none' : '';
      });
      { let x0 = CX + POOL[0] - rel; x0 = mod(x0 + 400, LOOP) - 400; const x1 = x0 + POOL[1] - POOL[0];
        if (x1 < -20 || x0 > W + 20) { pool.setAttribute('d', ''); poolHi.setAttribute('d', ''); }
        else {
          let d = `M${x0.toFixed(1)} ${G(x0 + dist).toFixed(1)}`, hi = '';
          for (let x = x0; x <= x1; x += 12) d += ` L${x.toFixed(1)} ${(G(x + dist) - 3).toFixed(1)}`;
          for (let x = x1; x >= x0; x -= 12) { const k = (x - x0) / (x1 - x0); d += ` L${x.toFixed(1)} ${(G(x + dist) + 6 + 10 * Math.sin(k * Math.PI)).toFixed(1)}`; }
          pool.setAttribute('d', d + 'Z');
          for (let x = x0 + 30; x < x1 - 30; x += 50) hi += `M${x.toFixed(1)} ${(G(x + dist) + 2).toFixed(1)} h18 `;
          poolHi.setAttribute('d', hi);
        }
      }
      splashing = rel > POOL[0] - 40 && rel < POOL[1] + 20;
      trunks.forEach(t => { const x = wrap(t.x - dist * 1.6, W + 400) - 200; t.g.setAttribute('transform', `translate(${x.toFixed(1)} ${HH})`); });

      far.setAttribute('d', pathFrom(hillsFar, dist * .15, HH));
      mid.setAttribute('d', pathFrom(hillsMid, dist * .32, HH));
      ground.setAttribute('d', pathFrom(G, dist, HH + 10));
      grass.setAttribute('d', lineFrom(G, dist, -2));
      ruts.setAttribute('d', lineFrom(G, dist, 22));
      ruts.setAttribute('stroke-dashoffset', (dist % 32).toFixed(1));
      clouds.forEach(c => { const x = wrap(c.x - dist * .04 * (c.s / 8), W + 260) - 130; c.g.setAttribute('transform', `translate(${x.toFixed(1)} ${c.y})`); });
      trees.forEach(t => { const x = wrap(t.x - dist * .55, W + 380) - 190; t.g.setAttribute('transform', `translate(${x.toFixed(1)} ${(hillsMid(x + dist * .32) + 22).toFixed(1)})`); });
      rocks.forEach(r => { const x = wrap(r.x - dist, W + 230) - 115; r.g.setAttribute('transform', `translate(${x.toFixed(1)} ${(G(x + dist) + 4).toFixed(1)})`); });
      blades.forEach(b => { const x = wrap(b.x - dist * 1.35, W + 260) - 130; b.g.setAttribute('transform', `translate(${x.toFixed(1)} ${HH + 4})`); });

      const m = model, rx = vx - m.wb / 2, fx = vx + m.wb / 2;
      const yr = G(rx + dist) - m.r, yf = G(fx + dist) - m.r;
      const ang = Math.atan2(yf - yr, m.wb);
      const cy = (yr + yf) / 2;
      const vy = (cy - lastCy) / Math.max(dt, .001); lastCy = cy;
      bobV += (-bob * 140 - bobV * 9 - vy * 1.6) * dt; bob += bobV * dt;
      bob = Math.max(-9, Math.min(9, bob));
      const rot = dist / m.r * 57.3;
      wheels[0].setAttribute('transform', `translate(${rx.toFixed(1)} ${yr.toFixed(1)}) rotate(${(rot % 360).toFixed(1)})`);
      wheels[1].setAttribute('transform', `translate(${fx.toFixed(1)} ${yf.toFixed(1)}) rotate(${(rot % 360).toFixed(1)})`);
      bodyG.setAttribute('transform', `translate(${vx.toFixed(1)} ${(cy + bob).toFixed(1)}) rotate(${(ang * 57.3).toFixed(2)})`);

      emit += dt * (6 + speed / 18) * (splashing ? 2.2 : 1);
      while (emit > 1) {
        emit -= 1;
        const p = dust.find(d => d.life <= 0);
        if (!p) break;
        p.life = 1; p.x = rx - m.r * .6; p.y = yr + m.r - 4; p.vx = -speed * (.25 + Math.random() * .3) - 20; p.vy = (splashing ? -60 : -18) - Math.random() * 34; p.r = (splashing ? 4 : 3) + Math.random() * 4;
        p.c.setAttribute('fill', splashing ? '#6B4423' : '#D8C49E');
      }
      dust.forEach(p => {
        if (p.life <= 0) return;
        p.life -= dt * 1.25; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; p.r += dt * 9;
        p.c.setAttribute('cx', p.x.toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('r', p.r.toFixed(1));
        p.c.setAttribute('opacity', Math.max(0, p.life * .9).toFixed(2));
      });
    }
    step(0.016);
    if (!reduce) {
      new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(root);
      requestAnimationFrame(frame);
    }
  }

  document.querySelectorAll('[data-drive]').forEach(mount);
})();
