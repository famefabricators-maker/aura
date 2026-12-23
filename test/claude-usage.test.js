// node --test test/claude-usage.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const { parseUsage, resetDate, fromApi } = require('../lib/claude-usage');
const now = new Date(2026, 11, 23, 13, 20), at = (...a) => new Date(...a).toISOString();
test('odczyt /usage', () => assert.deepEqual(parseUsage('You are currently using your subscription\n\nCurrent session: 4% used · resets Dec 23, 5:40pm (Europe/Warsaw)\nCurrent week (all models): 13% used · resets Dec 28, 11pm (Europe/Warsaw)\n', now), { five: { pct: 4, reset: at(2026, 11, 23, 17, 40) }, week: { pct: 13, reset: at(2026, 11, 28, 23) } }));
test('bez daty resetu i zły tekst', () => { assert.deepEqual(parseUsage('Current session: 0% used\n', now), { five: { pct: 0, reset: null }, week: null }); assert.equal(parseUsage('Please run /login', now), null); assert.equal(parseUsage(undefined, now), null); });
test('daty: przełom roku, sama godzina, północ', () => { assert.equal(resetDate('Jan 2, 9am', now), at(2027, 0, 2, 9)); assert.equal(resetDate('5:40pm', now), at(2026, 11, 23, 17, 40)); assert.equal(resetDate('12am', now), at(2026, 11, 24, 0)); });
test('1% z serwera to 1%, nie 100%', () => assert.equal(fromApi({ five_hour: { utilization: 1.0, resets_at: null } }).five.pct, 1));
