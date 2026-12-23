/* Napisy na środku ekranu: każdy wers w innym stylu (krój, układ, ruch). LRCLIB daje tylko czas całych wersów,
   więc moment każdego słowa jest liczony z jego długości. Ten sam wers wygląda zawsze tak samo — także po cofnięciu. */
(function (root) {
  const STYLES = ['stack', 'poster', 'solo', 'brush', 'serif', 'wave', 'echo'];
  const CAP = { stack: 5, poster: 7, solo: 1, brush: 6, serif: 6, wave: 4, echo: 1 }; // ile słów naraz na ekranie
  const rng = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
  // wersy z czasem → plansze: { t, end, style, seed, words: [{ w, t }] }
  function plan(lines, seed) {
    const cards = []; let prev = '', bag = STYLES.slice(); const br = rng('kolejność ' + seed);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(br() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    lines.forEach((l, i) => {
      const words = l.text.replace(/[♪♫]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 40); if (!words.length) return;
      const room = i + 1 < lines.length ? Math.max(0.3, lines[i + 1].t - l.t) : 6;
      const dur = Math.min(room * 0.9, words.length * 0.55 + 0.5), each = dur / words.length;
      // po jednym słowie tylko przy krótkich wersach i gdy starczy czasu na przeczytanie
      const ok = STYLES.filter(s => s !== prev && (CAP[s] > 1 || (words.length <= 4 && each > 0.34)) && (s !== 'wave' || l.text.length < 44));
      // najdawniej użyty z pasujących: style chodzą w kółko, w kolejności innej dla każdego utworu
      const style = prev = bag.find(s => ok.includes(s)); bag = [...bag.filter(s => s !== style), style]; const cap = CAP[style], n = Math.ceil(words.length / cap), per = Math.ceil(words.length / n);
      const total = words.reduce((a, w) => a + w.length + 2.5, 0); let at = 0;
      const timed = words.map(w => { const t = l.t + dur * at / total; at += w.length + 2.5; return { w, t }; });
      for (let k = 0; k < timed.length; k += per) cards.push({ t: timed[k].t, end: l.t + Math.min(room, dur + 1.6), style, seed: seed + i + ':' + k, words: timed.slice(k, k + per) });
    });
    cards.forEach((c, i) => { if (cards[i + 1]) c.end = Math.min(c.end, cards[i + 1].t); });
    return cards;
  }
  const at = (cards, p) => { let a = 0, b = cards.length - 1, f = -1; while (a <= b) { const m = (a + b) >> 1; if (cards[m].t <= p) { f = m; a = m + 1; } else b = m - 1; } return f; };
  // przerwa bez śpiewu dłuższa niż 4 s: wraca okładka
  const singing = (cards, p) => { const i = at(cards, p), c = cards[i], n = cards[i + 1]; return !!((c && p < c.end) || (n && n.t - p < 0.8) || (c && n && n.t - c.end < 4)); };
  if (typeof module !== 'undefined') { module.exports = { plan, at, singing, STYLES, CAP }; return; }

  // ---------- rysowanie ----------
  const box = () => document.querySelector('#kin'), SPRING = 'cubic-bezier(.2,1.5,.4,1)', OUT = 'cubic-bezier(.2,.8,.2,1)';
  let cur = null, cards = [];
  const el = (c, cls, t) => { const n = document.createElement(c); n.className = cls; if (t != null) n.textContent = t; return n; };
  // podział na wiersze: stos = słowo na wiersz, reszta — wiersze podobnej długości
  function rows(c, r) {
    const w = c.words; if (c.style === 'stack') return w.map(x => [x]); if (c.style === 'solo' || c.style === 'echo' || c.style === 'wave') return [w];
    const n = Math.min(w.length, c.style === 'poster' ? Math.max(2, Math.ceil(w.length / 2)) : Math.max(1, Math.ceil(w.length / 2.6))), len = w.reduce((a, x) => a + x.w.length, 0) / n, out = [[]]; let sum = 0;
    for (const x of w) { if (sum >= len * out.length - 1 && out.length < n && out[out.length - 1].length) out.push([]); out[out.length - 1].push(x); sum += x.w.length; }
    return out;
  }
  function build(c) {
    const r = rng(c.seed), k = el('div', 'k ' + c.style), st = c.style; c.nodes = [];
    const hot = c.words.reduce((a, x, i) => (x.w.length > c.words[a].w.length ? i : a), 0); // najdłuższe słowo w kolorze okładki
    for (const row of rows(c, r)) {
      const R = el('div', 'r'); k.append(R);
      for (const x of row) {
        const w = el('span', 'w' + (c.words[hot] === x ? ' hot' : '')); w.dataset.w = x.w;
        if (st === 'solo' || st === 'wave') [...x.w].forEach((ch, i, a) => { const l = el('span', 'l', ch); w.append(l); if (st === 'solo') { const m = i - (a.length - 1) / 2; l.style.transform = `translateY(${(Math.abs(m) * Math.abs(m) * 0.022).toFixed(3)}em) rotate(${(m * 2.6 + (r() - 0.5) * 3).toFixed(1)}deg)`; } });
        else w.textContent = x.w;
        if (st === 'brush') { w.style.rotate = ((r() - 0.5) * 11).toFixed(1) + 'deg'; w.style.translate = `0 ${((r() - 0.5) * 0.22).toFixed(2)}em`; }
        if (st === 'serif' && r() < 0.4) w.style.fontSize = '.72em';
        R.append(w); c.nodes.push({ n: w, t: x.t, on: false });
      }
    }
    const b = box(); b.append(k); fit(k, st, r, b.clientWidth, b.clientHeight);
    const tilt = st === 'solo' || st === 'wave' || st === 'echo' ? 0 : (r() - 0.5) * 9;
    c.base = `translate(-50%, -50%) rotate(${(tilt * 0.35).toFixed(1)}deg) rotateY(${(tilt * 1.6).toFixed(1)}deg)`; k.style.transform = c.base; c.node = k;
    // plansza przez cały czas lekko podjeżdża do widza
    k.animate([{ transform: c.base + ' scale(.97)' }, { transform: c.base + ' scale(1.05)' }], { duration: Math.max(900, (c.end - c.t) * 1000), fill: 'forwards', easing: 'linear' });
    if (st === 'wave') k.querySelectorAll('.l').forEach((l, i) => l.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-.13em)' }, { transform: 'translateY(0)' }], { duration: 900, delay: i * 70, iterations: Infinity, easing: 'ease-in-out' }));
  }
  // wielkość: stos i plakat — każdy wiersz ma własną, tak by blok wypełnił środek ekranu; reszta — jedna wspólna
  function fit(k, st, r, W, H) {
    const rs = [...k.children], ws = rs.map(x => x.offsetWidth || 1), maxW = W * 0.8, maxH = H * (st === 'solo' || st === 'echo' ? 0.42 : 0.7); let size;
    if (st === 'poster' || st === 'stack') { const col = Math.min(maxW, H * (st === 'stack' ? 0.62 : 0.85)); size = ws.map(w => Math.min(col / w * 100, H * (st === 'stack' ? 0.2 : 0.3)) * (st === 'stack' ? 0.72 + r() * 0.28 : 1)); }
    else { const s = Math.min(maxW / Math.max(...ws) * 100, H * (st === 'solo' || st === 'echo' ? 0.38 : st === 'wave' ? 0.2 : 0.25)); size = ws.map(() => s); }
    rs.forEach((x, i) => { x.style.fontSize = size[i].toFixed(1) + 'px'; });
    const s = Math.min(1, maxH / k.offsetHeight, maxW / k.offsetWidth); if (s < 1) rs.forEach((x, i) => { x.style.fontSize = (size[i] * s).toFixed(1) + 'px'; });
  }
  const IN = {
    stack: (r) => [[{ opacity: 0, transform: `translate3d(${(r() - 0.5) * 1.4}em, .5em, 260px) scale(1.5)`, filter: 'blur(10px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], 300, SPRING],
    poster: (r) => [[{ opacity: 0, transform: `translateX(${r() < 0.5 ? -0.9 : 0.9}em) skewX(-14deg)` }, { opacity: 1, transform: 'none' }], 280, OUT],
    solo: () => [[{ opacity: 0, transform: 'scale(2.1) rotate(-7deg)' }, { opacity: 1, transform: 'none' }], 260, SPRING],
    brush: () => [[{ opacity: 0, clipPath: 'inset(-20% 100% -20% 0)' }, { opacity: 1, clipPath: 'inset(-20% -10% -20% -10%)' }], 320, OUT],
    serif: () => [[{ opacity: 0, transform: 'translateY(.55em) rotateX(-70deg)' }, { opacity: 1, transform: 'none' }], 460, OUT],
    wave: () => [[{ opacity: 0, transform: 'translateY(1em) scale(.6)' }, { opacity: 1, transform: 'none' }], 380, SPRING],
    echo: () => [[{ opacity: 0, transform: 'scaleY(.05)' }, { opacity: 1, transform: 'none' }], 240, SPRING],
  };
  function leave(c) { const k = c.node; if (!k) return; c.node = null; k.animate([{ opacity: 1, filter: 'blur(0)', transform: getComputedStyle(k).transform }, { opacity: 0, filter: 'blur(12px)', transform: c.base + (c.style === 'solo' || c.style === 'echo' ? ' scale(1.35)' : ' scale(.86) translateY(-4%)') }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => k.remove(); }
  const Kin = {
    set(lines, seed) { Kin.clear(); cards = lines ? plan(lines, seed || '') : []; },
    clear() { if (cur) leave(cur); cur = null; },
    singing: p => cards.length > 0 && singing(cards, p),
    // p = miejsce w utworze (s); zwraca true, gdy weszła nowa plansza
    tick(p) {
      const c = cards[at(cards, p)], show = c && p < c.end + 0.02 ? c : null; let fresh = false;
      if (show !== cur) { if (cur) leave(cur); cur = show; if (cur) { build(cur); fresh = true; } }
      if (cur) for (const x of cur.nodes) if (!x.on && x.t <= p + 0.05) { x.on = true; const [f, d, e] = IN[cur.style](rng(cur.seed + x.t)); x.n.animate(f, { duration: d, easing: e }); x.n.style.opacity = 1; }
      return fresh;
    },
    refit() { if (cur) { const c = cur; cur = null; c.node && c.node.remove(); c.node = null; } },
  };
  root.Kin = Kin;
})(typeof window !== 'undefined' ? window : globalThis);
