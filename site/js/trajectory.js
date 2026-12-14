/* OlivElephant · scroll-driven trajectory (shared by every page)
   A rider (bullet, buggy, coffee bean, key) leaves the hero start point, rides the
   page margin, swaps sides at every .xing gap, shows that gap's info bubble and
   ends in the page's end target.
   Markup hooks:
     [data-traj-start] data-x / data-y : start point (SVG user units, or HTML box %)
     [data-traj-end]   data-x / data-y : end point
     [data-traj-fire]  gets .fired when the rider leaves
     [data-traj-hit]   gets .hit when the rider arrives
     .xing data-to="L|R" data-label="…" data-bubble="…html…"
     #traj data-mode="bullet|upright|spin" */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const layer = $('#traj');
  const svg = $('.traj-svg', layer);
  const line = $('.traj-line', layer);
  const ghost = $('.traj-ghost', layer);
  const bullet = $('.bullet', layer);
  const wind = $('.b-wind', layer);
  const bubbleBox = $('.bubbles', layer);
  if (!layer) return;
  const startEl = $('[data-traj-start]') || $('.rifle');
  const endEl = $('[data-traj-end]') || $('#finalTarget');
  const heroArt = $('[data-traj-fire]') || $('.hero-art');
  const finalBox = $('[data-traj-hit]') || $('.final');
  const MODE = layer.dataset.mode || 'bullet';
  if (!startEl || !endEl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* one bubble per crossing gap, read from the gap's data attributes */
  const BUBBLES = [...document.querySelectorAll('.xing')].map(x => x.dataset.bubble ? { label: x.dataset.label || '', html: x.dataset.bubble } : null);

  let total = 0, X = [], Y = [], STEP = 5;
  let bubbles = [];
  let cur = 0, target = 0, last = performance.now(), vel = 0;
  let fired = false, hit = false, ready = false, face = 1, sAng = 0;
  let muzzleY = 0, maxScroll = 0, vh = innerHeight, builtW = 0;
  /* phones: the page gutter is only 20px, so the line hugs the edge and the rider shrinks to fit */
  let narrow = false, K = 1;

  const page = (el, x, y) => {
    if (el instanceof SVGGraphicsElement) {
      const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
      return { x: p.x + scrollX, y: p.y + scrollY };
    }
    const r = el.getBoundingClientRect(); // HTML: x / y are percentages of the box
    return { x: r.left + r.width * x / 100 + scrollX, y: r.top + r.height * y / 100 + scrollY };
  };
  const pt = (el, dx, dy) => page(el, +(el.dataset.x ?? dx), +(el.dataset.y ?? dy));
  const rectPage = el => {
    const r = el.getBoundingClientRect();
    return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left + scrollX, right: r.right + scrollX, h: r.height, w: r.width };
  };

  function build() {
    layer.style.height = '0px';
    const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const vw = document.documentElement.clientWidth;
    vh = innerHeight; builtW = innerWidth;
    narrow = vw <= 640;
    K = !narrow ? 1 : MODE === 'upright' ? .27 : .55;
    maxScroll = docH - vh;
    layer.style.height = docH + 'px';
    svg.setAttribute('viewBox', `0 0 ${vw} ${docH}`);
    svg.setAttribute('width', vw); svg.setAttribute('height', docH);

    const wrap = rectPage($('main .wrap') || document.body);
    /* vehicles sit beside the line (toward the page), the others are centred on it */
    const xL = narrow ? (MODE === 'upright' ? 3 : 10) : Math.max(14, Math.round(wrap.left - 52));
    const xR = vw - xL;

    const m = pt(startEl, 624, 97);
    const t = pt(endEl, 200, 200);
    muzzleY = m.y;

    let d = `M${m.x.toFixed(1)} ${m.y.toFixed(1)}`;
    let xc = xR;
    const run = xR - m.x;
    if (run > 30) {
      const R = Math.min(narrow ? 36 : 140, run * .5);
      d += ` L${(xR - R).toFixed(1)} ${m.y.toFixed(1)} C${(xR - R * .45).toFixed(1)} ${m.y.toFixed(1)} ${xR} ${(m.y + R * .55).toFixed(1)} ${xR} ${(m.y + R).toFixed(1)}`;
    } else {
      xc = Math.max(m.x, xR);
      d += ` L${xc} ${(m.y + 40).toFixed(1)}`;
    }

    document.querySelectorAll('.xing').forEach(el => {
      const r = rectPage(el);
      const xt = el.dataset.to === 'L' ? xL : xR;
      if (xt === xc) return;
      const y1 = r.top + 8, y2 = r.bottom - 8;
      d += ` L${xc} ${y1.toFixed(1)} C${xc} ${y2.toFixed(1)} ${xt} ${y1.toFixed(1)} ${xt} ${y2.toFixed(1)}`;
      xc = xt;
    });

    const Rf = Math.min(narrow ? 120 : 300, Math.abs(t.x - xc) * .7 + 60);
    d += ` L${xc} ${(t.y - Rf).toFixed(1)} C${xc} ${(t.y - Rf * .2).toFixed(1)} ${(t.x + (xc - t.x) * .4).toFixed(1)} ${(t.y - 4).toFixed(1)} ${t.x.toFixed(1)} ${t.y.toFixed(1)}`;

    line.setAttribute('d', d);
    ghost.setAttribute('d', d);
    total = line.getTotalLength();
    line.style.strokeDasharray = `${total} ${total + 10}`;

    X = []; Y = [];
    for (let l = 0; l <= total; l += STEP) {
      const p = line.getPointAtLength(l);
      X.push(p.x); Y.push(p.y);
    }
    const pe = line.getPointAtLength(total);
    X.push(pe.x); Y.push(pe.y);

    placeBubbles(vw);
    ready = true;
    computeTarget();
    if (!fired) cur = target;
    render(0);
    kick();
  }

  /* first sample index whose y >= yy (y is monotonic along the path) */
  function lenForY(yy) {
    if (yy <= Y[0]) return 0;
    let lo = 0, hi = Y.length - 1;
    if (yy >= Y[hi]) return total;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (Y[mid] < yy) lo = mid + 1; else hi = mid; }
    const i = lo, y0 = Y[i - 1], y1 = Y[i];
    const f = y1 > y0 ? (yy - y0) / (y1 - y0) : 1;
    return Math.min(total, (i - 1 + f) * STEP);
  }
  function xForY(yy) { const l = lenForY(yy); return X[Math.min(X.length - 1, Math.round(l / STEP))]; }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = v => v * v * (3 - 2 * v);

  function computeTarget() {
    const s = scrollY;
    const startA = Math.min(vh * .55, muzzleY - 24);
    const t1 = smooth(clamp(s / (vh * .5), 0, 1));
    const t2 = smooth(clamp((s - (maxScroll - vh * .9)) / (vh * .9), 0, 1));
    const a = startA + (vh * .55 - startA) * t1 + vh * .38 * t2;
    let L = lenForY(s + a);
    if (s >= maxScroll - 2) L = total;
    target = L;
  }

  function placeBubbles(vw) {
    bubbleBox.innerHTML = '';
    const gaps = [...document.querySelectorAll('.xing')];
    bubbles = BUBBLES.map((b, i) => {
      const gap = gaps[i];
      if (!gap || !b) return null;
      const r = rectPage(gap);
      const y = r.bottom + 34;
      const x = xForY(y);
      const el = document.createElement('div');
      const right = x > vw / 2;
      el.className = 'bubble ' + (right ? 'r' : 'l');
      el.innerHTML = `<small>${b.label}</small>${b.html}`;
      bubbleBox.appendChild(el);
      const w = el.offsetWidth, h = el.offsetHeight;
      let left = right ? x - w - 22 : x + 22;
      left = clamp(left, 8, vw - w - 8);
      el.style.left = left + 'px';
      el.style.top = (r.top + Math.max(6, (r.h - h) / 2) + 26) + 'px';
      return { el, y: y - 30 };
    }).filter(Boolean);
  }

  function render(dt) {
    if (!ready) return;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 9);
    const prev = cur;
    cur += (target - cur) * (dt === 0 ? 1 : k);
    if (Math.abs(target - cur) < .05) cur = target;
    const v = dt > 0 ? Math.abs(cur - prev) / dt : 0;
    vel += (v - vel) * .25;

    line.style.strokeDashoffset = (total - cur).toFixed(1);

    const i = Math.min(X.length - 1, Math.round(cur / STEP));
    const i0 = Math.max(0, i - 2), i1 = Math.min(X.length - 1, i + 2);
    let ang = Math.atan2(Y[i1] - Y[i0], X[i1] - X[i0]);
    if (i1 === i0) ang = 0;
    const x = cur <= 0 ? X[0] : X[i], y = cur <= 0 ? Y[0] : Y[i];
    let tf;
    if (MODE === 'upright') {
      /* vehicles ride ON the line: both wheel contact points sit on the path
         (rear at -REAR, front at +FRONT along the path length), body follows their slope */
      const REAR = 24 * K, FRONT = 30 * K, n = X.length - 1;
      const at = l => Math.max(0, Math.min(n, Math.round(l / STEP)));
      const c = Math.max(cur, REAR);
      const r = at(c - REAR), f = at(c + FRONT);
      let a = f > r ? Math.atan2(Y[f] - Y[r], X[f] - X[r]) : 0;
      let d = a - sAng; d = Math.atan2(Math.sin(d), Math.cos(d));
      sAng += d * (dt === 0 ? 1 : Math.min(1, dt * 14));
      const t = REAR / (REAR + FRONT);
      const px = cur <= 0 ? X[0] : X[r] + (X[f] - X[r]) * t, py = cur <= 0 ? Y[0] : Y[r] + (Y[f] - Y[r]) * t;
      /* pick the side of the line the body sits on: up on flat parts, toward the page on vertical parts */
      const hx = Math.sign(document.documentElement.clientWidth / 2 - px) * .8;
      const side = Math.sin(sAng) * hx + Math.cos(sAng);
      if (side < -.25) face = -1; else if (side > .25) face = 1;
      tf = `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(sAng * 180 / Math.PI).toFixed(1)}) scale(1 ${face})`;
    } else if (MODE === 'spin') {
      tf = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(cur * .9 % 360).toFixed(1)})`;
    } else {
      const flip = Math.cos(ang) < 0 ? -1 : 1;
      tf = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)}) scale(1 ${flip})`;
    }
    bullet.setAttribute('transform', K === 1 ? tf : `${tf} scale(${K})`);

    const idle = cur < 1;
    bullet.classList.toggle('idle', idle);
    bullet.classList.toggle('fast', vel > 900);
    const ws = idle ? .35 : clamp(.55 + vel / 1400, .55, 2.6);
    if (wind) wind.style.transform = `scaleX(${ws.toFixed(2)})`;

    if (heroArt) {
      if (!fired && cur > 6) { fired = true; heroArt.classList.remove('fired'); void heroArt.offsetWidth; heroArt.classList.add('fired'); }
      if (fired && cur < 1 && target < 1) { fired = false; heroArt.classList.remove('fired'); }
    }

    const atEnd = cur >= total - 2;
    if (atEnd && !hit) { hit = true; finalBox && finalBox.classList.add('hit'); if (MODE !== 'upright') bullet.classList.remove('on'); }
    else if (!atEnd && hit && cur < total - 30) { hit = false; finalBox && finalBox.classList.remove('hit'); }
    if (!hit || MODE === 'upright') bullet.classList.add('on');

    const by = cur <= 0 ? -1e9 : y;
    for (const b of bubbles) {
      const on = by > b.y - 40 && by < b.y + vh * .5;
      if (on !== b.on) { b.on = on; b.el.classList.toggle('on', on); }
    }
  }

  /* the loop only runs while the rider is moving, then sleeps until the next scroll */
  let raf = 0, still = 0;
  function loop(now) {
    const dt = Math.max(.001, Math.min(.05, (now - last) / 1000)); last = now;
    computeTarget();
    render(dt);
    still = cur === target && vel < 20 ? still + 1 : 0;
    raf = still < 30 ? requestAnimationFrame(loop) : 0;
  }
  function kick() {
    still = 0;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  addEventListener('scroll', kick, { passive: true });

  let tmr = 0;
  const rebuild = () => { clearTimeout(tmr); tmr = setTimeout(build, 120); };
  /* a phone's address bar sliding away fires resize while scrolling: not worth a rebuild */
  addEventListener('resize', () => { if (innerWidth !== builtW || Math.abs(innerHeight - vh) > 160) rebuild(); else kick(); });
  addEventListener('layoutchange', rebuild);
  addEventListener('load', build);
  if (document.fonts) document.fonts.ready.then(build);
  new ResizeObserver(rebuild).observe(document.querySelector('main'));
  document.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', rebuild, { once: true }); });

  build();
  setTimeout(build, 1700); // after the hero intro animation settles
})();
