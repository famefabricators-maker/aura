// node --test test/store.test.js  — pierwsza instalacja dostaje 5 kart, dotychczasowym użytkownikom nic nie znika
const { test } = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
let dir = ''; const load = Module._load;
Module._load = (n, ...a) => (n === 'electron' ? { app: { getPath: () => dir }, safeStorage: { isEncryptionAvailable: () => false } } : load(n, ...a));
const { Store } = require('../lib/store');
const KEYS = ['tabNotices', 'tabShelf', 'tabClips', 'tabWidgets', 'tabWeb', 'tabAgents', 'tabControls', 'tabLauncher', 'tabDeck', 'tabCall', 'tabAirdrop'];
const on = s => KEYS.filter(k => s.settings[k] !== false);
const wait = ms => new Promise(r => setTimeout(r, ms));
test('nowa instalacja: 5 kart, także po ponownym uruchomieniu', async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-test-'));
  assert.deepEqual(on(new Store()), KEYS.slice(0, 4)); await wait(500);
  const s = new Store(); assert.equal(s.fresh, false); assert.deepEqual(on(s), KEYS.slice(0, 4));
  s.set({ tabWeb: true }); await wait(500); assert.equal(new Store().settings.tabWeb, true);
});
test('dotychczasowy użytkownik: wszystkie karty, własne wybory i nowy skrót', () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-test-'));
  fs.writeFileSync(path.join(dir, 'ustawienia.json'), JSON.stringify({ surface: 'glass', tabCall: false, hotkeys: { open: 'Control+Alt+O' } }));
  const s = new Store(); assert.deepEqual(on(s), KEYS.filter(k => k !== 'tabCall'));
  assert.equal(s.settings.hotkeys.open, 'Control+Alt+O'); assert.equal(s.settings.hotkeys.search, 'Control+Alt+G'); assert.equal(s.settings.economy, 'auto');
});
