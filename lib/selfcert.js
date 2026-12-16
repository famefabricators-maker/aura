// Własny certyfikat Aury (z podpisem własnym) — LocalSend po HTTPS wymaga certyfikatu klienta,
// a jego skrót SHA-256 jest „odciskiem” urządzenia. Bez zewnętrznych bibliotek: X.509 składany ręcznie w DER.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const len = n => n < 0x80 ? Buffer.from([n]) : n < 0x100 ? Buffer.from([0x81, n]) : n < 0x10000 ? Buffer.from([0x82, n >> 8, n & 0xff]) : Buffer.from([0x83, n >> 16, (n >> 8) & 0xff, n & 0xff]);
const tlv = (tag, ...parts) => { const b = Buffer.concat(parts); return Buffer.concat([Buffer.from([tag]), len(b.length), b]); };
const seq = (...p) => tlv(0x30, ...p);
const set = (...p) => tlv(0x31, ...p);
const oid = s => {
  const n = s.split('.').map(Number), out = [40 * n[0] + n[1]];
  for (const v of n.slice(2)) { const b = [v & 0x7f]; let x = v >>> 7; while (x) { b.unshift((x & 0x7f) | 0x80); x >>>= 7; } out.push(...b); }
  return tlv(0x06, Buffer.from(out));
};
const int = buf => tlv(0x02, buf[0] & 0x80 ? Buffer.concat([Buffer.from([0]), buf]) : buf);
const utf8 = s => tlv(0x0c, Buffer.from(s, 'utf8'));
const utc = d => tlv(0x17, Buffer.from(d.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'));

function makeCert(cn) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const alg = seq(oid('1.2.840.113549.1.1.11'), Buffer.from([0x05, 0x00])); // sha256WithRSAEncryption
  const name = seq(set(seq(oid('2.5.4.3'), utf8(cn))));
  const serial = crypto.randomBytes(16); serial[0] &= 0x7f;
  const from = new Date(Date.now() - 864e5), to = new Date(Date.UTC(2049, 11, 31, 23, 59, 59));
  const tbs = seq(tlv(0xa0, int(Buffer.from([2]))), int(serial), alg, name, seq(utc(from), utc(to)), name, publicKey.export({ type: 'spki', format: 'der' }));
  const sig = crypto.sign('sha256', tbs, privateKey);
  const der = seq(tbs, alg, tlv(0x03, Buffer.from([0]), sig));
  const pem = '-----BEGIN CERTIFICATE-----\n' + der.toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END CERTIFICATE-----\n';
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: pem };
}

// Zwraca { key, cert, fingerprint } — tworzy raz i trzyma w folderze danych Aury.
function loadCert(dir, cn = 'Aura') {
  const f = path.join(dir, 'localsend-cert.json');
  let c = null;
  try { c = JSON.parse(fs.readFileSync(f, 'utf8')); new crypto.X509Certificate(c.cert); } catch { c = null; }
  if (!c) { c = makeCert(cn); try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(c)); } catch {} }
  const fingerprint = crypto.createHash('sha256').update(new crypto.X509Certificate(c.cert).raw).digest('hex').toUpperCase();
  return { key: c.key, cert: c.cert, fingerprint };
}

module.exports = { loadCert };
