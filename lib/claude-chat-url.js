// czy adres należy do claude.ai (test/openbot.test.js)
const isClaude = u => { try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname === 'claude.ai' || x.hostname.endsWith('.claude.ai')); } catch { return false; } };
module.exports = { isClaude };
