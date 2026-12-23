// Agenci OpenBota na wyspie, niezależnie od modelu (Claude, Gemini, Codex…). OpenBot nie ma oficjalnego podglądu dla
// innych programów, więc Aura czyta jego lokalną bazę: które polecenie trwa, ostatni krok, czy agent o coś pyta i koniec.
// Tylko odczyt, baza otwierana na ułamek sekundy i tylko po zmianie; nic nie jest wysyłane. Gdy nowa wersja OpenBota
// zmieni układ bazy, zapytanie się nie uda i wyspa po prostu nie pokaże jego agentów.
const fs = require('fs'), os = require('os'), path = require('path');
const { EventEmitter } = require('events');
const AGENT = /^agent-[0-9a-f-]{36}$/i;
const DB = path.join(process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : process.env.APPDATA || os.homedir(), 'OpenBot', 'openbot.db');
// „myśli” modelu (id …:thought) nie są pokazywane; jedna krótka linia bez znaczników i formatowania
const clean = (t, n = 90) => String(t || '').replace(/<([a-z][\w-]*)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]{1,80}>/g, ' ').replace(/[*`#]+/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const json = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };
const sign = f => { try { const s = fs.statSync(f); return s.size + ':' + s.mtimeMs; } catch { return '-'; } };
function readState(file, known = []) {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite'), db = new DatabaseSync(file, { readOnly: true, timeout: 250 });
  try {
    const active = db.prepare(`select h.active_turn_id turn, h.thread_id thread, h.title title, a.agent_json agent from projection_threads h
      left join projection_agents a on a.agent_id = h.agent_id where h.active_turn_id is not null limit 12`).all().map(r => {
      const msg = db.prepare("select author, item_type kind, message_json m from projection_thread_messages where turn_id = ? and author in ('user','assistant') order by ordinal desc limit 60").all(r.turn);
      const ask = db.prepare("select activity_type t from projection_thread_activities where thread_id = ? and turn_id = ? and activity_type in ('prompt.requested','prompt.resolved') order by last_event_sequence desc limit 1").get(r.thread, r.turn);
      const user = msg.filter(m => m.author === 'user').pop(), step = msg.find(m => m.author === 'assistant' && /^(commentary|agentMessage)$/.test(m.kind || '') && !/:thought\b/.test(json(m.m).id || '')), q = msg.find(m => m.kind === 'question_prompt');
      const u = user ? json(user.m) : {}, needs = !!ask && ask.t === 'prompt.requested', questions = q && json(q.m).questionPrompt?.questions;
      return { turn: r.turn, id: 'openbot:' + r.thread, name: clean(json(r.agent).name || r.title, 60), title: clean(u.routine?.name || u.text), step: step ? clean(json(step.m).text, 140) : '', needs, question: needs ? clean(questions?.[0]?.question, 140) : '' };
    });
    const ended = known.filter(t => !active.some(a => a.turn === t)).map(turn => ({ turn, status: db.prepare('select status s from projection_turns where turn_id = ?').get(turn)?.s || '',
      answer: clean(json(db.prepare("select message_json m from projection_thread_messages where turn_id = ? and item_type = 'final_answer' order by ordinal desc limit 1").get(turn)?.m).text, 140) }));
    return { active, ended };
  } finally { db.close(); }
}
const KEEP = 30 * 60e3; // skończony agent zostaje na liście pół godziny
class OpenBot extends EventEmitter {
  constructor(file = DB) { super(); this.file = file; this.turns = new Map(); this.done = new Map(); this.on_ = false; this.last = ''; }
  start() { if (this.on_) return; this.on_ = true; this.last = ''; this.scan(); this.timer = setInterval(() => this.scan(), 2000); }
  stop() { this.on_ = false; clearInterval(this.timer); for (const id of new Set([...[...this.turns.values()].map(t => t.id), ...this.done.keys()])) this.emit('agent', { session: id, state: 'end' }); this.turns.clear(); this.done.clear(); }
  scan() {
    for (const [id, at] of this.done) if (Date.now() - at > KEEP) { this.done.delete(id); this.emit('agent', { session: id, state: 'end' }); }
    const s = sign(this.file) + '|' + sign(this.file + '-wal'); if (s === this.last) return; // bez zmian: nawet nie otwiera bazy
    let r; try { r = readState(this.file, [...this.turns.keys()]); this.error = ''; } catch (e) { this.error = e.message; return; } // zajęta — spróbuje za 2 s
    this.last = s;
    for (const e of r.ended) { // przerwane przez użytkownika znika od razu, reszta zostaje jako skończona
      const p = this.turns.get(e.turn); this.turns.delete(e.turn);
      if (e.status === 'interrupted') this.emit('agent', { session: p.id, state: 'end' });
      else { this.done.set(p.id, Date.now()); this.emit('agent', { session: p.id, harness: 'OpenBot', project: p.name, state: 'done', message: e.answer, failed: e.status === 'failed' }); }
    }
    for (const a of r.active) {
      const p = this.turns.get(a.turn), state = a.needs ? 'needs' : 'working', base = { session: a.id, harness: 'OpenBot', project: a.name };
      this.done.delete(a.id);
      if (!p || p.state !== state || p.title !== a.title || p.question !== a.question) this.emit('agent', { ...base, state, title: a.title, message: a.question });
      if (a.step && a.step !== p?.step) this.emit('agent', { ...base, state, step: { tool: '', summary: a.step } });
      this.turns.set(a.turn, { id: a.id, state, title: a.title, question: a.question, step: a.step, name: a.name });
    }
  }
}
module.exports = { OpenBot, readState, clean, AGENT };
