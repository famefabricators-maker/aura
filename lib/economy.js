// Tryb oszczędny szkła: kiedy przestać pobierać obraz ekranu (najdroższa część Aury) i pokazać szkło przydymione.
// Tylko decyzja — bez Electrona, żeby dało się ją sprawdzić zwykłym testem w Node (test/economy.test.js).
//   tryb 'on' = zawsze, 'off' = nigdy, 'auto' = na baterii, gdy działa gra albo gdy karta graficzna jest zajęta.
const HI = 85, LO = 60;            // % obciążenia karty (3D): wejście i wyjście
const IN = 2, OUT = 4;             // ile odczytów z rzędu (co ok. 5 s): wchodzimy po 10 s, wychodzimy po 20 s
const OUT_LONG = 36, AGAIN = 180e3; // wraca przed upływem 3 min = karta jest zajęta z przerwami: wychodzimy dopiero po 3 min spokoju
class Economy {
  constructor(changed, now = Date.now) {
    this.changed = changed; this.now = now; this.mode = 'auto'; this.battery = false; this.viewing = false;
    this.on = false; this.why = ''; this.clear();
  }
  clear() { this.game = ''; this.busy = false; this.hi = this.lo = 0; this.need = OUT; this.left = -Infinity; }
  get state() { return { on: this.on, why: this.why, game: this.why === 'game' ? this.game : '' }; }
  // viewing: telefon ogląda monitor — wyspa i pasek muszą być widoczne dla nagrywania, więc szkło nie może czytać ekranu
  set({ mode = this.mode, battery = this.battery, viewing = this.viewing }) { this.mode = mode; this.battery = !!battery; this.viewing = !!viewing; this.decide(); }
  reset() { this.clear(); this.decide(); }
  load({ gpu = -1, game = '' }) {
    this.game = game || '';
    this.hi = gpu >= HI ? this.hi + 1 : 0;
    this.lo = gpu < LO ? this.lo + 1 : 0;
    if (!this.busy && this.hi >= IN) { this.busy = true; this.need = this.now() - this.left < AGAIN ? OUT_LONG : OUT; }
    else if (this.busy && this.lo >= this.need) { this.busy = false; this.left = this.now(); }
    this.decide();
  }
  decide() {
    const why = this.viewing ? 'phone' : this.mode === 'on' ? 'always' : this.mode === 'off' ? '' : this.battery ? 'battery' : this.game ? 'game' : this.busy ? 'gpu' : '';
    if (why === this.why) return;
    this.why = why; this.on = !!why; this.changed(this.state);
  }
}
module.exports = { Economy };
