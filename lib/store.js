// Ustawienia i dane Aury (JSON w %APPDATA%\Aura). Historia schowka jest szyfrowana
// kluczem konta Windows (safeStorage = DPAPI).
const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');

const DEFAULTS = {
  // ogólne
  autostart: true,
  lang: 'auto',              // auto (język systemu) | pl | en — zmiana uruchamia Aurę ponownie
  slimCovered: true,         // wąska linia, gdy okno zasłania górę ekranu (otwiera się po najechaniu)
  openOn: 'last',            // last | music
  lastPanel: 'music',
  // ułatwienia dostępu
  reduceMotion: 'system',    // system | on | off
  longerNotices: false,
  // wygląd
  shape: 'notch',            // notch (przyklejony, z „uszami”) | island (unosi się pod krawędzią)
  topGap: 8,                 // odstęp od góry dla kształtu island (px)
  idleShows: 'none',         // none | clock | date | weather | pet
  idlePet: 'cat',            // cat | fox
  size: 100,                 // skala zwiniętej wyspy (%)
  openSize: 100,             // skala otwartej wyspy (%)
  visualizer: 'pixels',      // pixels | bars
  font: 'manrope',           // manrope | inter | system
  roundness: 100,            // zaokrąglenie narożników (%)
  // na Macu domyślnie czysta czerń — zlewa się z fabrycznym notchem; szkło wymaga zgody na nagrywanie ekranu
  surface: process.platform === 'darwin' ? 'pure' : 'glass', // black | pure | graphite | white | glass | tatry | noc | bursztyn
  glassBlur: 50,             // 0-100
  economy: 'auto',           // tryb oszczędny (szkło bez obrazu ekranu): auto (gra, bateria, zajęta karta) | on | off
  devBattery: true,         // Windows: bateria myszy/słuchawek bezprzewodowych w kropkach obok wyspy
  macHudKeys: true,         // macOS: klawisze głośności/jasności obsługuje Aura (okienko na wyspie zamiast systemowego)
  macRealGlass: false,       // macOS: prawdziwe szkło z obrazu ekranu (wymaga zgody na nagrywanie ekranu)
  accent: 'lilac',
  musicBackground: 'album',  // album | solid
  progressBar: 'wave',       // wave | pixels | comet | line
  // wyspa
  position: 'center',        // left | center | right
  edge: 'top',
  dock: false,               // pasek zadań Aury zamiast paska Windows
  dockAutoHide: true,        // jak dock na Macu: chowa się, gdy okno na niego nachodzi (wyłączone = rezerwuje miejsce na dole)
  dockTrayAll: false,        // zasobnik: wszystkie ikony, nie tylko te widoczne przy zegarze w Windows
  dockSurface: 'island',     // island (jak wyspa: szkło albo kolor motywu) | black
  dockMagnify: true,         // efekt docka (ikony rosną pod kursorem)
  dockStartIcon: 'aura',     // przycisk Start: aura (logo Aury) | windows (logo Windows)
  dockSize: 140,             // %
  dockPins: null,            // ścieżki przypiętych (.lnk/.exe); null = przy włączeniu weź z paska Windows               // top | bottom (krawędź ekranu, Windows)
  edgeMargin: 24,
  hiddenUntilHover: false,
  hoverDelay: 150,
  reverseScroll: false,
  animationSpeed: 'normal',  // calm | normal | fast
  hudVolume: true, hudBrightness: true, hudBattery: true, hudLockKeys: true, hudDevice: true, hudMic: true,
  privacyDot: true, privacyIgnore: [],
  lyrics: false,
  stageLyrics: true, // tekst w trybie telewizora
  stageShow: true,   // tekst na środku w wielu stylach (false = zwykły, pod okładką)
  stagePanels: false, // kolejka i Spotify po bokach
  spotifySort: 'new', // kolejność utworów w playlistach: new | old | name | by | list (jak w Spotify)
  spotifyId: '',     // Client ID własnej aplikacji ze Spotify for Developers (nie jest tajny)
  stageIdle: 0,      // po ilu minutach bezczynności tryb telewizora otwiera się sam (0 = nigdy)
  titleInPill: false,        // (stare — zastąpione przez pillTitle)
  downloads: true,           // postęp pobierania z przeglądarki na wyspie
  downloadsToShelf: true,    // pobrane pliki trafiają na półkę
  widgets: ['today', 'focus', 'weather', 'stats'], // widżety na karcie (kolejność); prawy przycisk na widżecie zmienia
  agentApprove: true,
  appNotifications: false,   // powiadomienia innych aplikacji (WhatsApp, Discord…) na wyspie
  appNotificationsHide: false, // … i bez okienka Windows w rogu ekranu
  appNotificationsIgnore: [],
  claudeUsage: false,        // limity Claude na karcie Agenci (wymaga zgody: używa logowania Claude Code)        // prośby agentów o zgodę na wyspie (hook PermissionRequest)
  pillLyrics: false,         // bieżąca linijka tekstu w zamkniętej wyspie (gdy lyrics włączone)
  tabHotkeys: true,          // Ctrl+Shift+1…6 otwiera kartę
  pillTitle: 'change',       // tytuł w zamkniętej wyspie: change (10 s po zmianie utworu) | always | never
  hideFromCaptures: false,
  glassInShots: false,      // szkło: wyspa widoczna na zrzutach ekranu (szkło wtedy przydymione, bez obrazu pulpitu)
  hideInFullscreen: true,
  // karty
  noticeSeconds: 5, noticeClockTime: false,
  tabNotices: true, tabAgents: true, tabShelf: true, tabClips: true, tabWidgets: true,
  tabControls: true, tabLauncher: true, tabCall: true,
  capturesToShelf: true, phoneShare: true, phoneReceive: false, localSend: false, localSendTrusted: [],
  clipboardEnabled: true, clipboardLayout: 'cards', clipboardSize: 30, clipboardKeepHours: 0,
  recordMic: false, recordPcSound: true,
  launchApps: ['', '', '', '', '', ''],
  // widżety
  weatherCity: '', weatherLat: null, weatherLon: null, weatherName: '', fahrenheit: false, weatherLook: 'minimal',
  timeFormat: 'system',      // system | 12 | 24
  focusMinutes: 25, breakMinutes: 5,
  reminderSound: 'repeat',   // repeat | once | off
  netUnit: 'MBs',            // MBs | Mbps
  calendarIcs: '', meetingNotice: true,
  // web
  tabWeb: true,
  webNotifications: true, // powiadomienia stron z karty Web (np. Messenger) na wyspie
  webPins: [
    { name: 'YouTube Music', url: 'https://music.youtube.com/' },
    { name: 'YouTube', url: 'https://www.youtube.com/' },
    { name: 'Spotify', url: 'https://open.spotify.com/' },
  ],
  // gry
  gamerOverlay: false,
  // streaming (OBS + czat)
  obsEnabled: false, obsAuto: true, obsPort: 4455, obsPassword: '',
  chatTwitch: '', chatBackground: '#0B0B0C', chatOpacity: 92, chatTextColor: '#F5F5F7', chatTextSize: 14, chatBounds: null,
  // animowana tapeta
  liveWallpaper: false, liveWallpaperFile: '', wpHue: 0, wpSaturation: 100, wpBrightness: 0, wpContrast: 100,
  // PC Deck
  tabDeck: true,
  tabAirdrop: true, // macOS: karta AirDrop
  // aktualizacje
  updateNotify: true,
  // rozmowy
  callTimer: true,
  // agenci i skrypty
  openbotAgents: false,      // agenci OpenBota na karcie Agenci (czyta lokalną bazę OpenBota, tylko odczyt)
  agentsEnabled: true, agentsNotifyDone: true, notifyEndpoint: true, notifyPort: 47900,
  // skróty (puste = wyłączony). Bez liter z AltGr (ą ć ę ł ń ó ś ź ż), żeby nie psuć pisania.
  hotkeys: {
    open: 'Control+Alt+I',
    search: 'Control+Alt+G',
    stage: 'Control+Alt+V',
    claude: 'Control+Alt+J',
    hide: 'Control+Alt+H',
    playPause: 'Control+Alt+P',
    next: '',
    prev: '',
    focus: 'Control+Alt+T',
    micMute: 'Control+Alt+M',
    colorPick: 'Control+Alt+K',
    screenshot: 'Control+Alt+F',
    snip: '',
    record: 'Control+Alt+R',
    chat: '',
    obsRecord: '',
    obsStream: '',
  },
};

