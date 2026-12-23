// Tryb telewizora: kolory albumu rozlewają się z wyspy na cały ekran, w środku okładka, tytuł i tekst utworu.
// Okno powstaje przy włączeniu i znika po zamknięciu — poza tym trybem nic nie kosztuje.
const path = require('path');
const { BrowserWindow, powerSaveBlocker } = require('electron');
const IS_MAC = process.platform === 'darwin';

class Stage {
  // o: preload, origin() → prostokąt wyspy w układzie ekranu, display() → monitor wyspy, state() → bieżący utwór, changed() → odśwież widoczność wyspy
  constructor(o) { this.o = o; this.win = null; this.covered = false; this.blocker = null; this.grace = 0; }
  get on() { return !!this.win && !this.win.isDestroyed(); }
  get hidesIsland() { return this.on && this.covered && this.win.isFocused(); } // w pełni rozlany i na wierzchu
  // na wierzchu albo przed chwilą zeszło: pomocnik wykrywa koniec pełnego ekranu z opóźnieniem i wyspa by mignęła
  get holds() { return (this.on && this.win.isFocused()) || Date.now() < this.grace; }
  leave() { this.grace = Date.now() + 1500; clearTimeout(this.graceT); this.graceT = setTimeout(() => this.o.changed(), 1550); this.o.changed(); }
  toggle() { if (this.on) this.close(); else this.open(); }
  open(auto) { // auto = przy bezczynności: bez paneli (i tak nikt nie patrzy na playlisty)
    if (this.on) return; this.auto = !!auto;
    const b = this.o.display().bounds, r = this.o.origin();
    this.origin = { x: r.x - b.x, y: r.y - b.y, w: r.w, h: r.h };
    this.covered = false;
    const win = this.win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, show: false, title: 'Aura',
      ...(IS_MAC ? { enableLargerThanScreen: true, roundedCorners: false } : {}),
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
  send(ch, d) { if (this.on) this.win.webContents.send(ch, d); }
  setCovered(v) { this.covered = !!v; this.o.changed(); }
  close() { // odwrotna animacja, potem okno znika
    if (!this.on) return;
    if (!this.win.isVisible()) return this.destroy();
    this.setCovered(false); this.send('stage', 'close');
    clearTimeout(this.guard); this.guard = setTimeout(() => this.destroy(), 2500);
  }
  destroy() { if (this.on) this.win.destroy(); this.gone(); }
  gone() {
    this.win = null; this.covered = false; clearTimeout(this.guard);
    if (this.blocker != null) { try { powerSaveBlocker.stop(this.blocker); } catch {} this.blocker = null; }
    this.leave();
  }
}
module.exports = { Stage };
