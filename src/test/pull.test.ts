import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, test } from 'node:test';
import { init } from '../cli/init.js';
import { BRIEF, GUIDES } from '../cli/brief.js';
import { newRecord } from '../ops/new.js';
import { sessionBind } from '../ops/session.js';
import { PULL_MAX, pull } from '../ops/hydrate.js';
import { findStore, type Store } from '../store/config.js';
import { readEvents } from '../store/events.js';
import { findSession, loadStore } from '../store/records.js';
import { validate } from '../model/validate.js';
import { pendingMigration } from '../ops/migrate.js';
import { change, decisionRec, next } from './shape.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(here, '..', '..', 'bin', 'pjman.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pjman-pull-'));
const dir = path.join(tmp, 'shop');
let store: Store;
const opts = { rules: BRIEF, version: '1.0.0' };

before(() => {
  delete process.env.PJMAN_SESSION;
  delete process.env.PJMAN_WRITER;
  process.env.PJMAN_HOME = path.join(tmp, 'home');
  fs.mkdirSync(process.env.PJMAN_HOME, { recursive: true });
  fs.writeFileSync(path.join(process.env.PJMAN_HOME, 'config.yaml'), 'actor: person:tester\nstores: []\n');
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  init({ cwd: dir, name: 'shop' });
  store = findStore(dir)!;
  change(store, 'cart', { title: 'Cart', summary: 'Keep what a person picked', project: 'project:shop' });
  next(store, 'change:cart', 'Draw the cart');
  for (const id of ['me', 'peer', 'cli']) newRecord(store, 'session', id, { agent: 'agent:claude-code' });
  sessionBind(store, 'me', 'change:cart');
});

test("a run's first pull hands the rules and the session part; later pulls the part only; an unchanged pull writes nothing", () => {
  const first = pull(store, 'me', opts);
  assert.equal(first.rules, true);
  assert.ok(first.text.startsWith('# pjman'));
  assert.match(first.part, /^pjman: this run is session:me;/);
  assert.match(first.part, /Bound to change:shop\/cart/);
  assert.match(first.part, /next: 1\. Draw the cart/);
  assert.match(first.part, /Pull the rest: pjman context change:shop\/cart/);
  const second = pull(store, 'me', opts);
  assert.equal(second.rules, false);
  assert.equal(second.text, second.part);
  const before = readEvents(store).length;
  assert.equal(pull(store, 'me', opts).wrote, false);
  assert.equal(readEvents(store).length, before);
  assert.equal(pull(store, 'me', { ...opts, forceRules: true }).rules, true, '--rules hands them again');
  const bumped = pull(store, 'me', { ...opts, version: '1.0.1' });
  assert.equal(bumped.rules, true);
  assert.match(bumped.part, /The rules changed since this run pulled them \(1\.0\.0 → 1\.0\.1\)/);
});

test('news since the last pull, written by others; the reference sections live behind pjman help', () => {
  next(store, 'change:cart', 'Price the cart', { session: 'session:peer' });
  const p = pull(store, 'me', { ...opts, version: '1.0.1' });
  assert.match(p.part, /Since the last pull:\n- set change:shop\/cart/);
  assert.doesNotMatch(BRIEF, /^Tickets$/m);
  assert.match(BRIEF, /pjman help tickets/);
  assert.match(GUIDES.tickets, /pjman sync linear/);
  assert.match(GUIDES['product-tree'], /a capability is a distinct/);
});

test('the whole pull stays under the ceiling at the worst-case head and news', () => {
  const long = 'word '.repeat(400);
  change(store, 'huge', { title: 'Huge', summary: long, project: 'project:shop' });
  next(store, 'change:huge', long);
  newRecord(store, 'session', 'worst', { agent: 'agent:claude-code' });
  sessionBind(store, 'worst', 'change:huge');
  pull(store, 'worst', opts);
  // news on many records: each decision another session opens on the change is a line of its own
  for (let i = 0; i < 50; i++)
    decisionRec(store, `huge/d${i}`, { title: `Choice ${i} ${long}`, decision: long, session: 'session:peer' });
  const p = pull(store, 'worst', { ...opts, forceRules: true });
  assert.match(p.part, /… \d+ more: pjman context change:shop\/huge/);
  assert.ok(p.text.length <= PULL_MAX, `the pull is ${p.text.length} characters`);
});

test('the CLI: the session from PJMAN_SESSION; with none, the rules alone and how to name one', () => {
  const run = (env: Record<string, string>) =>
    execFileSync(process.execPath, [BIN, 'brief'], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env } });
  assert.match(run({ PJMAN_SESSION: 'session:cli' }), /pjman: this run is session:cli;[\s\S]*Not bound to a change/);
  const none = spawnSync(process.execPath, [BIN, 'brief'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PJMAN_SESSION: '' },
  });
  assert.ok(none.stdout.startsWith('# pjman'));
  assert.match(none.stderr, /no session named, so the rules alone/);
  assert.match(
    execFileSync(process.execPath, [BIN, 'help', 'product-tree'], { encoding: 'utf8' }),
    /a feature is what/,
  );
});

test('each pull that says something is kept beside the session, in its commit; the loader, validate and find skip it', () => {
  const dirOf = (id: string) => path.join(store.root, findSession(loadStore(store), id)!.path.replace(/\.md$/, ''));
  const kept = () => fs.readdirSync(dirOf('me')).toSorted();
  const before = kept().length;
  next(store, 'change:cart', 'Weigh the cart', { session: 'session:peer' });
  const p = pull(store, 'me', { ...opts, version: '1.0.1' });
  const files = kept();
  assert.equal(files.length, before + 1);
  const text = fs.readFileSync(path.join(dirOf('me'), files.at(-1)!), 'utf8');
  assert.ok(text.endsWith(p.part));
  assert.doesNotMatch(text, /^rules:/m, 'the rules are kept by version, only on the pull that handed them');
  assert.match(fs.readFileSync(path.join(dirOf('me'), files[0]), 'utf8'), /^rules: '1\.0\.0'$/m);
  pull(store, 'me', { ...opts, version: '1.0.1' });
  assert.equal(kept().length, files.length, 'an unchanged pull keeps nothing');
  const loaded = loadStore(store);
  assert.deepEqual(loaded.problems, []);
  assert.deepEqual(
    validate(loaded).filter((x) => x.level === 'error'),
    [],
  );
  assert.ok(!loaded.records.some((r) => r.path.includes(`${path.sep}0001.md`)));
  assert.doesNotMatch(execFileSync(process.execPath, [BIN, 'find', 'Weigh'], { cwd: dir, encoding: 'utf8' }), /0001/);
  assert.equal(pendingMigration(store), null, 'a new store is stamped in the format that keeps pulls');
});
