// błędy strony zapamiętane do diagnostyki (test na Macu czyta je przez port debugowania)
addEventListener('error', e => { (window.__err = window.__err || []).push(String(e.message)); });
addEventListener('unhandledrejection', e => { (window.__err = window.__err || []).push('promise: ' + String(e.reason && e.reason.message || e.reason)); });
/* Aura — okno ustawień, generowane ze schematu. Każda zmiana działa od razu. */
const W = window.wyspa, T = window.WYSPA_THEME, I = window.ICONS;
const $ = s => document.querySelector(s);
let S = {}, page = new URLSearchParams(location.search).get('page') || 'look', query = '', hkErrors = [], claude = 'disconnected', codex = 'disconnected', glassReady = '';
W.on('settings-pos', p => GlassBg.setPos(p));
W.on('cursor', c => GlassBg.cursor(c));
let spot = null, spotDraft = null; W.on('spotify', s => { spot = s; if (page === 'tv') render(); });
W.on('settings-focus', f => GlassBg.setFocus(f));

const { advanced, EXTRA, PAGES, hiddenRow, hiddenPage, MAC } = window.AURA_PAGES({ set: p => set(p), pickWallpaper: async () => { S = await W.invoke('wallpaper-pick'); render(); } });
document.body.classList.toggle('mac', MAC);
const ALTGR = /^Control\+Alt\+(A|C|E|L|N|O|S|X|Z)$|Control\+Alt\+Shift\+(A|C|E|L|N|O|S|X|Z)$/;

// ---------- motyw okna ----------
function applyTheme() {
  const surf = T.surface(S.surface);
  const accent = T.accentHex(S.accent, null, surf.light);
  const L = surf.light;
  const base = surf.glass ? '#0e0e12' : surf.base === '#000000' ? '#050505' : surf.base;
  const vars = {
    '--bg': base, '--side': L ? '#f4f4f5' : shade(base, 6), '--fg': L ? '#111113' : '#f2f2f2', '--dim': L ? '#6b6b70' : '#9a9a9a', '--faint': L ? '#a1a1a6' : '#5c5c61',
    '--row': L ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)', '--row-hi': L ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.11)', '--line': L ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.08)',
    '--btn': L ? '#111113' : '#f5f5f7', '--btn-fg': L ? '#fff' : '#000', '--accent': accent,
  };
  if (surf.glass) { // tło rysuje GlassBg: rozmyty obraz pulpitu pod oknem
    Object.assign(vars, { '--bg': 'rgba(10,10,14,0)', '--side': 'rgba(0,0,0,.16)', '--row': 'rgba(255,255,255,.075)', '--row-hi': 'rgba(255,255,255,.14)', '--line': 'rgba(255,255,255,.10)' });
    if (!glassReady) glassReady = GlassBg.init($('#glassbg')) ? 'ok' : 'fail';
    if (glassReady === 'ok') {
      GlassBg.setBlur((S.glassBlur ?? 50) / 100);
      const live = !MAC || S.macRealGlass; // Mac: obraz pulpitu tylko przy włączonym „Prawdziwym szkle”
      if (live && !GlassBg.running) { W.invoke('settings-pos'); GlassBg.start(); } else if (!live && GlassBg.running) GlassBg.stop();
    }
  } else if (glassReady === 'ok' && GlassBg.running) GlassBg.stop();
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  document.body.classList.toggle('glass', !!surf.glass);
  const font = T.FONTS.find(f => f.id === S.font) || T.FONTS[0];
  document.documentElement.style.setProperty('--font', font.css);
  W.send('settings-titlebar', { bg: base, fg: vars['--fg'], glass: !!surf.glass });
}
function shade(hex, amt) { const [r, g, b] = T.hexToRgb(hex).map(x => Math.min(255, Math.round(x * 255 + amt))); return `rgb(${r},${g},${b})`; }

// ---------- zapis ----------
async function set(patch) { S = await W.invoke('settings-set', patch); applyTheme(); render(); }

