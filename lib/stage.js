// Tryb telewizora: kolory albumu rozlewają się z wyspy na cały ekran, w środku okładka, tytuł i tekst utworu.
// Okno powstaje przy włączeniu i znika po zamknięciu — poza tym trybem nic nie kosztuje.
const path = require('path');
const { BrowserWindow, WebContentsView, powerSaveBlocker, shell } = require('electron');
const { L } = require('./lang');
// Spotify: oficjalny odtwarzacz z sieci w dwóch widokach (kolejka i przeglądanie). Logowanie i dane zostają na jego stronie;
// Aura czyta tylko, czy widać przycisk „Zaloguj się”. Muzykę gra zwykły program Spotify (Spotify Connect).
const SPOTIFY = 'https://open.spotify.com/', PART = 'persist:aura-spotify';
const QUEUE_CSS = `#global-nav-bar, #Desktop_LeftSidebar_Id, [data-testid="now-playing-bar"], [data-testid="signup-bar"], [data-testid="LayoutResizer__resize-bar"], aside { display: none !important; }`;
const plainUA = ua => ua.replace(/ (?!AppleWebKit|Chrome|Safari)[\w.-]+\/[\d.]+(?= |$)/g, '');
const IS_MAC = process.platform === 'darwin';

class Stage {
  // o: preload, origin() → prostokąt wyspy w układzie ekranu, display() → monitor wyspy, state() → bieżący utwór, changed() → odśwież widoczność wyspy
  constructor(o) { this.o = o; this.win = null; this.covered = false; this.blocker = null; this.grace = 0; this.views = null; }
  get on() { return !!this.win && !this.win.isDestroyed(); }
  get hidesIsland() { return this.on && this.covered && this.win.isFocused(); } // w pełni rozlany i na wierzchu
  // na wierzchu albo przed chwilą zeszło: pomocnik wykrywa koniec pełnego ekranu z opóźnieniem i wyspa by mignęła
  get holds() { return (this.on && this.win.isFocused()) || Date.now() < this.grace; }
  leave() { this.grace = Date.now() + 1500; clearTimeout(this.graceT); this.graceT = setTimeout(() => this.o.changed(), 1550); this.o.changed(); }
  toggle() { if (this.on) this.close(); else this.open(); }
  open(auto) { // auto = przy bezczynności: bez paneli (pamięć, a i tak nikt nie patrzy na playlisty)
    if (this.on) return; this.auto = !!auto;
    const b = this.o.display().bounds, r = this.o.origin();
    this.origin = { x: r.x - b.x, y: r.y - b.y, w: r.w, h: r.h };
    this.covered = false;
    const win = this.win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, show: false, title: 'Aura',
      ...(IS_MAC ? { enableLargerThanScreen: true } : {}),
      webPreferences: { preload: this.o.preload, contextIsolation: true, nodeIntegration: false },
    });
    const top = on => { if (this.win === win && !win.isDestroyed()) win.setAlwaysOnTop(on, 'pop-up-menu'); }; // pod wyspą: woda wypływa spod niej
    top(true);
    if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.loadFile(path.join(__dirname, '..', 'stage', 'index.html'));
    // przejście do innego programu (Alt+Tab, drugi monitor): tryb przestaje być „zawsze na wierzchu”, żeby nic nie zasłaniał
    win.on('blur', () => { top(false); this.leave(); });
    win.on('focus', () => { top(true); this.o.changed(); });
    win.webContents.on('render-process-gone', () => this.destroy());
    win.on('closed', () => { if (this.win === win) this.gone(); });
    this.blocker = powerSaveBlocker.start('prevent-display-sleep');
    // awaryjnie: gdyby strona się nie wczytała, nie zostawiamy niewidzialnego okna na wierzchu
    this.guard = setTimeout(() => { if (this.win === win && !win.isVisible()) this.destroy(); }, 8000);
  }
  ready() { if (!this.on || this.win.isVisible()) return; clearTimeout(this.guard); this.win.show(); this.win.focus(); }
  info() { const s = this.o.state(); return { origin: this.origin, ...s, panels: s.panels && !this.auto }; }
  // d: { on, left, right } — miejsca paneli liczy strona trybu
  panels(d) {
    if (!this.on || !d || !d.on) return this.dropPanels();
    const z = Math.max(0.5, Math.min(1, d.right.w / 1000)); // wspólne powiększenie: Chromium pamięta je dla całej strony, nie dla widoku
    if (!this.views) {
      this.views = { right: this.view(true), left: null }; const v = this.views, wc = v.right.webContents;
      wc.on('did-stop-loading', () => this.check(v));
      wc.on('did-navigate-in-page', () => this.check(v));
      wc.on('did-fail-load', (_, code, __, url, main) => { if (main && code !== -3 && this.views === v) { v.right.setVisible(false); this.send('stage', { panel: 'right', text: L('Nie udało się wczytać Spotify. Sprawdź internet i otwórz panel jeszcze raz.', 'Could not load Spotify. Check your connection and open the panel again.') }); } });
      wc.loadURL(SPOTIFY).catch(() => {});
    }
    this.lay = d; this.zoom = z; this.place();
  }
  view(right) {
    const v = new WebContentsView({ webPreferences: { partition: PART, contextIsolation: true, sandbox: true } }), wc = v.webContents;
    v.setBorderRadius(18); v.setBackgroundColor('#121212'); v.setVisible(false); wc.setUserAgent(plainUA(wc.getUserAgent()));
    wc.setAudioMuted(true); // tu się tylko wybiera; gra program Spotify
    wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\/([\w-]+\.)*spotify\.com\//i.test(url) || (right && /accounts/i.test(wc.getURL()))) { if (/^https:/i.test(url)) wc.loadURL(url).catch(() => {}); } else if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    wc.on('will-navigate', (e, u) => { if (!/^https:/i.test(u)) e.preventDefault(); });
    wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'Escape') { e.preventDefault(); if (this.on) this.win.webContents.focus(); this.send('stage', 'panels-off'); } });
    wc.on('did-finish-load', () => { if (this.views) wc.setZoomFactor(this.zoom || 1); });
    this.win.contentView.addChildView(v); return v;
  }
  place() {
    const v = this.views; if (!v) return;
    for (const k of ['left', 'right']) if (v[k]) { const r = this.lay[k]; v[k].setBounds({ x: r.x, y: r.y, width: r.w, height: r.h }); v[k].webContents.setZoomFactor(this.zoom); }
  }
  async check(v) { // po wczytaniu: pokaż Spotify, a gdy użytkownik jest zalogowany — także kolejkę
    if (this.views !== v || v.right.webContents.isDestroyed()) return; v.right.setVisible(true);
    if (v.left || !v.right.webContents.getURL().startsWith(SPOTIFY)) return;
    for (let i = 0; i < 12 && this.views === v && !v.left; i++) { // strona dorysowuje się po wczytaniu
      const s = await v.right.webContents.executeJavaScript(`document.querySelector('[data-testid="login-button"]') ? 0 : document.querySelector('[data-testid="user-widget-link"]') ? 1 : 2`).catch(() => 2);
      if (this.views !== v || v.left || s === 0) return;
      if (s === 1) { const l = v.left = this.view(false), wc = l.webContents; wc.on('dom-ready', () => { wc.insertCSS(QUEUE_CSS).catch(() => {}); }); wc.on('did-stop-loading', () => { if (this.views === v) l.setVisible(true); }); wc.loadURL(SPOTIFY + 'queue').catch(() => {}); this.place(); return; }
      await new Promise(r => setTimeout(r, 700));
    }
  }
  dropPanels() {
    const v = this.views; this.views = null; if (!v) return;
    for (const x of [v.left, v.right]) if (x) { try { if (this.on) this.win.contentView.removeChildView(x); x.webContents.close(); } catch {} }
  }
  send(ch, d) { if (this.on) this.win.webContents.send(ch, d); }
  setCovered(v) { this.covered = !!v; this.o.changed(); }
  close() { // odwrotna animacja, potem okno znika
    if (!this.on) return; this.dropPanels();
    if (!this.win.isVisible()) return this.destroy();
    this.setCovered(false); this.send('stage', 'close');
    clearTimeout(this.guard); this.guard = setTimeout(() => this.destroy(), 2500);
  }
  destroy() { this.dropPanels(); if (this.on) this.win.destroy(); this.gone(); }
  gone() {
    this.dropPanels();
    this.win = null; this.covered = false; clearTimeout(this.guard);
    if (this.blocker != null) { try { powerSaveBlocker.stop(this.blocker); } catch {} this.blocker = null; }
    this.leave();
  }
}
module.exports = { Stage };
