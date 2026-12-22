/* Szukanie na wyspie: skrót (Ustawienia → Skróty) albo lupa. Programy, karty, półka, schowek i ustawienia w jednej liście.
   Wszystko dzieje się na tym komputerze: lista programów z procesu głównego, reszta jest już w wyspie. */
(() => {
  const box = $('#sText'), list = $('#sList');
  let apps = [], prefs = null, hits = [], sel = 0, on = false;
  const icons = new Map(); // id programu → obrazek (albo null, gdy nie ma)
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  // jak dobrze nazwa pasuje: cała, od początku, od początku słowa, w środku, wszystkie słowa, pierwsze litery (np. „vsc”)
  function rate(name, q) {
    const n = norm(name), i = n.indexOf(q);
    if (n === q) return 120;
    if (i === 0) return 100 - Math.min(9, n.length / 12);
    if (i > 0 && !/[\p{L}\p{N}]/u.test(n[i - 1])) return 85 - Math.min(9, n.length / 12);
    if (i > 0 && q.length > 1) return 60 - Math.min(9, n.length / 12);
    const w = q.split(/\s+/); if (w.length > 1 && w.every(x => n.includes(x))) return 50;
    return q.length > 1 && n.split(/[^\p{L}\p{N}]+/u).map(x => x[0] || '').join('').startsWith(q) ? 45 : 0;
  }
  // nazwy ustawień z tego samego schematu, z którego rysuje je okno ustawień; wczytywane przy pierwszym szukaniu
  function loadPrefs() {
    if (prefs) return; prefs = [];
    const s = document.createElement('script'); s.src = '../settings/pages.js';
    s.onload = () => {
      const { PAGES, hiddenPage, hiddenRow } = window.AURA_PAGES();
      for (const p of PAGES) if (!hiddenPage(p)) {
        prefs.push({ name: p.name, sub: L('Ustawienia', 'Settings'), to: p.id });
        for (const r of p.rows) if (r.label && !hiddenRow(r)) prefs.push({ name: r.label, sub: L('Ustawienia → ', 'Settings → ') + p.name, more: r.desc, to: p.id + (r.key ? '@' + r.key : '') });
      }
      draw();
    };
    document.head.append(s);
  }
  function find(q) {
    const out = [], add = (score, h) => { if (score > 0) out.push({ ...h, score }); };
    for (const a of apps) add(rate(a.name, q) && rate(a.name, q) + 6, { icon: 'launcher', app: a.id, name: a.name, sub: L('Program', 'App'), run: () => W.send('search-run', a.id) });
    for (const t of enabledTabs()) add(rate(t.name, q) && rate(t.name, q) + 4, { icon: t.icon, name: t.name, sub: L('Karta na wyspie', 'Island card'), stay: true, run: () => setTab(t.id) });
    for (const f of files) add(rate(f.name, q) && rate(f.name, q) + 3, { icon: 'file', img: f.thumb, name: f.name, sub: L('Plik na półce', 'File on the shelf'), run: () => W.send('file-open', f.path) });
    for (const p of prefs || []) add(rate(p.name, q) || (q.length > 3 && norm(p.more).includes(q) ? 25 : 0), { icon: 'gear', name: p.name, sub: p.sub, run: () => W.send('open-settings', p.to) });
    if (q.length > 1) for (const c of clips) if (c.type === 'text' && norm(c.text).includes(q)) {
      const t = c.text.replace(/\s+/g, ' ').trim(), at = Math.max(0, norm(t).indexOf(q) - 18);
      out.push({ score: 48, icon: 'clip', name: (at ? '…' : '') + t.slice(at, at + 90), sub: L('Schowek: Enter kopiuje', 'Clipboard: Enter copies'), back: true, run: () => W.send('clip-copy', c.id) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 20);
  }
  function mark(scroll) {
    [...list.querySelectorAll('.row')].forEach((r, i) => { r.classList.toggle('sel', i === sel); r.setAttribute('aria-selected', i === sel); if (i === sel && scroll) r.scrollIntoView({ block: 'nearest' }); });
  }
  function draw() {
    if (!on) return;
    const q = norm(box.value).trim(); hits = q ? find(q) : []; sel = 0; list.textContent = ''; list.scrollTop = 0;
    if (!hits.length) { list.append(txt('div', 's-none', q ? L('Nic nie pasuje.', 'Nothing matches.') : L('Zacznij pisać. Strzałki wybierają, Enter otwiera, Esc zamyka.', 'Start typing. Arrows choose, Enter opens, Esc closes.'))); return; }
    hits.forEach((h, i) => {
      const r = el('div', 'row'); r.setAttribute('role', 'option');
      const tile = el('span', 'tile', I.svg(h.icon)), t = el('div', 'txt'); t.append(txt('b', '', h.name), txt('span', '', h.sub));
      const pic = src => { if (!src) return; const im = el('img'); im.alt = ''; im.src = src; tile.textContent = ''; tile.classList.add('pic'); tile.append(im); };
      if (h.img) pic(h.img);
      else if (h.app) { if (icons.has(h.app)) pic(icons.get(h.app)); else if (i < 8) W.invoke('search-icon', h.app).then(s => { icons.set(h.app, s); pic(s); }).catch(() => {}); }
      r.append(tile, t);
      r.onmousemove = () => { if (sel !== i) { sel = i; mark(); } };
      r.onclick = () => go(h);
      list.append(r);
    });
    mark();
  }
  function go(h) {
    if (!h) return;
    h.run();
    if (!h.stay) end({ close: true, back: !!h.back }); // karta: wyspa zostaje otwarta
  }
  const end = o => { if (on) W.send('search-end', o); };

  W.on('search', open => {
    if (PREVIEW) return;
    if (!open) { on = false; if (st.tab === 'search') setTab(back); box.blur(); return; }
    back = st.tab === 'search' ? 'music' : st.tab;
    on = true; box.value = ''; setTab('search'); loadPrefs(); draw(); box.focus({ preventScroll: true });
    W.invoke('search-apps').then(l => { apps = l || []; draw(); }).catch(() => {});
  });
  let back = 'music';
  // przejście na inną kartę w trakcie szukania: wyspa zachowuje się dalej zwyczajnie (zamyka się po zjechaniu kursorem)
  document.addEventListener('tab', e => { if (on && e.detail !== 'search') { back = e.detail; end({}); on = false; } });
  box.addEventListener('input', draw);
  box.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; mark(true); } }
    else if (e.key === 'Enter') { e.preventDefault(); go(hits[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); end({ close: true, back: true }); }
  });
  $('#sIco').innerHTML = I.svg('search');
  $('#find').innerHTML = I.svg('search');
  $('#find').onclick = () => W.send('search-open');
})();