// ---------- rysowanie ----------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function renderNav() {
  const nav = $('#nav'); nav.textContent = '';
  let extra = false;
  for (const p of PAGES) {
    if (hiddenPage(p)) continue;
    if (EXTRA.has(p.id) && !extra) { extra = true; nav.append(el('div', 'nav-h', L('Dodatki', 'Extras'))); }
    const b = el('button'); const ic = el('span'); ic.innerHTML = I.svg(p.icon); b.append(ic, document.createTextNode(p.name));
    if (p.id === page && !query) b.classList.add('on');
    b.onclick = () => { goPage(p.id); query = ''; $('#search').value = ''; $('.search').classList.remove('has'); render(); $('#main').scrollTop = 0; };
    nav.append(b);
  }
}
function render() {
  renderNav();
  const main = $('#main'); main.textContent = '';
  if (query) {
    main.append(el('div', 'kicker', L('Szukaj', 'Search')), el('h1', '', L(`„${query}”`, `“${query}”`)));
    let n = 0;
    for (const p of PAGES) {
      if (hiddenPage(p)) continue;
      const hits = p.rows.filter(r => !hiddenRow(r) && r.label && (r.label + ' ' + (r.desc || '')).toLowerCase().includes(query.toLowerCase()));
      if (!hits.length) continue;
      main.append(el('h2', '', p.name)); hits.forEach(r => { main.append(rowEl(r)); n++; });
    }
    if (!n) main.append(el('div', 'empty', L('Nic nie znaleziono.', 'Nothing found.')));
    sendPreviewRect();
    return;
  }
  const p = PAGES.find(x => x.id === page) || PAGES[0];
  main.append(el('div', 'kicker', L('Ustawienia', 'Settings')));
  const h = el('h1', '', p.name);
  queueMicrotask(sendPreviewRect);
  if (p.preview) { const b = el('button', 'preview', L('Pokaż otwartą wyspę', 'Show the open island')); b.title = L('Wyspa zostaje otwarta, dopóki nie najedziesz na nią kursorem i z niej nie zjedziesz.', 'The island stays open until you move the cursor onto it and off again.'); b.onclick = () => W.send('pin-open'); h.append(b); }
  main.append(h);
  if (p.preview) main.append(previewEl());
  const rows = p.rows.filter(r => !hiddenRow(r)), more = rows.filter(advanced).length;
  // nagłówek grupy tylko wtedy, gdy coś pod nim jest
  const put = keep => { let h = null; for (const r of rows) { if (r.h) { h = r.h; continue; } if (!keep(r)) continue; if (h) { main.append(el('h2', '', h)); h = null; } main.append(rowEl(r)); } };
  put(r => !advanced(r));
  if (more) {
    const b = el('button', 'more' + (advOpen ? ' on' : ''), L('Zaawansowane', 'Advanced')); b.setAttribute('aria-expanded', advOpen);
    b.append(el('span', '', String(more)));
    b.onclick = () => { advOpen = !advOpen; try { localStorage.setItem('adv', advOpen ? '1' : ''); } catch {} const y = main.scrollTop; render(); main.scrollTop = y; };
    main.append(b);
    if (advOpen) put(advanced);
  }
  if (goKey) { const r = main.querySelector(`[data-key="${CSS.escape(goKey)}"]`); if (r) { r.classList.add('hit'); if (goScroll) { goScroll = false; requestAnimationFrame(() => { const pv = main.querySelector('.pv'); main.scrollTop += r.getBoundingClientRect().top - main.getBoundingClientRect().top - (pv ? pv.offsetHeight : 0) - 60; }); /* podgląd jest przyklejony u góry */ } } }
}
// „strona@opcja” (np. z szukania na wyspie): otwórz stronę i pokaż tę opcję, także gdy jest w „Zaawansowanych”
let advOpen = false, goKey = '', goScroll = false, ecoState = {};
try { advOpen = !!localStorage.getItem('adv'); } catch {}
function goPage(to) {
  const [id, key = ''] = String(to || '').split('@');
  page = id; goKey = key; goScroll = !!key;
  const p = PAGES.find(x => x.id === id), r = key && p && p.rows.find(x => x.key === key);
  if (r && advanced(r)) advOpen = true;
}
W.on('economy', e => { ecoState = e || {}; if (page === 'look' && !query && (!document.activeElement || document.activeElement.type !== 'range')) { const m = $('#main'), y = m.scrollTop; render(); m.scrollTop = y; } });
// Podgląd na żywo: prawdziwa wyspa w widoku nad tym miejscem (rysuje ją Aura), przełącznik spoczynek / otwarta.
// Pasek przyklejony u góry strony — widać go przy przewijaniu ustawień.
let pvOpen = false, pvRaf = 0;
function previewEl() {
  const box = el('div', 'pv');
  const stage = el('div', 'pv-stage'); stage.id = 'pvStage';
  const bar = el('div', 'pv-bar');
  bar.append(el('span', 'pv-note', L('Podgląd na żywo — każda zmiana od razu na wyspie. Muzykę możesz sterować także tutaj.', 'Live preview — every change shows on the island right away. You can control the music from here too.')));
  const seg = el('div', 'pv-seg');
  for (const [v, label] of [[false, 'W spoczynku'], [true, L('Otwarta', 'Open')]]) {
    const b = el('button', pvOpen === v ? 'on' : '', label);
    b.onclick = () => { pvOpen = v; W.send('preview-open', v); seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    seg.append(b);
  }
  bar.append(seg); box.append(stage, bar);
  return box;
}
// gdzie ma stać widok podglądu (albo null, gdy na stronie go nie ma) — po każdym rysowaniu, przewinięciu i zmianie rozmiaru
function sendPreviewRect() {
  cancelAnimationFrame(pvRaf);
  pvRaf = requestAnimationFrame(() => {
    const s = $('#pvStage'), m = $('#main');
    if (!s || $('.welcome')) return W.send('preview-rect', null); // podgląd to osobny widok nad stroną — zasłaniałby powitanie
    const r = s.getBoundingClientRect(), mr = m.getBoundingClientRect();
    const top = Math.max(r.top, mr.top), bottom = Math.min(r.bottom, mr.bottom);
    if (bottom - top < 60) return W.send('preview-rect', null);
    W.send('preview-rect', { x: r.left, y: top, w: r.width, h: bottom - top, zoom: Math.min(1, r.width / 760) });
  });
}
addEventListener('resize', sendPreviewRect);
new MutationObserver(sendPreviewRect).observe(document.body, { childList: true }); // powitanie się otworzyło albo zamknęło
$('#main') && $('#main').addEventListener('scroll', sendPreviewRect, { passive: true });
function rowEl(r) {
  if (r.type === 'note') { const d = el('p', 'lead', r.text); return d; }
  if (r.type === 'code') {
    const port = S.notifyPort;
    return el('div', 'code', L(`curl -X POST http://127.0.0.1:${port}/notify -d "{\\"title\\":\\"Build\\",\\"body\\":\\"gotowy\\"}"\n\nnode "${location.pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/settings\/index\.html$/, '').replace(/\//g, '\\')}\\tools\\aura-notify.js" "Build gotowy" "0 błędów"\n\nPOST /agent {"session":"id","harness":"Mój agent","state":"working|needs|done|end","title":"…","project":"…"}`, `curl -X POST http://127.0.0.1:${port}/notify -d "{\\"title\\":\\"Build\\",\\"body\\":\\"ready\\"}"\n\nnode "${location.pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\/settings\/index\.html$/, '').replace(/\//g, '\\')}\\tools\\aura-notify.js" "Build ready" "0 errors"\n\nPOST /agent {"session":"id","harness":"My agent","state":"working|needs|done|end","title":"…","project":"…"}`));
  }
  if (r.type === 'about') {
    const d = el('div');
    const by = el('p', 'lead'); by.append(document.createTextNode('Autor: '));
    const a = el('a', '', 'FameFabricators'); a.href = '#'; a.style.cssText = 'color:var(--accent);font-weight:700;text-decoration:none';
    a.onclick = e => { e.preventDefault(); W.send('open-author'); };
    by.append(a, document.createTextNode(' · famefabricators.pl'));
    d.append(by);
    d.append(el('p', 'lead', L('Aura — Twoja własna wyspa u góry ekranu. Muzyka, półka na pliki, schowek, widżety, przypomnienia, agenci AI i komunikaty systemowe.', 'Aura — your own island at the top of the screen. Music, a shelf for files, clipboard, widgets, reminders, AI agents and system messages.')));
    d.append(el('p', 'lead', L('Bez konta, bez reklam i bez telemetrii. Ustawienia i dane są w %APPDATA%\\Aura. Pogoda pochodzi z Open-Meteo, teksty piosenek (po włączeniu) z LRCLIB.', 'No account, no ads and no telemetry. Settings and data are in %APPDATA%\\Aura. Weather comes from Open-Meteo, song lyrics (when on) from LRCLIB.')));
    return d;
  }
  const row = el('div', 'row'); if (r.key) row.dataset.key = r.key;
  if (r.when && !r.when(S)) row.classList.add('off');
  const lbl = el('div', 'lbl'); lbl.append(el('b', '', r.label)); if (r.desc) lbl.append(el('small', '', r.desc));
  if (r.key === 'economy' && S.surface === 'glass' && ecoState.on && ecoState.why !== 'always') lbl.append(el('small', 'now', L('Teraz włączony: ', 'On right now: ') + ({ game: L('działa gra ', 'a game is running: ') + ecoState.game.replace(/\.exe$/i, ''), battery: L('komputer na baterii', 'the computer is on battery'), gpu: L('karta graficzna jest zajęta', 'the graphics card is busy'), phone: L('telefon ogląda ekran', 'a phone is viewing the screen') }[ecoState.why] || '') + '.'));
  row.append(lbl);
  const ctl = el('div', 'ctl'); row.append(ctl);
  if (query && r.label.toLowerCase().includes(query.toLowerCase())) row.classList.add('hit');
  switch (r.type) {
    case 'toggle': { const b = el('button', 'sw' + (S[r.key] ? ' on' : '')); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', !!S[r.key]); b.onclick = () => set({ [r.key]: !S[r.key] }); ctl.append(b); break; }
    case 'seg': { const s = el('div', 'seg'); for (const [v, l] of r.options) { const b = el('button', String(S[r.key]) === String(v) ? 'on' : '', l); b.onclick = () => set({ [r.key]: v }); s.append(b); } ctl.append(s); break; }
    case 'slider': {
      const inp = el('input'); inp.type = 'range'; inp.min = r.min; inp.max = r.max; inp.step = r.step || 1; inp.value = S[r.key];
      const val = el('span', 'val', S[r.key] + r.unit);
      const fill = () => inp.style.setProperty('--v', ((inp.value - r.min) / (r.max - r.min) * 100) + '%'); fill();
      let t = null;
      inp.oninput = () => { fill(); val.textContent = inp.value + r.unit; clearTimeout(t); t = setTimeout(() => W.invoke('settings-set', { [r.key]: Number(inp.value) }).then(s => { S = s; }), 120); };
      inp.onchange = () => set({ [r.key]: Number(inp.value) });
      if (r.input) { const n = el('input', 'txt short'); n.value = S[r.key]; n.onchange = () => set({ [r.key]: Number(n.value) || S[r.key] }); ctl.append(n); }
      else ctl.append(inp, val);
      break;
    }
    case 'surfaces': {
      row.classList.add('block'); ctl.style.maxWidth = 'none';
      const g = el('div', 'surfs');
      for (const s of T.SURFACES) {
        const b = el('button', 'surf' + (S.surface === s.id ? ' on' : ''));
        const sw = el('i', s.glass ? 'glass' : ''); if (!s.glass) sw.style.background = s.base; if (s.light) sw.style.boxShadow = 'inset 0 0 0 1px rgba(0,0,0,.12)';
        b.append(sw, el('b', '', s.name)); if (s.note) b.append(el('small', '', s.note));
        b.onclick = () => set(s.accent ? { surface: s.id, accent: s.accent } : { surface: s.id });
        g.append(b);
      }
      ctl.append(g); break;
    }
    case 'accents': {
      const g = el('div', 'accents');
      for (const a of T.ACCENTS) {
        const b = el('button', 'dot' + (S.accent === a.id ? ' on' : '')); b.title = a.name;
        b.style.background = a.id === 'windows' ? 'conic-gradient(#0a84ff, #bf5af2, #ff375f, #ff9f0a, #30d158, #0a84ff)' : a.hex;
        b.onclick = () => set({ accent: a.id }); g.append(b);
      }
      ctl.append(g); break;
    }
    case 'update': {
      const status = el('span', 'val', '…'); status.style.minWidth = 'auto';
      const b = el('button', 'btn', L('Sprawdź teraz', 'Check now'));
      const show = s => {
        if (!s) return;
        const txt = { idle: '', dev: L('wersja z kodu (bez aktualizacji)', 'version from source (no updates)'), checking: L('sprawdzam…', 'checking…'), waiting: L(`${s.latest} — czekam na pliki dla tego komputera`, `${s.latest} — waiting for the files for this computer`), current: L('masz najnowszą', 'you have the latest'), available: L(`dostępna ${s.latest}`, `${s.latest} available`),
          downloading: L(`pobieram ${s.latest}`, `downloading ${s.latest}`) + (s.percent != null ? ' · ' + s.percent + '%' : ''), ready: L(`${s.latest} gotowa — uruchom ponownie`, `${s.latest} ready — restart`), error: L('nie udało się sprawdzić', 'couldn’t check') }[s.status] || '';
        status.textContent = `v${s.current}${txt ? ' · ' + txt : ''}`;
        b.textContent = s.status === 'ready' ? L('Uruchom ponownie', 'Restart') : s.status === 'available' && s.mode === 'notify' ? L('Pobierz', 'Download') : L('Sprawdź teraz', 'Check now');
        b.onclick = async () => {
          if (s.status === 'ready') return W.send('update-answer', 'install');
          if (s.status === 'available' && s.mode === 'notify') return W.send('update-answer', 'open');
          b.disabled = true; show(await W.invoke('update-check')); b.disabled = false;
        };
      };
      W.invoke('update-state').then(show);
      updateView = show;
      ctl.append(status, b); break;
    }
    case 'report': {
      const b = el('button', 'btn', L('Zapisz plik', 'Save the file'));
      b.onclick = async () => {
        b.disabled = true; b.textContent = L('Zbieram…', 'Collecting…');
        const f = await W.invoke('report-save').catch(e => ({ error: e.message }));
        b.disabled = false; b.textContent = L('Zapisz plik', 'Save the file');
        lbl.querySelectorAll('.now, .warn').forEach(x => x.remove());
        if (f.error) { lbl.append(el('small', 'warn', L('Nie udało się zapisać pliku: ', 'Couldn’t save the file: ') + f.error)); return; }
        const n = el('small', 'now', L(`Zapisano w Pobranych: ${f.name}. `, `Saved in Downloads: ${f.name}. `));
        const a = el('button', 'linkish', L('Zgłoś na GitHubie (publicznie, wymaga konta)', 'Report on GitHub (public, needs an account)')); a.onclick = () => W.send('report-issue');
        n.append(a); lbl.append(n);
      };
      ctl.append(b); break;
    }
    case 'button': {
      if (r.sub) { const s = el('span', 'val', r.sub(S)); s.style.minWidth = 'auto'; s.style.maxWidth = '220px'; s.style.overflow = 'hidden'; s.style.textOverflow = 'ellipsis'; s.style.whiteSpace = 'nowrap'; ctl.append(s); }
      const b = el('button', 'btn', r.text); b.onclick = r.fn; ctl.append(b); break;
    }
    case 'color': {
      const inp = el('input'); inp.type = 'color'; inp.value = S[r.key] || '#000000';
      inp.style.cssText = 'width:44px;height:30px;border:0;border-radius:8px;background:none;cursor:pointer';
      const hex = el('span', 'val', (S[r.key] || '').toUpperCase());
      inp.oninput = () => { hex.textContent = inp.value.toUpperCase(); };
      inp.onchange = () => set({ [r.key]: inp.value.toUpperCase() });
      ctl.append(hex, inp); break;
    }
    case 'obs': {
      const status = el('span', 'val', L('Sprawdzam…', 'Checking…')); status.style.minWidth = 'auto'; ctl.append(status);
      Promise.all([W.invoke('obs-local'), W.invoke('obs-state')]).then(([loc, s]) => {
        if (s && s.connected) status.textContent = L(`Połączono${s.scene ? ' · ' + s.scene : ''}`, `Connected${s.scene ? ' · ' + s.scene : ''}`);
        else if (s && s.error && S.obsEnabled) status.textContent = s.error;
        else status.textContent = !loc.found ? L('Nie znaleziono OBS', 'OBS not found') : loc.enabled ? L(`Serwer włączony · port ${loc.port}`, `Server on · port ${loc.port}`) : L('Serwer WebSocket wyłączony w OBS', 'WebSocket server is off in OBS');
      });
      break;
    }
    case 'text': {
      const inp = el('input', 'txt'); inp.placeholder = r.placeholder || ''; inp.value = S[r.key] || ''; inp.spellcheck = false; if (r.secret) inp.type = 'password';
      const b = el('button', 'btn', L('Zapisz', 'Save'));
      const go = async () => { await set({ [r.key]: inp.value.trim() }); };
      b.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      ctl.append(inp, b); break;
    }
    case 'city': {
      const inp = el('input', 'txt'); inp.placeholder = S.weatherName || L('np. Kraków', 'e.g. London'); inp.value = S.weatherCity || '';
      const b = el('button', 'btn', L('Zapisz', 'Save'));
      const go = async () => { b.disabled = true; b.textContent = L('Szukam…', 'Searching…'); const w = await W.invoke('weather-city', inp.value.trim()); S = await W.invoke('settings-get'); b.disabled = false; b.textContent = w && !w.error ? `✓ ${S.weatherName || 'Zapisano'}` : L('Nie znaleziono', 'Not found'); };
      b.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      ctl.append(inp, b); break;
    }
    case 'slots': {
      row.classList.add('block'); ctl.style.maxWidth = 'none';
      const g = el('div', 'slots');
      (S.launchApps || []).forEach((p, i) => {
        const s = el('div', 'slot'); s.append(el('b', '', i + 1)); s.append(el('span', '', p ? p.split('\\').pop() : L('Puste', 'Empty')));
        const pick = el('button', 'btn ghost', L('Wybierz', 'Choose')); pick.onclick = async () => { await W.invoke('launch-pick', i); S = await W.invoke('settings-get'); render(); };
        s.append(pick);
        if (p) { const c = el('button', 'btn ghost', L('Wyczyść', 'Clear')); c.onclick = () => { const l = [...S.launchApps]; l[i] = ''; set({ launchApps: l }); }; s.append(c); }
        g.append(s);
      });
      ctl.append(g); break;
    }
    case 'sharesheet': {
      row.classList.add('block'); ctl.style.maxWidth = 'none';
      const box = el('div', 'share-box'); ctl.append(box);
      if (!S.phoneReceive) break;
      box.append(el('small', 'val', L('Uruchamiam…', 'Starting…')));
      W.invoke('sharesheet-info').then(i => {
        box.textContent = '';
        if (!i || !i.on) return;
        if (i.error) { box.append(el('small', 'share-warn', i.error)); return; }
        if (i.qr) { const img = el('img', 'share-qr'); img.src = i.qr; img.alt = 'QR'; box.append(img); }
        const side = el('div', 'share-side'); box.append(side);
        const addr = (label, url) => {
          side.append(el('small', '', label));
          const line = el('div', 'share-line'); const code = el('code', '', url); const b = el('button', 'btn ghost', L('Kopiuj', 'Copy'));
          b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = L('Skopiowano', 'Copied'); setTimeout(() => { b.textContent = L('Kopiuj', 'Copy'); }, 1500); } catch {} };
          line.append(code, b); side.append(line);
        };
        addr(L('Adres do skrótu (działa też po zmianie IP):', 'Address for the shortcut (keeps working when the IP changes):'), i.up);
        if (i.ipUp && i.ipUp !== i.up) addr(L('Zapasowy adres IP:', 'Backup IP address:'), i.ipUp);
        side.append(el('small', '', L('Skrót: Skróty → + → ⓘ „Pokaż w arkuszu udostępniania” → „Powtarzaj dla każdej rzeczy” (Dane wejściowe skrótu) → w środku „Pobierz zawartość URL”: ten adres, POST, Treść: Formularz, pole Plik „file” = Powtarzana rzecz.', 'Shortcut: Shortcuts → + → ⓘ “Show in Share Sheet” → “Repeat with Each” (Shortcut Input) → inside it “Get Contents of URL”: this address, POST, Body: Form, File field “file” = Repeat Item.')));
        if (i.publicNet) {
          const w = el('div', 'share-warn'); w.append(el('span', '', L('Twoja sieć jest ustawiona jako „Publiczna” — Windows może blokować telefon. Przestaw ją na „Prywatną”, a przy pytaniu zapory kliknij „Zezwól”.', 'Your network is set to “Public” — Windows may block the phone. Switch it to “Private”, and click “Allow” when the firewall asks.')));
          const b = el('button', 'btn ghost', L('Ustawienia Wi-Fi', 'Wi-Fi settings')); b.onclick = () => W.send('open-uri', 'ms-settings:network-wifi'); w.append(b); side.append(w);
        }
      });
      break;
    }
    case 'claude': {
      const status = el('span', 'val', { connected: L('Połączono', 'Connected'), disconnected: L('Nie połączono', 'Not connected'), missing: L('Nie znaleziono na tym komputerze', 'Not found on this computer') }[claude] || claude);
      status.style.minWidth = 'auto';
      const b = el('button', 'btn', claude === 'connected' ? L('Odłącz', 'Unpair') : L('Połącz', 'Connect'));
      b.onclick = async () => { claude = await W.invoke('claude-connect', claude !== 'connected'); render(); };
      ctl.append(status, b); break;
    }
    case 'spotify': {
      const ask = (c, a) => W.invoke('spotify-state', c, a), s = spot || { id: '', redirect: '' };
      if (!spot) ask().then(x => { spot = x; render(); });
      if (s.linked) {
        const st = el('span', 'val', L('Połączono', 'Connected')), b = el('button', 'btn', L('Odłącz', 'Disconnect')); st.style.minWidth = 'auto';
        b.onclick = async () => { spot = await ask('unlink'); render(); }; ctl.append(st, b); break;
      }
      row.classList.add('block'); ctl.style.maxWidth = 'none';
      const ol = el('ol', 'steps'), step = (t, ...n) => { const li = el('li'); li.append(el('span', '', t)); if (n.length) { const d = el('div', 'do'); d.append(...n); li.append(d); } ol.append(li); };
      const btn = (t, c, go) => { const b = el('button', 'btn' + (c ? ' ' + c : ''), t); b.onclick = () => go(b); return b; };
      step(L('Otwórz stronę Spotify dla programistów i zaloguj się swoim kontem. Potrzebne jest Spotify Premium.', 'Open the Spotify developer page and sign in with your account. You need Spotify Premium.'), btn(L('Otwórz stronę', 'Open the page'), 'ghost', () => ask('dashboard')));
      step(L('Kliknij „Create app”. W „App name” wpisz Aura, w „App description” cokolwiek, np. Kolejka i playlisty, a „Website” zostaw puste. W polu „Redirect URIs” wklej ten adres i kliknij „Add”:', 'Click “Create app”. Enter Aura as “App name”, anything as “App description”, e.g. Queue and playlists, and leave “Website” empty. Paste this address into “Redirect URIs” and click “Add”:'), el('code', '', s.redirect), btn(L('Kopiuj', 'Copy'), 'ghost', b => { ask('copy'); b.textContent = L('Skopiowano', 'Copied'); }));
      step(L('Jeśli strona zapyta o API, zaznacz „Web API”. Zaakceptuj warunki i kliknij „Save”.', 'If the page asks about APIs, tick “Web API”. Accept the terms and click “Save”.'));
      const inp = el('input', 'txt'); inp.placeholder = 'Client ID'; inp.value = spotDraft ?? s.id; inp.spellcheck = false; inp.setAttribute('aria-label', 'Client ID'); inp.oninput = () => { spotDraft = inp.value; };
      const go = async () => { spot = await ask('connect', inp.value); spotDraft = null; render(); }; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      step(L('Skopiuj „Client ID”, wklej tutaj i połącz. W przeglądarce kliknij zgodę. „Client secret” nie jest potrzebny, nikomu go nie podawaj.', 'Copy the “Client ID”, paste it here and connect. Then agree in the browser. The “Client secret” is not needed, don’t share it with anyone.'), inp, btn(L('Połącz', 'Connect'), '', go));
      ctl.append(ol);
      if (s.waiting) { const d = el('div', 'do'); d.append(el('span', '', L('Czekam na zgodę w przeglądarce…', 'Waiting for your approval in the browser…')), btn(L('Anuluj', 'Cancel'), 'ghost', async () => { spot = await ask('cancel'); render(); })); ol.lastChild.append(d); }
      if (s.error) ol.lastChild.append(el('small', 'warn', s.error));
      break;
    }
    case 'codex': {
      const status = el('span', 'val', { connected: L('Połączono', 'Connected'), disconnected: L('Nie połączono', 'Not connected'), missing: L('Nie znaleziono na tym komputerze', 'Not found on this computer') }[codex] || codex);
      status.style.minWidth = 'auto';
      const b = el('button', 'btn', codex === 'connected' ? L('Odłącz', 'Unpair') : L('Połącz', 'Connect')); b.disabled = codex === 'missing';
      b.onclick = async () => { codex = await W.invoke('codex-connect', codex !== 'connected'); render(); };
      ctl.append(status, b); break;
    }
    case 'hotkey': {
      const b = el('button', 'hk' + (hkErrors.includes(r.key) ? ' err' : ''), pretty(S.hotkeys[r.key]) || L('Nie ustawiono', 'Not set'));
      if (hkErrors.includes(r.key)) lbl.append(el('small', 'warn', L('Ten skrót jest zajęty przez inną aplikację.', 'This shortcut is taken by another app.')));
      if (ALTGR.test(S.hotkeys[r.key] || '')) lbl.append(el('small', 'warn', L('Koliduje z polską literą (AltGr).', 'Clashes with a Polish letter (AltGr).')));
      b.onclick = () => recordHotkey(b, r.key);
      ctl.append(b); break;
    }
  }
  return row;
}
const pretty = a => (a || '').replace('Control', 'Ctrl').replace(/\+/g, ' + ');

