// Teksty piosenek z LRCLIB: wyszukanie kandydatów i wybór właściwego. Najpierw tekst z czasami (karaoke), a gdy baza go nie ma — zwykły.
const JUNK = /\s*[([](?:(?:feat|ft|prod)\b\.?|with\s|official|explicit|clean\b|lyrics?\b|lyric video|audio\b|video\b|visuali[sz]er|paused|hd\b|hq\b|4k\b|music video|teledysk|tekst\b)[^)\]]*[)\]]/ig;
const clean = s => String(s || '').replace(/\s+[|•]\s+.*$/, '').replace(JUNK, '').replace(/\s+-\s+(.*remaster.*|radio edit|live.*|.*version)$/i, '').trim();
const plainText = s => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
const norm = s => plainText(clean(s)) || plainText(s);
const firstArtist = s => String(s || '').replace(/\s+-\s+Topic$/i, '').replace(/VEVO$/, '').split(/,|&|;| x | feat\.? | ft\.? /i)[0].trim();
// inna wersja nagrania ma inne czasy (a często i słowa) — nie podstawiamy jej za oryginał
const VARIANT = /\b(remix|live|sped up|speed up|slowed|nightcore|instrumental|karaoke|acoustic|cover|demo|mix|reverb|a cappella|acapella)\b/g;
const variant = s => (plainText(s).match(VARIANT) || []).sort().join();

// Film na YouTube: „Gunna - endless (Official Audio)” od kanału „GunnaVEVO” → wykonawca i tytuł z samego tytułu
function names(m) {
  const out = [{ title: clean(m.title), artist: firstArtist(m.artist) }];
  const s = /^(.{1,80}?)\s+[-–—]\s+(.+)$/.exec(clean(m.title));
  if (s) out.push({ title: clean(s[2]), artist: firstArtist(s[1]) });
  return out.filter(n => n.title && n.artist);
}
const sameArtist = (a, b) => { const x = ` ${plainText(a)} `, y = ` ${plainText(b)} `; return x.trim() && y.trim() ? x.includes(y) || y.includes(x) : a === b; };
const lastT = lrc => { let t = 0; for (const m of lrc.matchAll(/^\[(\d+):(\d+(?:\.\d+)?)\]/gm)) t = Math.max(t, +m[1] * 60 + +m[2]); return t; };

// Spotify (SMTC w Windowsie) podaje za krótką długość — „23” 4:11 jako 4:04 — a LRCLIB bywa ze złą długością przy dobrym tekście.
// Dlatego oprócz długości (±8 s) liczy się, że ostatnia linijka wypada w okolicy końca utworu (do 25 s po nim, do 40 s przed nim).
function pick(list, m) {
  const ns = names(m), end = m.end > 30 ? m.end : 0, seen = new Set();
  const ok = list.filter(x => x && !x.instrumental && !seen.has(x.id) && seen.add(x.id)
    && ns.some(n => norm(x.trackName) === norm(n.title) && variant(x.trackName) === variant(m.title) && sameArtist(x.artistName, n.artist)));
  const rate = x => {
    if (x.exact || !end) return 0;
    const d = Math.abs((x.duration || 1e4) - end); if (d <= 8) return d;
    const tail = end - lastT(x.syncedLyrics); return tail >= -25 && tail <= 40 ? 10 + Math.abs(tail) : Infinity;
  };
  const best = ok.filter(x => x.syncedLyrics).map(x => ({ x, r: rate(x) })).filter(o => o.r < Infinity).sort((a, b) => a.r - b.r)[0];
  const text = ok.map(x => x.plainLyrics || '').sort((a, b) => b.length - a.length)[0];
  return { synced: best ? best.x.syncedLyrics : null, plain: text && text.trim() ? text : null };
}

// get(ścieżka) → JSON albo null, gdy nie ma (404); rzuca przy błędzie sieci. Kolejne pytanie tylko wtedy, gdy poprzednie nie dało tekstu z czasami.
async function find(m, get) {
  const q = o => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&'), list = [];
  let failed = false;
  const ask = async p => { try { const r = await get(p); return Array.isArray(r) ? r : r ? [r] : []; } catch { failed = true; return []; } };
  const done = () => !!pick(list, m).synced;
  const ns = names(m); if (!ns.length) return { list, failed };
  if (m.end > 30) { list.push(...(await ask('get?' + q({ track_name: m.title, artist_name: m.artist, album_name: m.album || '', duration: Math.round(m.end) }))).map(x => ({ ...x, exact: true }))); if (done()) return { list, failed: false }; }
  for (const n of ns) { list.push(...await ask('search?' + q({ track_name: n.title, artist_name: n.artist }))); if (done()) return { list, failed: false }; }
  const more = [ask('search?' + q({ q: `${ns[ns.length - 1].artist} ${ns[ns.length - 1].title}` }))];
  if (m.album) more.push(ask('search?' + q({ track_name: ns[0].title, album_name: m.album })));
  list.push(...(await Promise.all(more)).flat());
  return { list, failed };
}

// [{t, text}] — t w sekundach, a przy tekście bez czasów null
function lines({ synced, plain }) {
  if (synced) {
    const l = synced.split('\n').map(s => { const m = s.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); return m ? { t: +m[1] * 60 + +m[2], text: m[3] } : null; }).filter(Boolean);
    if (l.length) return l;
  }
  return plain ? plain.trim().split('\n').map(text => ({ t: null, text: text.trim() })) : null;
}
module.exports = { find, pick, lines, clean, names };
