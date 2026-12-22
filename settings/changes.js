/* Lista zmian pokazywana w oknie „Co nowego” po aktualizacji (i w Ustawienia → Informacje).
   Nowa wersja = nowy wpis NA GÓRZE, po polsku i po angielsku. */
window.AURA_CHANGES = [
  {
    v: '2.2.26', date: '2026-12-22',
    pl: ['Tryb oszczędny: gdy działa gra (także w oknie albo w tle), komputer jest na baterii lub karta graficzna jest zajęta, szkło robi się przydymione i Aura przestaje kopiować obraz ekranu. Szkło wraca samo. Ustawienia → Wygląd → „Tryb oszczędny”.',
      'Szukanie na wyspie: Ctrl+Alt+G albo lupa. Programy, karty, pliki z półki, tekst ze schowka i ustawienia w jednym miejscu.',
      'Lżejsza Aura: pod grą i filmem na pełnym ekranie obraz ekranu nie jest już pobierany, a wyspa nie zwalnia po kilku dniach działania.',
      'Ustawienia są krótsze: rzadziej używane opcje znajdziesz pod „Zaawansowane” na dole strony, a dodatki w osobnej grupie.',
      '„Zgłoś problem” (Ustawienia → Informacje): jeden plik z wersją, zużyciem i dziennikiem błędów, bez danych osobistych. Wysyłasz go sam.',
      'Nowe instalacje zaczynają od pięciu kart i wybierają resztę w powitaniu. Twoje karty zostają bez zmian.'],
    en: ['Power saver: while a game is running (also in a window or in the background), on battery or when the graphics card is busy, the glass turns smoky and Aura stops copying the screen. The glass comes back by itself. Settings → Look → “Power saver”.',
      'Search on the island: Ctrl+Alt+G or the magnifier. Apps, cards, shelf files, clipboard text and settings in one place.',
      'A lighter Aura: the screen is no longer captured under full-screen games and videos, and the island no longer slows down after a few days of running.',
      'Shorter settings: less used options are under “Advanced” at the bottom of the page, and extras have their own group.',
      '“Report a problem” (Settings → About): one file with the version, usage and error log, without personal data. You send it yourself.',
      'New installations start with five cards and choose the rest in the introduction. Your cards stay as they are.'],
  },
  {
    v: '2.2.25', date: '2026-12-19',
    pl: ['Motyw szkła, kształt Notch: górne rogi otwartej karty przy krawędzi ekranu wyglądają jak przedłużenie karty — bez różowych plam (zwłaszcza na Macu bez notcha).',
      'Ustawienia w motywie szkła: przełącznik „W spoczynku / Otwarta” nad podglądem ma czytelny napis zamiast białej, rozmytej plamy.'],
    en: ['Glass theme, Notch shape: the top corners of the open card at the screen edge look like a continuation of the card — no pink blotches (especially on Macs without a notch).',
      'Settings in the glass theme: the “At rest / Open” switch above the preview has a readable label instead of a white, blurry blob.'],
  },
  {
    v: '2.2.24', date: '2026-12-19',
    pl: ['Windows: klawisze głośności pokazują płynny pasek na wyspie zamiast okienka Windows — Aura sama zmienia poziom (co 2%, jak system). Gdy wyspa jest schowana pod grą albo filmem, działa zwykłe okienko Windows. Można to wyłączyć: Ustawienia → Wyspa → „Zamiast okienka Windows”.',
      'Motyw szkła: obraz pod wyspą i paskiem zadań płynie razem z tłem (30 klatek zamiast 15), także gdy na wyspie wyskakuje powiadomienie nad otwartym oknem.',
      'Okno przeciągnięte na pasek zadań albo wyspę i zaraz podniesione — szkło od razu pokazuje pod sobą aktualny obraz, bez chwili starego widoku.'],
    en: ['Windows: volume keys show a smooth bar on the island instead of the Windows popup — Aura changes the level itself (2% steps, like the system). When the island is hidden under a game or video, the regular Windows popup shows. You can turn it off: Settings → Island → “Instead of the Windows popup”.',
      'Glass theme: the image under the island and the taskbar moves together with the background (30 frames instead of 15), also when a notice pops up on the island over an open window.',
      'A window dragged onto the taskbar or the island and lifted right away — the glass shows the current image underneath at once, without a moment of the old view.'],
  },
  {
    v: '2.2.23', date: '2026-12-18',
    pl: ['Powiadomienie o nowej wersji pojawia się samo także na MacBooku — Aura sprawdza co 3 godziny (również gdy komputer w międzyczasie spał), po wybudzeniu i ponownie, gdy przy starcie nie było jeszcze internetu. Nie trzeba już klikać „Sprawdź teraz”.'],
    en: ['The new-version notice now shows up by itself on MacBooks too — Aura checks every 3 hours (even if the computer slept in between), after waking up, and again if there was no internet at startup. No more clicking “Check now”.'],
  },
  {
    v: '2.2.22', date: '2026-12-18',
    pl: ['Motyw szkła, kształt Notch (także Mac z notchem): wklęsłe rogi przy krawędzi ekranu gładko przechodzą w bok wyspy — bez jasnej, a przy prawdziwym szkle tęczowej smugi na łączeniu.'],
    en: ['Glass theme, Notch shape (also Macs with a notch): the curved corners at the screen edge now flow smoothly into the side of the island — no more bright (or, with real glass, rainbow) streak at the join.'],
  },
  {
    v: '2.2.21', date: '2026-12-17',
    pl: [
      'Pliki z telefonu na komputer jak AirDrop — przez darmową aplikację LocalSend (iPhone i Android). Telefon sam widzi komputer, Aura pyta na wyspie, czy przyjąć, a pliki trafiają do Pobrane\\Aura.',
      'Półka → „Wyślij na telefon”: telefon z otwartym LocalSend pojawia się jako przycisk — bez skanowania kodu QR (kod zostaje jako zapas). Przy pierwszym razie Aura podpowiada, co zainstalować.',
      'Półka: pliki przeciągnięte z przeglądarki, czatu albo archiwum już nie przepadają (zapisują się do Pobrane\\Aura), a nazwy plików są widoczne w całości razem z rozszerzeniem.',
      'Launcher: wyspa nie chowa się przy przełączaniu kart, ikony skrótów są od razu, a aplikacje ze Sklepu mają swoje ikony także po aktualizacji.',
      'Teksty piosenek znów się wczytują — Spotify podaje trochę za krótką długość utworu i Aura przez to odrzucała dobre teksty.',
      'Pasek zadań znów chowa się pod oknem na cały ekran także po wybudzeniu monitora (ekrany ze skalowaniem, np. 150%).',
      'Po awarii sterownika grafiki szkło na wyspie i pasku wraca samo, a pasek nie zostaje białym pasem na dole ekranu.',
    ],
    en: [
      'Files from your phone to the PC like AirDrop — via the free LocalSend app (iPhone and Android). The phone finds the computer by itself, Aura asks on the island whether to accept, and files go to Downloads\\Aura.',
      'Shelf → “Send to phone”: a phone with LocalSend open shows up as a button — no QR code to scan (the code stays as a fallback). The first time, Aura tells you what to install.',
      'Shelf: files dragged from a browser, chat or archive are no longer lost (they’re saved to Downloads\\Aura), and file names show in full with their extension.',
      'Launcher: the island no longer hides when you switch tabs, shortcut icons appear right away, and Store apps keep their icons after updates.',
      'Song lyrics load again — Spotify reports a slightly too short track length, which made Aura reject correct lyrics.',
      'The taskbar hides under a full-screen window again, also after the monitor wakes up (scaled displays, e.g. 150%).',
      'After a graphics driver crash the glass on the island and taskbar comes back by itself, and the taskbar no longer stays as a white strip at the bottom of the screen.',
    ],
  },
  {
    v: '2.2.20', date: '2026-12-14',
    pl: [
      'Motyw szkła: równe, czyste rogi na wyspie (także gdy gra muzyka) i na pasku zadań — bez kolorowych zadziorów i dziwnych zawirowań.',
      'Pasek zadań: na przycisku Start jest logo Aury. Wolisz logo Windows? Ustawienia → Pasek zadań → Przycisk Start.',
      'Pasek zadań: okienko ukrytych ikon Windowsa (strzałka przy zegarze) nie zawiesza się już na ekranie — samo się chowa, gdy przejdziesz do innego okna.',
    ],
    en: [
      'Glass theme: smooth, clean corners on the island (also while music plays) and on the taskbar — no more coloured jaggies or odd swirls.',
      'Taskbar: the Start button shows the Aura logo. Prefer the Windows logo? Settings → Taskbar → Start button.',
      'Taskbar: the Windows hidden-icons flyout (arrow next to the clock) no longer gets stuck on screen — it hides itself when you switch to another window.',
    ],
  },
  {
    v: '2.2.19', date: '2026-12-09',
    pl: [
      'Szkło nie jest już czarne po hibernacji i uśpieniu — Aura sama bierze nowy obraz ekranu po wybudzeniu.',
      'Launcher: aplikacje ze Sklepu (np. Spotify, Claude, ChatGPT) mają swoje prawdziwe logo. Prawy przycisk na aplikacji — „Zmień…” albo „Usuń z launchera”.',
      'Pasek zadań: klik w ikonę przy zegarze uruchamia program także wtedy, gdy Windows podaje jego starą ścieżkę (np. Epic Games po aktualizacji).',
      'Mac: już nie dwa okienka głośności naraz. Gdy macOS po aktualizacji przestanie uznawać zgodę „Dostępność”, Aura o tym przypomni — klik otwiera właściwe ustawienia.',
      'Mac: w motywie szkła pod wyspą przy notchu nie ma już jasnej linii.',
    ],
    en: [
      'Glass no longer turns black after hibernation or sleep — Aura grabs a fresh screen image after waking.',
      'Launcher: Store apps (e.g. Spotify, Claude, ChatGPT) show their real logo. Right-click an app — “Change…” or “Remove from launcher”.',
      'Taskbar: clicking an icon next to the clock starts the program even when Windows reports its old path (e.g. Epic Games after an update).',
      'Mac: no more two volume popups at once. When macOS stops honouring the “Accessibility” permission after an update, Aura reminds you — the click opens the right settings.',
      'Mac: with the glass theme there’s no longer a bright line under the island at the notch.',
    ],
  },
  {
    v: '2.2.18', date: '2026-12-04',
    pl: ['Pasek zadań nie znika nad przeglądarką rozciągniętą na cały ekran — Aura brała ją za grę na pełnym ekranie i wyłączała pasek.'],
    en: ['The taskbar no longer disappears over a browser stretched to the full screen — Aura mistook it for a full-screen game and switched the bar off.'],
  },
  {
    v: '2.2.17', date: '2026-12-01',
    pl: [
      'Nowe minimalistyczne widżety: „Pogoda w skrócie” (dziś cieplej czy zimniej niż wczoraj, rano/południe/wieczór/noc) i „Dzień w skrócie” (data i dzisiejsze wydarzenia). Włączysz je prawym przyciskiem na karcie Widżety.',
      'Pasek zadań wysuwa się także nad zmaksymalizowaną przeglądarką (wcześniej Windows chował go pod nią).',
      'Kółko myszy nad suwakami głośności w karcie muzyki: w górę głośniej, w dół ciszej.',
    ],
    en: [
      'New minimalist widgets: “Weather at a glance” (warmer or colder than yesterday, morning/noon/evening/night) and “Day at a glance” (the date and today’s events). Turn them on by right-clicking the Widgets card.',
      'The taskbar now slides up over a maximised browser too (before, Windows hid it underneath).',
      'Mouse wheel over the volume sliders on the music card: up is louder, down is quieter.',
    ],
  },
  {
    v: '2.2.16', date: '2026-11-28',
    pl: ['Pasek zadań klika także po hibernacji: gdy Windows „zgubi” naciśnięcie przycisku, pasek i tak wykona kliknięcie albo otworzy menu.'],
    en: ['The taskbar clicks after hibernation too: when Windows “loses” the button press, the bar still performs the click or opens the menu.'],
  },
  {
    v: '2.2.15', date: '2026-11-27',
    pl: ['Mac z notchem: zwierzak, godzina, data, pogoda albo wydarzenie w spoczynku wychodzą w skrzydełkach po bokach notcha, zamiast chować się pod wycięciem.'],
    en: ['Mac with a notch: the pet, time, date, weather or event at rest shows in wings beside the notch instead of hiding under the cut-out.'],
  },
  {
    v: '2.2.14', date: '2026-11-27',
    pl: [
      'Okno „Co nowego” pokazuje się po każdej aktualizacji, na wierzchu innych okien (wcześniej czasem w ogóle się nie otwierało).',
      'Karta muzyki: pasek postępu i suwaki głośności niżej, z równymi odstępami.',
    ],
    en: [
      'The “What’s new” window shows after every update, on top of other windows (before, it sometimes didn’t open at all).',
      'Music card: the progress bar and volume sliders sit lower, with even spacing.',
    ],
  },
  {
    v: '2.2.13', date: '2026-11-27',
    pl: [
      'Drugi suwak w karcie muzyki: głośność samej aplikacji, z której gra muzyka (np. Spotify, przeglądarka) — bez zmiany głośności całego komputera.',
      'Mac: klawisze głośności i jasności pokazują tylko okienko Aury (bez systemowego na zmianę), a pasek przesuwa się płynnie.',
      'Aktualizacja jednym kliknięciem: „Zaktualizuj” pobiera i instaluje nową wersję bez wchodzenia na GitHuba.',
      'Mac z notchem: czerń przy notchu tylko przy zwiniętej wyspie — otwarta karta, szkło i kolory albumu sięgają do samej góry.',
      'Większy „Rozmiar po otwarciu” nie ucina już karty muzyki z tekstem piosenki ani widżetów.',
    ],
    en: [
      'A second slider on the music card: the volume of just the app playing music (e.g. Spotify, a browser) — without changing the whole computer’s volume.',
      'Mac: volume and brightness keys show only Aura’s popup (no system one in between), and the bar moves smoothly.',
      'One-click updates: “Update” downloads and installs the new version without going to GitHub.',
      'Mac with a notch: black next to the notch only while the island is closed — the open card, glass and album colours reach the top.',
      'A larger “Size when open” no longer cuts off the music card with lyrics or the widgets.',
    ],
  },
  {
    v: '2.2.12', date: '2026-11-26',
    pl: ['Schowany pasek zadań nie zostawia już zaokrągleń ani cienia w rogach ekranu.'],
    en: ['The hidden taskbar no longer leaves rounded corners or a shadow at the bottom of the screen.'],
  },
  {
    v: '2.2.11', date: '2026-11-26',
    pl: [
      'Mac z notchem: wyspa przy wycięciu jest czystą czernią — skrzydełka i karta zlewają się z notchem w jeden pasek.',
      'Pasek postępu muzyki w kontrastowym kolorze z okładki — inny dla każdego utworu i dobrze widoczny na tle albumu.',
    ],
    en: [
      'Mac with a notch: the island next to the cut-out is pure black — the wings and the card blend with the notch into one bar.',
      'The music progress bar takes a contrasting colour from the cover — different for every track and easy to see on the album background.',
    ],
  },
  {
    v: '2.2.10', date: '2026-11-26',
    pl: [
      'Aura po angielsku — język wybierzesz w Ustawienia → Ogólne (domyślnie język systemu).',
      'Okno „Co nowego” po każdej aktualizacji.',
      'Pasek zadań Aury w szkle, gdy wyspa jest ze szkła — albo czarny, jeśli wolisz (Ustawienia → Pasek zadań).',
      'Pasek dla graczy działa w grach „pełny ekran bez ramki” i od razu po włączeniu opcji.',
      'Prawy przycisk na ikonie w pasku zadań pokazuje skróty danej aplikacji (np. Steam: Biblioteka, Sklep), a menu chowa się po kliknięciu obok.',
      'Ikony okien bez własnej grafiki (np. OpenBot) wyświetlają się poprawnie.',
      'Słupki muzyki w kolorze okładki; nowa ikona tekstu piosenki.',
      'Bateria myszy i słuchawek: czerwony pierścień od 20%, szybsza reakcja na podłączenie ładowania, bez przypadkowych skoków.',
      'Tytuł nowego utworu widać przez 3 s, a wyspa zmienia utwór od razu, bez opóźnienia.',
      'Mniej pamięci i procesora: animacje działają tylko wtedy, gdy je widać.',
    ],
    en: [
      'Aura in English — choose the language in Settings → General (the system language by default).',
      'A “What’s new” window after every update.',
      'The Aura taskbar turns to glass when the island is glass — or stays black if you prefer (Settings → Taskbar).',
      'The gamer bar works in “borderless full screen” games and right after you turn the option on.',
      'Right-clicking a taskbar icon shows the app’s own shortcuts (e.g. Steam: Library, Store), and the menu closes when you click elsewhere.',
      'Windows without their own icon (e.g. OpenBot) now show it properly.',
      'Music bars in the album colour; a new song lyrics icon.',
      'Mouse and headset battery: red ring from 20%, faster reaction to plugging in the charger, no random jumps.',
      'A new track’s title shows for 3 s, and the island switches tracks right away, without a delay.',
      'Less memory and CPU: animations run only while you can see them.',
    ],
  },
  {
    v: '2.2.9', date: '2026-11-24',
    pl: [
      'macOS: AirDrop działa z przeciągania, a przeciągany plik widać nad wyspą.',
      'macOS: karta muzyki przy notchu bez jasnego pasa, kształt wyspy w kolorze albumu.',
      'Klik w okładkę otwiera aplikację, z której gra muzyka.',
    ],
    en: [
      'macOS: AirDrop works by dragging, and the dragged file shows above the island.',
      'macOS: the music card by the notch has no light band, and the island shape takes the album colour.',
      'Clicking the cover opens the app the music is playing from.',
    ],
  },
  {
    v: '2.2.8', date: '2026-11-23',
    pl: [
      'Podgląd wyspy na żywo w ustawieniach (Wygląd i Wyspa).',
      'Tło karty muzyki oddaje prawdziwe kolory okładki.',
    ],
    en: [
      'A live island preview in settings (Look and Island).',
      'The music card background shows the cover’s real colours.',
    ],
  },
  {
    v: '2.2.7', date: '2026-11-23',
    pl: [
      'Bateria myszy i słuchawek obok wyspy (Bluetooth i SteelSeries).',
      'Postęp pobierania gier ze Steama i Epic Games na wyspie.',
      'Opcja: szkło widoczne na zrzutach ekranu.',
    ],
    en: [
      'Mouse and headset battery next to the island (Bluetooth and SteelSeries).',
      'Steam and Epic Games download progress on the island.',
      'Option: glass visible in screenshots.',
    ],
  },
];
