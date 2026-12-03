import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, test } from 'node:test';
import { init } from '../cli/init.js';
import { findStore, type Store } from '../store/config.js';
import { loadStore } from '../store/records.js';
import { changeContext } from '../model/view.js';
import { formatChangeAt, formatRecordAt, nextRungLine, parseDepth } from '../model/depth.js';
import { change, decisionRec, next } from './shape.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(here, '..', '..', 'bin', 'pjman.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pjman-depth-'));
const dir = path.join(tmp, 'shop');
let store: Store;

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
  decisionRec(store, 'decision:cart/storage', { title: 'Where the cart lives', decision: 'In the browser' });
});

const pjman = (...args: string[]) =>
  execFileSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env } });

test('a change at each rung: head is where it stands, gist adds a line a section and each answer, full is the context', () => {
  const c = changeContext(store, 'change:shop/cart');
  const head = formatChangeAt(c, 'head');
  assert.match(head, /^# change:shop\/cart — /);
  assert.match(head, /next: 1\. Draw the cart/);
  assert.match(head, /waits on the person: decision:shop\/cart\/storage/);
  assert.doesNotMatch(head, /Intent:/);
  const gist = formatChangeAt(c, 'gist');
  assert.ok(gist.startsWith(head.trimEnd()));
  assert.match(gist, /Intent: /);
  assert.match(gist, /- decision:shop\/cart\/storage — .*: proposed, recommends it/);
  assert.ok(formatChangeAt(c, 'full').length > gist.length);
  // the same depth reads the same text every time
  assert.equal(formatChangeAt(changeContext(store, 'change:shop/cart'), 'gist'), gist);
});

test('any other record at head and gist; the depth flag refuses a rung it does not know', () => {
  const dec = loadStore(store).byKey.get('decision:shop/cart/storage')![0];
  assert.match(formatRecordAt(dec, 'head'), /proposed, recommends it/);
  assert.match(formatRecordAt(dec, 'gist'), /Question: Where the cart lives/);
  assert.equal(parseDepth(undefined, 'full'), 'full');
  assert.throws(() => parseDepth('deep', 'full'), /--depth takes head, gist, full/);
  assert.equal(nextRungLine('pjman show x', 'full', 10), '');
  assert.match(nextRungLine('pjman show x', 'head', 42), /more: pjman show x --depth gist \(42 chars\)/);
});

test('the commands read at a depth and name the next rung; full is the default and --json is unchanged', () => {
  const head = pjman('context', 'change:cart', '--depth', 'head');
  assert.match(head, /more: pjman context change:cart --depth gist \(\d+ chars\)/);
  assert.doesNotMatch(pjman('context', 'change:cart'), /^more:/m);
  assert.match(
    pjman('show', 'decision:cart/storage', '--depth', 'head'),
    /more: pjman show decision:cart\/storage --depth gist/,
  );
  assert.match(pjman('get', 'change:cart', '--depth', 'head'), /more: pjman get change:cart --depth gist/);
  // a product reads at a rung too; the board lists at head only; tree is a list, head by default
  assert.match(pjman('context', 'product:shop', '--depth', 'head'), /more: pjman context product:shop --depth gist/);
  assert.throws(() => pjman('context', '--depth', 'full'), /the board lists each change at its head/);
  assert.match(pjman('tree'), /more: pjman tree --depth gist/);
  assert.doesNotMatch(pjman('tree', '--depth', 'full'), /^more:/m);
  assert.throws(() => pjman('find', 'cart', '--depth', 'deep'), /--depth takes head, gist, full/);
  assert.deepEqual(
    JSON.parse(pjman('context', 'change:cart', '--depth', 'head', '--json')),
    JSON.parse(pjman('context', 'change:cart', '--json')),
  );
});

test('find: records by their words, ranked by the index, filtered before the limit; the records themselves when it is off', () => {
  change(store, 'checkout', {
    title: 'Checkout',
    summary: 'Paying for the carts a person saved',
    project: 'project:shop',
  });
  const head = pjman('find', 'saving', 'carts');
  assert.match(head, /^- change:checkout/m);
  assert.match(head, /^- change:cart/m);
  assert.match(head, /more: pjman show change:\w+ --depth gist/);
  assert.match(pjman('find', 'browser', '--kind', 'decision'), /^- decision:cart\/storage/m);
  assert.doesNotMatch(pjman('find', 'cart', '--kind', 'decision', '--limit', '1'), /change:/);
  assert.equal(JSON.parse(pjman('find', 'cart', '--limit', '1', '--json')).length, 1);
  assert.match(pjman('find', 'nothingcarriesthis'), /nothing carries nothingcarriesthis/);
  const off = execFileSync(process.execPath, [BIN, 'find', 'saving', 'carts'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PJMAN_INDEX: '0' },
  });
  assert.match(off, /^- change:checkout/m);
});
