// node --test test/quit-app.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { quitApp, canQuit } = require('../lib/quit-app');
const run = (seq, o = {}) => { const closed = [], stopped = []; let i = 0; return quitApp({ name: 'Program.exe', exe: 'C:\\P\\Program.exe', step: 2, keep: 10, limit: 80, windows: () => seq(i++), close: h => closed.push(h), stop: async n => { stopped.push(n); return 'koniec'; }, ...o }).then(r => ({ r, closed, stopped })); };
test('zamyka okna, a resztę w tle kończy', async () => assert.deepEqual(await run(i => (i < 2 ? [1, 2] : [])), { r: 'koniec', closed: [1, 2], stopped: ['Program.exe'] }));
test('pytanie o zapisanie: okno zostaje, nic nie jest zabijane', async () => assert.deepEqual(await run(() => [7]), { r: 'okno', closed: [7], stopped: [] }));
test('okno wróciło na chwilę: liczenie od nowa', async () => { const x = await run(i => (i === 0 || i === 4 ? [1] : [])); assert.equal(x.r, 'koniec'); });
test('programy systemowe nietykalne', async () => { for (const n of ['explorer.exe', 'ApplicationFrameHost.exe', '', 'a', '..\\x.exe']) assert.equal(canQuit(n), false); assert.ok(canQuit('Steam.exe', 'C:\\Program Files (x86)\\Steam\\steam.exe')); assert.equal(canQuit('NVDisplay.Container.exe'), false); assert.equal(canQuit('notepad.exe', 'C:\\Windows\\notepad.exe'), false); assert.equal((await run(() => [1], { name: 'explorer.exe' })).r, 'odmowa'); });
