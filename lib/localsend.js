// Odbiór plików z darmowej aplikacji LocalSend (iPhone, Android, Mac…) — jak AirDrop na Windowsie:
// telefon sam znajduje komputer w sieci (multicast), użytkownik wybiera go z listy, Aura pyta na wyspie o zgodę.
// Otwarty protokół LocalSend v2: https://github.com/localsend/protocol — tu tryb HTTP (bez szyfrowania, tylko sieć lokalna).
const http = require('http');
const https = require('https');
const dgram = require('dgram');
const os = require('os');
const crypto = require('crypto');
const { EventEmitter } = require('events');
const { saveStream, isLocalPeer } = require('./servers');

const PORT = 53317, GROUP = '224.0.0.167', API = '/api/localsend/v2/';
const MAX_FILES = 500;

function readJson(req, limit = 2 * 1024 * 1024) {
  return new Promise(resolve => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { req.destroy(); resolve(null); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
// adresy IPv4 sieci lokalnej (karty fizyczne i wirtualne — multicast wysyłamy na każdą)
function lanIPv4() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) {
    if (n.family === 'IPv4' && !n.internal && isLocalPeer(n.address)) out.push(n.address);
  }
  return out;
}

class LocalSendReceiver extends EventEmitter {
  // opts: alias (nazwa na liście w telefonie), fingerprint (stały losowy identyfikator), ask(peer, files) -> Promise<bool>
  constructor(saveDir, opts) { super(); this.saveDir = saveDir; this.o = opts; this.server = null; this.udp = null; this.session = null; this.seen = []; }
  get running() { return !!this.server; }
  info() {
    return { alias: this.o.alias(), version: '2.1', deviceModel: 'Aura', deviceType: 'desktop', fingerprint: this.o.fingerprint, port: PORT, protocol: 'http', download: false };
  }

  async start() {
    if (this.server) return;
    await new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => this.handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }));
      server.requestTimeout = 0; // duże filmy z telefonu
      server.once('error', reject);
      server.listen(PORT, '::', () => { server.removeListener('error', reject); this.server = server; resolve(); });
    });
    try { await this.startUdp(); } catch (e) { this.stop(); throw e; }
    this.announce();
    this.timer = setInterval(() => this.announce(), 30e3); // co 30 s, gdyby telefon nie usłyszał pierwszego ogłoszenia
  }
  startUdp() {
    return new Promise((resolve, reject) => {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      s.once('error', reject);
      s.on('message', (m, r) => this.onUdp(m, r));
      s.bind(PORT, () => {
        s.removeListener('error', reject);
        s.on('error', () => {});
        this.joined = new Set();
        this.join(s);
        this.udp = s; resolve();
      });
    });
  }
  join(s = this.udp) { // dołącz do grupy na każdej karcie (także tej, która pojawiła się później)
    if (!s) return;
    for (const ip of lanIPv4()) if (!this.joined.has(ip)) { try { s.addMembership(GROUP, ip); this.joined.add(ip); } catch {} }
  }
  stop() {
    clearInterval(this.timer);
    if (this.server) { try { this.server.close(); } catch {} this.server = null; }
    if (this.udp) { try { this.udp.close(); } catch {} this.udp = null; }
    this.session = null;
  }
  sendUdp(obj) {
    if (!this.udp) return;
    this.join();
    const buf = Buffer.from(JSON.stringify(obj)), s = this.udp, ips = lanIPv4();
    // po kolei: send() jest asynchroniczne, więc karta musi być ustawiona aż do wysłania pakietu
    // (inaczej wszystko szło przez ostatnią kartę z listy, np. wirtualną Hyper-V, a nie przez Wi-Fi)
    const next = i => { if (i >= ips.length || s !== this.udp) return; try { s.setMulticastInterface(ips[i]); s.send(buf, PORT, GROUP, () => next(i + 1)); } catch { next(i + 1); } };
    next(0);
  }
  announce() { this.sendUdp({ ...this.info(), announce: true }); }

  onUdp(msg, rinfo) {
    let p; try { p = JSON.parse(msg.toString('utf8')); } catch { return; }
    if (!p || p.fingerprint === this.o.fingerprint || !isLocalPeer(rinfo.address)) return;
    this.note(p.alias, rinfo.address, 'udp');
    if (!p.announce && !p.announcement) return;
    // ktoś szuka urządzeń (telefon otworzył „Wyślij”): odpowiadamy mu bezpośrednio, a w razie błędu — multicastem
    this.register(p, rinfo.address).catch(() => this.sendUdp({ ...this.info(), announce: false }));
  }
  register(peer, ip) {
    return new Promise((resolve, reject) => {
      const port = Number(peer.port) || PORT, secure = peer.protocol !== 'http';
      const body = JSON.stringify(this.info());
      const req = (secure ? https : http).request({ host: ip, port, path: API + 'register', method: 'POST', timeout: 2500, rejectUnauthorized: false, // LocalSend używa certyfikatów z podpisem własnym
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, res => { res.resume(); res.statusCode < 300 ? resolve() : reject(new Error(String(res.statusCode))); });
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', reject);
      req.end(body);
    });
  }

  note(alias, ip, how) { this.seen = [{ alias: String(alias || '').slice(0, 40), ip: String(ip).replace(/^::ffff:/i, ''), how, at: Date.now() }, ...this.seen].slice(0, 10); } // do diagnozy: kto się odzywał

  async handle(req, res) {
    const ip = String(req.socket.remoteAddress || '');
    const json = (code, obj) => { try { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(obj ? JSON.stringify(obj) : ''); } catch {} };
    if (!isLocalPeer(ip)) return json(403);
    const u = new URL(req.url, 'http://x');
    const route = u.pathname.startsWith(API) ? u.pathname.slice(API.length) : '';
    this.note('', ip, req.method + ' ' + (route || u.pathname).slice(0, 40));
    if (route === 'register' && req.method === 'POST') { await readJson(req); return json(200, this.info()); }
    if (route === 'info' && req.method === 'GET') return json(200, this.info());

    if (route === 'prepare-upload' && req.method === 'POST') {
      const body = await readJson(req);
      const peer = body && body.info, files = body && body.files;
      if (!peer || !files || typeof files !== 'object') return json(400, { message: 'bad request' });
      const list = Object.values(files).filter(f => f && f.id && f.fileName).slice(0, MAX_FILES);
      if (!list.length) return json(400, { message: 'no files' });
      if (this.session && Date.now() - this.session.at < 10 * 60e3) return json(409, { message: 'busy' });
      this.session = { pending: true, at: Date.now() }; // zajęte na czas pytania
      let ok = false; try { ok = await this.o.ask(peer, list); } catch {}
      if (!ok) { this.session = null; return json(403, { message: 'rejected' }); }
      const tokens = {};
      const map = new Map(list.map(f => { const t = crypto.randomBytes(16).toString('hex'); tokens[f.id] = t; return [String(f.id), { token: t, name: String(f.fileName), size: Number(f.size) || 0, done: false }]; }));
      this.session = { id: crypto.randomBytes(12).toString('hex'), ip: ip.replace(/^::ffff:/i, ''), files: map, saved: [], peer, at: Date.now() };
      return json(200, { sessionId: this.session.id, files: tokens });
    }

    if (route === 'upload' && req.method === 'POST') {
      const s = this.session, q = u.searchParams;
      const f = s && s.files && s.files.get(String(q.get('fileId') || ''));
      const same = (a, b) => { a = Buffer.from(String(a || '')); b = Buffer.from(String(b || '')); return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b); };
      if (!s || !s.id || !same(q.get('sessionId'), s.id) || !f || f.done || !same(q.get('token'), f.token) || ip.replace(/^::ffff:/i, '') !== s.ip) { req.resume(); return json(403, { message: 'invalid' }); }
      s.at = Date.now();
      const r = await saveStream(req, f.name, this.saveDir, { declared: Number(req.headers['content-length']) || f.size, abort: () => req.destroy() });
      if (r.error) return json(500, { message: r.error });
      f.done = true; s.saved.push(r.target);
      if ([...s.files.values()].every(x => x.done)) { this.session = null; this.emit('received', s.saved, s.peer); }
      return json(200);
    }

    if (route === 'cancel' && req.method === 'POST') {
      const s = this.session;
      if (s && s.id && u.searchParams.get('sessionId') === s.id) { this.session = null; if (s.saved.length) this.emit('received', s.saved, s.peer); }
      return json(200);
    }
    return json(404);
  }
}

module.exports = { LocalSendReceiver, LOCALSEND_PORT: PORT };
