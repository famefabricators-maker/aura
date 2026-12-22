/* Aura Deck — karta Ekran: obraz monitora na żywo i sterowanie dotykiem.
   Stuknięcie = klik w tym miejscu, przytrzymanie = prawy klik, przytrzymanie i ruch = przeciąganie,
   jeden palec = przewijanie, dwa palce = powiększanie i przesuwanie obrazu. */
(() => {
  const view = $('#view'), cv = $('#viewCv'), cx = cv.getContext('2d', { alpha: false });
  let state = 'idle', asked = false, z = 1, ox = 0, oy = 0, hi = false, iw = 0, ih = 0;
  const TEXT = {
    idle: L('Zobacz monitor komputera na telefonie i klikaj palcem.\nObróć telefon, żeby obraz był większy.', 'See the computer’s monitor on your phone and tap to click.\nTurn the phone sideways for a bigger picture.'),
    ask: L('Zatwierdź na komputerze: na wyspie pojawiło się pytanie.', 'Approve it on the computer: the island is asking.'),
    no: L('Komputer odmówił. Spróbuj ponownie za chwilę.', 'The computer said no. Try again in a moment.'),
    stopped: L('Podgląd zatrzymano na komputerze.', 'Viewing was stopped on the computer.'), busy: L('Ekran ogląda teraz inny telefon.', 'Another phone is viewing the screen.'),
    off: L('Nie udało się pobrać obrazu ekranu.', 'Couldn’t get the screen image.'), lost: L('Brak połączenia z komputerem…', 'No connection to the computer…'),
  };
  const raw = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function show() { const live = state === 'on'; view.classList.toggle('live', live); $('#main').classList.toggle('viewing', live && tab === 'screen'); if (!live) { $('#viewText').textContent = TEXT[state] || TEXT.idle; $('#viewAsk').style.display = state === 'ask' || state === 'lost' ? 'none' : ''; } }
  window.screenState = s => { if (s === 'lost' && state === 'idle') return; state = s; if (s === 'on') { z = 1; ox = oy = 0; hi = false; } else if (s !== 'ask' && s !== 'lost') asked = false; show(); };
  // karta schowana albo telefon zgaszony: komputer przestaje wysyłać obraz; powrót wznawia podgląd (o ile zgoda trwa)
  window.screenTab = () => { const here = tab === 'screen' && !document.hidden; if (!here) { if (state === 'on' || state === 'ask') { raw({ t: 'screen', on: false }); if (state === 'ask') asked = false; state = 'idle'; } showKb(false); } else if (asked && state !== 'on') raw({ t: 'screen', on: true }); show(); };
  window.screenHello = () => { if (state === 'lost') state = 'idle'; window.screenTab(); };
  $('#viewAsk').onclick = () => { buzz(10); asked = true; send({ t: 'screen', on: true }); };

  // ---------- obraz ----------
  let busy = false, next = null;
  window.onScreenFrame = async buf => {
    if (busy) { next = buf; raw({ t: 'f' }); return; }
    busy = true;
    try { const b = await createImageBitmap(new Blob([buf], { type: 'image/jpeg' })); if (b.width !== iw || b.height !== ih) { cv.width = iw = b.width; cv.height = ih = b.height; layout(); } cx.drawImage(b, 0, 0); b.close(); } catch {}
    busy = false; raw({ t: 'f' });
    if (next) { const n = next; next = null; draw2(n); }
  };
  const draw2 = async buf => { try { const b = await createImageBitmap(new Blob([buf], { type: 'image/jpeg' })); if (b.width === iw) cx.drawImage(b, 0, 0); b.close(); } catch {} };
  const fit = () => { const r = view.getBoundingClientRect(); const s = iw ? Math.min(r.width / iw, r.height / ih) : 1; return { r, s, w: iw * s, h: ih * s }; };
  function layout() {
    if (!iw) return; const f = fit(), w = f.w * z, h = f.h * z;
    const lim = (o, size, box) => size <= box ? (box - size) / 2 : Math.min(0, Math.max(box - size, o)); // mniejszy od pola: na środku, większy: bez pustych brzegów
    ox = lim(ox, w, f.r.width); oy = lim(oy, h, f.r.height);
    cv.style.transform = `translate(${ox}px, ${oy}px) scale(${f.s * z})`;
    const want = z > 1.5; if (want !== hi) { hi = want; raw({ t: 'vw', hi }); }
  }
  new ResizeObserver(layout).observe(view);
  const at = (x, y) => { const f = fit(); return { x: (x - f.r.left - ox) / (f.w * z), y: (y - f.r.top - oy) / (f.h * z) }; };
  const inside = p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;

  // ---------- dotyk ----------
  const pts = new Map(); let g = null, last = null, sendT = 0, pend = null, accS = 0, accH = 0;
  const move = p => { pend = p; if (!sendT) sendT = requestAnimationFrame(() => { sendT = 0; if (pend) raw({ t: 'p', ...pend }); pend = null; }); };
  const wheel = (dx, dy) => { accS += dy * 2.4; accH -= dx * 2.4; const y = Math.trunc(accS), x = Math.trunc(accH); if (Math.abs(y) + Math.abs(x) < 4) return; accS -= y; accH -= x; raw({ t: 's', y, x }); };
  const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  view.addEventListener('pointerdown', e => {
    if (state !== 'on') return; e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      const p = at(e.clientX, e.clientY); g = { x: e.clientX, y: e.clientY, p, mode: inside(p) ? 'tap' : 'none' };
      g.timer = setTimeout(() => { if (g && g.mode === 'tap') { g.mode = 'hold'; buzz(20); view.classList.add('hold'); } }, 430);
    } else if (pts.size === 2 && g) { clearTimeout(g.timer); view.classList.remove('hold'); if (g.mode === 'drag') raw({ t: 'p', ...at(g.x, g.y), d: 0 }); g.mode = 'pinch'; g.m = mid(); }
  });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !g) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (g.mode === 'pinch' && pts.size === 2) {
      const m = mid(), r = view.getBoundingClientRect(), nz = Math.max(1, Math.min(6, z * m.d / g.m.d)), k = nz / z;
      ox = m.x - r.left - (g.m.x - r.left - ox) * k; oy = m.y - r.top - (g.m.y - r.top - oy) * k; z = nz; g.m = m; layout(); return;
    }
    const far = Math.hypot(e.clientX - g.x, e.clientY - g.y) > 9;
    if (g.mode === 'tap' && far) { clearTimeout(g.timer); g.mode = 'scroll'; raw({ t: 'p', x: g.p.x, y: g.p.y }); } // przewija to, co jest pod palcem
    else if (g.mode === 'hold' && far) { g.mode = 'drag'; raw({ t: 'p', x: g.p.x, y: g.p.y, d: 1 }); }
    if (g.mode === 'scroll') wheel(dx, dy);
    else if (g.mode === 'drag') { g.x = e.clientX; g.y = e.clientY; move(at(e.clientX, e.clientY)); }
  });
  const end = e => {
    if (!pts.delete(e.pointerId) || !g) return; if (pts.size) return;
    clearTimeout(g.timer); view.classList.remove('hold');
    const ok = e.type === 'pointerup', now = e.timeStamp;
    if (g.mode === 'drag') { pend = null; raw({ t: 'p', ...at(e.clientX, e.clientY), d: 0 }); }
    else if (ok && g.mode === 'hold') raw({ t: 'p', x: g.p.x, y: g.p.y, c: 'r' });
    else if (ok && g.mode === 'tap') {
      let p = g.p; if (last && now - last.t < 450 && Math.hypot(g.x - last.x, g.y - last.y) < 26) p = last.p; // drugie stuknięcie trafia dokładnie w to samo miejsce = dwuklik
      raw({ t: 'p', x: p.x, y: p.y, c: 'l' }); buzz(8); last = { t: now, x: g.x, y: g.y, p };
    }
    g = null;
  };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);

  // ---------- pisanie ----------
  const bar = $('#viewType'), inp = $('#viewInput');
  function showKb(on) { bar.classList.toggle('on', on); $('#viewKb').classList.toggle('on', on); if (on) inp.focus(); else inp.blur(); }
  $('#viewKb').onclick = () => { buzz(8); showKb(!bar.classList.contains('on')); };
  bar.onsubmit = e => { e.preventDefault(); if (!inp.value) return void send({ t: 'k', k: 'enter' }); if (send({ t: 'text', s: inp.value })) { inp.value = ''; buzz(12); } inp.focus(); };
  show(); window.screenTab();
})();
