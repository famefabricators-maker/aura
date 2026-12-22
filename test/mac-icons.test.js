// node --test test/mac-icons.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { macIcons } = require('../lib/mac-icons');
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).toString('base64');
test('jeden proces na wiele ikon, powtórki z pamięci, błędy = brak ikony', async () => {
  const calls = []; const icon = macIcons(async l => { calls.push(l); return l.map(p => (p.includes('Zla') ? '' : png)); }, 1);
  const r = await Promise.all(['/A.app', '/B.app', '/A.app', '/Zla.app', '/plik.txt'].map(icon));
  assert.deepEqual(calls, [['/A.app', '/B.app', '/Zla.app']]);
  assert.ok(r[0].equals(r[2]) && r[1]); assert.equal(r[3], null); assert.equal(r[4], null);
  await icon('/A.app'); assert.equal(calls.length, 1);
  await icon('/C.app'); assert.equal(calls.length, 2);
});
test('padnięty pomocnik nie blokuje kolejnych', async () => {
  let n = 0; const icon = macIcons(async l => { if (!n++) throw Error('x'); return l.map(() => png); }, 1);
  assert.equal(await icon('/A.app'), null); assert.ok(await icon('/B.app'));
});
