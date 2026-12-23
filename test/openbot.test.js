// node --test test/openbot.test.js
const { test } = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), { DatabaseSync } = require('node:sqlite');
const { OpenBot, clean, AGENT } = require('../lib/openbot'), { isClaude } = require('../lib/claude-chat-url');
const setup = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-ob-')), f = path.join(dir, 'openbot.db'), db = new DatabaseSync(f);
  db.exec(`pragma journal_mode=wal; create table projection_threads(thread_id,agent_id,title,active_turn_id); create table projection_agents(agent_id,agent_json);
    create table projection_turns(turn_id,status); create table projection_thread_messages(turn_id,author,item_type,ordinal,message_json); create table projection_thread_activities(thread_id,turn_id,activity_type,last_event_sequence);
    insert into projection_threads values('w1','a1','Wątek',null); insert into projection_agents values('a1','{"name":"Ogłoszenia"}')`);
  const o = new OpenBot(f), ev = []; o.on('agent', e => ev.push(e)); o.on_ = true; t.after(() => { o.stop(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  let n = 0; const msg = (turn, a, k, j) => db.prepare('insert into projection_thread_messages values(?,?,?,?,?)').run(turn, a, k, ++n, JSON.stringify(j)), act = (turn, k) => db.prepare('insert into projection_thread_activities values(?,?,?,?)').run('w1', turn, k, ++n);
  return { db, o, ev, msg, act, scan: () => { ev.length = 0; o.scan(); return ev.map(e => [e.state, e.project, e.title, e.step?.summary, e.message]); } };
};
test('praca, krok, pytanie, odpowiedź, koniec', t => {
  const { db, o, ev, msg, act, scan } = setup(t); assert.deepEqual(scan(), []);
  db.exec("insert into projection_turns values('t1','running'); update projection_threads set active_turn_id='t1'"); msg('t1', 'user', null, { text: 'Zrób **źdźbło**\nteraz' });
  assert.deepEqual(scan(), [['working', 'Ogłoszenia', 'Zrób źdźbło teraz', undefined, '']]); assert.deepEqual(scan(), []);
  msg('t1', 'assistant', 'commentary', { id: 't1:assistant', text: 'Sprawdzam portal' }); msg('t1', 'assistant', 'commentary', { id: 't1:thought:1', text: 'thinking' }); assert.deepEqual(scan(), [['working', 'Ogłoszenia', undefined, 'Sprawdzam portal', undefined]]);
  msg('t1', 'assistant', 'question_prompt', { questionPrompt: { questions: [{ question: 'Usunąć?' }] } }); act('t1', 'prompt.requested'); assert.deepEqual(scan(), [['needs', 'Ogłoszenia', 'Zrób źdźbło teraz', undefined, 'Usunąć?']]);
  act('t1', 'prompt.resolved'); assert.equal(scan()[0][0], 'working');
  msg('t1', 'assistant', 'final_answer', { text: '\n**Gotowe**' }); db.exec("update projection_turns set status='completed'; update projection_threads set active_turn_id=null"); assert.deepEqual(scan(), [['done', 'Ogłoszenia', undefined, undefined, 'Gotowe']]); assert.deepEqual(scan(), []);
  ev.length = 0; o.done.set('openbot:w1', 1); o.scan(); assert.deepEqual(ev, [{ session: 'openbot:w1', state: 'end' }]);
});
test('przerwane, nieudane, zadanie z harmonogramu, wyłączenie', t => {
  const { db, ev, o, msg, scan } = setup(t); const run = id => db.exec(`insert into projection_turns values('${id}','running'); update projection_threads set active_turn_id='${id}'`);
  run('t1'); msg('t1', 'user', 'routine', { text: 'długa instrukcja', routine: { name: 'Raport' } }); assert.equal(scan()[0][2], 'Raport');
  db.exec("update projection_turns set status='interrupted'"); run('t2'); assert.deepEqual(scan().map(x => x[0]), ['end', 'working']);
  db.exec("update projection_turns set status='failed' where turn_id='t2'; update projection_threads set active_turn_id=null"); scan(); assert.deepEqual(ev.map(e => [e.state, e.failed]), [['done', true]]);
  run('t3'); scan(); ev.length = 0; o.stop(); assert.deepEqual(ev, [{ session: 'openbot:w1', state: 'end' }]);
});
test('brak bazy i nieznany układ nie psują Aury', t => {
  const { db, o, scan } = setup(t); db.exec('drop table projection_threads'); assert.deepEqual(scan(), []); assert.match(o.error, /projection_threads/);
  const x = new OpenBot(path.join(os.tmpdir(), 'nie-ma-takiej.db')); x.scan(); assert.ok(x.error); assert.ok(!fs.existsSync(x.file));
});
test('drobne', () => { assert.equal(clean('<a b="1">x</a> Hej <br> ty'), 'Hej ty'); assert.ok(AGENT.test('agent-2e400514-3b8b-4e47-abed-e5180b43e2bb')); assert.ok(!AGENT.test('agent-moj')); assert.ok(isClaude('https://claude.ai/new')); assert.ok(!isClaude('https://claude.ai.zly.pl/') && !isClaude('http://claude.ai/')); });
