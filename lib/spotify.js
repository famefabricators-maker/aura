// Spotify przez oficjalne Web API: kolejka, playlisty, wyszukiwanie i puszczanie utworów w programie Spotify.
// Każdy użytkownik podaje własny Client ID (wersja „Personal”: właściciel z Premium, do pięciu dodanych osób, niekomercyjnie).
// Logowanie: PKCE w przeglądarce użytkownika, bez Client Secret. Aura widzi tylko klucz odświeżania i trzyma go zaszyfrowany.
const http = require('http'), crypto = require('crypto');
const { L } = require('./lang');
const PORT = 8888, PATH = '/aura', REDIRECT = `http://127.0.0.1:${PORT}${PATH}`, API = 'https://api.spotify.com/v1', TOKEN = 'https://accounts.spotify.com/api/token';
const SCOPES = 'user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative user-library-read';
const ID = /^[0-9a-f]{32}$/i, URI = /^spotify:(track|episode|album|artist|playlist):[A-Za-z0-9]{1,40}$/;
const b64 = b => b.toString('base64url'), wait = ms => new Promise(r => setTimeout(r, ms));
const fail = (code, text) => Object.assign(new Error(text), { code });

// Najmniejszy obrazek, który nie będzie rozmazany na liście
const pic = l => { const a = (l || []).filter(x => x && /^https:/.test(x.url || '')); const ok = a.filter(x => (x.width || 300) >= 120).sort((x, y) => (x.width || 300) - (y.width || 300)); return (ok[0] || a[0] || {}).url || ''; };
const track = t => t && t.uri ? { uri: t.uri, name: t.name || '', by: t.artists ? t.artists.map(a => a.name).join(', ') : (t.show && t.show.name) || '', art: pic((t.album && t.album.images) || t.images || (t.show && t.show.images)), ms: t.duration_ms || 0, off: t.is_playable === false || !!t.is_local } : null;
const list = p => p && p.id ? { id: p.id, uri: p.uri, name: p.name || '', by: (p.owner && p.owner.display_name) || (p.artists || []).map(a => a.name).join(', '), art: pic(p.images), n: ((p.items || p.tracks || {}).total) ?? p.total_tracks ?? null } : null;

// Spotify oddaje utwory tylko w kolejności playlisty, więc układamy je sami. Dodane w tej samej chwili: decyduje miejsce na liście.
const abc = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
function arrange(l, sort) {
  const a = l.map((t, i) => [t, i]), at = (x, y) => (x[0].at || '').localeCompare(y[0].at || '') || x[1] - y[1];
  if (sort === 'new') a.sort((x, y) => at(y, x)); else if (sort === 'old') a.sort(at);
  else if (sort === 'name' || sort === 'by') a.sort((x, y) => abc.compare(x[0][sort], y[0][sort]) || abc.compare(x[0].name, y[0].name) || x[1] - y[1]);
  return a.map(x => x[0]);
}
const MAX = 3000; // tyle utworów playlisty najwyżej układamy

class Spotify {
  // o: id() → Client ID, load() / save(token) → klucz odświeżania, openUrl(url), changed(), fetch, launch() → uruchom program Spotify
  constructor(o) { this.o = o; this.fetch = o.fetch || ((...a) => fetch(...a)); this.access = null; this.until = 0; this.refreshing = null; this.error = ''; this.srv = null; this.hold = 0; this.gen = 0; }
  state() { return { id: this.o.id() || '', linked: !!(this.o.id() && this.o.load()), waiting: !!this.srv, error: this.error, redirect: REDIRECT }; }
  // trwająca odpowiedź („Gotowe”) musi dojść do przeglądarki, więc zamykamy tylko bezczynne połączenia
  stop() { clearTimeout(this.srvT); if (this.srv) { this.srv.close(); this.srv.closeIdleConnections?.(); } this.srv = null; }
  unlink() { this.gen++; this.kept = null; this.stop(); this.access = null; this.until = 0; this.error = ''; this.o.save(''); this.o.changed(); }

