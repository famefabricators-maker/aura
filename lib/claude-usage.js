// Limity Claude na karcie Agenci. Logowanie Claude Code wygasa po kilku godzinach i odnawia je tylko samo Claude Code,
// więc gdy wygaśnie, Aura uruchamia w tle jego oficjalne polecenie „/usage”: bez pytania modelu (nic nie zużywa), bez
// hooków i bez zapisywania sesji. Aura sama niczego w logowaniu nie zmienia. Test: test/claude-usage.test.js
const fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// „Dec 23, 5:40pm”, „Dec 28, 11pm” albo samo „5:40pm” → data (czas tego komputera)
function resetDate(text, now = new Date()) {
  const m = /(?:([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(?:at\s+)?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(text || ''); if (!m) return null;
  const d = new Date(now); d.setHours((+m[3] % 12) + (/pm/i.test(m[5]) ? 12 : 0), +(m[4] || 0), 0, 0);
  if (m[1]) { const k = MON.indexOf(m[1].toLowerCase()); if (k < 0) return null; d.setMonth(k, +m[2]); if (d < now - 180 * 864e5) d.setFullYear(d.getFullYear() + 1); } else if (d < now) d.setDate(d.getDate() + 1);
  return d.toISOString();
}
function parseUsage(text, now) {
  const get = re => { const m = re.exec(text || ''); return m ? { pct: Math.round(+m[1]), reset: resetDate(m[2], now) } : null; };
  const five = get(/Current session:\s*([\d.]+)%[^\n]*?(?:resets\s+([^\n(]+))?(?:\(|\n|$)/i), week = get(/Current week \(all models\):\s*([\d.]+)%[^\n]*?(?:resets\s+([^\n(]+))?(?:\(|\n|$)/i);
  return five || week ? { five, week } : null;
}
// odpowiedź serwera: utilization to procenty (0–100)
const fromApi = j => { const p = x => (x && x.utilization != null ? { pct: Math.round(x.utilization), reset: x.resets_at || null } : null); return { five: p(j.five_hour), week: p(j.seven_day) }; };

function findClaude() {
  const h = os.homedir(), win = process.platform === 'win32', exe = win ? 'claude.exe' : 'claude';
  const list = [path.join(h, '.local', 'bin', exe), ...(win ? [path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', exe)] : ['/opt/homebrew/bin/claude', '/usr/local/bin/claude']),
    ...String(process.env.PATH || '').split(path.delimiter).filter(Boolean).map(d => path.join(d, exe))];
  return list.find(f => { try { return path.isAbsolute(f) && fs.statSync(f).isFile(); } catch { return false; } }) || null;
}
function runUsage(cwd) {
  const file = findClaude(); if (!file) return Promise.resolve({ missing: true });
  const env = { ...process.env }; for (const k of Object.keys(env)) if (/^(CLAUDE|ANTHROPIC)/i.test(k)) delete env[k]; // tylko zwykłe logowanie użytkownika
  return new Promise(res => {
    const p = execFile(file, ['-p', '/usage', '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config', '--output-format', 'json'], { cwd, env, windowsHide: true, timeout: 45000, maxBuffer: 4e6 }, (err, out) => {
      try { const j = JSON.parse(out), r = Array.isArray(j) ? j[j.length - 1] : j; res({ usage: parseUsage(r && r.result) }); } catch { res({ usage: null }); }
    });
    if (p.stdin) p.stdin.end();
  });
}
module.exports = { parseUsage, resetDate, fromApi, runUsage, findClaude };