const FRESH_OFF = ['tabWeb', 'tabAgents', 'tabControls', 'tabLauncher', 'tabDeck', 'tabCall', 'tabAirdrop'];
const DATA_DEFAULTS = { files: [], reminders: [], notes: '', todos: [], notices: [] };

const dir = () => app.getPath('userData');
const file = n => path.join(dir(), n);

function readJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { return fallback; }
}
function writeJsonSoon(name, getter, timers) {
  clearTimeout(timers[name]);
  timers[name] = setTimeout(() => {
    try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(file(name), JSON.stringify(getter(), null, 1), { mode: 0o600 }); if (process.platform === 'darwin') fs.chmodSync(file(name), 0o600); } catch {}
  }, 300);
}

// Ustawienia zapisywane zaszyfrowane (DPAPI / pęk kluczy), nigdy otwartym tekstem w ustawienia.json.
const SECRETS = ['obsPassword'];
// macOS: bez pęku kluczy. Wersje na Maca nie mają podpisu Developer ID, więc po każdej aktualizacji macOS pytał o hasło
// do „Aura Safe Storage”, a do odpowiedzi Aura stała w miejscu (wyspa się nie pokazywała). Na Macu dane trzymamy w plikach
// dostępnych tylko dla właściciela konta (uprawnienia 600).
const canCrypt = () => { if (process.platform === 'darwin') return false; try { return safeStorage.isEncryptionAvailable(); } catch { return false; } };

