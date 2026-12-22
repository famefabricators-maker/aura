/* Aura Deck — karta Ekran: obraz monitora na żywo i sterowanie.
   Kursor (domyślnie): cały obraz jest gładzikiem — palec przesuwa kursor, stuknięcie klika, obraz jedzie za kursorem;
   dwa palce przewijają albo powiększają; duże przyciski Lewy / Prawy (przytrzymany Lewy i ruch = przeciąganie).
   Dotyk: stuknięcie klika dokładnie pod palcem, przytrzymanie = prawy klik, jeden palec przewija, dwa powiększają. */
(() => {
  const view = $('#view'), cv = $('#viewCv'), cx = cv.getContext('2d', { alpha: false });
  const c = { x: 0.5, y: 0.5 }; // kursor na ekranie komputera (ułamki)
  let state = 'idle', asked = false, z = 1, ox = 0, oy = 0, iw = 0, ih = 0, g = null;
  const TEXT = {
    idle: L('Zobacz monitor komputera na telefonie i steruj nim palcem.\nObróć telefon, żeby obraz był większy.', 'See the computer’s monitor on your phone and control it with your finger.\nTurn the phone sideways for a bigger picture.'),
    ask: L('Zatwierdź na komputerze: na wyspie pojawiło się pytanie.', 'Approve it on the computer: the island is asking.'),
    no: L('Komputer odmówił. Spróbuj ponownie za chwilę.', 'The computer said no. Try again in a moment.'),
    stopped: L('Podgląd zatrzymano na komputerze.', 'Viewing was stopped on the computer.'), busy: L('Ekran ogląda teraz inny telefon.', 'Another phone is viewing the screen.'),
    off: L('Nie udało się pobrać obrazu ekranu.', 'Couldn’t get the screen image.'), lost: L('Brak połączenia z komputerem…', 'No connection to the computer…'),
  };
  const raw = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  function show() { const live = state === 'on'; view.classList.toggle('live', live); $('#main').classList.toggle('viewing', live && tab === 'screen'); if (!live) { $('#viewText').textContent = TEXT[state] || TEXT.idle; $('#viewAsk').style.display = state === 'ask' || state === 'lost' ? 'none' : ''; } }
  window.screenState = s => { if (s === 'lost' && state === 'idle') return; state = s; if (s === 'on') { iw = 0; regKey = ''; tip(); } else if (s !== 'ask' && s !== 'lost') asked = false; show(); };
  // karta schowana albo telefon zgaszony: komputer przestaje wysyłać obraz; powrót wznawia podgląd (o ile zgoda trwa)
  window.screenTab = () => { const here = tab === 'screen' && !document.hidden; if (!here) { if (state === 'on' || state === 'ask') { raw({ t: 'screen', on: false }); if (state === 'ask') asked = false; state = 'idle'; } showKb(false); } else if (asked && state !== 'on') raw({ t: 'screen', on: true }); show(); };
  window.screenHello = () => { if (state === 'lost') state = 'idle'; window.screenTab(); };
  $('#viewAsk').onclick = () => { buzz(10); asked = true; send({ t: 'screen', on: true }); };

  // ---------- obraz ----------
  // Płótno ma rozmiar całego ekranu, a komputer dosyła oglądany kawałek (nagłówek: gdzie leży) — przy przesuwaniu
  // pod spodem jest ostatni obraz, a nie pustka.
  let busy = false, next = null, regKey = '', regT = 0, regAt = 0;
  async function paint(buf) {
    try {
      const d = new DataView(buf), r = [0, 2, 4, 6].map(i => d.getUint16(i) / 65535), b = await createImageBitmap(new Blob([new Uint8Array(buf, 8)], { type: 'image/jpeg' }));
      if (!iw || (r[2] > 0.999 && r[3] > 0.999 && Math.abs(iw / ih - b.width / b.height) > 0.02)) { iw = cv.width = 2560; ih = cv.height = Math.round(2560 * b.height / b.width); cx.imageSmoothingQuality = 'high'; start(); }
      cx.drawImage(b, r[0] * iw, r[1] * ih, r[2] * iw, r[3] * ih); b.close();
    } catch {}
  }
  window.onScreenFrame = async buf => {
    if (busy) { next = buf; raw({ t: 'f' }); return; }
    busy = true; await paint(buf); raw({ t: 'f' });
    while (next) { const n = next; next = null; await paint(n); }
    busy = false;
  };
  const fit = () => { const r = view.getBoundingClientRect(); const s = iw ? Math.min(r.width / iw, r.height / ih) : 1; return { r, s, w: iw * s, h: ih * s }; };
  // na start obraz powiększony tak, żeby dało się czytać: pionowo na całą wysokość pola, poziomo ok. 1,7×
  function start() { const f = fit(); z = Math.max(1.7, Math.min(3, f.r.height / f.h)); follow(true); }
  function layout() {
    if (!iw) return; const f = fit(), w = f.w * z, h = f.h * z;
    const lim = (o, size, box) => size <= box ? (box - size) / 2 : Math.min(0, Math.max(box - size, o)); // mniejszy od pola: na środku, większy: bez pustych brzegów
    ox = lim(ox, w, f.r.width); oy = lim(oy, h, f.r.height);
    cv.style.transform = `translate(${ox}px, ${oy}px) scale(${f.s * z})`;
    $('#viewCur').style.transform = `translate(${ox + c.x * w}px, ${oy + c.y * h}px)`;
    region(f, w, h);
  }
  function region(f, w, h) { // widoczny kawałek z zapasem 12% na przesuwanie; najwyżej ok. 12 zmian na sekundę
    const part = (o, size, box) => { const m = box * 0.12, a = Math.max(0, (-o - m) / size), b = Math.min(1, (-o + box + m) / size); return [a, b - a]; };
    const [x, rw] = part(ox, w, f.r.width), [y, rh] = part(oy, h, f.r.height), r = [x, y, rw, rh].map(n => Math.round(n * 1000) / 1000), key = r.join();
    if (key === regKey) return; clearTimeout(regT);
    regT = setTimeout(() => { regKey = key; regAt = Date.now(); if (state === 'on') raw({ t: 'vw', r }); }, Math.max(0, 80 - (Date.now() - regAt)));
  }
  // obraz jedzie za kursorem: kursor trzyma się środkowej części pola
  function follow(center) {
    const f = fit(), w = f.w * z, h = f.h * z, m = center ? 0.5 : 0.3;
    const go = (o, p, size, box) => Math.max(box * m - p * size, Math.min(box * (1 - m) - p * size, o));
    ox = go(ox, c.x, w, f.r.width); oy = go(oy, c.y, h, f.r.height); layout();
  }
  function zoomAt(nz, px, py) { nz = Math.max(1, Math.min(6, nz)); const k = nz / z; ox = px - (px - ox) * k; oy = py - (py - oy) * k; z = nz; layout(); }
  const step = k => { buzz(8); const f = fit(); zoomAt(z * k, ox + c.x * f.w * z, oy + c.y * f.h * z); if (mode === 'cur') follow(); };
  $('#viewIn').onclick = () => step(1.35); $('#viewOut').onclick = () => step(1 / 1.35);
  new ResizeObserver(() => { if (iw && mode === 'cur') follow(true); else layout(); }).observe(view);
  const at = (x, y) => { const f = fit(); return { x: (x - f.r.left - ox) / (f.w * z), y: (y - f.r.top - oy) / (f.h * z) }; };
  const inside = p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;

  // ---------- kursor ----------
  let mine = 0, moveT = 0;
  window.screenCursor = (x, y) => { if (Date.now() - mine < 700) return; c.x = x; c.y = y; if (mode === 'cur' && !g) follow(); else layout(); }; // ktoś rusza myszą przy komputerze
  const sendMove = () => { mine = Date.now(); if (!moveT) moveT = requestAnimationFrame(() => { moveT = 0; raw({ t: 'p', x: c.x, y: c.y }); }); };
  const here = extra => { mine = Date.now(); cancelAnimationFrame(moveT); moveT = 0; raw({ t: 'p', x: c.x, y: c.y, ...extra }); };
  const put = p => { c.x = Math.max(0, Math.min(1, p.x)); c.y = Math.max(0, Math.min(1, p.y)); };
  const flash = () => { const k = $('#viewCur'); k.classList.add('press'); setTimeout(() => k.classList.remove('press'), 140); };
  const press = on => { $('#viewCur').classList.toggle('press', on); here({ d: on ? 1 : 0 }); };

  // ---------- tryb i podpowiedź ----------
  let mode = ls.get('auraDeck:view', 'cur') === 'tap' ? 'tap' : 'cur', tipT = 0;
  const TIPS = { cur: L('Przesuwaj palcem jak po gładziku · stuknij = klik\nDwa palce: przewijanie i powiększanie', 'Slide your finger like on a touchpad · tap = click\nTwo fingers: scroll and zoom'), tap: L('Stuknij w miejsce = klik · przytrzymaj = prawy klik\nJeden palec przewija, dwa powiększają', 'Tap a spot = click · hold = right-click\nOne finger scrolls, two zoom') };
  function tip() { const t = $('#viewTip'); t.textContent = TIPS[mode]; t.style.whiteSpace = 'pre-line'; t.classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => t.classList.remove('on'), 5000); }
  function setMode(m, say) { mode = m; ls.set('auraDeck:view', m); $$('#viewMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); if (say) { tip(); if (m === 'cur' && iw) follow(); } }
  $$('#viewMode button').forEach(b => b.onclick = () => { buzz(8); setMode(b.dataset.m, true); });

  // ---------- palce ----------
  const pts = new Map(); let accS = 0, accH = 0, last = null;
  const wheel = (dx, dy) => { accS += dy * 2.4; accH -= dx * 2.4; const y = Math.trunc(accS), x = Math.trunc(accH); if (Math.abs(y) + Math.abs(x) < 4) return; accS -= y; accH -= x; raw({ t: 's', y, x }); };
  const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  view.addEventListener('pointerdown', e => {
    if (state !== 'on') return; e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (pts.size === 1) {
      g = { x: e.clientX, y: e.clientY, t: e.timeStamp, p: at(e.clientX, e.clientY), mode: 'tap', again: !!last && e.timeStamp - last.t < 280 };
      if (mode === 'tap') { if (!inside(g.p)) g.mode = 'none'; else g.timer = setTimeout(() => { if (g && g.mode === 'tap') { g.mode = 'hold'; buzz(20); view.classList.add('hold'); } }, 430); }
    } else if (pts.size === 2 && g) {
      clearTimeout(g.timer); view.classList.remove('hold'); if (g.mode === 'drag') press(false);
      g.mode = 'two'; g.m0 = g.m = mid(); g.what = ''; g.t2 = e.timeStamp;
    }
  });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !g) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Math.max(1, e.timeStamp - p.t); p.x = e.clientX; p.y = e.clientY; p.t = e.timeStamp;
    if (g.mode === 'two' && pts.size === 2) { // pierwszy wyraźny ruch decyduje: rozsuwanie = powiększanie, wspólny ruch = przewijanie
      const m = mid(), r = view.getBoundingClientRect();
      if (!g.what) { const s = Math.abs(m.d - g.m0.d), t = Math.hypot(m.x - g.m0.x, m.y - g.m0.y); if (Math.max(s, t) < 12) return; g.what = s > t * 1.2 || mode === 'tap' ? 'zoom' : 'scroll'; }
      if (g.what === 'zoom') { zoomAt(z * m.d / g.m.d, g.m.x - r.left, g.m.y - r.top); ox += m.x - g.m.x; oy += m.y - g.m.y; layout(); } else wheel(m.x - g.m.x, m.y - g.m.y);
      g.m = m; return;
    }
    const far = Math.hypot(e.clientX - g.x, e.clientY - g.y) > (mode === 'cur' ? 6 : 9);
    if (mode === 'cur') {
      if (g.mode === 'tap' && far) { g.mode = g.again ? 'drag' : 'move'; if (g.again) { press(true); buzz(15); } }
      if (g.mode !== 'move' && g.mode !== 'drag') return;
      const f = fit(), k = sens * 0.85 * (1 + Math.min(2.5, Math.hypot(dx, dy) / dt) * 0.7); // wolno = dokładnie, szybko = daleko
      put({ x: c.x + dx * k / (f.w * z), y: c.y + dy * k / (f.h * z) }); follow(); sendMove(); return;
    }
    if (g.mode === 'tap' && far) { clearTimeout(g.timer); g.mode = 'scroll'; put(g.p); layout(); here(); } // przewija to, co jest pod palcem
    else if (g.mode === 'hold' && far) { g.mode = 'drag'; put(g.p); press(true); }
    if (g.mode === 'scroll') wheel(dx, dy); else if (g.mode === 'drag') { put(at(e.clientX, e.clientY)); layout(); sendMove(); }
  });
  const end = e => {
    if (!pts.delete(e.pointerId) || !g || pts.size) return;
    clearTimeout(g.timer); view.classList.remove('hold');
    const ok = e.type === 'pointerup', now = e.timeStamp;
    if (g.mode === 'drag') press(false);
    else if (ok && g.mode === 'two' && !g.what && now - g.t2 < 300 && mode === 'cur') { here({ c: 'r' }); flash(); buzz(12); }
    else if (ok && mode === 'cur' && g.mode === 'tap' && now - g.t < 350) { here({ c: 'l' }); flash(); buzz(8); last = { t: now }; }
    else if (ok && mode === 'tap' && g.mode === 'hold') { put(g.p); layout(); here({ c: 'r' }); }
    else if (ok && mode === 'tap' && g.mode === 'tap') {
      let p = g.p; if (last && last.p && now - last.t < 450 && Math.hypot(g.x - last.x, g.y - last.y) < 26) p = last.p; // drugie stuknięcie w to samo miejsce = dwuklik
      put(p); layout(); here({ c: 'l' }); flash(); buzz(8); last = { t: now, x: g.x, y: g.y, p };
    }
    g = null;
  };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  // duże przyciski: Lewy przytrzymany razem z ruchem drugiego palca przeciąga
  const hold = (b, down, up) => { b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); buzz(8); down(); }; b.onpointerup = b.onpointercancel = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); up(); }; };
  hold($('#viewL'), () => press(true), () => press(false)); hold($('#viewR'), () => {}, () => { here({ c: 'r' }); flash(); });

  // ---------- pisanie ----------
  const bar = $('#viewType'), inp = $('#viewInput');
  function showKb(on) { bar.classList.toggle('on', on); $('#viewKeys').classList.toggle('on', on); $('#viewKb').classList.toggle('on', on); if (on) inp.focus(); else inp.blur(); }
  $('#viewKb').onclick = () => { buzz(8); showKb(!bar.classList.contains('on')); };
  bar.onsubmit = e => { e.preventDefault(); if (!inp.value) return void send({ t: 'k', k: 'enter' }); if (send({ t: 'text', s: inp.value })) { inp.value = ''; buzz(12); } inp.focus(); };
  setMode(mode); show(); window.screenTab();
})();
