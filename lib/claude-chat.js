// Czat z Claude przy wyspie: zwykła strona claude.ai w małym oknie, na logowaniu użytkownika (jak w przeglądarce).
// Aura niczego stamtąd nie czyta i sama nie wysyła: wpisuje tylko w pole wiadomość z wyspy, a Enter i wybór modelu
// należą do użytkownika. (Rozmowy przez abonament z własnego okna programu zabraniają zasady Anthropic.)
const path = require('path');
const { BrowserWindow, WebContentsView, shell, screen } = require('electron');
const HOME = 'https://claude.ai/new', BAR = 40, PAD = 8;
const { isClaude } = require('./claude-chat-url');
class ClaudeChat {
  // o: root, icon, anchor() → { bounds wyspy, bottom }, bounds() / saveBounds(b), quitting()
  constructor(o) { this.o = o; this.win = null; this.view = null; this.last = HOME; this.pending = ''; }
  get open() { return !!this.win && !this.win.isDestroyed(); }
  get visible() { return this.open && this.win.isVisible(); }
  toggle() { if (this.visible && this.win.isFocused()) this.hide(); else this.show(); }
  hide() { if (!this.open) return; this.win.hide(); clearTimeout(this.idle); this.idle = setTimeout(() => { if (this.open && !this.win.isVisible()) this.win.destroy(); }, 10 * 60e3); } // schowane 10 min: oddaje pamięć
  layout() { if (!this.open) return; const [w, h] = this.win.getContentSize(); this.view.setBounds({ x: PAD, y: BAR, width: Math.max(0, w - PAD * 2), height: Math.max(0, h - BAR - PAD) }); }
  place() {
    const a = this.o.anchor(), d = screen.getPrimaryDisplay().workArea, s = this.o.bounds();
    if (s && screen.getAllDisplays().some(x => { const r = x.workArea; return s.x + 60 < r.x + r.width && s.x + s.width - 60 > r.x && s.y >= r.y - 10 && s.y + 40 < r.y + r.height; })) return s;
    const width = 460, height = Math.min(680, d.height - 90);
    return { width, height, x: Math.round(Math.min(Math.max(d.x + 8, a.b.x + a.b.width / 2 - width / 2), d.x + d.width - width - 8)), y: a.bottom ? d.y + d.height - height - 70 : d.y + 70 };
  }
  create() {
    const win = this.win = new BrowserWindow({ ...this.place(), frame: false, show: false, minWidth: 360, minHeight: 360, backgroundColor: '#141413', roundedCorners: true, title: 'Claude', icon: this.o.icon,
      webPreferences: { preload: path.join(this.o.root, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
    win.setMenu(null); win.loadFile(path.join(this.o.root, 'claude', 'index.html'));
    // to samo miejsce na logowania co karta Web: kto jest tam zalogowany do Claude, nie loguje się drugi raz
    this.view = new WebContentsView({ webPreferences: { partition: 'persist:wyspa-web', contextIsolation: true, sandbox: true } });
    this.view.setBorderRadius(12); this.view.setBackgroundColor('#141413'); win.contentView.addChildView(this.view);
    const wc = this.view.webContents;
    // odnośniki z odpowiedzi otwierają się w przeglądarce; okienka logowania zostają tutaj
    wc.setWindowOpenHandler(({ url }) => { if (isClaude(url) || /^https:\/\/(accounts\.google|appleid\.apple)\.com\//.test(url)) wc.loadURL(url); else if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    wc.on('will-navigate', (e, u) => { if (!/^https:/i.test(u)) e.preventDefault(); });
    const nav = () => { if (isClaude(wc.getURL()) && !/\/(login|logout)/.test(wc.getURL())) this.last = wc.getURL(); };
    wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav); wc.on('did-finish-load', () => this.fill());
    const esc = (e, i) => { if (i.type === 'keyDown' && i.key === 'Escape') { e.preventDefault(); this.hide(); } };
    wc.on('before-input-event', esc); win.webContents.on('before-input-event', esc);
    let t = null; const save = () => { clearTimeout(t); t = setTimeout(() => { if (this.open && this.win === win) this.o.saveBounds(win.getBounds()); }, 400); };
    win.on('resize', () => { this.layout(); save(); }); win.on('move', save);
    win.on('close', e => { if (!this.o.quitting()) { e.preventDefault(); this.hide(); } });
    win.on('closed', () => { clearTimeout(t); if (this.win === win) { try { wc.close(); } catch {} this.win = this.view = null; } });
    this.layout(); wc.loadURL(this.last).catch(() => {});
  }
  show(text) {
    clearTimeout(this.idle); text = String(text || '').trim().slice(0, 8000);
    if (text) { this.pending = text; this.until = Date.now() + 5 * 60e3; this.last = HOME; } // wiadomość z wyspy zaczyna nową rozmowę
    if (!this.open) this.create(); else if (text) this.view.webContents.loadURL(HOME).catch(() => {});
    if (this.win.isMinimized()) this.win.restore();
    this.win.show(); this.win.focus(); this.view.webContents.focus();
  }
  fresh() { this.pending = ''; this.last = HOME; if (this.open) { this.view.webContents.loadURL(HOME).catch(() => {}); this.view.webContents.focus(); } }
  // pole wiadomości pojawia się dopiero po wczytaniu strony (albo po zalogowaniu)
  async fill() {
    if (!this.pending || this.filling) return; this.filling = true;
    try {
      for (let i = 0; i < 60 && this.pending && this.open; i++) {
        if (Date.now() > this.until) { this.pending = ''; break; }
        const wc = this.view.webContents;
        if (isClaude(wc.getURL()) && await wc.executeJavaScript("(()=>{const e=document.querySelector('div[contenteditable=\"true\"], main textarea');if(!e||location.pathname.startsWith('/login'))return false;e.focus();return document.activeElement===e||e.contains(document.activeElement)})()", true).catch(() => false)) {
          const t = this.pending; this.pending = ''; await wc.insertText(t); break;
        }
        await new Promise(r => setTimeout(r, 250));
      }
    } finally { this.filling = false; }
  }
}
module.exports = { ClaudeChat };