// ---------- nagrywanie skrótu ----------
function recordHotkey(btn, key) {
  btn.classList.add('rec'); btn.textContent = L('Naciśnij kombinację…', 'Press a combination…');
  W.send('hotkeys-pause', true);
  const done = accel => { window.removeEventListener('keydown', onKey, true); btn.removeEventListener('blur', cancel); W.send('hotkeys-pause', false); if (accel !== undefined) set({ hotkeys: { [key]: accel } }); else render(); };
  const cancel = () => done();
  const onKey = e => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return done();
    if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey) return done('');
    if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
    const mods = []; if (e.ctrlKey) mods.push('Control'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Super');
    if (!mods.length) { btn.textContent = L('Dodaj Ctrl, Alt lub Shift', 'Add Ctrl, Alt or Shift'); return; }
    let k = e.code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '');
    if (k === 'Space') k = 'Space';
    if (/^Numpad/.test(k)) k = 'num' + k.replace('Numpad', '');
    done([...mods, k].join('+'));
  };
  window.addEventListener('keydown', onKey, true);
  btn.addEventListener('blur', cancel, { once: true });
}

// ---------- start ----------
$('#sIco').innerHTML = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>';
const syncClear = () => $('.search').classList.toggle('has', !!$('#search').value);
$('#search').oninput = e => { query = e.target.value.trim(); syncClear(); render(); };
$('#sClear').innerHTML = I.svg('x');
$('#sClear').onclick = () => { $('#search').value = ''; query = ''; syncClear(); render(); $('#search').focus(); };
$('#search').addEventListener('keydown', e => { if (e.key === 'Escape' && $('#search').value) { e.stopPropagation(); $('#sClear').click(); } });
$('#author').onclick = () => W.send('open-author');
W.on('settings', s => { S = s; applyTheme(); if (!document.activeElement || document.activeElement.type !== 'range') render(); });
W.on('hotkey-errors', e => { hkErrors = e || []; if (page === 'keys') render(); });
// welcome.js i whatsnew.js wczytują się po tym pliku, a odpowiedzi z procesu głównego potrafią przyjść wcześniej —
// wtedy „Co nowego” po aktualizacji (i wprowadzenie) po cichu się nie otwierały. Otwieramy je dopiero po wczytaniu strony.
const whenLoaded = fn => (document.readyState === 'complete' ? setTimeout(fn, 0) : addEventListener('load', () => setTimeout(fn, 0), { once: true }));
const openWelcome = () => whenLoaded(() => window.Welcome && Welcome.open());
const openWhatsNew = from => whenLoaded(() => window.WhatsNew && WhatsNew.open(from));
W.on('goto', p => { if (p === 'welcome') { openWelcome(); return; } if (/^whatsnew/.test(p)) { openWhatsNew(p.split(':')[1]); return; } goPage(p); query = ''; $('#search').value = ''; syncClear(); render(); });
W.on('obs', () => { if (page === 'streaming') render(); });
let updateView = null;
W.on('update-state', s => { if (updateView && page === 'about') updateView(s); });
W.on('wallpaper', s => { if (page === 'wallpaper' && s && s.error) { const m = $('main .lead.err') || document.createElement('p'); m.className = 'lead err'; m.style.color = '#ff9f0a'; m.textContent = s.error; $('#main h1').after(m); } });
(async () => {
  S = await W.invoke('settings-get');
  hkErrors = await W.invoke('hotkey-errors');
  claude = await W.invoke('claude-status');
  codex = await W.invoke('codex-status').catch(() => 'missing');
  W.invoke('update-state').then(s => { $('#ver').textContent = 'v' + ((s && s.current) || ''); });
  ecoState = await W.invoke('economy-state').catch(() => ({}));
  if (page.includes('@')) goPage(page);
  if (page === 'welcome') { page = 'look'; openWelcome(); }
  if (/^whatsnew/.test(page)) { const from = page.split(':')[1]; page = 'about'; openWhatsNew(from); } // po aktualizacji
  applyTheme(); render();
})();
