/* Panele trybu telewizora: z lewej kolejka, z prawej playlisty i szukanie (dane: lib/spotify.js). */
const Spot = (() => {
  const W = window.wyspa, I = window.ICONS, $ = s => document.querySelector(s);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const PLAY = I.svg('play'), PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', HEART = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.3C6.4 16 3.5 12.9 3.5 9.3A4.6 4.6 0 0 1 8.1 4.7c1.6 0 3 .8 3.9 2.1.9-1.3 2.3-2.1 3.9-2.1a4.6 4.6 0 0 1 4.6 4.6c0 3.6-2.9 6.7-8.5 11z"/></svg>';
  const SORTS = [['new', L('Najnowsze', 'Newest')], ['old', L('Najstarsze', 'Oldest')], ['name', L('Tytuł', 'Title')], ['by', L('Wykonawca', 'Artist')], ['list', L('Kolejność z playlisty', 'Playlist order')]];
  let sort = 'new', menu = null;
  let on = false, linked = false, lists = null, view = null, back = null, token = 0, qT = 0, sT = 0, every = 0, toastT = 0, nowUri = '';
  const run = (cmd, a = {}) => W.invoke('spotify', cmd, a);
  const time = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 4200); }
  async function act(cmd, a, ok) { const r = await run(cmd, a); if (!r.ok) toast(r.error); else { if (ok) toast(ok); soon(1100); } }
  function art(url, icon) { const a = el('span', 'art'); if (url) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.src = url; i.onerror = () => i.remove(); a.append(i); } else if (icon) a.innerHTML = icon; return a; }
  function row(x, go, o = {}) {
    const d = el('div', 'row' + (o.now ? ' now' : '') + (x.off ? ' off' : '')), b = el('button', 'go'), t = el('span', 'tx');
    t.append(el('b', '', x.name), el('small', '', x.by || '')); b.append(art(x.art, o.icon || I.svg('music')), t);
    if (x.ms) b.append(el('em', '', time(x.ms))); b.disabled = !go || x.off; if (go) b.onclick = go; d.append(b);
    if (o.add && x.off) d.append(el('span', 'plus')); else if (o.add) { const p = el('button', 'plus'); p.innerHTML = PLUS; p.title = L('Dodaj do kolejki', 'Add to queue'); p.setAttribute('aria-label', p.title + ': ' + x.name); p.onclick = () => act('add', { uri: x.uri }, L('Dodano do kolejki', 'Added to the queue')); d.append(p); }
    return d;
  }
  const head = t => el('h3', '', t), note = t => el('p', 'note2', t);

  // ---------- kolejka ----------
  async function queue() {
    if (!on || !linked) return; const r = await run('queue'), box = $('#qList'); if (!on) return;
    if (!r.ok) { if (r.code === 'off' || r.code === 'relink') return refresh(); if (!box.children.length) box.replaceChildren(note(r.error)); return; }
    const { now, next } = r.data, key = JSON.stringify([now && now.uri, next.map(x => x.uri)]); if (box.dataset.k === key) return; box.dataset.k = key; nowUri = now ? now.uri : '';
    if (!now && !next.length) { box.replaceChildren(note(L('Włącz coś w Spotify, a kolejka pojawi się tutaj.', 'Play something in Spotify and the queue will appear here.'))); return; }
    const out = []; if (now) out.push(head(L('Teraz gra', 'Now playing')), row(now, null, { now: true }));
    if (next.length) out.push(head(L('Następne', 'Next up')), ...next.map((x, i) => row(x, () => act('jump', { uri: x.uri, rest: next.slice(i + 1).map(y => y.uri) }))));
    const top = box.scrollTop; box.replaceChildren(...out); box.scrollTop = top; mark();
  }
  const soon = ms => { clearTimeout(qT); qT = setTimeout(queue, ms); };
  const mark = () => document.querySelectorAll('#rBody .row').forEach(d => d.classList.toggle('now', !!nowUri && d.dataset.uri === nowUri));

  // ---------- playlisty i szukanie ----------
  const body = (...n) => { $('#rBody').replaceChildren(...n); $('#rBody').scrollTop = 0; };
  const title = (t, prev) => { $('#rTitle').textContent = t; back = prev || null; $('#rBack').style.display = prev ? '' : 'none'; };
  const grid = (l, prev) => { const g = el('div', 'grid'); for (const p of l) { const b = el('button', 'tile'); b.append(art(p.art, p.id === 'liked' ? HEART : I.svg('music')), el('b', '', p.name), el('small', '', p.by || '')); b.onclick = () => open(p, prev); g.append(b); } return g; };
  async function home() {
    const my = ++token; view = 'home'; title(L('Twoje playlisty', 'Your playlists')); if (!lists) { body(note(L('Wczytuję…', 'Loading…'))); const r = await run('playlists'); if (my !== token) return; if (!r.ok) return body(note(r.error)); lists = r.data; }
    body(grid([{ id: 'liked', name: L('Polubione utwory', 'Liked songs'), by: '' }, ...lists], home));
  }
  // wybór kolejności: przycisk z małym menu
  function shutMenu() { if (!menu) return false; const b = menu.previousSibling; menu.remove(); menu = null; if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } return true; }
  function picker(p, prev) {
    const w = el('div', 'sort'), list = SORTS.filter(x => p.id !== 'liked' || x[0] !== 'list'), cur = list.find(x => x[0] === sort) || list[0], b = el('button', 'pick', cur[1]);
    b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
    b.title = L('Kolejność utworów', 'Track order'); b.setAttribute('aria-label', b.title + ': ' + cur[1]); b.setAttribute('aria-expanded', 'false');
    b.onclick = () => {
      if (shutMenu()) return; menu = el('div', 'menu');
      for (const [k, t] of list) { const o = el('button', k === cur[0] ? 'on' : '', t); o.setAttribute('aria-pressed', k === cur[0]); o.onclick = () => { shutMenu(); if (k === cur[0]) return; sort = k; W.invoke('settings-set', { spotifySort: k }); open(p, prev); }; menu.append(o); }
      w.append(menu); b.setAttribute('aria-expanded', 'true');
    };
    w.append(b); return w;
  }
  addEventListener('pointerdown', e => { if (menu && !e.target.closest('.sort')) shutMenu(); });
  async function open(p, prev) {
    menu = null; const album = /^album:/.test(p.id), own = !album && sort !== 'list' && !(p.id === 'liked' && sort === 'new'); // own: kolejność inna niż w samym Spotify
    const my = ++token; view = 'list'; title(p.name, prev || home); body(note(L('Wczytuję…', 'Loading…')));
    const box = el('div', 'rows'), uris = [], start = i => (own ? act('from', { id: p.id, sort, index: i }) : act('play', p.uri ? (i ? { context: p.uri, uri: uris[i] } : { context: p.uri }) : { uris: uris.slice(i, i + 100) })); let next = 0, busy = false;
    const more = async () => {
      if (busy) return; busy = true; const r = await run('tracks', { id: p.id, offset: next, sort }); busy = false; if (my !== token) return;
      if (!r.ok) { if (!box.isConnected) body(p.uri ? playAll() : '', note(r.code === 'missing' || r.code === 'forbidden' ? L('Spotify nie pokazuje utworów z tej playlisty, ale możesz ją puścić.', 'Spotify doesn’t show the tracks of this playlist, but you can play it.') : r.error)); else toast(r.error); return; }
      for (const t of r.data.items) { if (!t.art) t.art = p.art; const i = uris.push(t.uri) - 1; const d = row(t, () => (own || !p.uri ? start(i) : act('play', { context: p.uri, uri: t.uri })), { add: true }); d.dataset.uri = t.uri; box.append(d); }
      next = r.data.next; if (!box.isConnected) body(uris.length ? tools() : note(L('Ta playlista jest pusta.', 'This playlist is empty.')), box); mark(); fill();
    };
    const tools = () => { const d = el('div', 'tools'); d.append(playAll()); if (!album) d.append(picker(p, prev)); return d; };
    const playAll = () => { const b = el('button', 'all'); b.innerHTML = PLAY; b.append(el('span', '', L('Odtwórz', 'Play'))); b.onclick = () => (uris.length ? start(0) : act('play', { context: p.uri })); return b; };
    const fill = () => { const s = $('#rBody'); if (my === token && next && s.scrollTop + s.clientHeight > s.scrollHeight - 500) more(); };
    $('#rBody').onscroll = fill; more();
  }
  async function find(q) {
    const my = ++token; view = 'find'; const again = () => { $('#rQ').value = q; find(q); };
    const r = await run('search', { q }); if (my !== token) return; title(L('Wyniki', 'Results'), () => { $('#rQ').value = ''; home(); }); if (!r.ok) return body(note(r.error));
    const { tracks, playlists, albums } = r.data, out = [];
    if (tracks.length) { const b = el('div', 'rows'); for (const t of tracks) { const d = row(t, () => act('play', { uri: t.uri }), { add: true }); d.dataset.uri = t.uri; b.append(d); } out.push(head(L('Utwory', 'Songs')), b); }
    if (playlists.length) out.push(head(L('Playlisty', 'Playlists')), grid(playlists, again)); if (albums.length) out.push(head(L('Albumy', 'Albums')), grid(albums, again));
    body(...(out.length ? out : [note(L('Nic nie znaleziono.', 'Nothing found.'))])); mark();
  }

  async function refresh() { // połączone → panele; niepołączone → zaproszenie do ustawień
    const s = await W.invoke('spotify-state'), was = linked; linked = s.linked; document.body.classList.toggle('linked', linked);
    if (was !== linked) { lists = null; view = null; token++; $('#qList').replaceChildren(); $('#qList').dataset.k = ''; if (on && window.layPanels) window.layPanels(); }
    $('#rErr').textContent = s.error || L('Połącz Aurę ze swoim Spotify, a z lewej zobaczysz kolejkę, a tutaj swoje playlisty. Potrzebne jest Spotify Premium i kilka minut.', 'Connect Aura to your Spotify to see the queue on the left and your playlists here. You need Spotify Premium and a few minutes.');
    if (on && linked) { queue(); if (!view) home(); }
  }
  function set(v) { on = v; if (v) W.invoke('settings-get').then(s => { if (s && s.spotifySort) sort = s.spotifySort; }).catch(() => {}); clearInterval(every); if (v) { refresh(); every = setInterval(queue, 20000); } else clearTimeout(qT); }

  $('#rBack').innerHTML = BACK; $('#rBack').title = L('Wróć', 'Back'); $('#rBack').setAttribute('aria-label', L('Wróć', 'Back')); $('#rBack').onclick = () => back && back();
  $('#qTitle').textContent = L('Kolejka', 'Queue'); $('#rQ').placeholder = L('Szukaj w Spotify', 'Search Spotify'); $('#rQ').setAttribute('aria-label', L('Szukaj w Spotify', 'Search Spotify'));
  $('#rQ').oninput = () => { clearTimeout(sT); const q = $('#rQ').value.trim(); sT = setTimeout(() => (q ? find(q) : home()), 380); };
  $('#rLink').textContent = L('Połącz w ustawieniach', 'Connect in settings'); $('#rLink').onclick = () => W.invoke('spotify-state', 'setup');
  W.on('spotify', () => refresh());
  return { set, esc: shutMenu, song: () => { if (on) soon(900); }, get linked() { return linked; }, ask: async () => { linked = (await W.invoke('spotify-state')).linked; document.body.classList.toggle('linked', linked); } };
})();
