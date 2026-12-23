// Pasek okna czatu z Claude: nowa rozmowa, otwórz w przeglądarce, schowaj (Esc). Stronę pokazuje lib/claude-chat.js.
const W = window.wyspa, $ = s => document.querySelector(s), svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
$('#mk').innerHTML = window.ICONS.svg('claude');
$('#new').innerHTML = svg('<path d="M12 5v14M5 12h14"/>') + L('Nowa rozmowa', 'New chat');
$('#ext').innerHTML = svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'); $('#ext').title = L('Otwórz w przeglądarce', 'Open in the browser');
$('#close').innerHTML = svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'); $('#close').title = L('Schowaj (Esc)', 'Hide (Esc)');
for (const id of ['new', 'ext', 'close']) $('#' + id).onclick = () => W.send('claude-cmd', id);
