/* Interactions du portfolio. Aucune bibliothèque externe. */
(function () {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Thème clair / sombre, transition en encre ---------- */
  const toggle = $('.daynight');
  const label = () => toggle && toggle.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre');
  label();

  function inkFrames(cx, cy) {
    const W = innerWidth, H = innerHeight, N = 620, K = 20;
    const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const ph = Array.from({ length: 8 }, () => Math.random() * 6.283);
    const out = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K, R = far * 1.7 * Math.pow(t, 1.3), pts = [];
      for (let i = 0; i < N; i++) {
        const a = i / N * 6.28318;
        const w = a + .10 * Math.sin(5 * a + ph[3] + t * 2) + .05 * Math.sin(11 * a + ph[5] - t * 3);
        const soft = .09 * Math.sin(2 * a + ph[0] + t) + .07 * Math.sin(5 * a + ph[1] - t * 1.6);
        const lobes = .055 * Math.sin(13 * w + ph[2]) + .035 * Math.sin(27 * w + ph[4] + t * 3);
        const drip = .2 * Math.pow(1 - Math.abs(Math.sin(8.5 * w + ph[7])), 5) + .1 * Math.pow(1 - Math.abs(Math.sin(19.5 * w + ph[6])), 4);
        const r = R * (.8 + soft + lobes + drip);
        const b = a + .055 * Math.sin(r / 130 + 3 * a + ph[6]) * Math.min(1, r / 300);   // volutes
        pts.push((cx + Math.cos(b) * r).toFixed(1) + 'px ' + (cy + Math.sin(b) * r).toFixed(1) + 'px');
      }
      out.push('polygon(' + pts.join(',') + ')');
    }
    return out;
  }

  if (toggle) toggle.addEventListener('click', async () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      label(); if (window.paintSilk) paintSilk();
    };
    if (!document.startViewTransition || still) return apply();
    const b = toggle.getBoundingClientRect();
    root.classList.add('inking');
    const vt = document.startViewTransition(apply);
    try {
      await vt.ready;
      root.animate({ clipPath: inkFrames(b.left + b.width / 2, b.top + b.height / 2) },
        { duration: 1250, easing: 'cubic-bezier(.45,.05,.5,1)', fill: 'both', pseudoElement: '::view-transition-new(root)' });
      await vt.finished;
    } catch (e) {} finally { root.classList.remove('inking'); }
  });

  /* ---------- Menu mobile ---------- */
  const burger = $('.burger'), nav = $('.nav');
  if (burger) {
    const set = o => { nav.classList.toggle('is-open', o); burger.setAttribute('aria-expanded', o); };
    burger.addEventListener('click', () => set(!nav.classList.contains('is-open')));
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    document.addEventListener('click', e => { if (!e.target.closest('.top')) set(false); });
  }

  /* ---------- Couleur qui part du curseur ---------- */
  $$('.btn--line, .miss a').forEach(el => ['pointerenter', 'pointerleave'].forEach(ev => el.addEventListener(ev, e => {
    const b = el.getBoundingClientRect();
    el.style.setProperty('--px', e.clientX - b.left + 'px'); el.style.setProperty('--py', e.clientY - b.top + 'px');
  })));

  /* ---------- Cartes en verre ---------- */
  const cards = $$('.card');
  if (cards.length && mouse) {
    addEventListener('pointermove', e => cards.forEach(c => {
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
      if (!still && c.matches(':hover')) {
        c.style.setProperty('--ry', clamp((x / b.width - .5) * 22, -12, 12) + 'deg');
        c.style.setProperty('--rx', clamp((.5 - y / b.height) * 18, -10, 10) + 'deg');
      }
    }), { passive: true });
    cards.forEach(c => c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }));
  }

  /* ---------- Câbles réseau qui se tendent vers le curseur ---------- */
  const ports = $$('[data-cable]');
  if (ports.length && mouse && !still) {
    const cv = document.createElement('canvas'); cv.id = 'cables'; cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    const x = cv.getContext('2d'); let dpr = 1, raf = 0, mx = -9999, my = -9999;
    const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; };
    fit(); addEventListener('resize', fit);
    const RANGE = 230, REACH = 185, L = 6;
    const st = ports.map(el => ({ el, tx: 0, ty: 0, vx: 0, vy: 0, len: 0, live: false, lag: Array.from({ length: L }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })) }));

    function step(now) {
      raf = 0; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
      let busy = false;
      const css = getComputedStyle(root), ink = css.getPropertyValue('--ink').trim(), acc = css.getPropertyValue('--accent').trim();
      for (const s of st) {
        const b = s.el.getBoundingClientRect();
        if (b.bottom < -300 || b.top > innerHeight + 300) { s.live = false; s.el.classList.remove('is-linked'); continue; }
        const r = b.height / 2;
        const ax0 = clamp(mx, b.left + r, b.right - r), ay0 = b.top + r;              // axe de la pilule
        let dx = mx - ax0, dy = my - ay0; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const ex = ax0 + dx * (r - 3), ey = ay0 + dy * (r - 3), gap = d - r;          // point de sortie
        const over = gap <= 4, want = !over && gap < RANGE;
        s.el.classList.toggle('is-linked', over);
        const reach = Math.min(gap - 10, REACH);
        const gx = want ? ex + dx * reach : (s.ex ?? ex), gy = want ? ey + dy * reach : (s.ey ?? ey);
        if (want) { s.ex = ex; s.ey = ey; }
        if (!s.live) { if (!want) continue; s.live = true; s.tx = ex; s.ty = ey; s.vx = s.vy = 0; s.lag.forEach(l => { l.x = ex; l.y = ey; l.vx = l.vy = 0; }); }
        s.vx = (s.vx + (gx - s.tx) * .16) * .68; s.vy = (s.vy + (gy - s.ty) * .16) * .68;
        s.tx += s.vx; s.ty += s.vy;
        const ox = s.ex, oy = s.ey, len = Math.hypot(s.tx - ox, s.ty - oy);
        if (!want && len < 5) { s.live = false; continue; }
        busy = true;
        const ux = (s.tx - ox) / (len || 1), uy = (s.ty - oy) / (len || 1), nx = -uy, ny = ux;
        const slack = 1 - clamp(len / REACH, 0, 1);
        const deep = s.el.closest('.deep');
        s.lag.forEach((l, i) => {
          const k = (i - (L - 1) / 2), wob = Math.sin(now / 420 + i * 1.9) * (4 + 16 * slack);
          const hx = (ox + s.tx) / 2 + nx * (k * 9 * (.5 + slack) + wob), hy = (oy + s.ty) / 2 + ny * (k * 9 * (.5 + slack) + wob) + 22 * slack;
          l.vx = (l.vx + (hx - l.x) * (.09 + i * .012)) * .8; l.vy = (l.vy + (hy - l.y) * (.09 + i * .012)) * .8; l.x += l.vx; l.y += l.vy;
          x.beginPath(); x.moveTo(ox + nx * k * 6.5 - ux * 4, oy + ny * k * 6.5 - uy * 4);
          x.quadraticCurveTo(l.x, l.y, s.tx - ux * 16 + nx * k * 1.5, s.ty - uy * 16 + ny * k * 1.5);
          x.lineWidth = i === 2 ? 3.4 : 1.4 + (i % 3) * .7; x.lineCap = 'round';
          x.strokeStyle = i === 2 ? acc : (deep ? '#e6ebef' : ink); x.stroke();
        });
        /* prise RJ45 */
        const sc = clamp(len / 40, 0, 1);
        x.save(); x.translate(s.tx, s.ty); x.rotate(Math.atan2(uy, ux)); x.scale(sc, sc);
        x.lineWidth = 2; x.strokeStyle = deep ? '#0c1424' : '#111c33'; x.fillStyle = acc;
        x.beginPath(); x.roundRect(-22, -6, 10, 12, 3); x.fill(); x.stroke();
        x.fillStyle = '#f5f8fa'; x.beginPath(); x.roundRect(-13, -9, 22, 18, 2.5); x.fill(); x.stroke();
        x.beginPath(); x.roundRect(-10, -3, 12, 6, 1.5); x.stroke();
        x.strokeStyle = '#d99a00'; x.lineWidth = 1.5;
        for (let c = -6; c <= 6; c += 3) { x.beginPath(); x.moveTo(4, c); x.lineTo(8, c); x.stroke(); }
        x.restore();
      }
      if (busy) kick();
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; kick(); }, { passive: true });
    addEventListener('scroll', kick, { passive: true });
    document.addEventListener('pointerleave', () => { mx = my = -9999; kick(); });
  }

  /* ---------- Copier le lien / imprimer ---------- */
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const url = new URL('index.html', location.href).href.replace(/index\.html$/, '');
    try { await navigator.clipboard.writeText(url); }
    catch (e) { const t = document.createElement('textarea'); t.value = url; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.classList.add('is-done'); setTimeout(() => b.classList.remove('is-done'), 2200);
  }));
  $$('[data-print]').forEach(b => b.addEventListener('click', () => print()));

  /* ---------- Entreprise : la rue ---------- */
  const street = $('.street');
  if (street) {
    const items = $$('.data li', street).map(li => ({ name: li.dataset.n, short: li.dataset.s, n: +li.dataset.v, out: 'out' in li.dataset }));
    const NS = 'http://www.w3.org/2000/svg', svg = $('svg', street), read = $('.street__read', street), base = read.innerHTML;
    const mk = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.append(e); return e; };
    const C = 4, w = 6.4, h = 8.5, gx = 3.6, gy = 5.5, pad = 5.5, bw = C * w + (C - 1) * gx + pad * 2, ground = 196;
    let X = 2;
    items.forEach((it, i) => {
      if (it.out && !items[i - 1].out) X += 26;
      const wins = Math.max(1, Math.round(it.n / 100)), fl = Math.ceil(wins / C), H = fl * (h + gy) + 10, top = ground - H;
      const g = mk('g', { class: 'bld' }, svg);
      mk('rect', { x: X, y: 0, width: bw, height: 222, fill: 'transparent' }, g);
      mk('path', { class: 'roof', d: `M${X - 1} ${top}l5-11h${bw - 8}l5 11z` }, g);
      mk('rect', { class: 'roof', x: X + bw * .68, y: top - 18, width: 5, height: 12 }, g);
      mk('rect', { class: 'wall', x: X, y: top, width: bw, height: H }, g);
      for (let k = 0; k < fl * C; k++) {
        const c = k % C, f = Math.floor(k / C), lit = k < wins;
        const r = mk('rect', { x: X + pad + c * (w + gx), y: ground - 5 - h - f * (h + gy), width: w, height: h, rx: .8 }, g);
        if (lit) { r.setAttribute('class', 'win'); r.style.transitionDelay = (Math.random() * 1.1).toFixed(2) + 's'; }
        else r.setAttribute('fill', 'rgba(0,0,0,.22)');
      }
      mk('text', { x: X + bw / 2, y: ground + 18 }, g).textContent = it.short;
      const show = () => {
        $$('.win', svg).forEach(r => r.style.transitionDelay = '0s');
        $$('.bld.is-on', svg).forEach(o => o.classList.remove('is-on'));
        g.classList.add('is-on'); street.classList.add('has-on');
        read.innerHTML = `${it.name} : <b>${it.n.toLocaleString('fr-FR')}</b> logements`;
      };
      g.addEventListener('pointerenter', show); g.addEventListener('click', show);
      X += bw + 5.6;
    });
    svg.setAttribute('viewBox', `0 0 ${X} 222`);
    mk('rect', { x: 0, y: ground, width: X, height: 2.5, fill: '#8fa3ba' }, svg);
    svg.addEventListener('pointerleave', e => {
      if (e.pointerType === 'touch') return;
      street.classList.remove('has-on'); $$('.bld.is-on', svg).forEach(o => o.classList.remove('is-on')); read.innerHTML = base;
    });
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { street.classList.add('is-lit'); o.disconnect(); } }, { threshold: .3 }).observe(svg);
  }

  /* ---------- Mission 1 : vue éclatée ---------- */
  const ex = $('.explode');
  if (ex) {
    const stack = $('.stack', ex), plates = $$('.plate', ex), steps = $$('.steps li', ex);
    let q = 0;
    const upd = () => {
      q = 0;
      const narrow = innerWidth <= 900, line = innerHeight * (narrow ? .68 : .5);
      const b = ex.getBoundingClientRect();
      stack.style.setProperty('--open', clamp((innerHeight * .75 - b.top) / (innerHeight * .75), 0, 1).toFixed(3));
      let best = 0, bd = 1e9;
      steps.forEach((s, i) => { const r = s.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - line); if (d < bd) { bd = d; best = i; } });
      steps.forEach((s, i) => s.classList.toggle('is-on', i === best));
      plates.forEach(p => p.classList.toggle('is-on', +p.style.getPropertyValue('--i') === best));
    };
    const req = () => { if (!q) q = requestAnimationFrame(upd); };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); upd();
  }

  const check = $('.check');
  if (check) {
    const boxes = $$('input', check), out = $('.state span'), bar = $('.state i');
    const upd = () => {
      const n = boxes.filter(b => b.checked).length;
      bar.style.setProperty('--p', n / boxes.length * 100 + '%');
      out.textContent = n === boxes.length ? 'Poste prêt à être remis' : n ? `${n} contrôle${n > 1 ? 's' : ''} sur ${boxes.length}` : 'Cochez les contrôles un par un';
    };
    boxes.forEach(b => b.addEventListener('change', upd)); upd();
  }

  /* ---------- Mission 2 : ticket ---------- */
  const tz = $('.ticket-zone');
  if (tz) {
    const btns = $$('.states button', tz), txt = $('.ticket__txt', tz), pill = $('.pill', tz), next = $('[data-next]', tz), nl = $('[data-next] span', tz);
    let i = 0;
    const go = k => {
      i = k;
      btns.forEach((b, j) => { b.setAttribute('aria-selected', j === k); b.classList.toggle('was', j < k); });
      txt.textContent = btns[k].dataset.d; pill.textContent = btns[k].textContent;
      nl.textContent = k === btns.length - 1 ? 'Recommencer' : 'Étape suivante';
      if (!still) [txt, pill].forEach(e => e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }));
    };
    btns.forEach((b, j) => b.addEventListener('click', () => go(j)));
    next.addEventListener('click', () => go((i + 1) % btns.length));
    go(0);
  }

  const mxr = $('.matrix');
  if (mxr) {
    const out = $('.matrix__out');
    const P = { 1: ['Critique', 'À traiter immédiatement, avant toute autre demande, en prévenant les personnes touchées.'], 2: ['Haute', 'À prendre en charge dès que possible, dans la journée.'], 3: ['Moyenne', 'À planifier après les urgences, en donnant un délai à l’utilisateur.'], 4: ['Basse', 'À traiter dans l’ordre d’arrivée.'], 5: ['Planifiée', 'À regrouper avec d’autres demandes du même type.'] };
    const btns = $$('button', mxr);
    const pick = b => {
      btns.forEach(o => o.setAttribute('aria-pressed', o === b));
      const p = b.dataset.p; out.innerHTML = `<b>Priorité ${p} : ${P[p][0].toLowerCase()}</b>${P[p][1]}`;
    };
    btns.forEach(b => b.addEventListener('click', () => pick(b)));
    pick(btns[5]);
  }

  const dg = $('.diag');
  if (dg) {
    const tabs = $$('.tabs button', dg), panes = $$('.diag__out', dg), nodes = $$('.node', dg), live = $('.live', dg);
    const go = k => {
      tabs.forEach((t, j) => t.setAttribute('aria-selected', j === k));
      panes.forEach((p, j) => p.hidden = j !== k);
      nodes.forEach((n, j) => n.classList.toggle('is-on', j <= k));
      live.style.setProperty('--p', k / (tabs.length - 1));
    };
    tabs.forEach((t, j) => {
      t.addEventListener('click', () => go(j));
      t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (j + d + tabs.length) % tabs.length; tabs[n].focus(); go(n); } });
    });
    nodes.forEach((n, j) => { n.style.cursor = 'pointer'; n.addEventListener('click', () => go(j)); });
    go(0);
  }
})();
