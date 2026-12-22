// node --test test/economy.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { Economy } = require('../lib/economy'); const { scrub, safeSettings } = require('../lib/report');
const mk = () => { let t = 1e6; const log = []; const e = new Economy(s => log.push(s.why), () => t); return { e, log, step: (gpu, n = 1, game = '') => { for (let i = 0; i < n; i++) { t += 5000; e.load({ gpu, game }); } } }; };
test('karta zajęta: wchodzi po 2 odczytach, wychodzi po 4', () => {
  const { e, step } = mk(); step(97); assert.equal(e.on, false); step(97); assert.equal(e.why, 'gpu');
  step(70, 20); assert.equal(e.on, true); step(20, 3); assert.equal(e.on, true); step(20); assert.equal(e.on, false);
});
test('pojedynczy skok nic nie zmienia, brak licznika też', () => { const { log, step } = mk(); step(99); step(10); step(99); step(-1, 50); assert.deepEqual(log, []); });
test('szybki powrót obciążenia: nie miga', () => {
  const { e, log, step } = mk(); step(95, 2); step(10, 4); step(95, 2); assert.equal(e.on, true);
  step(10, 35); assert.equal(e.on, true); step(10); assert.equal(e.on, false); assert.equal(log.length, 4);
});
test('gra, bateria i tryby', () => {
  const { e, step } = mk(); step(10, 1, 'cs2.exe'); assert.deepEqual(e.state, { on: true, why: 'game', game: 'cs2.exe' });
  step(10); assert.equal(e.on, false); e.set({ battery: true }); assert.equal(e.why, 'battery');
  e.set({ mode: 'off' }); step(99, 9, 'cs2.exe'); assert.equal(e.on, false); e.set({ mode: 'on', battery: false }); assert.equal(e.why, 'always');
});
test('zgłoszenie nie zawiera danych osobistych', () => {
  const t = scrub('C:\\Users\\Jan Nowak\\AppData\\x.js file:///C:/Users/Jan%20Nowak/y ja@poczta.pl https://calendar.google.com/tajny 192.168.1.20 127.0.0.1 KOMP-JANA jnowak', 'C:\\Users\\Jan Nowak', 'jnowak', 'KOMP-JANA');
  assert.doesNotMatch(t, /nowak|poczta|google|192\.168|KOMP/i); assert.match(t, /~\\AppData/); assert.match(t, /127\.0\.0\.1/);
  const s = safeSettings({ dock: true, surface: 'glass', weatherLat: 49.4, weatherCity: 'Nowy Targ', calendarIcs: 'https://x', obsPassword: 'x', launchApps: ['a'], webPins: [{}], hotkeys: {} });
  assert.deepEqual(s, { dock: true, surface: 'glass' });
});
