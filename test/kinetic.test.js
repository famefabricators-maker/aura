// node --test test/kinetic.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { plan, at, singing, CAP } = require('../stage/kinetic');
const L = ['Światła miasta gasną w tyle za oknem mojego pociągu dziś', 'Yeah', '♪', 'I nad torami wstaje dzień', 'Hej hej', '', 'Ostatni wers'].map((text, i) => ({ t: 10 + i * 4, text }));
const C = plan(L, 'utwór');
test('wszystkie słowa, w kolejności i w swoim wersie', () => { assert.deepEqual(C.flatMap(c => c.words.map(w => w.w)), L.flatMap(l => l.text.replace('♪', '').split(' ').filter(Boolean)));
  for (const c of C) { assert.ok(c.words.length <= CAP[c.style]); assert.ok(c.end > c.t); for (const w of c.words) assert.ok(w.t >= c.t && w.t < c.end, c.style); } for (let i = 1; i < C.length; i++) assert.ok(C[i].t >= C[i - 1].end - 1e-9); });
test('kolejne wersy w różnych stylach, za każdym razem tak samo', () => { const by = i => C.find(c => c.t >= L[i].t).style; assert.notEqual(by(0), by(1)); assert.notEqual(by(3), by(4)); assert.deepEqual(plan(L, 'utwór').map(c => c.style), C.map(c => c.style)); });
test('w całym utworze pojawia się wiele stylów', () => { const s = new Set(plan(Array.from({ length: 40 }, (_, i) => ({ t: i * 3, text: 'kilka słów wersu ' + i })), 'x').map(c => c.style)); assert.ok(s.size >= 5, [...s].join()); });
test('przed śpiewem i w przerwie okładka', () => { assert.equal(singing(C, 2), false); assert.equal(singing(C, 10.5), true); assert.equal(at(C, 5), -1); assert.equal(singing(plan([{ t: 0, text: 'a b' }, { t: 60, text: 'c' }], ''), 30), false); });
