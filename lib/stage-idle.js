// Tryb telewizora przy bezczynności: kiedy sam się otwiera i kiedy znika. Sama decyzja, bez Electrona (test/stage-idle.test.js).
// Otwiera się tylko, gdy gra muzyka: przeglądarki i odtwarzacze filmów są pominięte, bo tam zasłoniłby oglądany film.
const VIDEO = /chrome|msedge|edge|firefox|308046B0AF4A39CB|opera|brave|vivaldi|arc\b|safari|vlc|mpc-|mpv|potplayer|kodi|plex|netflix|primevideo|disney|zunevideo|movies|mediaplayer|quicktime/i;
const QUIET = 120e3; // muzyka stanęła: po tylu ms tryb znika, żeby monitor mógł zgasnąć
class StageIdle {
  constructor(now = Date.now) { this.now = now; this.auto = false; }
  // s: minutes (0 = wyłączone), idle (s bez myszy i klawiatury), playing, app, blocked (gra, film, kamera…), on (tryb otwarty), cursor 'x,y'
  // zwraca 'open' | 'close' | null
  tick(s) {
    if (!s.on) {
      this.auto = false;
      if (!(s.minutes > 0) || s.idle < s.minutes * 60 || !s.playing || s.blocked || VIDEO.test(s.app || '')) return null;
      this.auto = true; this.at = this.quiet = this.now(); this.cursor = s.cursor; this.closing = false;
      return 'open';
    }
    if (!this.auto || this.closing) return null; // otwarty ręcznie: zamyka się tylko ręcznie
    const t = this.now(), up = t - this.at; if (s.playing) this.quiet = t;
    // ruch kursora od razu; klawisz albo klik: licznik bezczynności zaczął się od nowa już po otwarciu
    if (s.cursor !== this.cursor || (up > 3000 && s.idle * 1000 < up - 2000) || t - this.quiet > QUIET) { this.closing = true; return 'close'; }
    return null;
  }
}
module.exports = { StageIdle };
