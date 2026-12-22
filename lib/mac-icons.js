// macOS: ikony programów (.app) z osobnego procesu systemowego. app.getFileIcon w Electronie 45 wywraca Aurę na macOS 26,
// a tu w najgorszym razie padnie sam pomocnik i zostanie ikona zastępcza. Prośby z jednej chwili idą jednym procesem.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const script = path.join(__dirname, '..', 'native', 'icons-mac.js');
const runJxa = list => new Promise(r => execFile('/usr/bin/osascript', ['-l', 'JavaScript', script, ...list], { timeout: 10000, maxBuffer: 16e6 }, (e, out) => r(e ? [] : String(out).split('\n'))));

// Safari jest dowiązaniem — bez tego jego ikona ma strzałkę skrótu
const real = p => { try { return fs.realpathSync(p); } catch { return p; } };

function macIcons(run = runJxa, delay = 30) {
  const done = new Map(); // ścieżka → obietnica z PNG (Buffer) albo null; nieudane wracają do kolejki po minucie
  let queue = [], busy = false;
  async function pump() {
    if (busy) return; busy = true;
    await new Promise(r => setTimeout(r, delay));
    while (queue.length) {
      const part = queue.splice(0, 24); let l = [];
      try { l = await run(part.map(q => real(q.p))); } catch {}
      part.forEach((q, i) => {
        const s = (l[i] || '').trim(), ok = s.startsWith('iVBOR');
        if (!ok) setTimeout(() => done.delete(q.p), 60e3).unref();
        q.res(ok ? Buffer.from(s, 'base64') : null);
      });
    }
    busy = false;
  }
  return p => {
    if (!/\.app\/?$/i.test(p)) return Promise.resolve(null);
    if (!done.has(p)) { done.set(p, new Promise(res => queue.push({ p, res }))); pump(); }
    return done.get(p);
  };
}
module.exports = { macIcons };
