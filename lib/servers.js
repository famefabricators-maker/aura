// Dwa małe serwery HTTP:
//  1) lokalny (tylko 127.0.0.1) - skrypty i agenci AI wysyłają komunikaty na wyspę,
//  2) telefon (sieć Wi-Fi, losowy token w adresie) - pliki z półki na telefon i z telefonu na komputer.
const http = require('http');
const { L } = require('./lang');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');

function readBody(req, limit = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// ---------- 1. lokalny punkt dla skryptów ----------
class LocalEndpoint extends EventEmitter {
  start(port) {
    this.stop();
    this.port = port;
    this.server = http.createServer(async (req, res) => {
      const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      // tylko z tego komputera i bez wywołań z przeglądarek (ochrona przed stronami www i podmianą DNS)
      if (req.headers.origin || req.headers['sec-fetch-site'] || req.headers['sec-fetch-mode']) return send(403, { ok: false });
      if (!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(req.headers.host || '')) return send(403, { ok: false });
      try {
        if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, app: 'wyspa' });
        if (req.method !== 'POST') return send(404, { ok: false });
        let body = await readBody(req);
        let data; try { data = JSON.parse(body || '{}'); } catch { data = { title: body }; }
        if (req.url === '/notify') { this.emit('notify', data); return send(200, { ok: true }); }
        if (req.url === '/agent') { this.emit('agent', data); return send(200, { ok: true }); }
        // prośba agenta o zgodę: odpowiedź dopiero po decyzji na wyspie (albo „ask” po czasie)
        if (req.url === '/ask') {
          let done = false;
          const respond = obj => { if (done) return; done = true; send(200, obj); };
          req.on('close', () => { if (!done) { done = true; this.emit('ask-cancel', data); } });
          if (!this.listenerCount('ask')) return respond({ decision: 'ask' });
          this.emit('ask', data, respond);
          return;
        }
        return send(404, { ok: false });
      } catch { return send(400, { ok: false }); }
    });
    this.server.on('error', e => this.emit('error', e));
    this.server.listen(port, '127.0.0.1');
  }
  stop() { if (this.server) { try { this.server.close(); } catch {} this.server = null; } }
}

// ---------- 2. telefon ----------
function lanAddress() {
  const nets = os.networkInterfaces();
  const cands = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const n of list || []) {
      if (n.family !== 'IPv4' || n.internal) continue;
      const a = n.address;
      const priv = /^192\.168\./.test(a) || /^10\./.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a);
      if (!priv) continue;
      const virtual = /vethernet|virtual|vmware|vbox|hyper-v|wsl|loopback|bluetooth|tailscale|zerotier|radmin|hamachi/i.test(name);
      cands.push({ a, score: (virtual ? 0 : 10) + (/wi-?fi|wlan|ethernet/i.test(name) ? 5 : 0) + (/^192\.168\./.test(a) ? 2 : 0) });
    }
  }
  cands.sort((x, y) => y.score - x.score);
  return cands.length ? cands[0].a : null;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- zapis odebranego pliku (wspólny dla telefonu i „Wyślij do Aury”) ----------
// nazwa bez ścieżki, znaków zakazanych w Windows, kropek/spacji na końcu i nazw zarezerwowanych (CON, NUL, COM1…)
function safeName(raw, fallback = 'plik') {
  let name = path.basename(String(raw || '').replace(/\\/g, '/')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(0, 120) || fallback;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)) name = '_' + name;
  return name;
}
const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/heic': '.heic', 'image/heif': '.heif', 'image/gif': '.gif', 'image/webp': '.webp',
  'video/quicktime': '.mov', 'video/mp4': '.mp4', 'audio/mpeg': '.mp3', 'audio/x-m4a': '.m4a', 'application/pdf': '.pdf', 'text/plain': '.txt', 'application/zip': '.zip' };
