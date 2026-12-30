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
      if (!still && c.matches(':hover')) {                             // légère inclinaison, le texte reste lisible
        c.style.setProperty('--ry', clamp((x / b.width - .5) * 12, -6, 6) + 'deg');
        c.style.setProperty('--rx', clamp((.5 - y / b.height) * 10, -5, 5) + 'deg');
      }
    }), { passive: true });
    cards.forEach(c => c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }));
  }

  /* ---------- Bouton principal : son bord se tend vers la souris, vite mais de quelques pixels ---------- */
  const mains = $$('.btn--main').filter(el => $('.leds', el));
  if (mains.length && mouse && !still) {
    const RANGE = 80, PUSH = 8, HALF = 50;                             // distance de réaction, avancée maximale, demi-largeur de la bosse
    const st = mains.map(el => {
      el.insertAdjacentHTML('afterbegin', '<svg class="pull" aria-hidden="true"><path class="pull__edge"/><rect width="100%" height="100%"/><path/></svg>');
      el.addEventListener('animationend', () => el.classList.remove('is-fed'));
      const [under, over] = $$('.pull path', el);
      return { el, under, over, box: $('.pull rect', el), p: 0, s: 0 };
    });
    let mx = -9999, my = -9999, hit = null, raf = 0, last = 0;

    // contour de la pilule, dans le sens des aiguilles d'une montre : point et direction vers l'extérieur
    const edge = (s, w, h) => {
      const r = h / 2, S = w - h, A = Math.PI * r, P = 2 * (S + A); s = ((s % P) + P) % P;
      if (s < S) return { x: r + s, y: 0, nx: 0, ny: -1 };
      if (s < S + A) { const a = (s - S) / r - Math.PI / 2; return { x: w - r + r * Math.cos(a), y: r + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }; }
      if (s < 2 * S + A) return { x: w - r - (s - S - A), y: h, nx: 0, ny: 1 };
      const a = (s - 2 * S - A) / r + Math.PI / 2; return { x: r + r * Math.cos(a), y: r + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) };
    };
    const nearest = (x, y, w, h) => {
      const r = h / 2, S = w - h, A = Math.PI * r;
      if (x > r && x < w - r) return y < r ? x - r : S + A + (w - r - x);
      let a = Math.atan2(y - r, x - (x <= r ? r : w - r));
      if (x > r) return S + r * (a + Math.PI / 2);
      if (a < 0) a += 2 * Math.PI;
      return 2 * S + A + r * (a - Math.PI / 2);
    };

    const frame = now => {
      raf = 0; const dt = last ? Math.min(40, now - last) : 16; last = now;
      const ease = ms => 1 - Math.exp(-dt / ms);
      let busy = false;
      for (const g of st) {
        const b = g.el.getBoundingClientRect(), w = g.el.offsetWidth, h = g.el.offsetHeight, r = h / 2, lx = mx - b.left, ly = my - b.top;
        const d = Math.hypot(lx - clamp(lx, r, w - r), ly - r) - r, inside = d < 3;
        const goal = !inside && d < RANGE && (!hit || hit === g.el) ? 1 - (d / RANGE) ** 2 : 0;
        if (!goal && g.p < .01) { if (g.p) { g.p = 0; g.el.classList.remove('is-near'); } continue; }
        const s1 = nearest(lx, ly, w, h), P = 2 * (w - h + Math.PI * r);
        if (!g.p) { g.s = s1; g.box.setAttribute('rx', r); g.el.classList.add('is-near'); }
        if (inside && g.p > .5) g.el.classList.add('is-fed');
        const step = goal ? (((s1 - g.s + P * 1.5) % P) - P / 2) : 0;
        g.s += step * ease(45); g.p += (goal - g.p) * ease(goal ? 45 : 70);
        if (Math.abs(goal - g.p) > .002 || Math.abs(step) > .1) busy = true;

        let path = `M${w / 2} ${r}`;
        for (let q = -24; q <= 24; q++) {
          const v = q / 24, E = edge(g.s + v * HALF, w, h), k = g.p * PUSH * Math.cos(v * Math.PI / 2) ** 3;
          path += `L${(E.x + E.nx * k).toFixed(2)} ${(E.y + E.ny * k).toFixed(2)}`;
        }
        g.under.setAttribute('d', path + 'Z'); g.over.setAttribute('d', path + 'Z');
      }
      if (busy) kick(); else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; hit = e.target.closest?.('a, button, input, select, textarea, summary') || null; kick(); }, { passive: true });
    addEventListener('scroll', kick, { passive: true });
    root.addEventListener('pointerleave', () => { mx = my = -9999; kick(); });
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

  $$('.diag').forEach(dg => {
    if (!$('.tabs', dg)) return;
    const tabs = $$('.tabs button', dg), panes = $$('.diag__out', dg), nodes = $$('.node', dg), live = $('.live', dg), flows = $$('svg [data-f]', dg);
    const go = k => {
      tabs.forEach((t, j) => t.setAttribute('aria-selected', j === k));
      panes.forEach((p, j) => p.hidden = j !== k);
      nodes.forEach((n, j) => n.classList.toggle('is-on', j <= k));
      if (!flows.length) return live.style.setProperty('--p', k / (tabs.length - 1));
      let i = 0;                                                 // maquette E6 : seuls les éléments du trajet s'allument
      flows.forEach(e => {
        const on = e.dataset.f.split(' ').includes(tabs[k].dataset.f);
        if (on && e.matches('.live')) e.style.setProperty('--k', i++);
        e.classList.toggle('is-on', on);
      });
      const box = $('.lab__scroll', dg), lit = $$('.n.is-on', dg).map(e => e.getBoundingClientRect());
      if (box.scrollWidth > box.clientWidth) {                   // mobile : amène le trajet choisi à l'écran
        const to = box.scrollLeft + Math.min(...lit.map(r => r.left)) - box.getBoundingClientRect().left - 24;
        box.scrollTo({ left: to, behavior: still ? 'auto' : 'smooth' });
      }
    };
    tabs.forEach((t, j) => {
      t.addEventListener('click', () => go(j));
      t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (j + d + tabs.length) % tabs.length; tabs[n].focus(); go(n); } });
    });
    nodes.forEach((n, j) => { n.style.cursor = 'pointer'; n.addEventListener('click', () => go(j)); });
    go(0);
  });

  /* ---------- Veille : masquer un ticket ---------- */
  const mk = $('.mask');
  if (mk) {
    const bits = $$('.mask__card button', mk), out = $('.mask__state', mk), all = $('[data-mask-all]', mk);
    bits.forEach(b => { b.dataset.v = b.textContent; });
    const draw = () => {
      const n = bits.filter(b => b.classList.contains('is-off')).length, left = bits.length - n;
      bits.forEach(b => {
        const off = b.classList.contains('is-off');
        b.textContent = off ? '[' + b.dataset.k + ']' : b.dataset.v;
        b.setAttribute('aria-pressed', off);
        b.setAttribute('aria-label', off ? b.dataset.k + ' masqué' : 'Masquer : ' + b.dataset.v);
      });
      out.textContent = left ? `${left} information${left > 1 ? 's' : ''} sensible${left > 1 ? 's' : ''} encore visible${left > 1 ? 's' : ''}` : 'Plus rien ne désigne une personne ou une machine. Il reste à utiliser un outil validé par l’entreprise.';
      all.textContent = left ? 'Tout masquer' : 'Tout afficher';
    };
    bits.forEach(b => b.addEventListener('click', () => { b.classList.toggle('is-off'); draw(); }));
    all.addEventListener('click', () => { const off = bits.some(b => !b.classList.contains('is-off')); bits.forEach(b => b.classList.toggle('is-off', off)); draw(); });
    draw();
  }

  /* ---------- Veille : filtrer les lectures ---------- */
  const fl = $('.filter');
  if (fl) {
    const btns = $$('button', fl), items = $$('.reads li');
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(o => o.setAttribute('aria-pressed', o === b));
      items.forEach(li => {
        const show = !b.dataset.f || li.dataset.t === b.dataset.f, was = !li.hidden; li.hidden = !show;
        if (show && !was && !still) li.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }));
  }

  /* ---------- Synthèse : détail d'une case ---------- */
  const syn = $('.syn');
  if (syn) {
    const out = $('.syn__out'), btns = $$('td button', syn), trs = $$('tr', syn);
    const col = c => trs.forEach(tr => { const k = tr.children; if (k.length > 2) k[c].classList.add('is-col'); });
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(o => o.setAttribute('aria-pressed', o === b));
      $$('.is-row, .is-col', syn).forEach(e => e.classList.remove('is-row', 'is-col'));
      const td = b.closest('td'), tr = td.parentElement;
      tr.classList.add('is-row'); col([...tr.children].indexOf(td));
      const h = document.createElement('h3'), p = document.createElement('p'), ul = document.createElement('ul');
      h.textContent = b.dataset.t + ' : ' + td.dataset.c.toLowerCase(); p.textContent = b.dataset.p;
      b.dataset.s.split('|').forEach(s => { const li = document.createElement('li'); li.textContent = s; ul.append(li); });
      out.replaceChildren(h, p, ul);
      if (!still) out.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (innerWidth <= 900) out.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    }));
  }
})();
