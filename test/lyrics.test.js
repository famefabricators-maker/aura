// node --test test/lyrics.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { find, pick, lines, clean } = require('../lib/lyrics');
const lrc = (last, w = 'a') => `[00:10.00] ${w}\n[${String(Math.floor(last / 60)).padStart(2, '0')}:${(last % 60).toFixed(2).padStart(5, '0')}] koniec`;
let id = 0; const e = (trackName, o = {}) => ({ id: ++id, trackName, artistName: 'Gunna', duration: 126, syncedLyrics: null, plainLyrics: null, instrumental: false, ...o });
const m = { title: 'endless', artist: 'Gunna', album: 'The Last Wun', end: 108 };
test('tekst z czasami spod zaśmieconego tytułu', () => {
  for (const t of ['endless (Paused)', 'endless | HipHopLuv.com', 'Endless (Official Audio)']) assert.ok(pick([e('endless', { plainLyrics: 'x' }), e(t, { syncedLyrics: lrc(123.5) })], m).synced, t);
});
test('nie bierze innego utworu, innej wersji ani innego wykonawcy', () => {
  const s = lrc(100); for (const x of [e('Endless Nights (feat. Gunna)', { syncedLyrics: s }), e('endless (Remix)', { syncedLyrics: s }), e('endless - Live', { syncedLyrics: s }), e('endless', { artistName: 'Ktoś', syncedLyrics: s }), e('endless', { instrumental: true, syncedLyrics: s })]) assert.deepEqual(pick([x], m), { synced: null, plain: null }, x.trackName);
});
test('bez czasów: zwykły tekst, a gdy czasy nie pasują — też zwykły', () => {
  const p = pick([e('endless', { plainLyrics: 'raz\n\ndwa' }), e('endless', { duration: 300, syncedLyrics: lrc(290) })], m);
  assert.equal(p.synced, null); assert.deepEqual(lines(p), [{ t: null, text: 'raz' }, { t: null, text: '' }, { t: null, text: 'dwa' }]);
});
test('film z YouTube i polskie znaki', () => {
  const y = { title: 'Gunna - endless (Official Audio)', artist: 'GunnaVEVO', end: 126 }; assert.ok(pick([e('endless', { syncedLyrics: lrc(120) })], y).synced);
  assert.ok(pick([e('Małomiasteczkowy', { artistName: 'Dawid Podsiadlo', syncedLyrics: lrc(120) })], { title: 'Małomiasteczkowy', artist: 'Dawid Podsiadło', end: 126 }).synced);
  assert.equal(clean('Song (feat. X) - Remastered 2011'), 'Song');
});
test('pytania: kończy przy trafieniu, zgłasza błąd sieci', async () => {
  const q = []; const r = await find(m, async p => { q.push(p); return p.startsWith('get') ? null : [e('endless', { duration: 108, syncedLyrics: lrc(100) })]; });
  assert.equal(q.length, 2); assert.equal(r.failed, false);
  assert.equal((await find(m, async () => { throw Error('sieć'); })).failed, true);
});
