// node --test test/stage-idle.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { StageIdle } = require('../lib/stage-idle');
const mk = () => { let t = 1e6; const i = new StageIdle(() => t), base = { minutes: 10, idle: 600, playing: true, app: 'SpotifyAB.SpotifyMusic!Spotify', blocked: false, on: false, cursor: '5,5' }; return { go: ms => { t += ms; }, tick: o => i.tick({ ...base, ...o }) }; };
test('otwiera się dopiero po ustawionym czasie i tylko przy muzyce', () => {
  const { tick } = mk(); assert.equal(tick({ idle: 599 }), null); assert.equal(tick({ playing: false }), null); assert.equal(tick({ minutes: 0, idle: 9999 }), null); assert.equal(tick({ blocked: true }), null);
  for (const app of ['Chrome', 'OperaSoftware.OperaGX', 'MSEdge', '308046B0AF4A39CB', 'vlc.exe', 'Microsoft.ZuneVideo']) assert.equal(tick({ app }), null, app);
  assert.equal(tick({ minutes: 3, idle: 180 }), 'open'); assert.equal(tick(), 'open');
});
test('ruch myszy zamyka od razu, raz', () => { const { tick, go } = mk(); tick(); go(300); assert.equal(tick({ on: true }), null); assert.equal(tick({ on: true, idle: 0, cursor: '9,5' }), 'close'); assert.equal(tick({ on: true, idle: 0, cursor: '20,5' }), null); });
test('klawisz zamyka, samo otwarcie okna nie', () => {
  const { tick, go } = mk(); tick(); go(1000); assert.equal(tick({ on: true, idle: 0 }), null); go(9000); assert.equal(tick({ on: true, idle: 9 }), null); assert.equal(tick({ on: true, idle: 610 }), null); go(5000); assert.equal(tick({ on: true, idle: 0 }), 'close');
});
test('otwarty ręcznie nie znika od ruchu', () => { const { tick } = mk(); assert.equal(tick({ on: true, idle: 0, cursor: '1,1' }), null); assert.equal(tick({ on: true, idle: 0, cursor: '2,2' }), null); });
test('muzyka stoi 2 minuty: znika; krótka pauza nie', () => { const { tick, go } = mk(); tick(); go(60e3); assert.equal(tick({ on: true, idle: 660, playing: false }), null); tick({ on: true, idle: 660 }); go(119e3); assert.equal(tick({ on: true, idle: 780, playing: false }), null); go(2e3); assert.equal(tick({ on: true, idle: 782, playing: false }), 'close'); });
