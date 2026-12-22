// node --test test/deck-screen.test.js — kto i kiedy widzi ekran oraz może w niego klikać
const { test } = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Deck } = require('../lib/deck');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function setup(t, o = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-deck-')), input = [], views = [], asks = [];
  const d = new Deck({ dataDir: dir, ip: '127.0.0.1', port: 0, screen: true, runner: () => ({ write: l => input.push(l), stop() {} }), ...o });
  d.on('view', v => views.push(v)); d.on('screen-request', r => asks.push(r));
  await d.start(); t.after(() => { d.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const phone = async () => {
    const r = await (await fetch(d.url + 'pair', { method: 'POST', body: '{"name":"T"}' })).json(); d.approve(r.id);
    const k = await (await fetch(d.url + 'pair/' + r.id)).json(), c = { id: r.id, states: [], frames: 0 };
    c.open = async () => { c.ws = new WebSocket(d.url.replace('http', 'ws') + `ws?dev=${k.id}&key=${k.key}`); c.ws.binaryType = 'arraybuffer'; c.ws.onmessage = e => { if (typeof e.data !== 'string') return c.frames++; const m = JSON.parse(e.data); if (m.t === 'screen') c.states.push(m.state); }; await new Promise((a, b) => { c.ws.onopen = a; c.ws.onerror = b; }); await wait(20); };
    c.send = async m => { c.ws.send(JSON.stringify(m)); await wait(25); }; await c.open(); return c;
  };
  return { d, input, views, asks, phone, dir };
}
const F = Buffer.alloc(90000, 1);
test('bez zgody: brak obrazu i brak klikania w obraz', async t => {
  const { d, input, asks, phone } = await setup(t), p = await phone();
  await p.send({ t: 'p', x: .5, y: .5, c: 'l' }); d.pushFrame(F); await p.send({ t: 'screen', on: true });
  assert.equal(asks.length, 1); d.pushFrame(F); await p.send({ t: 'p', x: .5, y: .5, c: 'l' });
  assert.equal(p.frames, 0); assert.deepEqual(input, []); assert.deepEqual(p.states, ['ask']);
  d.answerScreen(p.id, 'no'); await p.send({ t: 'screen', on: true }); assert.equal(asks.length, 1); assert.deepEqual(p.states, ['ask', 'no', 'no']);
});
test('tylko teraz: obraz, kredyty klatek, klik, zatrzymanie na komputerze', async t => {
  const { d, input, asks, views, phone, dir } = await setup(t), p = await phone();
  await p.send({ t: 'screen', on: true }); d.answerScreen('obcy', 'always'); assert.equal(d.viewer, null); d.answerScreen(p.id, 'once'); await wait(20);
  for (let i = 0; i < 5; i++) d.pushFrame(F); await wait(40); assert.equal(p.frames, 2); await p.send({ t: 'f' }); d.pushFrame(F); await wait(30); assert.equal(p.frames, 3);
  await p.send({ t: 'p', x: 2, y: -1, c: 'l' }); await p.send({ t: 'p', x: .5, y: .5, c: 'l; calc' }); assert.deepEqual(input, ['a 65535 0', 'c l', 'a 32768 32768', 'c l']);
  await p.send({ t: 'p', x: 0, y: 0, d: 1 }); d.stopView(); await wait(20); assert.equal(input.at(-1), 'b l 0'); assert.equal(views.at(-1).on, false);
  await p.send({ t: 'screen', on: true }); assert.deepEqual(p.states, ['ask', 'on', 'stopped', 'no']); assert.equal(asks.length, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8')).devices[0].screen, undefined);
});
test('rozłączenie kończy podgląd, szybki powrót nie pyta', async t => {
  const { d, views, asks, phone } = await setup(t), p = await phone();
  await p.send({ t: 'screen', on: true }); d.answerScreen(p.id, 'once'); p.ws.close(); await wait(250); assert.equal(views.at(-1).on, false); assert.equal(d.viewer, null);
  await p.open(); await p.send({ t: 'screen', on: true }); assert.equal(asks.length, 1); assert.equal(p.states.at(-1), 'on');
  d.forget(p.id); await wait(30); assert.equal(d.viewer, null);
});
test('zawsze: zapisane przy telefonie, można cofnąć; drugi telefon pyta osobno', async t => {
  const { d, asks, phone } = await setup(t), a = await phone(), b = await phone();
  await a.send({ t: 'screen', on: true }); await b.send({ t: 'screen', on: true }); assert.equal(b.states.at(-1), 'busy'); d.answerScreen(a.id, 'always'); await wait(20); assert.equal(d.viewer.dev, a.id);
  await b.send({ t: 'screen', on: true }); assert.equal(asks.length, 2); d.answerScreen(b.id, 'no'); assert.equal(d.viewer.dev, a.id);
  d.revokeScreen(a.id); await wait(20); assert.equal(d.viewer, null); assert.equal(d.devices.find(x => x.id === a.id).screen, false);
});
test('zły klucz nie łączy; wyłączony podgląd odmawia', async t => {
  const { d, asks, phone } = await setup(t, { screen: false }), p = await phone(); await p.send({ t: 'screen', on: true }); assert.deepEqual(p.states, ['off']); assert.equal(asks.length, 0);
  const w = new WebSocket(d.url.replace('http', 'ws') + `ws?dev=${p.id}&key=zly`); assert.equal(await new Promise(r => { w.onopen = () => r('ok'); w.onerror = () => r('odmowa'); }), 'odmowa');
});
