// Test na macOS (świeży profil): 5 kart na start, szukanie, tryb oszczędny, ustawienia i plik zgłoszenia.
// Wykonywany w oknie wyspy przez .github/mac-cdp.js; wypisuje listę wyników i „WSZYSTKO OK” albo „BŁĄD”.
(async () => {
  const z = t => new Promise(r => setTimeout(r, t)), out = [], ok = (n, c, d) => out.push((c ? 'ok   ' : 'BŁĄD ') + n + ': ' + d);
  const ids = enabledTabs().map(t => t.id).join(',');
  ok('karty na start', ids === 'music,notices,shelf,clips,widgets', ids);
  const apps = await W.invoke('search-apps'); ok('lista programów', apps.length > 10 && apps.some(a => /Safari|Calculator/.test(a.name)), apps.length);
  W.send('search-open'); await z(1200);
  ok('szukanie otwarte', st.open && st.tab === 'search' && document.activeElement.id === 'sText', st.mode + ' ' + st.tab + ' fokus:' + document.hasFocus());
  const find = async q => { const b = document.querySelector('#sText'); b.value = q; b.dispatchEvent(new Event('input')); await z(300); return [...document.querySelectorAll('#sList .row b')].slice(0, 4).map(x => x.textContent).join(' | '); };
  const calc = await find('calc'), dark = await find(LANG === 'en' ? 'accent' : 'akcent');
  ok('szuka programu', /Calculator/i.test(calc), calc); ok('szuka ustawienia', /(accent|akcent)/i.test(dark), dark);
  const ic = await Promise.all(apps.slice(0, 40).map(a => W.invoke('search-icon', a.id)));
  const same = {}; ic.forEach((x, i) => (same[x] ||= []).push(apps[i].name)); // te same ikony mogą mieć tylko różne wersje jednego programu (Xcode_26.1, Xcode_26.2…)
  const dup = Object.values(same).filter(l => l.length > 1), base = n => n.replace(/[_ ]?v?\d.*$/, '');
  ok('ikony programów', ic.every(x => /^data:image\/png/.test(x || '')) && dup.every(l => new Set(l.map(base)).size === 1), ic.filter(Boolean).length + '/' + ic.length + ', powtórki: ' + (dup.map(l => l.join(' = ')).join('; ') || 'brak'));
  document.querySelector('#sText').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await z(900);
  ok('Esc zamyka', !st.open && st.tab !== 'search', st.mode + ' ' + st.tab);
  await W.invoke('settings-set', { surface: 'glass', economy: 'on' }); await z(500);
  ok('tryb oszczędny włączony', st.eco === true && !capVideo, 'eco ' + st.eco);
  await W.invoke('settings-set', { economy: 'off' }); await z(500); ok('tryb oszczędny wyłączony', st.eco === false, 'eco ' + st.eco);
  const r = await W.invoke('report-save'); ok('plik zgłoszenia', !!r.name && !r.error, JSON.stringify(r));
  ok('błędy strony', !window.__err, JSON.stringify(window.__err || null));
  out.push(out.some(l => l.startsWith('BŁĄD')) ? 'BŁĄD' : 'WSZYSTKO OK');
  await W.invoke('settings-set', { surface: 'pure', economy: 'auto' }); W.send('search-open'); await z(600); await find('s');
  return out.join('\n');
})()
