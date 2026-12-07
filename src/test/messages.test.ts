import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { before, test } from 'node:test';
import { init } from '../cli/init.js';
import { newRecord } from '../ops/new.js';
import { note, notesOf } from '../ops/note.js';
import { sessionBind } from '../ops/session.js';
import { findStore, type Store } from '../store/config.js';
import { readEvents, rebuildEvents } from '../store/events.js';
import { brief } from '../ops/hydrate.js';
import { findSession, loadStore, resolve } from '../store/records.js';
import { receiptLines } from '../model/receipt.js';
import { validate } from '../model/validate.js';
import { change, decisionRec } from './shape.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pjman-messages-'));
const dir = path.join(tmp, 'web');
let store: Store;

const session = (id: string) => findSession(loadStore(store), id)!;
before(() => {
  delete process.env.PJMAN_SESSION;
  delete process.env.PJMAN_WRITER;
  process.env.PJMAN_HOME = path.join(tmp, 'home');
  fs.mkdirSync(process.env.PJMAN_HOME, { recursive: true });
  fs.writeFileSync(path.join(process.env.PJMAN_HOME, 'config.yaml'), 'actor: person:tester\nstores: []\n');
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  init({ cwd: dir, name: 'web' });
  store = findStore(dir)!;
  change(store, 'auth', { title: 'Auth', summary: 's', project: 'project:web' });
  change(store, 'billing', { title: 'Billing', summary: 's', project: 'project:web' });
  decisionRec(store, 'auth/tokens', { title: 'Tokens', decision: 'd', why: 'w' });
  decisionRec(store, 'billing/cards', { title: 'Cards', decision: 'd', why: 'w' });
  for (const id of ['me', 'idle', 'peer']) newRecord(store, 'session', id, { agent: 'agent:claude-code' });
  sessionBind(store, 'me', 'change:auth', 'prompt');
  brief(store, 'me');
});

test('a note is one line under Notes on its change or session, an event of its own, and validates', () => {
  const r = note(store, 'change:auth', 'try the refresh token first', { writer: 'person:tester' });
  assert.equal(r.key, 'change:web/auth');
  const rec = resolve(loadStore(store), 'change:auth');
  assert.ok(rec.status === 'ok');
  const notes = notesOf(rec.rec.sections.get('Notes'));
  assert.equal(notes.length, 1);
  assert.equal(notes[0].writer, 'person:tester');
  assert.equal(notes[0].text, 'try the refresh token first');
  const e = readEvents(store).at(-1)!;
  assert.equal(e.op, 'log');
  assert.deepEqual(e.fields, ['notes']);
  assert.deepEqual(receiptLines([e], loadStore(store)), ['noted change:web/auth — Auth']);
  assert.throws(() => note(store, 'decision:auth/tokens', 'x'), /addressed to a change or a session/);
  assert.deepEqual(
    validate(loadStore(store)).filter((p) => p.level === 'error'),
    [],
  );
});

test('the brief gives a note in full, never as a count, and not the session its own', () => {
  const b = brief(store, 'me');
  assert.equal(b.mode, 'delta');
  assert.deepEqual(b.lines, []);
  assert.equal(b.notes?.length, 1);
  assert.match(
    b.notes[0],
    /^person:tester on change:web\/auth, \d{4}-\d\d-\d\d \d\d:\d\d: try the refresh token first$/,
  );
  assert.match(b.text, /\nNotes:\n- person:tester on change:web\/auth/);
  note(store, 'change:auth', 'my own aside', { session: 'session:me' });
  note(store, 'session:me', 'look at billing after', { writer: 'person:tester' });
  const next = brief(store, 'me');
  assert.deepEqual(
    next.notes?.map((n) => n.replace(/, .*: /, ': ')),
    ['person:tester to this session: look at billing after'],
  );
});

test('an unbound session is still given a note addressed to it, and its watermark stands on no change', () => {
  note(store, 'session:idle', 'pick up change:billing when free', { writer: 'person:tester' });
  const b = brief(store, 'idle');
  assert.equal(b.mode, 'delta');
  assert.equal(b.change, undefined);
  assert.match(b.text, /^pjman brief: notes for this session:\n- person:tester to this session/);
  const mark = session('idle').data.briefed as { change?: string; seq: number };
  assert.equal(mark.change, undefined);
  assert.equal(brief(store, 'idle').mode, 'none');
  assert.deepEqual(
    validate(loadStore(store)).filter((p) => p.level === 'error'),
    [],
  );
  // binding later gives the change in full
  sessionBind(store, 'idle', 'change:billing', 'prompt');
  assert.equal(brief(store, 'idle').mode, 'full');
});

test('the events rebuilt from history keep a note a note', () => {
  const before = readEvents(store).filter((e) => e.fields?.includes('notes')).length;
  rebuildEvents(store);
  const after = readEvents(store).filter((e) => e.op === 'log' && e.fields?.includes('notes')).length;
  assert.equal(after, before);
});
