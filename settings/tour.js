/* Przewodnik po nowościach: karty z obrazkiem, opisem i przełącznikami. Po aktualizacji pokazuje się raz zamiast samej listy
   (whatsnew.js), a karta trybu telewizora jest też w powitaniu nowych osób (welcome.js).
   Nowa wersja z większą nowością = nowy wpis w VERSIONS; bez wpisu zostaje zwykła lista zmian. */
window.Tour = (() => {
  const mac = /mac/i.test(navigator.platform);
  const LIST = I.svg('list'), WORDS = I.svg('lyrics'), SPARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 3.2c.7 4.6 2.5 6.5 7.1 7.3-4.6.8-6.4 2.7-7.1 7.3-.7-4.6-2.5-6.5-7.1-7.3 4.6-.8 6.4-2.7 7.1-7.3z"/><path d="M18.3 13.6c.35 2.3 1.25 3.2 3.5 3.6-2.25.4-3.15 1.3-3.5 3.6-.35-2.3-1.25-3.2-3.5-3.6 2.25-.4 3.15-1.3 3.5-3.6z"/></svg>';
  // przełączniki na karcie: od razu zmieniają ustawienie
  function chips(box, list) {
    const g = document.createElement('div'); g.className = 'wl-cards'; box.append(g);
    for (const [k, icon, name, on] of list) {
      const b = document.createElement('button'); b.innerHTML = I.svg(icon); b.append(name);
      const mark = () => { b.classList.toggle('on', S[k] !== false); b.setAttribute('aria-pressed', S[k] !== false); };
      b.onclick = async () => { await set(S[k] === false ? { [k]: true, ...on } : { [k]: false }); mark(); };
      mark(); g.append(b);
    }
  }
  const go = (box, text, fn) => { const b = document.createElement('button'); b.className = 'wl-act'; b.textContent = text; b.onclick = fn; box.append(b); return b; };
  const small = (box, text) => { const p = document.createElement('p'); p.className = 'wl-small'; p.textContent = text; box.append(p); };

  const tv = () => ({
    art: `<div class="tr-tv" aria-hidden="true"><span class="w1">${L('ŚPIEWAJ', 'SING')}</span><span class="w2">${L('razem', 'along')}</span><span class="w3">${L('z muzyką', 'with it')}</span></div>`,
    t: L('Muzyka na cały ekran', 'Music on the whole screen'),
    d: L('Tryb telewizora: kolory okładki zalewają ekran, a słowa piosenki pojawiają się na środku, każdy wers w innym stylu.', 'TV mode: the cover’s colours flood the screen and the words of the song appear in the middle, every line in a different style.'),
    x: `<ul class="tr-keys"><li><i>${I.svg('tv')}</i><span>${L('Włącza: karta Muzyka albo skrót', 'Turns it on: Music card or')} ${(S.hotkeys || {}).stage ? Welcome.caps(S.hotkeys.stage) : ''}</span></li>
      <li><i>${SPARK}</i><span>${L('Różne style słów albo zwykły tekst', 'Many lyric styles or plain text')}</span></li><li><i>${WORDS}</i><span>${L('Pokazuje i chowa tekst', 'Shows and hides the lyrics')}</span></li><li><i>${LIST}</i><span>${L('Kolejka i playlisty ze Spotify', 'Queue and playlists from Spotify')}</span></li></ul>`,
    after: box => { chips(box, [['lyrics', 'lyrics', L('Teksty piosenek', 'Song lyrics'), { stageLyrics: true }]]); go(box.lastChild, L('Wypróbuj', 'Try it'), () => W.send('stage-toggle')); small(box, L('Wrócisz tu klawiszem Esc. Teksty pochodzą z LRCLIB: trafia tam tytuł, wykonawca i długość utworu.', 'Esc brings you back here. Lyrics come from LRCLIB, which receives the title, artist and track length.')); },
  });
  const spotify = () => ({
    art: `<div class="tr-tv tr-sp" aria-hidden="true"><div>${'<p><i></i><b></b></p>'.repeat(4)}</div><span class="w2">${L('gra', 'on air')}</span><div class="g">${'<i></i>'.repeat(6)}</div></div>`,
    t: L('Twoje Spotify w trybie telewizora', 'Your Spotify in TV mode'),
    d: L('Z lewej widzisz, co zagra następne, a z prawej swoje playlisty z sortowaniem i szukanie. Kliknięty utwór gra w programie Spotify.', 'On the left you see what plays next, on the right your playlists with sorting and search. The track you click plays in the Spotify app.'),
    after: box => {
      const b = go(box, L('Połącz Spotify', 'Connect Spotify'), () => { Welcome.close(); goPage('tv'); render(); });
      W.invoke('spotify-state').then(s => { if (s && s.linked) { b.textContent = L('Połączono', 'Connected'); b.disabled = true; } }).catch(() => {});
      small(box, L('Raz trzeba założyć własny darmowy klucz na stronie Spotify, zajmuje to kilka minut. Wymaga Spotify Premium. Instrukcja: Ustawienia → Tryb telewizora.', 'You create your own free key on Spotify’s site once, which takes a few minutes. Needs Spotify Premium. Guide: Settings → TV mode.'));
    },
  });
  const agents = () => ({
    icon: 'claude', t: L('Claude i agenci na wyspie', 'Claude and agents on the island'),
    d: L('Na karcie Agenci napiszesz do Claude, a rozmowa otworzy się w małym oknie obok wyspy. Zobaczysz też, który agent pracuje, czeka na odpowiedź albo skończył.', 'On the Agents card you can write to Claude, and the chat opens in a small window next to the island. You also see which agent is working, waiting for an answer or done.'),
    after: box => { chips(box, [['tabAgents', 'agent', L('Karta Agenci', 'Agents card')], ['claudeUsage', 'claude', L('Limity Claude', 'Claude limits')], ['openbotAgents', 'agent', 'OpenBot']]); small(box, L('Więcej: Ustawienia → Agenci AI. Logujesz się na zwykłej stronie Claude, Aura nie widzi hasła.', 'More: Settings → AI agents. You sign in on Claude’s regular page; Aura doesn’t see your password.')); },
  });
  const notices = () => ({
    icon: 'bell', t: L('Powiadomienia bez dublowania', 'Notifications without doubles'),
    d: L('Na wyspie widać ikonę aplikacji, z której przyszło powiadomienie. Możesz też wyłączyć drugie okienko, które Windows pokazuje w rogu.', 'The island shows the icon of the app a notification came from. You can also turn off the second popup Windows shows in the corner.'),
    after: box => { chips(box, [['appNotifications', 'bell', L('Powiadomienia na wyspie', 'Notifications on the island')], ['appNotificationsHide', 'x', L('Bez okienka Windows w rogu', 'No Windows popup in the corner'), { appNotifications: true }]]); small(box, L('Bez okienka powiadomienie znika też z Centrum powiadomień Windows, ale zostaje na liście na wyspie.', 'Without the popup, a notification also leaves the Windows Notification Center, but stays in the list on the island.')); },
  });
  const bar = () => ({
    icon: 'grid', t: L('Zamknij program z paska', 'Quit apps from the taskbar'),
    d: L('Kliknij prawym przyciskiem program na pasku Aury, np. Steam albo Discord, i wybierz „Zakończ program”. Działa też na programy ukryte przy zegarze.', 'Right-click an app on Aura’s taskbar, such as Steam or Discord, and choose “Quit app”. It also works for apps hidden next to the clock.'),
    after: box => small(box, L('Pasek Aury włączysz w Ustawieniach → Pasek zadań.', 'Turn on Aura’s taskbar in Settings → Taskbar.')),
  });
  const end = from => ({
    icon: 'note', t: L('To najważniejsze', 'That’s the main part'),
    d: L('Resztę opcji znajdziesz w Ustawieniach, a otworzysz je ikoną Aury ' + (mac ? 'na pasku menu' : 'przy zegarze') + '. Ten przewodnik wróci na żądanie: Ustawienia → Informacje.', 'You’ll find the other options in Settings, opened with the Aura icon ' + (mac ? 'in the menu bar' : 'next to the clock') + '. You can bring this guide back in Settings → About.'),
    after: box => go(box, L('Pełna lista zmian', 'Full list of changes'), () => { Welcome.close(); setTimeout(() => WhatsNew.open(from, true), 280); }),
  });

  const VERSIONS = [['2.2.28', () => [tv(), spotify(), agents(), ...(mac ? [] : [notices(), bar()])]]];
  // from: poprzednia wersja; bez niej — najnowszy przewodnik
  const has = from => VERSIONS.filter(([v]) => !from || WhatsNew.newer(v, from));
  function open(from) {
    const l = has(from); if (!l.length) return false;
    const kick = L('Nowość w ', 'New in ') + l[0][0];
    Welcome.show([...l.flatMap(([, f]) => f()), end(from)].map((s, i, a) => (i < a.length - 1 ? { ...s, k: kick } : s)), { last: L('Gotowe', 'Done') });
    return true;
  }
  return { open, tv };
})();