  async connect() {
    const id = this.o.id(); this.stop(); this.error = '';
    if (!ID.test(id || '')) { this.error = L('To nie wygląda na Client ID. Powinien mieć 32 znaki (cyfry i litery a–f).', 'That doesn’t look like a Client ID. It should have 32 characters (digits and letters a–f).'); this.o.changed(); return this.state(); }
    const verifier = b64(crypto.randomBytes(64)), state = b64(crypto.randomBytes(24));
    const srv = http.createServer((q, r) => this.back(q, r, { id, verifier, state, srv }));
    const listen = p => new Promise((ok, no) => { srv.once('error', no); srv.listen(p, '127.0.0.1', () => { srv.removeListener('error', no); ok(); }); });
    // port zajęty: Spotify przy PKCE przyjmuje dowolny port adresu 127.0.0.1, byle zgadzała się ścieżka
    try { await listen(PORT).catch(() => listen(0)); } catch { this.error = L('Nie udało się przygotować logowania. Spróbuj jeszcze raz.', 'Could not prepare the sign-in. Try again.'); this.o.changed(); return this.state(); }
    this.srv = srv; this.srvT = setTimeout(() => { if (this.srv === srv) { this.stop(); this.error = L('Minął czas na logowanie. Kliknij „Połącz” jeszcze raz.', 'The sign-in timed out. Click “Connect” again.'); this.o.changed(); } }, 5 * 60000);
    const redirect = `http://127.0.0.1:${srv.address().port}${PATH}`; srv.redirect = redirect;
    const q = new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: redirect, scope: SCOPES, state, code_challenge_method: 'S256', code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()) });
    this.o.openUrl('https://accounts.spotify.com/authorize?' + q); this.o.changed(); return this.state();
  }
  async back(q, r, c) {
    const u = new URL(q.url, 'http://127.0.0.1');
    const page = (code, t) => { r.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", connection: 'close' }); r.end(`<!doctype html><meta charset="utf-8"><title>Aura</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0b0b0e;color:#fff;font:600 20px system-ui"><p style="max-width:28em;text-align:center;line-height:1.5">${t}</p>`); };
    if (q.method !== 'GET' || u.pathname !== PATH) return page(404, '404');
    if (this.srv !== c.srv || u.searchParams.get('state') !== c.state) return page(400, L('To logowanie jest już nieaktualne. Kliknij „Połącz” w Aurze jeszcze raz.', 'This sign-in is out of date. Click “Connect” in Aura again.'));
    const code = u.searchParams.get('code'); this.stop();
    try {
      if (!code) throw fail('denied', L('Spotify nie dostał zgody na połączenie.', 'Spotify was not given permission to connect.'));
      const t = await this.token({ grant_type: 'authorization_code', code, redirect_uri: c.srv.redirect, client_id: c.id, code_verifier: c.verifier });
      if (!t.refresh_token) throw fail('token', L('Spotify nie przysłał klucza. Spróbuj jeszcze raz.', 'Spotify did not send a key. Try again.'));
      this.gen++; this.keep(t); page(200, L('Gotowe, Aura jest połączona ze Spotify. Możesz zamknąć tę kartę.', 'Done, Aura is connected to Spotify. You can close this tab.'));
    } catch (e) { this.error = typeof e.code === 'string' ? e.message : L('Brak połączenia ze Spotify. Sprawdź internet i spróbuj jeszcze raz.', 'No connection to Spotify. Check the internet and try again.'); page(400, L('Nie udało się połączyć. Szczegóły są w ustawieniach Aury.', 'Could not connect. See Aura’s settings for details.')); }
    this.o.changed();
  }
  async token(body) {
    const r = await this.fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), signal: AbortSignal.timeout(12000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(j.error === 'invalid_grant' ? 'relink' : 'token', j.error === 'invalid_client' ? L('Spotify nie zna tego Client ID. Skopiuj go jeszcze raz.', 'Spotify doesn’t know this Client ID. Copy it again.') : L(`Spotify odrzucił połączenie (${r.status}).`, `Spotify refused the connection (${r.status}).`));
    return j;
  }
  keep(t) { this.access = t.access_token; this.until = Date.now() + (t.expires_in || 3600) * 1000 - 60000; if (t.refresh_token) this.o.save(t.refresh_token); this.error = ''; }
  auth() {
    if (this.access && Date.now() < this.until) return Promise.resolve(this.access);
    if (this.refreshing) return this.refreshing;
    const key = this.o.load(), g = this.gen; if (!key) return Promise.reject(fail('off', L('Aura nie jest połączona ze Spotify.', 'Aura is not connected to Spotify.')));
    return this.refreshing = this.token({ grant_type: 'refresh_token', refresh_token: key, client_id: this.o.id() }).then(t => {
      if (g !== this.gen) throw fail('off', L('Aura nie jest połączona ze Spotify.', 'Aura is not connected to Spotify.')); // w międzyczasie odłączono
      this.keep(t); return this.access;
    }).catch(e => {
      if (e.code === 'relink' && g === this.gen) { this.unlink(); this.error = L('Połączenie ze Spotify wygasło (Spotify wymaga tego co pół roku). Połącz ponownie w ustawieniach.', 'The Spotify connection has expired (Spotify requires this every six months). Connect again in settings.'); this.o.changed(); e.message = this.error; }
      throw e;
    }).finally(() => { this.refreshing = null; });
  }
  async call(method, path, body, again) {
    if (Date.now() < this.hold) throw fail('busy', L('Spotify prosi o chwilę przerwy. Spróbuj za moment.', 'Spotify asks for a short break. Try again in a moment.'));
    const tok = await this.auth();
    const r = await this.fetch(API + path, { method, headers: { authorization: 'Bearer ' + tok, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) });
    if (r.status === 401 && !again) { if (this.access === tok) this.access = null; return this.call(method, path, body, true); }
    if (r.status === 429) { this.hold = Date.now() + Math.min(3600, Number(r.headers.get('retry-after')) || 5) * 1000; throw fail('busy', L('Spotify prosi o chwilę przerwy. Spróbuj za moment.', 'Spotify asks for a short break. Try again in a moment.')); }
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
    if (r.ok) return j;
    const why = (j && j.error && j.error.reason) || '';
    if (r.status === 403) throw fail(why || 'forbidden', why === 'PREMIUM_REQUIRED' ? L('Sterowanie wymaga Spotify Premium.', 'Controlling playback needs Spotify Premium.') : L('Spotify nie pozwolił na to. Sprawdź, czy masz Premium i czy klucz jest z Twojego konta.', 'Spotify didn’t allow this. Check that you have Premium and that the key is from your account.'));
    if (r.status === 404) throw fail(why || 'missing', L('Spotify tego nie udostępnia.', 'Spotify doesn’t make this available.'));
    throw fail('http' + r.status, L(`Spotify zgłosił błąd ${r.status}.`, `Spotify reported error ${r.status}.`));
  }

  async queue() { const j = await this.call('GET', '/me/player/queue'); return { now: track(j && j.currently_playing), next: ((j && j.queue) || []).map(track).filter(Boolean).slice(0, 20) }; }
  async playlists() {
    const out = []; for (let o = 0; o < 200; o += 50) { const j = await this.call('GET', `/me/playlists?limit=50&offset=${o}`); out.push(...((j && j.items) || []).map(list).filter(Boolean)); if (!j || !j.next) break; }
    return out;
  }
  // cała playlista (do sortowania), pamiętana przez chwilę, żeby zmiana kolejności i kliknięcia nie pobierały jej od nowa
  async all(id) {
    if (this.kept && this.kept.id === id && Date.now() - this.kept.t < 120000) return this.kept.items;
    const items = []; let o = 0; do { const p = await this.tracks(id, o); items.push(...p.items); o = p.next; } while (o && items.length < MAX);
    this.kept = { id, items, t: Date.now() }; return items;
  }
  sorted(id, sort) { return ['new', 'old', 'name', 'by'].includes(sort) && !/^album:/.test(id) && !(id === 'liked' && sort === 'new'); } // polubione i tak przychodzą od najnowszych
  async view(id, offset, sort) {
    if (!this.sorted(id, sort)) return this.tracks(id, offset);
    const o = Math.max(0, offset | 0), l = arrange(await this.all(id), sort); return { items: l.slice(o, o + 100), next: o + 100 < l.length ? o + 100 : 0 };
  }
  // od wybranego miejsca posortowanej listy: Spotify dostaje kolejne utwory wprost (najwyżej 100)
  async from(id, sort, i) { const l = arrange(await this.all(id), sort).slice(Math.max(0, i | 0)).filter(t => !t.off).map(t => t.uri); return this.play({ uris: l }); }
  async tracks(id, offset) { // id: playlista, „album:…” albo „liked”
    const o = Math.max(0, offset | 0), full = x => { const t = track(x && (x.item || x.track)); if (t) t.at = x.added_at || ''; return t; };
    if (id === 'liked') { const j = await this.call('GET', `/me/tracks?limit=50&offset=${o}`); return { items: (j.items || []).map(full).filter(Boolean), next: j.next ? o + 50 : 0 }; }
    const [, kind, key] = /^(album:)?([A-Za-z0-9]{1,40})$/.exec(id) || []; if (!key) throw fail('bad', 'id');
    const j = await this.call('GET', kind ? `/albums/${key}/tracks?limit=50&offset=${o}` : `/playlists/${key}/items?limit=100&offset=${o}`);
    return { items: (j.items || []).map(x => (kind ? track(x) : full(x))).filter(Boolean), next: j.next ? o + (kind ? 50 : 100) : 0 };
  }
  async search(q) {
    const j = await this.call('GET', '/search?' + new URLSearchParams({ q: String(q).slice(0, 200), type: 'track,playlist,album', limit: '10' }));
    const it = k => ((j && j[k] && j[k].items) || []).filter(Boolean);
    return { tracks: it('tracks').map(track).filter(Boolean), playlists: it('playlists').map(list).filter(Boolean), albums: it('albums').map(list).filter(Boolean).map(a => ({ ...a, id: 'album:' + a.id })) };
  }
  // d: { context, uri, uris } — playlista lub album od danego utworu albo zwykła lista utworów
  async play(d) {
    const uris = (d.uris || []).filter(u => URI.test(u)).slice(0, 100), body = {};
    if (URI.test(d.context || '')) { body.context_uri = d.context; if (URI.test(d.uri || '')) body.offset = { uri: d.uri }; } else if (uris.length) body.uris = uris; else if (URI.test(d.uri || '')) body.uris = [d.uri]; else throw fail('bad', 'uri');
    try { return await this.call('PUT', '/me/player/play', body); } catch (e) { if (e.code !== 'NO_ACTIVE_DEVICE') throw e; }
    const dev = await this.device(); return this.call('PUT', '/me/player/play?device_id=' + encodeURIComponent(dev), body);
  }
  async device() { // nic nie gra: wybierz program na komputerze, a gdy jest zamknięty, włącz go
    for (let i = 0; i < 9; i++) {
      const j = await this.call('GET', '/me/player/devices'), l = ((j && j.devices) || []).filter(x => x.id && !x.is_restricted);
      const c = l.find(x => x.is_active) || l.find(x => String(x.type).toLowerCase() === 'computer'); if (c) return c.id;
      if (!i) this.o.launch(); await wait(this.o.pause ?? 1500);
    }
    throw fail('NO_ACTIVE_DEVICE', L('Włącz program Spotify i puść w nim cokolwiek, a potem spróbuj ponownie.', 'Open the Spotify app and play anything, then try again.'));
  }
  // utwór z kolejki: w tej samej playliście przeskocz do niego, a spoza niej zagraj resztę kolejki od tego miejsca
  async jump(uri, rest) {
    const j = await this.call('GET', '/me/player').catch(() => null), ctx = j && j.context && j.context.uri;
    if (URI.test(ctx || '') && !/:artist:/.test(ctx)) { try { return await this.play({ context: ctx, uri }); } catch (e) { if (['busy', 'PREMIUM_REQUIRED', 'NO_ACTIVE_DEVICE', 'off', 'relink'].includes(e.code)) throw e; } }
    return this.play({ uris: [uri, ...(rest || [])] });
  }
  add(uri) { if (!/^spotify:(track|episode):/.test(uri || '') || !URI.test(uri)) throw fail('bad', 'uri'); return this.call('POST', '/me/player/queue?uri=' + encodeURIComponent(uri)); }

  async run(cmd, a) { // jedno wejście dla okien Aury; błędy wracają jako tekst do pokazania
    try {
      const f = { queue: () => this.queue(), playlists: () => this.playlists(), tracks: () => this.view(String(a.id), a.offset, a.sort), from: () => this.from(String(a.id), a.sort, a.index), search: () => this.search(a.q), play: () => this.play(a), jump: () => this.jump(a.uri, a.rest), add: () => this.add(a.uri) }[cmd];
      if (!f) throw fail('bad', cmd); return { ok: true, data: await f() };
    } catch (e) { return { ok: false, code: e.code || 'net', error: e.code && typeof e.code === 'string' ? e.message : L('Brak połączenia ze Spotify. Sprawdź internet.', 'No connection to Spotify. Check the internet.') }; }
  }
}
module.exports = { Spotify, arrange, REDIRECT, track, list };