class Store {
  constructor() {
    this.timers = {};
    // pierwsza instalacja: jeszcze nie ma żadnych plików Aury (wtedy pokazujemy wprowadzenie)
    this.fresh = !fs.existsSync(file('ustawienia.json')) && !fs.existsSync(file('dane2.json')) && !fs.existsSync(file('dane.json'));
    const s = readJson('ustawienia.json', {});
    this.settings = { ...DEFAULTS, ...s, hotkeys: { ...DEFAULTS.hotkeys, ...(s.hotkeys || {}) } };
    // pierwsza instalacja: na start pięć kart (muzyka, powiadomienia, półka, schowek, widżety), resztę każdy włącza sam.
    // Zapisane jawnie, więc dotychczasowym użytkownikom nic nie znika.
    if (this.fresh && !process.env.WYSPA_SHOT) { for (const k of FRESH_OFF) this.settings[k] = false; this.saveSettings(); }
    this.sealed = this.settings.secrets || null; delete this.settings.secrets;
    // migracja z wersji 1 (dane.json)
    this.old = readJson('dane.json', null);
    this.data = { ...DATA_DEFAULTS, ...readJson('dane2.json', {}) };
    if (this.old && !fs.existsSync(file('dane2.json'))) {
      this.data.files = this.old.files || [];
      if (typeof this.old.autostart === 'boolean') this.settings.autostart = this.old.autostart;
    }
    this.clips = [];
  }
  // safeStorage działa dopiero po app 'ready' — wcześniej odszyfrowanie się nie udaje (i historia schowka przepadała).
  unlock() {
    this.clips = this.loadClips(this.old);
    if (this.sealed && canCrypt()) {
      for (const k of SECRETS) {
        if (!this.sealed[k]) continue;
        try { this.settings[k] = safeStorage.decryptString(Buffer.from(this.sealed[k], 'base64')); } catch {}
      }
      this.sealed = null;
    }
    if (SECRETS.some(k => this.settings[k])) this.saveSettings(); // stare hasło z otwartego tekstu → zaszyfrowane
  }
  // klucz odświeżania Spotify: osobny zaszyfrowany plik, nigdy nie trafia do ustawień wysyłanych oknom
  spotifyKey() {
    if (this.spKey === undefined) { try { const b = fs.readFileSync(file('spotify.bin')); this.spKey = canCrypt() ? safeStorage.decryptString(b) : b.toString('utf8'); } catch { this.spKey = ''; } }
    return this.spKey;
  }
  saveSpotifyKey(v) {
    if (v === this.spotifyKey()) return; this.spKey = v || '';
    try { if (!v) fs.rmSync(file('spotify.bin'), { force: true }); else fs.writeFileSync(file('spotify.bin'), canCrypt() ? safeStorage.encryptString(v) : Buffer.from(v), { mode: 0o600 }); } catch {}
  }
  loadClips(old) {
    try {
      const buf = fs.readFileSync(file('schowek.bin'));
      const json = canCrypt() ? safeStorage.decryptString(buf) : buf.toString('utf8');
      return JSON.parse(json);
    } catch {}
    return (old && Array.isArray(old.clips)) ? old.clips.filter(c => c.type === 'text') : [];
  }
  settingsOnDisk() {
    const out = { ...this.settings };
    const secrets = {};
    for (const k of SECRETS) {
      const v = out[k]; delete out[k];
      if (!v) continue;
      if (canCrypt()) { try { secrets[k] = safeStorage.encryptString(String(v)).toString('base64'); } catch {} }
      else out[k] = v; // brak szyfrowania w systemie (rzadkie) — zostaje jak dawniej
    }
    // zapis przed odblokowaniem nie gubi haseł
    if (this.sealed) for (const [k, v] of Object.entries(this.sealed)) if (!(k in secrets) && !(k in out)) secrets[k] = v;
    if (Object.keys(secrets).length) out.secrets = secrets;
    return out;
  }
  saveSettings() { writeJsonSoon('ustawienia.json', () => this.settingsOnDisk(), this.timers); }
  saveData() { writeJsonSoon('dane2.json', () => this.data, this.timers); }
  saveClips() {
    clearTimeout(this.timers.clips);
    this.timers.clips = setTimeout(() => {
      const keep = this.clips.filter(c => c.type === 'text');
      const json = JSON.stringify(keep);
      try {
        const out = canCrypt() ? safeStorage.encryptString(json) : Buffer.from(json);
        fs.writeFileSync(file('schowek.bin'), out, { mode: 0o600 });
        if (process.platform === 'darwin') fs.chmodSync(file('schowek.bin'), 0o600);
      } catch {}
    }, 400);
  }
  set(patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in DEFAULTS)) continue;
      this.settings[k] = k === 'hotkeys' ? { ...this.settings.hotkeys, ...v } : v;
    }
    this.saveSettings();
  }
}

module.exports = { Store, DEFAULTS };
