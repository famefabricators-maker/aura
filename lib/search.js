// Programy do szukania na wyspie. Windows: skróty z menu Start + aplikacje ze Sklepu; macOS: foldery Aplikacje.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { startMenuApps } = require('./deck');

const APPS_FOLDER = 'shell:AppsFolder\\';
// aplikacje ze Sklepu (Kalkulator, WhatsApp…) nie mają plików .lnk; ich identyfikator zawiera „!”
const storeApps = () => new Promise(res => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
  "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-StartApps | Where-Object { $_.AppID -like '*!*' } | ForEach-Object { $_.AppID + \"`t\" + $_.Name }"],
{ windowsHide: true, timeout: 15000, maxBuffer: 4e6 }, (err, out) => res(err ? [] : String(out).split(/\r?\n/).map(l => l.split('\t')).filter(a => a.length === 2 && /^[\w.-]+![\w.-]+$/.test(a[0]) && a[1].trim())
  .map(([id, name]) => ({ id: APPS_FOLDER + id, name: name.trim() })))));
async function macApps() {
  const out = [];
  for (const dir of ['/Applications', '/Applications/Utilities', '/System/Applications', '/System/Applications/Utilities', path.join(os.homedir(), 'Applications')]) {
    let l = []; try { l = await fs.promises.readdir(dir); } catch {}
    for (const f of l) if (/\.app$/i.test(f) && !f.startsWith('.')) out.push({ id: path.join(dir, f), name: f.replace(/\.app$/i, '') });
  }
  return out;
}
let cache = [], at = 0, busy = null;
// od razu to, co już znamy; lista odświeża się w tle najwyżej co 5 minut
async function apps() {
  if (!busy && Date.now() - at > 300e3) busy = (async () => {
    try {
      const l = process.platform === 'darwin' ? await macApps() : process.platform === 'win32' ? (await Promise.all([startMenuApps(), storeApps()])).flat() : [];
      const seen = new Set();
      cache = l.filter(a => { const k = a.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      at = Date.now();
    } finally { busy = null; }
  })();
  if (!cache.length && busy) await busy;
  return cache;
}
const known = id => cache.some(a => a.id === id); // uruchamiamy tylko to, co sami znaleźliśmy

module.exports = { apps, known, APPS_FOLDER };
