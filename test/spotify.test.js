// Spotify: logowanie PKCE, odświeżanie klucza, błędy i puszczanie utworów (podstawione odpowiedzi, bez sieci)
const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const Module = require('module'), load = Module._load;
Module._load = function (n, ...a) { return n === 'electron' ? { app: { getLocale: () => 'pl', getPath: () => require('os').tmpdir() } } : load.call(this, n, ...a); };
const { Spotify, arrange } = require('../lib/spotify');
const ID = 'a'.repeat(32), res = (status, body, h = {}) => ({ ok: status < 400, status, headers: { get: k => h[k] ?? null }, json: async () => body, text: async () => (body ? JSON.stringify(body) : '') });
const tr = n => ({ uri: 'spotify:track:' + n, name: 'Utwór ' + n, artists: [{ name: 'A' }, { name: 'B' }], duration_ms: 1000, album: { images: [{ url: 'https://i.scdn.co/640', width: 640 }, { url: 'https://i.scdn.co/300', width: 300 }, { url: 'https://i.scdn.co/64', width: 64 }] } });
function make(api, o = {}) {
  const log = [], s = new Spotify({ id: () => ID, load: () => s.key, save: v => { s.key = v; }, openUrl: u => { s.url = u; }, changed: () => {}, launch: () => { s.launched = true; }, pause: 1,
    fetch: async (u, q) => { log.push([q.method, u.replace('https://api.spotify.com/v1', ''), q.body]); if (/api\/token/.test(u)) return (o.token || (() => res(200, { access_token: 'T' + log.length, expires_in: 3600 })))(new URLSearchParams(q.body)); return api(q.method, u.replace('https://api.spotify.com/v1', ''), q); } });
  s.key = o.key ?? 'R1'; s.log = log; return s;
}
test('logowanie: PKCE, zły stan odrzucony, klucz zapisany', async () => {
  const s = make(() => res(200, {}), { key: '', token: b => (assert.equal(b.get('client_secret'), null), assert.equal(b64(b.get('code_verifier')), new URL(s.url).searchParams.get('code_challenge')), res(200, { access_token: 'X', refresh_token: 'NOWY', expires_in: 3600 })) });
  const b64 = v => crypto.createHash('sha256').update(v).digest('base64url');
  const st = await s.connect(); assert.equal(st.waiting, true); const u = new URL(s.url), back = u.searchParams.get('redirect_uri'); assert.match(back, /^http:\/\/127\.0\.0\.1:\d+\/aura$/); assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal((await fetch(back + '?code=1&state=zly')).status, 400); assert.equal(s.key, '');
  assert.equal((await fetch(back + '?code=1&state=' + u.searchParams.get('state'))).status, 200); assert.equal(s.key, 'NOWY'); assert.equal(s.state().linked, true); assert.equal(s.state().waiting, false);
});
test('odmowa zgody i zły Client ID', async () => {
  const s = make(() => res(200, {}), { key: '' }); await s.connect(); const q = new URL(s.url).searchParams;
  await fetch(q.get('redirect_uri') + '?error=access_denied&state=' + q.get('state')); assert.match(s.state().error, /zgody/); assert.equal(s.state().linked, false);
  s.o.id = () => 'abc'; assert.match((await s.connect()).error, /32 znaki/); assert.equal(s.state().waiting, false);
});
test('kolejka: dane, jeden odświeżony klucz, 401 ponawiane raz', async () => {
  let n = 0; const s = make(() => (n++ === 0 ? res(401, {}) : res(200, { currently_playing: tr('1'), queue: [tr('2'), null, tr('3')] })));
  const r = await s.run('queue'); assert.equal(r.ok, true); assert.deepEqual(r.data.next.map(x => x.uri), ['spotify:track:2', 'spotify:track:3']); assert.equal(r.data.now.by, 'A, B'); assert.equal(r.data.now.art, 'https://i.scdn.co/300');
  await Promise.all([s.run('queue'), s.run('queue')]); assert.equal(s.log.filter(x => /token/.test(x[1])).length, 2);
});
test('wygasły klucz odłącza, przeciążenie nie pyta dalej', async () => {
  const s = make(() => res(200, {}), { token: () => res(400, { error: 'invalid_grant' }) }); const r = await s.run('queue'); assert.equal(r.code, 'relink'); assert.equal(s.key, ''); assert.match(s.state().error, /wygasło/);
  const t = make(() => res(429, null, { 'retry-after': '30' })); assert.equal((await t.run('queue')).code, 'busy'); const n = t.log.length; assert.equal((await t.run('queue')).code, 'busy'); assert.equal(t.log.length, n);
});
test('puszczanie: playlista od utworu, brak urządzenia włącza program', async () => {
  let dev = 0; const s = make((m, p) => { if (p === '/me/player/play') return res(404, { error: { reason: 'NO_ACTIVE_DEVICE' } }); if (p === '/me/player/devices') return res(200, { devices: dev++ ? [{ id: 'PC', type: 'Computer' }] : [] }); return res(204, null); });
  const r = await s.run('play', { context: 'spotify:playlist:abc', uri: 'spotify:track:2' }); assert.equal(r.ok, true); assert.equal(s.launched, true);
  const last = s.log.at(-1); assert.equal(last[1], '/me/player/play?device_id=PC'); assert.deepEqual(JSON.parse(last[2]), { context_uri: 'spotify:playlist:abc', offset: { uri: 'spotify:track:2' } });
  assert.equal((await s.run('play', { context: 'https://zly', uri: '../x' })).ok, false);
});
test('utwór z kolejki spoza playlisty gra z resztą kolejki', async () => {
  const s = make((m, p, q) => (p === '/me/player' ? res(200, { context: { uri: 'spotify:playlist:abc' } }) : JSON.parse(q.body).context_uri ? res(404, { error: {} }) : res(204, null)));
  assert.equal((await s.run('jump', { uri: 'spotify:track:5', rest: ['spotify:track:6', 'zle'] })).ok, true); assert.deepEqual(JSON.parse(s.log.at(-1)[2]).uris, ['spotify:track:5', 'spotify:track:6']);
});
test('playlisty i utwory: stare i nowe pola, puste pozycje', async () => {
  const s = make((m, p) => (p.startsWith('/me/playlists') ? res(200, { items: [{ id: 'p', uri: 'spotify:playlist:p', name: 'P', images: null, items: { total: 3 } }, null] }) : res(200, { items: [{ item: tr('1') }, { track: tr('2') }, { item: null }], next: 'x' })));
  assert.equal((await s.run('playlists')).data[0].n, 3); const t = (await s.run('tracks', { id: 'p' })).data; assert.equal(t.items.length, 2); assert.equal(t.next, 100); assert.equal((await s.run('tracks', { id: '../me' })).ok, false);
});
test('sortowanie: cała playlista, od najnowszych, gra w tej samej kolejności', async () => {
  const all = [...Array(150).keys()].map(i => ({ added_at: `20${10 + Math.floor(i / 10)}-01-01T00:00:00Z`, item: { ...tr('x' + i), is_playable: i !== 148 } })), asked = [];
  const s = make((m, p, q) => { if (m === 'PUT') return res(204, null); const o = +/offset=(\d+)/.exec(p)[1]; asked.push(o); return res(200, { items: all.slice(o, o + 100), next: o + 100 < 150 ? 'x' : null }); });
  const a = (await s.run('tracks', { id: 'p', sort: 'new' })).data; assert.equal(a.items[0].uri, 'spotify:track:x149'); assert.equal(a.items.length, 100); assert.equal(a.next, 100);
  assert.equal((await s.run('tracks', { id: 'p', sort: 'new', offset: 100 })).data.items.at(-1).uri, 'spotify:track:x0'); assert.equal((await s.run('tracks', { id: 'p', sort: 'old' })).data.items[0].uri, 'spotify:track:x0'); assert.deepEqual(asked, [0, 100]);
  assert.equal((await s.run('from', { id: 'p', sort: 'new', index: 0 })).ok, true); const u = JSON.parse(s.log.at(-1)[2]).uris; assert.equal(u.length, 100); assert.deepEqual(u.slice(0, 2), ['spotify:track:x149', 'spotify:track:x147']);
  assert.deepEqual(arrange([{ name: 'Żaba', by: 'b' }, { name: 'ala', by: 'C' }, { name: 'Łza', by: 'a' }], 'name').map(x => x.name), ['ala', 'Łza', 'Żaba']);
});
