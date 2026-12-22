// „Zgłoś problem”: jeden plik tekstowy z tym, co pomaga znaleźć przyczynę. Nic nie jest nigdzie wysyłane.
const os = require('os');
// Ustawienia, które trafiają do pliku: przełączniki i liczby oraz wybory z listy. Wszystko, co ktoś wpisał sam albo co mówi
// o nim (miasto, kalendarz, strony, kanał Twitch, ścieżki programów, hasło OBS, zaufane telefony), zostaje na komputerze.
const TEXT_OK = new Set(['lang', 'openOn', 'lastPanel', 'reduceMotion', 'shape', 'idleShows', 'idlePet', 'visualizer', 'font', 'surface', 'accent', 'musicBackground', 'progressBar',
  'position', 'edge', 'dockSurface', 'dockStartIcon', 'animationSpeed', 'pillTitle', 'clipboardLayout', 'weatherLook', 'timeFormat', 'reminderSound', 'netUnit', 'economy']);
const NUM_NO = new Set(['weatherLat', 'weatherLon']);
function safeSettings(S) {
  const out = {};
  for (const k of Object.keys(S).sort()) {
    const v = S[k];
    if (typeof v === 'boolean' || (typeof v === 'number' && !NUM_NO.has(k)) || (typeof v === 'string' && TEXT_OK.has(k))) out[k] = v;
  }
  return out;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// nazwa użytkownika, foldery, adresy e-mail, strony i adresy IP
function scrub(text, home = os.homedir(), user = os.userInfo().username, host = os.hostname()) {
  let s = String(text || '');
  const sep = h => new RegExp(h.split(/[\\/]+/).map(esc).join('[\\\\/]+'), 'gi');
  if (home) s = s.replace(sep(home), '~');
  s = s.replace(/([\\/](?:Users|home)[\\/]+)[^\\/\r\n"']+/gi, '$1<…>');
  for (const w of [user, host]) if (w && w.length > 2) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, 'giu'), '<…>');
  return s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<e-mail>').replace(/\bhttps?:\/\/[^\s"')]+/gi, '<adres>').replace(/\b(?!127\.0\.0\.1\b)(\d{1,3}\.){3}\d{1,3}\b/g, '<IP>');
}
const tail = (s, n) => String(s || '').trim().split(/\r?\n/).slice(-n).join('\n');
function build(d) {
  const part = (t, body) => `\n=== ${t} ===\n${body || '-'}\n`;
  const cpu = os.cpus();
  return `Aura ${d.version} — zgłoszenie problemu / problem report\n${new Date().toISOString()}\n`
    + part('Co się stało? (dopisz tutaj) / What happened? (write here)', '\n\n')
    + part('Komputer / Computer', [`system: ${d.os}`, `procesor: ${cpu[0] ? cpu[0].model.trim() : '?'} × ${cpu.length}`, `RAM: ${(os.totalmem() / 2 ** 30).toFixed(1)} GB, wolne ${(os.freemem() / 2 ** 30).toFixed(1)} GB`,
      `karta: ${d.gpu || '?'}`, `ekrany: ${d.screens}`, `Aura działa od: ${Math.round(d.uptime / 60)} min, ${d.kind}`, `tryb oszczędny: ${d.economy}`].join('\n'))
    + part('Zużycie Aury / Aura usage', d.procs.map(p => `${p.name.padEnd(22)} CPU ${p.cpu.toFixed(1).padStart(5)}%   RAM ${String(p.mb).padStart(5)} MB`).join('\n'))
    + part('Ustawienia / Settings', JSON.stringify(safeSettings(d.settings), null, 1))
    + part('Dziennik błędów / Error log', scrub(tail(d.errors, 80)))
    + part('Dziennik paska / Taskbar log', scrub(tail(d.dock, 40)));
}
module.exports = { build, scrub, safeSettings };