// nazwa dla pliku bez nazwy (np. zdjęcie ze skrótu): „iPhone 2026-12-16 14.03.21.jpg”
function stampName(mime) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `iPhone ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}${MIME_EXT[String(mime || '').split(';')[0].trim().toLowerCase()] || ''}`;
}
// limit: 4 GB na plik i zawsze min. 2 GB wolnego miejsca na dysku
const MAX_FILE = 4 * 1024 ** 3, DISK_RESERVE = 2 * 1024 ** 3;
// Zapisuje strumień do saveDir pod wolną nazwą. Nigdy nie nadpisuje (flaga wx), przy błędzie usuwa tylko własny, niedokończony plik.
// Zwraca { target } albo { error }.
async function saveStream(src, rawName, saveDir, { declared = 0, abort } = {}) {
  const tooBig = L('Za duży plik albo za mało miejsca na dysku', 'File too big or not enough disk space');
  const name = safeName(rawName);
  fs.mkdirSync(saveDir, { recursive: true });
  let free = Infinity; try { const s = fs.statfsSync(saveDir); free = s.bavail * s.bsize; } catch {}
  const drop = () => { if (abort) abort(); else src.resume(); };
  if (declared > MAX_FILE || declared + DISK_RESERVE > free) { drop(); return { error: tooBig }; }
  let target = path.join(saveDir, name);
  for (let n = 1; fs.existsSync(target); n++) { const e = path.extname(name); target = path.join(saveDir, `${path.basename(name, e)} (${n})${e}`); }
  const limit = Math.min(MAX_FILE, free - DISK_RESERVE);
  const ok = await new Promise(resolve => {
    const out = fs.createWriteStream(target, { flags: 'wx' });
    let size = 0, done = false, created = false, failed = false;
    out.on('open', () => { created = true; });
    out.on('close', () => { if (failed && created) fs.rm(target, { force: true }, () => {}); });
    const fail = () => { if (done) return; done = true; failed = true; src.unpipe(out); out.destroy(); drop(); resolve(false); };
    src.on('data', c => { size += c.length; if (size > limit) fail(); });
    src.on('limit', fail); // busboy: przekroczony limit rozmiaru pliku
    src.pipe(out);
    out.on('finish', () => { if (done) return; if (src.truncated) return fail(); done = true; resolve(true); });
    out.on('error', fail); src.on('error', fail); src.on('aborted', fail);
  });
  if (!ok) return { error: tooBig };
  // znacznik „pobrane z sieci” (Mark of the Web): Windows ostrzeże przed uruchomieniem, Office otworzy w widoku chronionym
  if (process.platform === 'win32') { try { fs.writeFileSync(target + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\n'); } catch {} }
  return { target };
}

class PhoneShare extends EventEmitter {
  constructor(getFiles, saveDir) { super(); this.getFiles = getFiles; this.saveDir = saveDir; this.server = null; }
  get running() { return !!this.server; }
  start(port = 47901) {
    return new Promise((resolve, reject) => {
      if (this.server) return resolve(this.info());
      this.token = crypto.randomBytes(9).toString('base64url');
      this.ip = lanAddress();
      if (!this.ip) return reject(new Error(L('Brak połączenia z siecią lokalną (Wi-Fi / Ethernet).', 'No local network connection (Wi-Fi / Ethernet).')));
      this.server = http.createServer((req, res) => this.handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }));
      this.server.on('error', e => { this.server = null; reject(e); });
      // tylko na adresie sieci lokalnej (nie na VPN, wirtualnych kartach itp.)
      this.server.listen(port, this.ip, () => { this.port = port; this.touch(); resolve(this.info()); });
    });
  }
  info() { return { url: `http://${this.ip}:${this.port}/s/${this.token}/`, ip: this.ip }; }
  touch() {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.stop(), 15 * 60 * 1000); // wyłącza się po 15 min bezczynności
  }
  stop() { clearTimeout(this.idle); if (this.server) { try { this.server.close(); } catch {} this.server = null; this.emit('stopped'); } }

  async handle(req, res) {
    const u = new URL(req.url, 'http://x');
    const m = u.pathname.match(/^\/s\/([\w-]+)\/(.*)$/);
    const a = Buffer.from(m ? m[1] : ''), b = Buffer.from(this.token);
    if (!m || a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.writeHead(404); return res.end(); }
    this.touch();
    const rest = m[2];
    const files = this.getFiles();
    if (req.method === 'GET' && rest === '') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      });
      return res.end(this.page(files));
    }
    if (req.method === 'GET' && rest.startsWith('f/')) {
      const i = parseInt(rest.slice(2), 10);
      const p = files[i];
      if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      const st = fs.statSync(p);
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream', 'Content-Length': st.size,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(p))}`,
      });
      fs.createReadStream(p).pipe(res);
      this.emit('sent', p);
      return;
    }
    if (req.method === 'POST' && rest === 'up') {
      const r = await saveStream(req, u.searchParams.get('name'), this.saveDir, { declared: Number(req.headers['content-length']) || 0, abort: () => req.destroy() });
      if (r.error) { try { res.writeHead(413, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: r.error })); } catch {} return; }
      this.emit('received', r.target);
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}');
    }
    if (req.method === 'POST' && rest === 'text') {
      const text = (await readBody(req, 64 * 1024)).trim();
      if (text) this.emit('text', text);
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}');
    }
    res.writeHead(404); res.end();
  }

  page(files) {
    const list = files.map((p, i) => {
      let size = ''; try { const s = fs.statSync(p); if (s.isDirectory()) return ''; size = (s.size / 1048576).toFixed(1) + ' MB'; } catch { return ''; }
      return `<a class="f" href="f/${i}"><span>${esc(path.basename(p))}</span><small>${size}</small></a>`;
    }).join('') || L('<p class="muted">Półka jest pusta. Upuść pliki na wyspę na komputerze.</p>', '<p class="muted">The shelf is empty. Drop files on the island on your computer.</p>');
    return L(`<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aura</title><style>
:root{color-scheme:dark}body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#0b0b0c;color:#f5f5f7;padding:20px 16px 40px}
h1{font-size:22px;margin:4px 0 18px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#8e8e93;margin:26px 0 10px}
.f{display:flex;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:14px;background:#1c1c1e;color:#f5f5f7;text-decoration:none;margin-bottom:8px}
.f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.f small{color:#8e8e93;flex:none}.muted{color:#8e8e93}
label.btn,button{display:block;width:100%;box-sizing:border-box;text-align:center;padding:14px;border-radius:14px;border:0;background:#f5f5f7;color:#000;font:600 16px system-ui}
textarea{width:100%;box-sizing:border-box;min-height:90px;border-radius:14px;border:1px solid #333;background:#1c1c1e;color:#f5f5f7;padding:12px;font:16px system-ui;margin-bottom:8px}
#st{margin-top:10px;color:#34d17b;min-height:1.4em}</style></head><body>
<h1>Aura</h1><h2>Pliki z komputera</h2>${list}
<h2>Wyślij na komputer</h2><label class="btn">Wybierz zdjęcia lub pliki<input id="up" type="file" multiple hidden></label>
<h2>Tekst do schowka komputera</h2><textarea id="tx" placeholder="Wklej lub wpisz tekst"></textarea><button id="send">Wyślij tekst</button>
<div id="st"></div>
<script>
const st=document.getElementById('st');
document.getElementById('up').onchange=async e=>{for(const f of e.target.files){st.textContent='Wysyłam '+f.name+'…';
const r=await fetch('up?name='+encodeURIComponent(f.name),{method:'POST',body:f});st.textContent=r.ok?'Wysłano: '+f.name:'Błąd wysyłania';}};
document.getElementById('send').onclick=async()=>{const t=document.getElementById('tx').value;if(!t.trim())return;
const r=await fetch('text',{method:'POST',body:t});st.textContent=r.ok?'Tekst jest w schowku komputera':'Błąd';if(r.ok)document.getElementById('tx').value='';};
</script></body></html>`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aura</title><style>
:root{color-scheme:dark}body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#0b0b0c;color:#f5f5f7;padding:20px 16px 40px}
h1{font-size:22px;margin:4px 0 18px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#8e8e93;margin:26px 0 10px}
.f{display:flex;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:14px;background:#1c1c1e;color:#f5f5f7;text-decoration:none;margin-bottom:8px}
.f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.f small{color:#8e8e93;flex:none}.muted{color:#8e8e93}
label.btn,button{display:block;width:100%;box-sizing:border-box;text-align:center;padding:14px;border-radius:14px;border:0;background:#f5f5f7;color:#000;font:600 16px system-ui}
textarea{width:100%;box-sizing:border-box;min-height:90px;border-radius:14px;border:1px solid #333;background:#1c1c1e;color:#f5f5f7;padding:12px;font:16px system-ui;margin-bottom:8px}
#st{margin-top:10px;color:#34d17b;min-height:1.4em}</style></head><body>
<h1>Aura</h1><h2>Files from the computer</h2>${list}
<h2>Send to the computer</h2><label class="btn">Choose photos or files<input id="up" type="file" multiple hidden></label>
<h2>Text to the computer’s clipboard</h2><textarea id="tx" placeholder="Paste or type text"></textarea><button id="send">Send text</button>
<div id="st"></div>
<script>
const st=document.getElementById('st');
document.getElementById('up').onchange=async e=>{for(const f of e.target.files){st.textContent='Sending '+f.name+'…';
const r=await fetch('up?name='+encodeURIComponent(f.name),{method:'POST',body:f});st.textContent=r.ok?'Sent: '+f.name:'Upload failed';}};
document.getElementById('send').onclick=async()=>{const t=document.getElementById('tx').value;if(!t.trim())return;
const r=await fetch('text',{method:'POST',body:t});st.textContent=r.ok?'The text is in the computer’s clipboard':'Error';if(r.ok)document.getElementById('tx').value='';};
</script></body></html>`);
  }
}

// ---------- 3. „Wyślij do Aury” — stały odbiór z menu Udostępnij iPhone'a ----------
// Działa cały czas (gdy włączone), na stałym porcie i ze stałym tokenem, żeby skrót w iPhonie nie przestawał działać.
// Wpuszcza tylko adresy z sieci lokalnej; bez poprawnego tokenu odpowiada 404.
const isLocalPeer = a => {
  a = String(a || '').replace(/^::ffff:/i, '');
  return /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a) || /^(::1$|fe[89ab][0-9a-f]:|f[cd][0-9a-f]{2}:)/i.test(a);
};
// nazwa komputera w sieci (Bonjour/mDNS): iPhone znajdzie go pod nią także po zmianie adresu IP
function localHostName() {
  const h = os.hostname().replace(/\.local$/i, '');
  return /^[A-Za-z0-9-]{1,63}$/.test(h) ? h + '.local' : null;
}

class ShareReceiver extends EventEmitter {
  constructor(saveDir) { super(); this.saveDir = saveDir; this.server = null; this.token = ''; this.port = 47902; }
  get running() { return !!this.server; }
  start(token, port = 47902) {
    return new Promise((resolve, reject) => {
      if (this.server && this.token === token && this.port === port) return resolve(this.info());
      this.stop();
      this.token = token; this.port = port;
      const server = http.createServer((req, res) => this.handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }));
      server.requestTimeout = 0; // duże filmy z telefonu mogą iść kilka minut
      server.once('error', e => { if (this.server === server) this.server = null; reject(e); });
      // wszystkie karty (IPv4 i IPv6): adres Wi-Fi może się zmienić, a filtr niżej i tak wpuszcza tylko sieć lokalną
      server.listen(port, '::', () => { this.server = server; resolve(this.info()); });
    });
  }
  stop() { if (this.server) { try { this.server.close(); } catch {} this.server = null; } }
  info() {
    const ip = lanAddress(), host = localHostName(), p = `:${this.port}/r/${this.token}/`;
    const ipUrl = ip ? `http://${ip}${p}` : '';
    return { url: host ? `http://${host}${p}` : ipUrl, ipUrl, host, ip };
  }

  async handle(req, res) {
    if (!isLocalPeer(req.socket.remoteAddress)) { res.writeHead(403); return res.end(); }
    const u = new URL(req.url, 'http://x');
    const m = u.pathname.match(/^\/r\/([\w-]+)\/(.*)$/);
    const a = Buffer.from(m ? m[1] : ''), b = Buffer.from(this.token);
    if (!m || !b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.writeHead(404); return res.end(); }
    const rest = m[2];
    const json = (code, obj) => { try { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); } catch {} };
    if (req.method === 'GET' && rest === '') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      });
      return res.end(this.page());
    }
    if (req.method !== 'POST' || rest !== 'up') { res.writeHead(404); return res.end(); }
    const ct = String(req.headers['content-type'] || '');
    // 1) surowe body (?name=…) — strona w Safari i proste skróty
    if (!/^multipart\/form-data/i.test(ct)) {
      const r = await saveStream(req, u.searchParams.get('name') || stampName(ct), this.saveDir, { declared: Number(req.headers['content-length']) || 0, abort: () => req.destroy() });
      if (r.error) return json(413, { ok: false, error: r.error });
      this.emit('received', [r.target]);
      return json(200, { ok: true, files: 1 });
    }
    // 2) formularz (skrót „Pobierz zawartość URL” → Treść: Formularz): dowolnie wiele plików, pola tekstowe idą do schowka
    const Busboy = require('busboy');
    let bb;
    try { bb = Busboy({ headers: req.headers, defParamCharset: 'utf8', limits: { fileSize: MAX_FILE, files: 500, fields: 50, fieldSize: 64 * 1024 } }); }
    catch { return json(400, { ok: false }); }
    const jobs = [], texts = [];
    bb.on('file', (_field, stream, info) => { jobs.push(saveStream(stream, info.filename || stampName(info.mimeType), this.saveDir)); });
    bb.on('field', (_field, val) => { const t = String(val || '').trim(); if (t) texts.push(t); });
    const parsed = await new Promise(resolve => { bb.on('close', () => resolve(true)); bb.on('error', () => resolve(false)); req.on('error', () => resolve(false)); req.pipe(bb); });
    const results = await Promise.all(jobs);
    const saved = results.filter(r => r.target).map(r => r.target);
    if (saved.length) this.emit('received', saved);
    if (texts.length) this.emit('text', texts.join('\n').slice(0, 64 * 1024));
    if (!parsed && !saved.length) return json(400, { ok: false });
    const err = results.find(r => r.error);
    return json(err && !saved.length ? 413 : 200, { ok: !err, files: saved.length, error: err ? err.error : undefined });
  }

  page() {
    const { url, ipUrl } = this.info();
    const up = url + 'up', upIp = ipUrl ? ipUrl + 'up' : '';
    const t = L({
      lang: 'pl', title: 'Wyślij do Aury', send: 'Wyślij z tego telefonu', pick: 'Wybierz zdjęcia lub pliki', sending: 'Wysyłam', sent: 'Wysłano', fail: 'Błąd wysyłania',
      how: 'Aura w menu „Udostępnij”', stepsTitle: 'Jak zrobić skrót', lead: 'Raz zrób skrót, a potem w każdej aplikacji: Udostępnij → Aura. Pliki lecą po Wi-Fi do folderu Pobrane\\Aura na komputerze.',
      addr: 'Adres do skrótu', copy: 'Kopiuj adres', copied: 'Skopiowano', alt: 'Gdy adres wyżej nie działa (np. w sieci firmowej), użyj adresu IP — ale zmieni się, gdy router da komputerowi nowy adres:',
      steps: [
        'Skopiuj adres przyciskiem wyżej.',
        'Otwórz aplikację <b>Skróty</b> → <b>+</b> (nowy skrót). Na górze nazwij go <b>Aura</b>.',
        'Dotknij ikonki <b>ⓘ</b> (szczegóły) i włącz <b>Pokaż w arkuszu udostępniania</b>. Wróć.',
        'Dodaj akcję <b>Powtarzaj dla każdej rzeczy</b> (Repeat with Each; nie samo „Powtarzaj”) — jako dane wybierz <b>Dane wejściowe skrótu</b>.',
        'Do środka pętli dodaj akcję <b>Pobierz zawartość URL</b> (Get Contents of URL). W polu adresu wklej skopiowany adres.',
        'Rozwiń jej opcje: <b>Metoda</b> → POST, <b>Treść żądania</b> → Formularz. Dodaj pole typu <b>Plik</b>, klucz <b>file</b>, wartość: zmienna z pętli <b>Powtarzana rzecz</b> (Repeat Item — nie „Dane wejściowe skrótu”).',
        'Gotowe. Zaznacz zdjęcia w Galerii → <b>Udostępnij</b> → <b>Aura</b>. Za pierwszym razem iPhone zapyta o dostęp do sieci lokalnej i o wysłanie danych — wybierz <b>Zezwalaj</b> / <b>Zawsze zezwalaj</b>.',
      ],
      tip: 'Telefon i komputer muszą być w tej samej sieci Wi-Fi, a Aura musi być włączona.',
    }, {
      lang: 'en', title: 'Send to Aura', send: 'Send from this phone', pick: 'Choose photos or files', sending: 'Sending', sent: 'Sent', fail: 'Upload failed',
      how: 'Aura in the Share menu', stepsTitle: 'How to make the shortcut', lead: 'Make the shortcut once, then in any app: Share → Aura. Files travel over Wi-Fi to the Downloads\\Aura folder on the computer.',
      addr: 'Address for the shortcut', copy: 'Copy address', copied: 'Copied', alt: 'If the address above doesn’t work (e.g. on a company network), use the IP address — but it changes when the router gives the computer a new address:',
      steps: [
        'Copy the address with the button above.',
        'Open the <b>Shortcuts</b> app → <b>+</b> (new shortcut). Name it <b>Aura</b> at the top.',
        'Tap the <b>ⓘ</b> (details) icon and turn on <b>Show in Share Sheet</b>. Go back.',
        'Add the <b>Repeat with Each</b> action — pick <b>Shortcut Input</b> as its input.',
        'Inside the loop add <b>Get Contents of URL</b>. Paste the copied address into the URL field.',
        'Expand its options: <b>Method</b> → POST, <b>Request Body</b> → Form. Add a <b>File</b> field, key <b>file</b>, value: the <b>Repeat Item</b> variable.',
        'Done. Select photos in Photos → <b>Share</b> → <b>Aura</b>. The first time the iPhone asks about local network access and sending data — choose <b>Allow</b> / <b>Always Allow</b>.',
      ],
      tip: 'The phone and the computer must be on the same Wi-Fi network, and Aura must be running.',
    });
    return `<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title><style>
:root{color-scheme:dark}body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#0b0b0c;color:#f5f5f7;padding:20px 16px 48px;max-width:560px;margin:auto}
h1{font-size:24px;margin:4px 0 6px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#8e8e93;margin:28px 0 10px}
p{margin:0 0 12px}.muted{color:#8e8e93;font-size:14px}
label.btn,button{display:block;width:100%;box-sizing:border-box;text-align:center;padding:14px;border-radius:14px;border:0;background:#f5f5f7;color:#000;font:600 16px system-ui}
button.ghost{background:#2c2c2e;color:#f5f5f7;margin-top:8px}
input.addr{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid #333;background:#1c1c1e;color:#f5f5f7;padding:12px;font:13px ui-monospace,monospace}
ol{padding-left:22px;margin:0}li{margin:0 0 12px}b{color:#fff}
#st{margin-top:10px;color:#34d17b;min-height:1.4em}#st.err{color:#ff6b6b}</style></head><body>
<h1>${esc(t.title)}</h1><p class="muted">${esc(t.tip)}</p>
<h2>${esc(t.send)}</h2><label class="btn">${esc(t.pick)}<input id="up" type="file" multiple hidden></label><div id="st"></div>
<h2>${esc(t.how)}</h2><p>${esc(t.lead)}</p>
<p class="muted">${esc(t.addr)}</p><input class="addr" id="a" readonly value="${esc(up)}"><button id="cp">${esc(t.copy)}</button>
${upIp && upIp !== up ? `<p class="muted" style="margin-top:14px">${esc(t.alt)}</p><input class="addr" id="a2" readonly value="${esc(upIp)}"><button class="ghost" id="cp2">${esc(t.copy)}</button>` : ''}
<h2>${esc(t.stepsTitle)}</h2><ol>${t.steps.map(s => `<li>${s}</li>`).join('')}</ol>
<script>
const T=${JSON.stringify({ sending: t.sending, sent: t.sent, fail: t.fail, copied: t.copied, copy: t.copy })};
const st=document.getElementById('st');
document.getElementById('up').onchange=async e=>{st.className='';for(const f of e.target.files){st.textContent=T.sending+' '+f.name+'…';
try{const r=await fetch('up?name='+encodeURIComponent(f.name),{method:'POST',body:f});if(!r.ok)throw 0;st.textContent=T.sent+': '+f.name;}catch{st.className='err';st.textContent=T.fail+': '+f.name;}}e.target.value='';};
const copy=(id,btn)=>{const i=document.getElementById(id);i.focus();i.setSelectionRange(0,i.value.length);let ok=false;try{ok=document.execCommand('copy');}catch{}
if(!ok&&navigator.clipboard)navigator.clipboard.writeText(i.value).then(()=>{},()=>{});btn.textContent=T.copied;setTimeout(()=>btn.textContent=T.copy,1500);};
document.getElementById('cp').onclick=e=>copy('a',e.target);const c2=document.getElementById('cp2');if(c2)c2.onclick=e=>copy('a2',e.target);
</script></body></html>`;
  }
}

module.exports = { LocalEndpoint, PhoneShare, ShareReceiver, lanAddress, saveStream, isLocalPeer };
