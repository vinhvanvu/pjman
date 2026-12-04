import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, test } from 'node:test';
import { init } from '../cli/init.js';
import { newRecord } from '../ops/new.js';
import { findStore, type Store } from '../store/config.js';
import { set } from '../ops/set.js';
import { step } from '../ops/step.js';
import { loadStore } from '../store/records.js';
import { validate } from '../model/validate.js';
import { bridge } from '../model/bridge.js';
import { accept, change, decisionRec } from './shape.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const HOOK = path.resolve(here, '..', '..', 'adapters', 'claude-code', 'hooks', 'hook.mjs');
const BIN = path.resolve(here, '..', '..', 'bin', 'pjman.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pjman-adapter-'));
const project = path.join(tmp, 'project');
const env = {
  ...process.env,
  PJMAN_HOME: path.join(tmp, 'home'),
  CLAUDE_PLUGIN_DATA: path.join(tmp, 'data'),
  CLAUDE_PROJECT_DIR: project,
};
delete (env as Record<string, unknown>).PJMAN_SESSION;
delete (env as Record<string, unknown>).PJMAN_STORE;
delete (env as Record<string, unknown>).CLAUDE_CODE_ENTRYPOINT; // a terminal session, wherever the tests run
for (const k of Object.keys(env)) if (k.startsWith('CMUX_')) delete (env as Record<string, unknown>)[k];

function hook(event: string, input: Record<string, unknown>): string {
  return execFileSync(process.execPath, [HOOK, event], {
    input: JSON.stringify({ cwd: project, session_id: 'sess-a', ...input }),
    encoding: 'utf8',
    env,
  });
}
const context = (out: string) =>
  out
    ? (JSON.parse(out) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext
    : '';

let store: Store;

/** The session pulls its brief, as the shell prints it: the gate sees it pulled. */
const pullAs = (at: (event: string, input: Record<string, unknown>) => string, sid: string, change?: string) =>
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: { command: `pjman brief${change ? ` && pjman context ${change}` : ''}` },
    tool_response: { stdout: `# pjman\n\npjman: this run is session:${sid}; records it writes carry that session.\n` },
  });

// a gh that is signed in nowhere and knows one issue: the hook's forge, so no test reaches the network
const bin = path.join(tmp, 'bin');
fs.mkdirSync(bin, { recursive: true });
fs.writeFileSync(
  path.join(bin, 'gh'),
  '#!/bin/sh\ncase "$*" in *"issue view 12"*) echo \'{"number":12,"title":"Twelve","url":"https://github.com/acme/app/issues/12","state":"OPEN","labels":[{"name":"in progress"}],"milestone":null}\';; *) echo "gh: not logged in" >&2; exit 1;; esac\n',
  { mode: 0o755 },
);
(env as Record<string, string>).PATH = `${bin}:${process.env.PATH ?? ''}`;

before(() => {
  process.env.PJMAN_HOME = env.PJMAN_HOME;
  fs.mkdirSync(path.join(project, 'src'), { recursive: true });
  fs.mkdirSync(env.PJMAN_HOME, { recursive: true });
  // no follow window opened by a session started in the desktop app, unless a test turns it on (it would start a real dashboard)
  fs.writeFileSync(
    path.join(env.PJMAN_HOME, 'config.yaml'),
    'actor: person:tester\nfollow_window: false\nstores: []\n',
  );
  // what an earlier version kept in the plugin's data folder: one session only there, one also already carried
  fs.mkdirSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state'), { recursive: true });
  fs.writeFileSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state', 'sess-old.json'), '{"bound":"change:old"}');
  fs.writeFileSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state', 'sess-both.json'), '{"bound":"change:stale"}');
  fs.mkdirSync(path.join(env.PJMAN_HOME, 'claude-code', 'state'), { recursive: true });
  fs.writeFileSync(path.join(env.PJMAN_HOME, 'claude-code', 'state', 'sess-both.json'), '{"bound":"change:fresh"}');
  execFileSync('git', ['init', '-q'], { cwd: project });
  init({ cwd: project });
  store = findStore(project)!;
  change(store, 'eight-week-test', { title: 'The test', summary: 's', writer: 'person:tester' });
});

test('SessionStart creates the session record and hands the pull line; the board and the brief are pulled', () => {
  const ctx = context(hook('SessionStart', { source: 'startup' }));
  assert.match(ctx, /^pjman: before anything else this run, run `pjman brief` /);
  assert.match(ctx, /This run is session:sess-a/);
  assert.doesNotMatch(ctx, /# project:|# pjman\n/);
  const rec = loadStore(store).byKey.get('session:sess-a')![0];
  assert.equal(rec.data.agent, 'agent:claude-code');
  assert.equal(rec.data.on_behalf_of, undefined);
  assert.equal(rec.data.writer, 'agent:claude-code');
  // who the person is, checked once at startup: init made the actor's record, so nothing is said
  assert.ok(!/Identity \(pjman whoami/.test(ctx), 'a known person says nothing about identity');
  assert.ok(
    !/Identity \(pjman whoami/.test(context(hook('SessionStart', { source: 'resume' }))),
    'resume says nothing about identity',
  );
  assert.ok(
    !/Identity \(pjman whoami/.test(context(hook('SessionStart', { source: 'startup', agent_id: 'sub-1' }))),
    'a subagent says nothing about identity',
  );
});

test('the adapter keeps its files under ~/.pjman/claude-code, carrying what the plugin data folder held once, never over newer files', () => {
  const state = (dir: string, sid: string) =>
    JSON.parse(fs.readFileSync(path.join(dir, 'state', `${sid}.json`), 'utf8'));
  const home = path.join(env.PJMAN_HOME, 'claude-code');
  assert.equal(state(home, 'sess-old').bound, 'change:old');
  assert.equal(state(home, 'sess-both').bound, 'change:fresh');
  assert.ok(fs.existsSync(path.join(home, 'state', 'sess-a.json')));
  assert.ok(
    !fs.existsSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state', 'sess-a.json')),
    'nothing new is written to the plugin data folder',
  );
  // the folder going away (the marketplace removed) loses nothing, and nothing is carried twice
  fs.rmSync(env.CLAUDE_PLUGIN_DATA, { recursive: true, force: true });
  fs.mkdirSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state'), { recursive: true });
  fs.writeFileSync(path.join(env.CLAUDE_PLUGIN_DATA, 'state', 'sess-late.json'), '{}');
  hook('SessionStart', { source: 'resume' });
  assert.equal(state(home, 'sess-old').bound, 'change:old');
  assert.ok(!fs.existsSync(path.join(home, 'state', 'sess-late.json')));
});

test('a prompt that binds keeps no Markdown view beside the session: the dashboard is the view', () => {
  hook('UserPromptSubmit', { prompt: 'work on change:eight-week-test' });
  assert.equal(fs.existsSync(path.join(env.PJMAN_HOME, 'claude-code', 'view')), false);
  const st = JSON.parse(fs.readFileSync(path.join(env.PJMAN_HOME, 'claude-code', 'state', 'sess-a.json'), 'utf8'));
  assert.equal(st.watcher, undefined);
});

test('a prompt naming a change binds it and says so once', () => {
  assert.equal(hook('UserPromptSubmit', { prompt: 'hello' }), '');
  assert.equal(hook('UserPromptSubmit', { prompt: 'work on the eight-week-test now' }), '');
  assert.equal(hook('UserPromptSubmit', { prompt: 'again change:eight-week-test' }), '');
  assert.deepEqual(loadStore(store).byKey.get('session:sess-a')![0].data.changes, ['change:project/eight-week-test']);
});

test('a prompt naming several changes binds none and says so; a bind is one notice line, said once', () => {
  change(store, 'other-work', { title: 'Other', summary: 's', writer: 'person:tester' });
  const at = (input: Record<string, unknown>) => hook('UserPromptSubmit', { session_id: 'sess-m', ...input });
  hook('SessionStart', { session_id: 'sess-m', source: 'startup' });
  const said = context(at({ prompt: 'compare change:eight-week-test with change:other-work' }));
  assert.match(
    said,
    /names several changes \(change:eight-week-test, change:other-work\); none was bound/, // printed by the tool
  );
  assert.equal(loadStore(store).byKey.get('session:sess-m')![0].data.changes, undefined);
  const full = context(at({ prompt: 'now change:other-work' }));
  assert.equal(full, 'pjman: bound to change:other-work · run `pjman brief` before writing');
  assert.doesNotMatch(hook('Stop', { session_id: 'sess-m', last_assistant_message: 'ok' }), /briefed/);
  // the notice is not said again while nothing more arrives
  assert.equal(at({ prompt: 'carry on' }), '');
});

test('a prompt naming a PR that leads to no change observes it on the session itself and names the session review; a later bind keeps the name', () => {
  hook('SessionStart', { session_id: 'sess-r', source: 'startup' });
  assert.equal(
    hook('UserPromptSubmit', { session_id: 'sess-r', prompt: 'review https://github.com/acme/app/pull/5 please' }),
    '',
  );
  const rec = loadStore(store).byKey.get('session:sess-r')![0];
  assert.equal(rec.data.changes, undefined);
  assert.deepEqual(
    (rec.data.observed as { from: string; to: string }[]).map((o) => [o.from, o.to]),
    [['session:sess-r', 'github-pr:acme/app#5']],
  );
  assert.equal(rec.data.name, 'Review of acme/app#5');
  assert.equal(rec.data.kind, 'session-kind:review');
  assert.match(rec.body, /named "Review of acme\/app#5" \(review\), read from github-pr:acme\/app#5/);
  // the same PR again writes nothing more; a prompt that names nothing leaves it as it is
  const before = fs.readFileSync(rec.abs, 'utf8');
  hook('UserPromptSubmit', { session_id: 'sess-r', prompt: 'the same https://github.com/acme/app/pull/5' });
  hook('UserPromptSubmit', { session_id: 'sess-r', prompt: 'looks fine' });
  assert.equal(fs.readFileSync(rec.abs, 'utf8'), before);
  // bound later, the session keeps its name and its own edge; the branch it stands on is observed on the change from here
  hook('UserPromptSubmit', { session_id: 'sess-r', prompt: 'now change:eight-week-test' });
  const bound = loadStore(store).byKey.get('session:sess-r')![0];
  assert.deepEqual(bound.data.changes, ['change:project/eight-week-test']);
  assert.equal(bound.data.name, 'Review of acme/app#5');
  assert.equal((bound.data.observed as unknown[]).length, 1);
  assert.equal(validate(loadStore(store)).filter((p) => p.level === 'error').length, 0);
});

test('a file write records an observed edge; a store write does not; a turn that acted gets a log line', () => {
  hook('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'cat README.md && npm test' } });
  hook('Stop', { last_assistant_message: 'Read only.' });
  hook('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(project, 'src/a.ts') } });
  hook('PostToolUse', {
    tool_name: 'Edit',
    tool_input: { file_path: path.join(store.root, 'changes/eight-week-test/change.md') },
  });
  hook('Stop', { last_assistant_message: '## Done\n\n**Wrote** the rule: E1 to E4 tallied weekly.\nMore.' });
  hook('Stop', { last_assistant_message: 'nothing happened' });
  const rec = loadStore(store).byKey.get('session:sess-a')![0];
  assert.deepEqual(
    (rec.data.observed as { to: string }[]).map((o) => o.to),
    ['file:src/a.ts'],
  );
  const log = rec.sections.get('Log')!;
  assert.match(log, /Wrote the rule: E1 to E4 tallied weekly\./);
  assert.ok(!/nothing happened/.test(log));
  assert.ok(!/Read only/.test(log));
});

test("a file written in a worktree of the project links by its path in that worktree, as the desktop app's sessions write", () => {
  // the desktop app runs a worktree session's hooks with CLAUDE_PROJECT_DIR on the main checkout and the worktree under it
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: project, stdio: 'ignore' });
  git('commit', '-q', '--allow-empty', '-m', 'init');
  const wt = path.join(project, '.claude', 'worktrees', 'eight-week-test-af891f');
  git('worktree', 'add', '-q', '-b', 'claude/eight-week-test-af891f', wt);
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-wt', ...input });
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'on change:eight-week-test' });
  at('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(wt, 'src', 'deep', 'b.ts') } });
  // a file in another repository altogether is not the project's
  const other = path.join(tmp, 'other');
  fs.mkdirSync(other, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: other });
  at('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(other, 'c.ts') } });
  const rec = loadStore(store).byKey.get('session:sess-wt')![0];
  assert.deepEqual(
    (rec.data.observed as { to: string }[]).map((o) => o.to).filter((to) => to.startsWith('file:')),
    ['file:src/deep/b.ts'],
  );
});

test('run to the end: a turn that wrote code may stop only where the change rests', () => {
  change(store, 'run-it', { title: 'Run it', summary: 's', writer: 'person:tester' });
  step(store, 'change:run-it', 'add', undefined, { text: 'first' });
  step(store, 'change:run-it', 'add', undefined, { text: 'second' });
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-run', ...input });
  const wrote = () =>
    at('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(project, 'src/run.ts') } });
  const passes = (out: string, what: string) => assert.ok(!/"decision":"block"/.test(out), `${what}: ${out}`);
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'build change:run-it' });
  pullAs(at, 'sess-run', 'change:run-it');
  // a turn that only talked, or only wrote the store, ends where it likes
  passes(at('Stop', { last_assistant_message: 'Here is what I would do.' }), 'a turn that only talked');
  at('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'pjman step change:run-it start 1' } });
  passes(at('Stop', { last_assistant_message: 'Started.' }), 'a turn that wrote the store only');
  // a turn that wrote code with steps open is refused once: the change, the open steps, the ways out
  at('UserPromptSubmit', { prompt: 'go' });
  wrote();
  const refused = JSON.parse(at('Stop', { last_assistant_message: 'Wrote the first part; shall I go on?' })) as {
    decision: string;
    reason: string;
  };
  assert.equal(refused.decision, 'block');
  assert.match(
    refused.reason,
    /^pjman: change:run-it has 2 steps open; carry on, or stop on a proposed decision .*:\n- 1\. first\n- 2\. second\n/,
  );
  assert.match(refused.reason, /pjman decision run-it\/<slug>/);
  assert.match(refused.reason, /pjman set change:run-it blocked-on=/);
  assert.ok(refused.reason.split('\n').length <= 5, 'a refusal fits in a few lines');
  // the retry the harness marks passes, and the turn is logged once
  const retry = at('Stop', { last_assistant_message: 'Wrote the first part; shall I go on?', stop_hook_active: true });
  passes(retry, 'the marked retry');
  assert.match(loadStore(store).byKey.get('session:sess-run')![0].sections.get('Log') ?? '', /Wrote the first part/);
  // a decision proposed on the change is a resting point; accepted, it no longer holds
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  decisionRec(store, 'run-it/how', { title: 'How to cut it' });
  passes(at('Stop', { last_assistant_message: 'A decision is open.' }), 'a decision proposed');
  accept(store, 'decision:run-it/how', 'person:tester');
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  assert.equal(
    (JSON.parse(at('Stop', { last_assistant_message: 'Paused.' })) as { decision?: string }).decision,
    'block',
  );
  // a blocker recorded is a resting point
  set(store, 'change:run-it', ['blocked-on=the key from ops'], {});
  passes(at('Stop', { last_assistant_message: 'Blocked on ops.', stop_hook_active: true }), 'the retry');
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  passes(at('Stop', { last_assistant_message: 'Still blocked.' }), 'a blocker recorded');
  set(store, 'change:run-it', ['blocked-on='], {});
  // the plan run to its end: the change reads review by itself and the turn may end
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  step(store, 'change:run-it', 'done', 1);
  step(store, 'change:run-it', 'done', 2);
  passes(at('Stop', { last_assistant_message: 'Done; committed for review.' }), 'the plan done');
  assert.equal(loadStore(store).byKey.get('change:project/run-it')![0].data.status, 'review');
  // a subagent that wrote code is never refused
  change(store, 'run-sub', { title: 'Run sub', summary: 's', writer: 'person:tester' });
  step(store, 'change:run-sub', 'add', undefined, { text: 'first' });
  hook('SubagentStart', { agent_id: 'sub-run', agent_type: 'general-purpose' });
  hook('UserPromptSubmit', { agent_id: 'sub-run', prompt: 'work change:run-sub' });
  hook('PostToolUse', {
    agent_id: 'sub-run',
    tool_name: 'Write',
    tool_input: { file_path: path.join(project, 'src/sub.ts') },
  });
  passes(hook('SubagentStop', { agent_id: 'sub-run', last_assistant_message: 'Wrote some.' }), 'a subagent');
});

test('in a project that reviews every change, a change in review holds the stop until its review has ended (change:review-loop)', () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'ignore' });
  const wt = path.join(tmp, 'loop-wt');
  git(project, 'commit', '-q', '--allow-empty', '-m', 'base');
  git(project, 'worktree', 'add', '-q', '-b', 'loop-it', wt);
  git(wt, 'commit', '-q', '--allow-empty', '-m', 'feat: the work (change:loop-it)');
  change(store, 'loop-it', { title: 'Loop it', summary: 's', writer: 'person:tester' });
  step(store, 'change:loop-it', 'add', undefined, { text: 'only' });
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-loop', ...input });
  const wrote = () =>
    at('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(project, 'src/loop.ts') } });
  const stop = (text: string) => at('Stop', { last_assistant_message: text });
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'build change:loop-it' });
  wrote();
  step(store, 'change:loop-it', 'done', 1);
  // on request (the default) the plan at its end is a resting point
  assert.ok(!/"decision":"block"/.test(stop('Done; committed for review.')));
  set(store, store.project!, ['ext.review.mode=auto'], {});
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  const refused = JSON.parse(stop('Done; committed for review.')) as { decision: string; reason: string };
  assert.equal(refused.decision, 'block');
  assert.match(
    refused.reason,
    /^pjman: change:loop-it is not at a resting point\. Its plan has run to its end and its project reviews every change: the full review is due\.\n/,
  );
  assert.match(refused.reason, /3 fresh agents .*pjman review change:loop-it --lens <intent\|drift\|correctness>/);
  assert.match(refused.reason, /pjman review change:loop-it --reviewed/);
  // reviewed, with nothing holding the merge: the review has ended and the turn may end
  for (const lens of ['intent', 'drift', 'correctness'])
    execFileSync(process.execPath, [BIN, 'review', 'change:loop-it', '--lens', lens], { cwd: project, env });
  execFileSync(process.execPath, [BIN, 'review', 'change:loop-it', '--reviewed'], { cwd: project, env });
  at('UserPromptSubmit', { prompt: 'go on' });
  wrote();
  assert.ok(!/"decision":"block"/.test(stop('Reviewed.')));
  set(store, store.project!, ['ext.review.mode=request'], {});
});

test('a change filed on a product with no map holds every stop once per turn until a decision is opened or map=skip (decision pjman-27/trigger)', () => {
  // each turn pulls as the gate would have made it before its first store write; this test is about the stop's other checks
  const at = (event: string, input: Record<string, unknown> = {}): string => {
    const out = hook(event, { session_id: 'sess-map', ...input });
    if (event === 'UserPromptSubmit') pullAs(at, 'sess-map', 'change:eight-week-test');
    return out;
  };
  const passes = (out: string, what: string) => assert.ok(!/"decision":"block"/.test(out), `${what}: ${out}`);
  const refused = (out: string, what: string) => {
    assert.match(out, /"decision":"block"/, what);
    return (JSON.parse(out) as { reason: string }).reason;
  };
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'file the first thing for change:eight-week-test' });
  const filed = (stdout: string, command = 'pjman new change first --name First --gist g') =>
    at('PostToolUse', { tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '' } });
  // a change filed where the map exists, or the line printed by a read, arms nothing
  filed('created change:first at products/x/changes/first/change.md\n');
  filed('no product map: product:x has no map yet', 'pjman context');
  passes(at('Stop', { last_assistant_message: 'Filed.' }), 'no map line from new change');
  at('UserPromptSubmit', { prompt: 'file it' });
  filed('created change:first at products/x/changes/first/change.md\nno product map: product:x has no map yet; …\n');
  const reason = refused(at('Stop', { last_assistant_message: 'Filed.' }), 'filed on a product with no map');
  assert.match(reason, /^pjman: a change was filed on product:x, which has no map/);
  assert.match(reason, /ask the person about the product/);
  assert.match(reason, /map=skip/);
  passes(at('Stop', { last_assistant_message: 'Who is it for?', stop_hook_active: true }), 'the marked retry');
  // the next turn, still nothing proposed: held once again
  at('UserPromptSubmit', { prompt: 'cooks at home' });
  refused(at('Stop', { last_assistant_message: 'Noted.' }), 'a later turn with no decision');
  at('Stop', { last_assistant_message: 'Noted.', stop_hook_active: true });
  // a decision opened clears it for good
  at('UserPromptSubmit', { prompt: 'go' });
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: {
      command: 'pjman decision map/tree --name "Tree" --gist g --question q --option a="a" --recommend a="w"',
    },
    tool_response: { stdout: 'created decision:map/tree', stderr: '' },
  });
  passes(at('Stop', { last_assistant_message: 'The map waits in the inbox.' }), 'a decision opened');
  at('UserPromptSubmit', { prompt: 'more' });
  passes(at('Stop', { last_assistant_message: 'Done.' }), 'and the turns after it');
  // map=skip clears it too
  at('UserPromptSubmit', { prompt: 'file another' });
  filed(
    'created change:second\nno product map: product:x has no map yet\n',
    'pjman new change second --name S --gist g',
  );
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'pjman set project:x map=skip' },
    tool_response: { stdout: 'set map on project:x', stderr: '' },
  });
  passes(at('Stop', { last_assistant_message: 'Skipped the map.' }), 'map=skip');
});

test('questions become decisions: a reply that asks the person to choose is sent back once unless a decision was written', () => {
  change(store, 'ask-it', { title: 'Ask it', summary: 's', writer: 'person:tester' });
  // each turn pulls as the gate would have made it before its first store write; this test is about the stop's other checks
  const at = (event: string, input: Record<string, unknown> = {}): string => {
    const out = hook(event, { session_id: 'sess-ask', ...input });
    if (event === 'UserPromptSubmit') pullAs(at, 'sess-ask', 'change:ask-it');
    return out;
  };
  const passes = (out: string, what: string) => assert.ok(!/"decision":"block"/.test(out), `${what}: ${out}`);
  const refused = (out: string, what: string) => {
    assert.match(out, /"decision":"block"/, what);
    return (JSON.parse(out) as { reason: string }).reason;
  };
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'design change:ask-it' });
  // a proposal that ends on open questions laid out as chat: the stop is refused once, the questions named, the way to record them given
  const proposal = [
    '## The change page',
    '',
    'The page shows the ladder, then the plan. Here is how I would build it.',
    '',
    '```',
    'is this code? yes?',
    '```',
    '',
    '> you asked: can the plan go first?',
    '',
    '**Open questions**',
    '1. Does the plan sit above or below the decisions?',
    '2. Is a done step hidden, or shown struck through?',
    '3. Who sees the sessions list?',
  ].join('\n');
  let reason = refused(at('Stop', { last_assistant_message: proposal }), 'open questions in chat');
  assert.match(
    reason,
    /^pjman: this reply asks the person to choose and no decision was opened or added to this turn:\n- Does the plan sit above or below the decisions\?\n- Is a done step hidden, or shown struck through\?\n- Who sees the sessions list\?\n/,
  );
  assert.match(reason, /pjman decision ask-it\/<slug>/);
  assert.ok(!/is this code/.test(reason), 'a question inside a code block is not one');
  assert.ok(!/can the plan go first/.test(reason), "the person's quoted words are not one");
  assert.ok(!/not at a resting point/.test(reason), 'a turn that wrote no code is not judged on the plan');
  // the marked retry passes
  passes(at('Stop', { last_assistant_message: proposal, stop_hook_active: true }), 'the marked retry');
  // one question followed by options is a choice; an "or" aside, a lone question and a few plain questions are not
  at('UserPromptSubmit', { prompt: 'go on' });
  passes(
    at('Stop', { last_assistant_message: 'Do we keep the hook in the plugin or move the check into the tool?' }),
    'an "or" with no options listed',
  );
  passes(
    at('Stop', { last_assistant_message: 'Is it merged? Did the install run?' }),
    'plain questions together',
  );
  at('UserPromptSubmit', { prompt: 'go on' });
  reason = refused(
    at('Stop', { last_assistant_message: 'Which shape?\n- A: one hook\n- B: two hooks\n\nI lean A.' }),
    'options listed under the question',
  );
  assert.match(reason, /- Which shape\?/);
  at('UserPromptSubmit', { prompt: 'go on' });
  passes(
    at('Stop', { last_assistant_message: 'Wrote the first part. Shall I go on?' }),
    'a lone question with no options',
  );
  passes(at('Stop', { last_assistant_message: 'Done; committed for review.' }), 'no question');
  passes(
    at('Stop', { last_assistant_message: 'Shall I go ahead with these steps?\n- build it\n- test it' }),
    'a question that asks for a go, over a list',
  );
  // an open-questions section ends at its first line that is not a list item
  at('UserPromptSubmit', { prompt: 'go on' });
  reason = refused(
    at('Stop', { last_assistant_message: '**Open questions**\n1. Who reviews it?\n\nThat is all. Anything else?' }),
    'one open question, then an aside',
  );
  assert.match(reason, /- Who reviews it\?/);
  assert.ok(!/Anything else/.test(reason), 'the aside after the section is not a choice');
  // inside the section a go-ask still counts, plain lines and wrapped items stay in it; a go-ask with alternatives is a choice
  at('UserPromptSubmit', { prompt: 'go on' });
  reason = refused(
    at('Stop', {
      last_assistant_message:
        '## Open questions\n- Should we keep the cache?\n  It costs a read per turn.\nWho owns the dock?\n\nDone.',
    }),
    'open questions with plain lines and a wrapped item',
  );
  assert.match(reason, /- Should we keep the cache\?\n- Who owns the dock\?/);
  at('UserPromptSubmit', { prompt: 'go on' });
  reason = refused(
    at('Stop', { last_assistant_message: 'Should we use Postgres or SQLite?\n- Postgres\n- SQLite' }),
    'a go-ask with alternatives',
  );
  assert.match(reason, /- Should we use Postgres or SQLite\?/);
  at('UserPromptSubmit', { prompt: 'go on' });
  reason = refused(
    at('Stop', { last_assistant_message: '**Open questions**\n1. A?\n2. B?\n3. C?\n4. D?\n5. E?' }),
    'many questions',
  );
  assert.match(reason, /- C\?\n- and 2 more\n/);
  // a decision written this turn answers the questions: the stop passes
  at('UserPromptSubmit', { prompt: 'go on' });
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: {
      command:
        'pjman decision ask-it/plan-place --name "Plan place" --gist "g" --question "q" --option above="a" --option below="b" --recommend above="why"',
    },
  });
  passes(
    at('Stop', { last_assistant_message: 'A decision is open: above or below the decisions?\n- above\n- below' }),
    'a decision written this turn',
  );
  // the next turn starts clean: the same reply with no decision written is refused again
  at('UserPromptSubmit', { prompt: 'go on' });
  refused(
    at('Stop', { last_assistant_message: 'Above or below?\n- above\n- below' }),
    'a new turn with no decision written',
  );
  // the harness's own question prompt is a question put to the person: recorded as a decision, or sent back once
  at('UserPromptSubmit', { prompt: 'go on' });
  at('PostToolUse', { tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Above or below?' }] } });
  reason = refused(
    at('Stop', { last_assistant_message: 'Placing the plan above, as you chose.' }),
    'the question prompt with no decision',
  );
  assert.match(
    reason,
    /put a question to the person through the prompt and no decision was opened or added to record it/,
  );
  assert.match(reason, /--accept <id>="…" --by person:<handle>/);
  passes(
    at('Stop', { last_assistant_message: 'Placing the plan above, as you chose.', stop_hook_active: true }),
    'the marked retry',
  );
  at('UserPromptSubmit', { prompt: 'go on' });
  at('PostToolUse', { tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Above or below?' }] } });
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'pjman decision ask-it/plan-place --accept above="above" --by person:tester' },
  });
  passes(
    at('Stop', { last_assistant_message: 'Recorded: the plan sits above.' }),
    'the question prompt, then the decision recorded',
  );
  // a session bound to no change, and a subagent, are left alone
  passes(
    hook('Stop', { session_id: 'sess-unbound', last_assistant_message: 'One or two?\n- one\n- two' }),
    'no change bound',
  );
  hook('SubagentStart', { agent_id: 'sub-ask', agent_type: 'general-purpose' });
  hook('UserPromptSubmit', { agent_id: 'sub-ask', prompt: 'work change:ask-it' });
  passes(
    hook('SubagentStop', { agent_id: 'sub-ask', last_assistant_message: 'One or two?\n- one\n- two' }),
    'a subagent',
  );
});

test('a subagent is a child session with parent', () => {
  hook('SubagentStart', { agent_id: 'agent-x', agent_type: 'Explore' });
  hook('PostToolUse', {
    agent_id: 'agent-x',
    tool_name: 'Bash',
    tool_input: { command: 'pjman session log agent-x "looked"' },
  });
  hook('SubagentStop', { agent_id: 'agent-x', last_assistant_message: 'Found three files.' });
  const child = loadStore(store).byKey.get('session:agent-x')![0];
  assert.equal(child.data.parent, 'session:sess-a');
  assert.match(child.sections.get('Log')!, /Found three files/);
});

test('compaction asks for the pull again with the rules; the store stays valid', () => {
  const ctx = context(hook('SessionStart', { source: 'compact' }));
  assert.match(ctx, /^pjman: before anything else this run, run `pjman brief --rules` /);
  hook('SessionEnd', { reason: 'other' });
  assert.deepEqual(
    validate(loadStore(store)).filter((p) => p.level === 'error'),
    [],
  );
});

test('a ticket a change only links binds nothing and is to be synced; the sync binds the one change it creates (change:pjman-21)', () => {
  const work = path.join(tmp, 'follow-up');
  fs.mkdirSync(work, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: work });
  init({ cwd: work, name: 'follow-up' });
  const g = findStore(work)!;
  set(g, 'project:follow-up', ['tracker=linear', 'ext.linear.team=ABC'], {});
  // change:abc-1 is done, and links ABC-2, the follow-up ticket it filed; no change binds ABC-2
  change(g, 'abc-1', {
    title: 'One',
    summary: 's',
    project: 'project:follow-up',
    binds: ['linear:ABC-1'],
    links: ['linear:ABC-2'],
  });
  set(g, 'change:follow-up/abc-1', ['status=done'], {});
  const url = 'https://linear.app/acme/issue/ABC-2/follow-up';
  const refs = execFileSync(process.execPath, [BIN, 'refs', url], { cwd: work, encoding: 'utf8', env });
  assert.doesNotMatch(refs, /change:abc-1/);
  assert.match(refs, /no change yet: ask the tracker/);
  hook('SessionStart', { cwd: work, session_id: 'sess-f', source: 'startup' });
  const ctx = context(hook('UserPromptSubmit', { cwd: work, session_id: 'sess-f', prompt: `pick up ${url}` }));
  assert.match(ctx, /linear:ABC-2; no change binds it/);
  assert.match(ctx, /pjman sync linear --from -/);
  assert.doesNotMatch(ctx, /bound to change:abc-1/);
  assert.equal(loadStore(g).byKey.get('session:sess-f')![0].data.changes, undefined);
  // the sync the agent runs creates the ticket's change and binds it to the session it runs in, with reason created
  const sync = (issues: unknown, ...flags: string[]) =>
    execFileSync(process.execPath, [BIN, 'sync', 'linear', '--from', '-', ...flags], {
      cwd: work,
      input: JSON.stringify(issues),
      encoding: 'utf8',
      env: { ...env, PJMAN_SESSION: 'session:sess-f' },
    });
  const synced = sync({ identifier: 'ABC-2', title: 'Follow-up', state: { name: 'Todo', type: 'unstarted' } });
  assert.match(synced, /bound session:sess-f to change:abc-2 \(created\)/);
  const sess = loadStore(g).byKey.get('session:sess-f')![0];
  assert.deepEqual(sess.data.changes, ['change:follow-up/abc-2']);
  assert.match(sess.sections.get('Log')!, /bound change:follow-up\/abc-2 \(created; binds linear:ABC-2\)/);
  // a sync that creates several changes is an import: it binds none
  const many = JSON.parse(
    sync(
      ['ABC-3', 'ABC-4'].map((identifier) => ({ identifier, title: identifier, state: { name: 'Todo' } })),
      '--json',
    ),
  ) as { created: string[]; bound: unknown };
  assert.equal(many.created.length, 2);
  assert.equal(many.bound, null);
  assert.deepEqual(loadStore(g).byKey.get('session:sess-f')![0].data.changes, ['change:follow-up/abc-2']);
  assert.deepEqual(
    validate(loadStore(g)).filter((p) => p.level === 'error'),
    [],
  );
});

test('a ticket id or URL in the prompt binds the change that binds it; in a project with a tracker a new ticket gets a change', () => {
  const work = path.join(tmp, 'work');
  fs.mkdirSync(work, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: work });
  init({ cwd: work, name: 'work' });
  const g = findStore(work)!;
  const at = (prompt: string) => hook('UserPromptSubmit', { cwd: work, session_id: 'sess-t', prompt });
  hook('SessionStart', { cwd: work, session_id: 'sess-t', source: 'startup' });
  assert.equal(at('look at ABC-1234 and UTF-8'), '');
  assert.ok(!loadStore(g).byKey.has('change:work/abc-1234'));
  set(g, 'project:work', ['tracker=linear'], {});
  // a bare id resolves only where one tracker of the project claims its prefix (decision pjman-22/bare-ticket-ids)
  assert.equal(at('start ABC-1234 please'), '');
  set(g, 'project:work', ['ext.linear.team=ABC'], {});
  // a ticket of the tracker with no record: nothing is created from the pattern; the agent is told to read and sync it
  const hint = context(at('start ABC-1234 please, mind UTF-8'));
  assert.match(hint, /ABC-1234 is linear:ABC-1234; no change binds it/);
  assert.match(hint, /pjman sync linear --from -/);
  assert.ok(!loadStore(g).byKey.has('change:work/abc-1234'));
  assert.ok(!loadStore(g).byKey.has('change:work/utf-8'));
  // once the sync (here: the record) exists, the id binds it
  change(g, 'abc-1234', { title: 'ABC-1234', summary: 's', project: 'project:work', binds: ['linear:ABC-1234'] });
  const ctx = context(at('continue ABC-1234'));
  assert.equal(ctx, 'pjman: bound to change:abc-1234 · run `pjman brief` before writing');
  assert.deepEqual(loadStore(g).byKey.get('session:sess-t')![0].data.changes, ['change:work/abc-1234']);
  // the record says how the change relates to the ticket that led to it, as refs and get name it
  const logOf = () => loadStore(g).byKey.get('session:sess-t')![0].sections.get('Log') ?? '';
  assert.match(logOf(), /bound change:work\/abc-1234 \(prompt; binds linear:ABC-1234\)/);
  assert.equal(at('see https://linear.app/acme/issue/ABC-1234/the-title.'), '');
  assert.equal(loadStore(g).records.filter((r) => r.type === 'change' && r.data.project === 'project:work').length, 1);
  // a GitHub project: acme/app#12 or its URL in the prompt is an issue; the hook reads it with gh and the sync creates the change
  assert.equal(at('fix #12 first'), '');
  set(g, 'project:work', ['tracker=github-issue', 'ext.github.repo=acme/app'], {});
  const bin = path.join(tmp, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(
    path.join(bin, 'gh'),
    '#!/bin/sh\ncase "$*" in *"issue view 12"*) echo \'{"number":12,"title":"Twelve","url":"https://github.com/acme/app/issues/12","state":"OPEN","labels":[{"name":"in progress"}],"milestone":null}\';; *) exit 1;; esac\n',
    { mode: 0o755 },
  );
  const withGh = { ...env, PATH: `${bin}:${process.env.PATH ?? ''}` };
  const atGh = (prompt: string) =>
    execFileSync(process.execPath, [HOOK, 'UserPromptSubmit'], {
      input: JSON.stringify({ cwd: work, session_id: 'sess-t', prompt }),
      encoding: 'utf8',
      env: withGh,
    });
  // a bare #12 is too ambiguous to act on, as is an image's placeholder: nothing is read, created or bound
  assert.equal(atGh('fix #12 first'), '');
  assert.equal(atGh('look at [Image #12]'), '');
  assert.ok(!loadStore(g).byKey.has('change:work/app-12'));
  assert.equal(
    context(atGh('fix acme/app#12 first')),
    'pjman: bound to change:app-12 · run `pjman brief` before writing',
  );
  const twelve = loadStore(g).byKey.get('change:work/app-12')![0];
  // the hook syncs the new ticket and the sync binds its one change (reason created, change:pjman-21); the line names the ticket
  assert.match(logOf(), /bound change:work\/app-12 \(created; binds github-issue:acme\/app#12\)/);
  assert.deepEqual(twelve.data.binds, ['github-issue:acme/app#12']);
  assert.equal(twelve.data.writer, 'agent:github-sync');
  assert.equal(atGh('and https://github.com/acme/app/issues/12 again'), ''); // already bound and said: nothing said again
  assert.deepEqual(loadStore(g).byKey.get('session:sess-t')![0].data.changes, [
    'change:work/abc-1234',
    'change:work/app-12',
  ]);
  assert.equal(atGh('then #1 of your list'), ''); // bare, even with a change of its own nearby
  assert.deepEqual(loadStore(g).byKey.get('session:sess-t')![0].data.changes, [
    'change:work/abc-1234',
    'change:work/app-12',
  ]);
  assert.match(context(atGh('fix acme/app#13 too')), /acme\/app#13 is github-issue:acme\/app#13; no change binds it/); // gh knows no 13
  // the receipt at the end of the turn: what this session and the ones it spawned wrote, nothing from another session
  hook('SubagentStart', { cwd: work, session_id: 'sess-t', agent_id: 'sess-t-child', agent_type: 'Explore' });
  assert.equal(loadStore(g).byKey.get('session:sess-t-child')![0].data.parent, 'session:sess-t');
  set(g, 'change:work/abc-1234', ['notes=from the child'], { session: 'session:sess-t-child' });
  newRecord(g, 'session', 'sess-elsewhere', { agent: 'agent:claude-code' });
  change(g, 'elsewhere', {
    title: 'Elsewhere',
    summary: 's',
    project: 'project:work',
    session: 'session:sess-elsewhere',
  });
  const stop = JSON.parse(
    execFileSync(process.execPath, [HOOK, 'Stop'], {
      input: JSON.stringify({ cwd: work, session_id: 'sess-t', last_assistant_message: 'done' }),
      encoding: 'utf8',
      env: withGh,
    }),
  ) as { systemMessage?: string };
  assert.match(stop.systemMessage ?? '', /pjman recorded:/);
  assert.match(stop.systemMessage ?? '', /created change:app-12 — Twelve/);
  assert.match(stop.systemMessage ?? '', /set change:abc-1234 \(notes\)/);
  assert.ok(!/session:sess-t[:-]/.test(stop.systemMessage ?? '')); // neither its own bookkeeping nor the spawn
  assert.ok(!/elsewhere/.test(stop.systemMessage ?? ''));
  assert.equal(
    execFileSync(process.execPath, [HOOK, 'Stop'], {
      input: JSON.stringify({ cwd: work, session_id: 'sess-t', last_assistant_message: 'nothing' }),
      encoding: 'utf8',
      env: withGh,
    }),
    '',
  );
  assert.ok(!loadStore(g).byKey.has('change:work/app-13'));
  assert.deepEqual(
    validate(loadStore(g)).filter((p) => p.level === 'error'),
    [],
  );
});

test('a session in an unregistered git repository registers it and gets the brief; auto_register: false keeps it silent', () => {
  const auto = path.join(tmp, 'auto');
  fs.mkdirSync(auto, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: auto });
  const ctx = context(hook('SessionStart', { cwd: auto, session_id: 'sess-auto', source: 'startup' }));
  assert.match(ctx, /^pjman: before anything else this run, run `pjman brief`[^\n]*\n\npjman store: /);
  assert.match(ctx, /project project:auto\./);
  assert.ok(loadStore(findStore(auto)!).byKey.has('project:auto'));
  const cfg = path.join(env.PJMAN_HOME, 'config.yaml');
  const before = fs.readFileSync(cfg, 'utf8');
  fs.writeFileSync(cfg, before + 'auto_register: false\n');
  const quiet = path.join(tmp, 'quiet');
  fs.mkdirSync(quiet, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: quiet });
  assert.equal(hook('SessionStart', { cwd: quiet, session_id: 'sess-quiet', source: 'startup' }), '');
  assert.ok(!loadStore(findStore(auto)!).byKey.has('project:quiet'));
  fs.writeFileSync(cfg, before);
  // a start outside any repository, with a global store: the session is recorded there with no project and told so
  const plain = path.join(tmp, 'plain');
  fs.mkdirSync(plain, { recursive: true });
  const loose = context(hook('SessionStart', { cwd: plain, session_id: 'sess-plain', source: 'startup' }));
  assert.match(loose, /project \(none\)\. This run is session:sess-plain/);
  assert.match(
    loose,
    /This session started outside any registered repository \(.*plain\)\. It is recorded with no project until a tool call lands in one/,
  );
  const global = findStore(auto)!;
  const rec = () => loadStore(global).records.find((r) => r.type === 'session' && r.sessionId === 'sess-plain')!;
  assert.ok(rec(), 'the session record exists in the global store');
  assert.equal(rec().data.project, undefined);
  // the agent's own shell finds that store from there too, with no --store, so the brief's commands run as written
  // (decision pjman-25/store-outside-a-project); an unregistered repository still finds none, so it can register itself
  const cli = (cwd: string, ...args: string[]) =>
    execFileSync(process.execPath, [path.resolve(here, '..', '..', 'bin', 'pjman.js'), ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...env, PJMAN_SESSION: 'session:sess-plain' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const where = JSON.parse(cli(plain, 'where', '--json')) as { root: string; project?: string | null };
  assert.equal(fs.realpathSync(where.root), fs.realpathSync(global.root));
  assert.equal(where.project ?? null, null);
  cli(plain, 'session', 'name', 'sess-plain', 'Loose notes', '--kind', 'chat');
  assert.equal(rec().data.name, 'Loose notes');
  assert.throws(
    () => cli(quiet, 'where', '--json'),
    (e: { stdout?: string }) => /no store found/.test(String(e.stdout)),
  );
  // a tool call that lands in a registered repository resolves the session to that project, once
  hook('PostToolUse', { cwd: plain, session_id: 'sess-plain', tool_name: 'Bash', tool_input: { command: 'ls -la' } });
  assert.equal(rec().data.project, undefined, 'a command that names no repository resolves nothing');
  hook('PostToolUse', {
    cwd: plain,
    session_id: 'sess-plain',
    tool_name: 'Bash',
    tool_input: { command: `cd ${auto} && pjman context` },
  });
  assert.equal(rec().data.project, 'project:auto');
  assert.match(rec().sections.get('Log') ?? '', /resolved to project:auto from the repository it works in/);
  // from here the session runs from that repository: a prompt naming nothing still gets the project's brief, and the next start is a resume there
  const back = context(hook('SessionStart', { cwd: plain, session_id: 'sess-plain', source: 'resume' }));
  assert.match(back, /project project:auto\. This run is session:sess-plain/);
  assert.doesNotMatch(back, /started outside any registered repository/);
  // a relative cd is read against the session's directory; a folder that is nobody's is asked about once
  const rel = context(hook('SessionStart', { cwd: tmp, session_id: 'sess-rel', source: 'startup' }));
  assert.match(rel, /started outside any registered repository/);
  hook('PostToolUse', {
    cwd: tmp,
    session_id: 'sess-rel',
    tool_name: 'Write',
    tool_input: { file_path: 'plain/notes.md' },
  });
  const relRec = () => loadStore(global).records.find((r) => r.type === 'session' && r.sessionId === 'sess-rel')!;
  assert.equal(relRec().data.project, undefined);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(env.PJMAN_HOME, 'claude-code', 'state', 'sess-rel.json'), 'utf8')).tried,
    [plain],
  );
  hook('PostToolUse', {
    cwd: tmp,
    session_id: 'sess-rel',
    tool_name: 'Bash',
    tool_input: { command: 'cd auto && npm test' },
  });
  assert.equal(relRec().data.project, 'project:auto');
  assert.deepEqual(
    validate(loadStore(global)).filter((p) => p.level === 'error'),
    [],
  );
});

test('binding observes the branch as a source of the change', () => {
  const work = path.join(tmp, 'work');
  execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', 'commit', '-q', '--allow-empty', '-m', 'x'], {
    cwd: work,
  });
  execFileSync('git', ['checkout', '-q', '-b', 'feat/login'], { cwd: work });
  hook('SessionStart', { cwd: work, session_id: 'sess-b', source: 'startup' });
  hook('UserPromptSubmit', { cwd: work, session_id: 'sess-b', prompt: 'continue ABC-1234' });
  const g = findStore(work)!;
  const rec = loadStore(g).byKey.get('session:sess-b')![0];
  const observed = (rec.data.observed as { from: string; to: string }[]).map((o) => `${o.from} ${o.to}`);
  assert.ok(observed.includes('change:work/abc-1234 branch:feat/login'), observed.join(', '));
  assert.deepEqual(
    validate(loadStore(g)).filter((p) => p.level === 'error'),
    [],
  );
});

test("a session bound to one change and standing in another's worktree observes the branch and the pull request on the change they belong to (change:observed-branch-belongs)", () => {
  const stack = path.join(tmp, 'stack');
  fs.mkdirSync(stack, { recursive: true });
  const git = (args: string[], cwd = stack) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', ...args], { cwd, encoding: 'utf8' }).trim();
  git(['init', '-q', '-b', 'main']);
  git(['commit', '-q', '--allow-empty', '-m', 'root']);
  init({ cwd: stack, name: 'stack' });
  const g = findStore(stack)!;
  change(g, 'first-part', { title: 'First part', summary: 's', project: 'project:stack' });
  change(g, 'second-part', { title: 'Second part', summary: 's', project: 'project:stack' });
  const treeA = path.join(stack, '.claude', 'worktrees', 'first-part');
  const treeB = path.join(stack, '.claude', 'worktrees', 'second-part');
  git(['worktree', 'add', '-q', '-b', 'TICK-1/first-part', treeA, 'main']);
  git(['worktree', 'add', '-q', '-b', 'TICK-2/second-part', treeB, 'main']);
  // a forge that answers for the checkout's pull request with what the test names: its URL and its head branch
  const forge = path.join(tmp, 'forge');
  fs.mkdirSync(forge, { recursive: true });
  fs.writeFileSync(
    path.join(forge, 'gh'),
    '#!/bin/sh\ncase "$*" in *"pr view"*) [ -n "$GH_PR" ] && echo "$GH_PR" || exit 1;; *) exit 1;; esac\n',
    { mode: 0o755 },
  );
  const run = (event: string, input: Record<string, unknown>, pr: string) =>
    execFileSync(process.execPath, [HOOK, event], {
      input: JSON.stringify(input),
      encoding: 'utf8',
      env: { ...env, PATH: `${forge}:${process.env.PATH ?? ''}`, GH_PR: pr },
    });
  const edges = (sid: string) =>
    (
      (loadStore(g).byKey.get(`session:${sid}`)![0].data.observed ?? []) as { edge: string; from: string; to: string }[]
    ).map((o) => `${o.from} ${o.edge} ${o.to}`);

  // started in the main checkout, then standing in b's worktree when the prompt binds a
  run('SessionStart', { cwd: stack, session_id: 'sess-stack', source: 'startup' }, '');
  run(
    'UserPromptSubmit',
    { cwd: treeB, session_id: 'sess-stack', prompt: 'continue change:first-part' },
    'https://github.com/acme/app/pull/22 TICK-2/second-part',
  );
  assert.deepEqual(loadStore(g).byKey.get('session:sess-stack')![0].data.changes, ['change:stack/first-part']);
  assert.deepEqual(edges('sess-stack'), [
    'change:stack/second-part links branch:TICK-2/second-part',
    'change:stack/second-part delivers github-pr:acme/app#22',
  ]);
  const a = execFileSync(process.execPath, [BIN, 'context', 'change:first-part'], {
    cwd: stack,
    env,
    encoding: 'utf8',
  });
  assert.doesNotMatch(a, /second-part|acme\/app#22/);
  assert.match(a, /^branch: TICK-1\/first-part \(exists; worktree first-part\)$/m);

  // the pull request goes by its own head branch, not by where the session stands: here the forge answers, in b's
  // worktree, with a's pull request
  run('SessionStart', { cwd: stack, session_id: 'sess-head', source: 'startup' }, '');
  run(
    'UserPromptSubmit',
    { cwd: treeB, session_id: 'sess-head', prompt: 'continue change:second-part' },
    'https://github.com/acme/app/pull/21 TICK-1/first-part',
  );
  assert.deepEqual(edges('sess-head'), [
    'change:stack/second-part links branch:TICK-2/second-part',
    'change:stack/first-part delivers github-pr:acme/app#21',
  ]);

  // a session resumed in b's worktree while bound to a: the start observes by the same rule, and writes nothing twice
  run(
    'SessionStart',
    { cwd: treeB, session_id: 'sess-stack', source: 'resume' },
    'https://github.com/acme/app/pull/22 TICK-2/second-part',
  );
  assert.equal(edges('sess-stack').length, 2);
  assert.deepEqual(
    validate(loadStore(g)).filter((p) => p.level === 'error'),
    [],
  );
});

test('SessionStart names the worktrees whose change is done and whose branch is merged, from the store', () => {
  const trees = path.join(tmp, 'trees');
  fs.mkdirSync(trees, { recursive: true });
  const git = (args: string[], cwd = trees) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', ...args], { cwd, encoding: 'utf8' }).trim();
  git(['init', '-q', '-b', 'main']);
  git(['commit', '-q', '--allow-empty', '-m', 'root']);
  init({ cwd: trees, name: 'trees' });
  const g = findStore(trees)!;
  // three worktrees named by the harness for three changes: one done and merged (stale), one done but ahead of main, one still open
  for (const slug of ['old-thing', 'ahead-thing', 'live-thing']) {
    change(g, slug, { title: slug, summary: 's', project: 'project:trees' });
    git(['worktree', 'add', '-q', '-b', `worktree-${slug}`, path.join(trees, '.claude', 'worktrees', slug), 'main']);
  }
  set(g, 'change:trees/old-thing', ['status=done'], {});
  set(g, 'change:trees/ahead-thing', ['status=done'], {});
  git(['commit', '-q', '--allow-empty', '-m', 'ahead'], path.join(trees, '.claude', 'worktrees', 'ahead-thing'));
  // the listing carries each change's branch and worktree name, which is what the hook matches against
  const rows = JSON.parse(
    execFileSync(
      process.execPath,
      [path.resolve(here, '..', '..', 'bin', 'pjman.js'), 'ls', 'change', '--status', 'done', '--json'],
      { cwd: trees, env, encoding: 'utf8' },
    ),
  ) as { key: string; branch?: { name: string; worktree: string; observed: boolean } }[];
  // the branch the harness cut is found by its name, with the worktree that holds it (change:branch-line-own-branch)
  assert.deepEqual(rows.find((r) => r.key === 'change:trees/old-thing')?.branch, {
    name: 'worktree-old-thing',
    worktree: 'old-thing',
    observed: false,
    exists: true,
    checkedOut: true,
  });
  const ctx = context(hook('SessionStart', { cwd: trees, session_id: 'sess-trees', source: 'startup' }));
  const at = ctx.indexOf('Worktrees whose change is done and whose branch is merged');
  assert.ok(at >= 0, ctx);
  const oldDir = fs.realpathSync(path.join(trees, '.claude', 'worktrees', 'old-thing')); // git prints the real path
  assert.ok(
    ctx.includes(
      `- ${oldDir} (change:old-thing, worktree-old-thing): git worktree remove ${oldDir} && git branch -d worktree-old-thing`,
    ),
    ctx.slice(at, at + 600),
  );
  assert.ok(!ctx.includes('ahead-thing, worktree-ahead-thing'), 'a done change whose branch is not merged is kept');
  assert.ok(!ctx.includes('live-thing, worktree-live-thing'), 'an open change is kept');
  // a subagent's start does not scan
  assert.ok(
    !context(
      hook('SessionStart', { cwd: trees, session_id: 'sess-trees', agent_id: 'sub-trees', source: 'startup' }),
    ).includes('Worktrees whose change'),
  );
});

test("SessionStart exports the session and the agent as writer to the agent's shell; a subagent's start does not", () => {
  const file = path.join(tmp, 'claude-env');
  const run = (input: Record<string, unknown>) =>
    execFileSync(process.execPath, [HOOK, 'SessionStart'], {
      input: JSON.stringify({ cwd: project, session_id: 'sess-env', source: 'startup', ...input }),
      encoding: 'utf8',
      env: { ...env, CLAUDE_ENV_FILE: file },
    });
  run({});
  const text = fs.readFileSync(file, 'utf8');
  assert.match(text, /^export PJMAN_WRITER="agent:claude-code"$/m);
  assert.match(text, /^export PJMAN_SESSION="session:sess-env"$/m);
  // what the shell then runs carries them: a decision opened from it is stamped with the session and the agent
  const shellEnv = { ...env };
  for (const m of text.matchAll(/^export (\w+)="(.*)"$/gm)) (shellEnv as Record<string, string>)[m[1]] = m[2]!;
  execFileSync(
    process.execPath,
    [
      path.resolve(here, '..', '..', 'bin', 'pjman.js'),
      'decision',
      'eight-week-test/from-the-shell',
      '--name',
      'T',
      '--gist',
      'T',
      '--question',
      'q',
      '--option',
      'it=d',
      '--recommend',
      'it=w',
    ],
    { cwd: project, env: shellEnv, encoding: 'utf8' },
  );
  const rec = loadStore(store).records.find((r) => r.type === 'decision' && r.key.endsWith('/from-the-shell'))!;
  assert.equal(rec.data.writer, 'agent:claude-code');
  assert.equal(rec.data.session, 'session:sess-env');
  run({ agent_id: 'sub-env' });
  assert.equal(fs.readFileSync(file, 'utf8'), text, "a subagent shares its parent's");
});

test('a start inside cmux records the host on the session, through the environment the hook hands the tool (change:rex-adapter)', () => {
  // a cmux that answers its version and takes a sidebar status; no pane is docked without CMUX_PANEL_ID or CMUX_BUNDLE_ID
  const hbin = path.join(tmp, 'host-bin');
  const hcalls = path.join(tmp, 'host-calls');
  fs.mkdirSync(hbin, { recursive: true });
  fs.writeFileSync(hcalls, '');
  fs.writeFileSync(
    path.join(hbin, 'cmux'),
    `#!/bin/sh\necho "$*" >> '${hcalls}'\ncase "$1" in --version) echo "cmux 0.62.2";; set-status|clear-status) echo OK;; *) exit 1;; esac\n`,
    { mode: 0o755 },
  );
  const inHost = (event: string, input: Record<string, unknown>) =>
    execFileSync(process.execPath, [HOOK, event], {
      input: JSON.stringify({ cwd: project, session_id: 'sess-host', ...input }),
      encoding: 'utf8',
      env: {
        ...env,
        PATH: `${hbin}:${(env as Record<string, string>).PATH}`,
        CMUX_WORKSPACE_ID: 'workspace:r1',
        CMUX_SURFACE_ID: 'surface:r1',
      },
    });
  inHost('SessionStart', { source: 'startup' });
  const rec = loadStore(store).byKey.get('session:sess-host')![0];
  assert.deepEqual(rec.data.host, {
    name: 'cmux',
    session: 'workspace:r1',
    block: 'surface:r1',
    version: '0.62.2',
    validated: true,
  });
  assert.match(rec.body, /runs in cmux 0\.62\.2/);
  // the bridge and the session page carry it
  const row = bridge(store, loadStore(store), { days: 1 }).sessions.find((s) => s.key === 'session:sess-host');
  assert.deepEqual(row?.host, { name: 'cmux', version: '0.62.2', validated: true });
  // a prompt that binds labels the workspace with the change; the session's end clears it
  inHost('UserPromptSubmit', { prompt: 'work on change:eight-week-test' });
  inHost('SessionEnd', { reason: 'other' });
  const labels = fs
    .readFileSync(hcalls, 'utf8')
    .split('\n')
    .filter((l) => /^(set|clear)-status/.test(l));
  assert.equal(labels.length, 2);
  assert.match(labels[0], /^set-status pjman The test( · waits: .+)? --icon \S+ --workspace workspace:r1$/); // an earlier test may have left a decision proposed on it
  assert.equal(labels[1], 'clear-status pjman --workspace workspace:r1');
});

test('in cmux the pane belongs to the workspace (to the terminal when cmux names no workspace): a start opens it on the bridge and the session takes it once it binds a change; a clear parks it again; sessions that share a workspace share one pane', async () => {
  // a cmux that knows the surfaces it opened and records every call; a dashboard that is running
  const cbin = path.join(tmp, 'cmux-bin');
  const calls = path.join(tmp, 'cmux-calls');
  const open = path.join(tmp, 'cmux-open');
  const urls = path.join(tmp, 'cmux-urls'); // the page each surface shows: set by open and navigate, read by get url
  const terms = path.join(tmp, 'cmux-terms'); // the terminals alive, listed by tree with the panes
  fs.mkdirSync(cbin, { recursive: true });
  fs.writeFileSync(open, '');
  fs.writeFileSync(urls, '');
  fs.writeFileSync(terms, 'T1\nT2\nT3\nW1a\nW1b\nW1c\nW1d\n');
  fs.writeFileSync(
    path.join(cbin, 'cmux'),
    `#!/bin/sh
[ "$1" = "--id-format" ] && shift 2
echo "$*" >> '${calls}'
case "$1 $2" in
  "tree "*) while read -r s; do [ -n "$s" ] && echo "surface $s [browser]"; done < '${open}'; while read -r t; do [ -n "$t" ] && echo "surface $t [terminal]"; done < '${terms}';;
  "browser open") n=$(($(wc -l < '${open}') + 1)); echo "surface:$n" >> '${open}'; echo "surface:$n $3" >> '${urls}'; echo "OK surface=surface:$n";;
  "browser --surface") grep -qx "$3" '${open}' || { echo "Error: invalid_params" >&2; exit 1; }
    case "$4 $5" in
      "navigate "*) grep -v "^$3 " '${urls}' > '${urls}.n'; echo "$3 $5" >> '${urls}.n'; mv '${urls}.n' '${urls}';;
      "get url") grep "^$3 " '${urls}' | cut -d' ' -f2-;;
    esac;;
  "close-surface --surface") grep -vx "$3" '${open}' > '${open}.n'; mv '${open}.n' '${open}';;
esac
`,
    { mode: 0o755 },
  );
  // the person browsing the pane to a page, as the dashboard's links do: no hook call, no cmux call recorded
  const browsed = (surface: string, url: string) =>
    fs.writeFileSync(
      urls,
      [
        ...fs
          .readFileSync(urls, 'utf8')
          .split('\n')
          .filter((l) => l && !l.startsWith(`${surface} `)),
        `${surface} ${url}`,
      ].join('\n') + '\n',
    );
  fs.writeFileSync(
    path.join(env.PJMAN_HOME, 'serve.json'),
    JSON.stringify({ pid: process.pid, url: 'http://dash.test' }),
  );
  const at = (terminal: string, event: string, input: Record<string, unknown>) =>
    execFileSync(process.execPath, [HOOK, event], {
      input: JSON.stringify({ cwd: project, ...input }),
      encoding: 'utf8',
      env: {
        ...env,
        PATH: `${cbin}:${(env as Record<string, string>).PATH}`,
        CMUX_BUNDLE_ID: 'com.cmuxterm.app',
        CMUX_SURFACE_ID: terminal,
      },
    });
  // the moves: every open, navigate and close; the reads of a pane's url (before a clear's move) are not moves
  const seen = () =>
    fs
      .readFileSync(calls, 'utf8')
      .split('\n')
      .filter((l) => (l.startsWith('browser') && !l.endsWith(' get url')) || l.startsWith('close-surface'));
  // the product's bridge, where the pane opens at a start and is parked by a clear (change:start-on-the-bridge, change:clear-moves-the-dock)
  const scope = loadStore(store).scope;
  const bridge = scope ? `http://dash.test/bridge/product:${scope}` : 'http://dash.test/bridge';
  const git = (args: string[]) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', ...args], {
      cwd: project,
      encoding: 'utf8',
    }).trim();
  git(['commit', '-q', '--allow-empty', '-m', 'root']); // a branch named for a change needs a commit to branch from
  const home = git(['symbolic-ref', '--short', 'HEAD']);
  try {
    // a brand new session opens the pane on the bridge; a compacted one leaves the pane as it is; the bind brings it to the session
    at('T1', 'SessionStart', { session_id: 'dock-1', source: 'startup' });
    at('T1', 'SessionStart', { session_id: 'dock-1', source: 'compact' });
    assert.deepEqual(
      seen(),
      [`browser open ${bridge}`],
      'a new session opens the pane on the bridge, and a compacted one leaves it there',
    );
    at('T1', 'UserPromptSubmit', { session_id: 'dock-1', prompt: 'work on change:eight-week-test' });
    at('T1', 'SessionStart', { session_id: 'dock-1', source: 'compact' });
    assert.deepEqual(
      seen().slice(1),
      ['browser --surface surface:1 navigate http://dash.test/session/dock-1'],
      'the bind brings the pane to the session, and a compacted session keeps its page as it is',
    );
    // /clear: the old session ends and parks the pane on the bridge; the next session leaves it there until it binds a change
    at('T1', 'SessionEnd', { session_id: 'dock-1', reason: 'clear' });
    at('T1', 'SessionStart', { session_id: 'dock-2', source: 'clear' });
    assert.deepEqual(
      seen().slice(2),
      [`browser --surface surface:1 navigate ${bridge}`],
      'a session with no subject leaves the pane on the bridge',
    );
    at('T1', 'UserPromptSubmit', { session_id: 'dock-2', prompt: 'work on change:eight-week-test' });
    assert.deepEqual(
      seen().slice(3),
      ['browser --surface surface:1 navigate http://dash.test/session/dock-2'],
      'the bind brings the pane to the session',
    );
    // a second terminal opens its own pane on the bridge, and its end closes only that one
    at('T2', 'SessionStart', { session_id: 'dock-3', source: 'startup' });
    at('T2', 'SessionEnd', { session_id: 'dock-3', reason: 'prompt_input_exit' });
    assert.deepEqual(seen().slice(4), [`browser open ${bridge}`, 'close-surface --surface surface:2']);
    // a pane the person closed: a new session in the workspace docks again, on the bridge, and its bind moves it there
    // (decision pjman-24/dock-off-switch)
    at('T1', 'SessionEnd', { session_id: 'dock-2', reason: 'clear' });
    assert.deepEqual(seen().slice(6), [`browser --surface surface:1 navigate ${bridge}`]);
    fs.writeFileSync(open, '');
    at('T1', 'SessionStart', { session_id: 'dock-4', source: 'clear' });
    at('T1', 'UserPromptSubmit', { session_id: 'dock-4', prompt: 'work on change:eight-week-test' });
    assert.deepEqual(seen().slice(7), [
      `browser open ${bridge}`,
      'browser --surface surface:1 navigate http://dash.test/session/dock-4',
    ]);
    // a parked pane closes with its terminal's session, as a followed one does
    at('T1', 'SessionEnd', { session_id: 'dock-4', reason: 'clear' });
    at('T1', 'SessionStart', { session_id: 'dock-5', source: 'clear' });
    at('T1', 'SessionEnd', { session_id: 'dock-5', reason: 'logout' });
    assert.deepEqual(seen().slice(9), [
      `browser --surface surface:1 navigate ${bridge}`,
      'close-surface --surface surface:1',
    ]);
    // a start on a change's branch: the pane opens on the bridge and follows the session as soon as the start binds the change
    git(['checkout', '-q', '-b', 'eight-week-test']);
    at('T1', 'SessionStart', { session_id: 'dock-6', source: 'startup' });
    assert.deepEqual(
      seen().slice(11),
      [`browser open ${bridge}`, 'browser --surface surface:1 navigate http://dash.test/session/dock-6'],
      'the branch gave the session its subject: the pane follows it',
    );
    // a pane left on an ended session (its end never reached the hook) is pointed at the bridge by the next start
    at('T1', 'SessionStart', { session_id: 'dock-7', source: 'startup' });
    assert.deepEqual(seen().slice(13), [
      `browser --surface surface:1 navigate ${bridge}`,
      'browser --surface surface:1 navigate http://dash.test/session/dock-7',
    ]);
    at('T1', 'SessionEnd', { session_id: 'dock-7', reason: 'logout' });
    // the agent's own bind (filing a change binds the run to it): a store write that binds nothing leaves the pane parked;
    // once the session holds a change, the next binding write brings the pane to the session (change:bind-moves-the-dock)
    git(['checkout', '-q', home]);
    at('T1', 'SessionStart', { session_id: 'dock-8', source: 'startup' });
    const pjmanBin = path.resolve(here, '..', '..', 'bin', 'pjman.js');
    const shell = (command: string) =>
      at('T1', 'PostToolUse', { session_id: 'dock-8', tool_name: 'Bash', tool_input: { command } });
    shell('pjman session log dock-8 "looked around"');
    assert.deepEqual(
      seen().slice(15),
      ['close-surface --surface surface:1', `browser open ${bridge}`],
      'an unbound session leaves the pane on the bridge',
    );
    execFileSync(
      process.execPath,
      [pjmanBin, 'session', 'bind', 'dock-8', 'change:eight-week-test', '--reason', 'created'],
      { cwd: project, env },
    );
    shell('pjman new change eight-week-test --name "…"');
    assert.deepEqual(
      seen().slice(17),
      ['browser --surface surface:1 navigate http://dash.test/session/dock-8'],
      'the agent bound a change: the pane follows the session',
    );
    shell('pjman session log dock-8 "again"');
    assert.equal(seen().length, 18, 'a binding taken up once is not taken up again');
    at('T1', 'SessionEnd', { session_id: 'dock-8', reason: 'logout' });
    // a parked pane the person browsed to another page: the clear sends it back to the bridge, since the dock records the
    // session followed and never the page shown; one already on the bridge, its pins in the url, is left as it is
    // (change:clear-returns-to-the-bridge)
    at('T1', 'SessionStart', { session_id: 'dock-9', source: 'startup' });
    const surface = fs.readFileSync(open, 'utf8').trim().split('\n').pop() as string;
    assert.deepEqual(seen().slice(19), [`browser open ${bridge}`]);
    browsed(surface, 'http://dash.test/session/dock-9?decision=decision:eight-week-test/x');
    at('T1', 'SessionEnd', { session_id: 'dock-9', reason: 'clear' });
    assert.deepEqual(
      seen().slice(20),
      [`browser --surface ${surface} navigate ${bridge}`],
      'a parked pane browsed away goes back to the bridge on a clear',
    );
    at('T1', 'SessionStart', { session_id: 'dock-10', source: 'clear' });
    browsed(surface, `${bridge}?hold=change:eight-week-test`);
    at('T1', 'SessionEnd', { session_id: 'dock-10', reason: 'clear' });
    at('T1', 'SessionStart', { session_id: 'dock-11', source: 'clear' });
    assert.equal(seen().length, 21, 'a pane already on the bridge keeps its page and its pins through a clear');
    at('T1', 'SessionEnd', { session_id: 'dock-11', reason: 'logout' });
    assert.deepEqual(
      seen().slice(21),
      [`close-surface --surface ${surface}`],
      'a parked pane closes with the session that ends without binding',
    );
    // a session with no project opens no pane, since there is no product to show; once a tool call resolves it to a
    // project and it binds a change, it gets its pane (change:pjman-24)
    const loose = fs.mkdtempSync(path.join(tmp, 'loose-'));
    const auto = path.join(tmp, 'auto');
    execFileSync(
      process.execPath,
      [
        pjmanBin,
        'new',
        'change',
        'loose-work',
        '--name',
        'Loose work',
        '--gist',
        'g',
        '--origin',
        'o',
        '--intent',
        'i',
        '--done-when',
        'd',
      ],
      { cwd: auto, env },
    );
    at('T3', 'SessionStart', { cwd: loose, session_id: 'dock-12', source: 'startup' });
    assert.equal(seen().length, 22, 'a session with no project opens no pane');
    at('T3', 'PostToolUse', {
      cwd: loose,
      session_id: 'dock-12',
      tool_name: 'Bash',
      tool_input: { command: `cd ${auto} && ls` },
    });
    at('T3', 'UserPromptSubmit', { cwd: loose, session_id: 'dock-12', prompt: 'work on change:loose-work' });
    assert.deepEqual(
      seen().slice(22),
      ['browser open http://dash.test/session/dock-12'],
      'resolved to a project and bound to a change, the session gets its pane',
    );
    at('T3', 'SessionEnd', { cwd: loose, session_id: 'dock-12', reason: 'logout' });

    // one pane per workspace (decision pjman-24/shared-pane): four tabs that start together open one pane
    const { promisify } = await import('node:util');
    const { execFile } = await import('node:child_process');
    const run = promisify(execFile);
    const wEnv = (tab: string) => ({
      ...env,
      PATH: `${cbin}:${(env as Record<string, string>).PATH}`,
      CMUX_BUNDLE_ID: 'com.cmuxterm.app',
      CMUX_WORKSPACE_ID: 'W1',
      CMUX_SURFACE_ID: tab,
    });
    const atW = (tab: string, event: string, input: Record<string, unknown>) =>
      execFileSync(process.execPath, [HOOK, event], {
        input: JSON.stringify({ cwd: project, ...input }),
        encoding: 'utf8',
        env: wEnv(tab),
      });
    const startW = async (tab: string, sid: string) => {
      const child = run(process.execPath, [HOOK, 'SessionStart'], { env: wEnv(tab) });
      child.child.stdin?.end(JSON.stringify({ cwd: project, session_id: sid, source: 'startup' }));
      await child;
    };
    const mark = seen().length;
    await Promise.all([startW('W1a', 'w-1'), startW('W1b', 'w-2'), startW('W1c', 'w-3'), startW('W1d', 'w-4')]);
    assert.deepEqual(seen().slice(mark), [`browser open ${bridge}`], 'tabs that start together open one pane');
    const pane = fs.readFileSync(open, 'utf8').trim().split('\n').pop() as string;
    // the pane goes to the session the person prompts, when it holds a change
    atW('W1a', 'UserPromptSubmit', { session_id: 'w-1', prompt: 'work on change:eight-week-test' });
    atW('W1b', 'UserPromptSubmit', { session_id: 'w-2', prompt: 'work on change:eight-week-test' });
    assert.deepEqual(seen().slice(mark + 1), [
      `browser --surface ${pane} navigate http://dash.test/session/w-1`,
      `browser --surface ${pane} navigate http://dash.test/session/w-2`,
    ]);
    // a tab binding in the background, and a prompt in a session with no change, leave it where it is
    execFileSync(
      process.execPath,
      [pjmanBin, 'session', 'bind', 'w-3', 'change:eight-week-test', '--reason', 'created'],
      { cwd: project, env },
    );
    atW('W1c', 'PostToolUse', {
      session_id: 'w-3',
      tool_name: 'Bash',
      tool_input: { command: 'pjman new change eight-week-test --name "…"' },
    });
    atW('W1d', 'UserPromptSubmit', { session_id: 'w-4', prompt: 'look around' });
    assert.equal(seen().length, mark + 3, 'a background bind and an unbound prompt never move the pane');
    // the session it shows ends: it goes to the most recently prompted session still holding a change
    atW('W1b', 'SessionEnd', { session_id: 'w-2', reason: 'prompt_input_exit' });
    assert.deepEqual(seen().slice(mark + 3), [`browser --surface ${pane} navigate http://dash.test/session/w-1`]);
    // a tab killed without its end reaching the hook is dropped: the pane goes to the session that holds a change
    fs.writeFileSync(terms, fs.readFileSync(terms, 'utf8').replace('W1a\n', ''));
    atW('W1d', 'SessionEnd', { session_id: 'w-4', reason: 'prompt_input_exit' });
    assert.deepEqual(seen().slice(mark + 4), [`browser --surface ${pane} navigate http://dash.test/session/w-3`]);
    // the person closes the pane: it stays closed while the workspace's sessions run
    fs.writeFileSync(open, fs.readFileSync(open, 'utf8').replace(`${pane}\n`, ''));
    atW('W1c', 'UserPromptSubmit', { session_id: 'w-3', prompt: 'work on change:eight-week-test' });
    atW('W1c', 'SessionStart', { session_id: 'w-3', source: 'compact' });
    assert.equal(seen().length, mark + 5, 'a closed pane is not reopened by a prompt or a compaction');
    // pjman open brings it back as the workspace's pane, which the dock then moves as its own
    const pjmanOpen = (...args: string[]) =>
      execFileSync(process.execPath, [pjmanBin, 'open', ...args], { cwd: project, encoding: 'utf8', env: wEnv('W1c') });
    assert.match(pjmanOpen('--session', 'w-3'), /^docked http:\/\/dash\.test\/session\/w-3/);
    const back = fs.readFileSync(open, 'utf8').trim().split('\n').pop() as string;
    assert.deepEqual(seen().slice(mark + 5), ['browser open http://dash.test/session/w-3']);
    pjmanOpen();
    assert.deepEqual(seen().slice(mark + 6), [`browser --surface ${back} navigate http://dash.test`]);
    atW('W1c', 'UserPromptSubmit', { session_id: 'w-3', prompt: 'work on change:eight-week-test' });
    assert.deepEqual(seen().slice(mark + 7), [`browser --surface ${back} navigate http://dash.test/session/w-3`]);
    // the workspace's last session closes it, and the dock is gone
    atW('W1c', 'SessionEnd', { session_id: 'w-3', reason: 'prompt_input_exit' });
    assert.deepEqual(seen().slice(mark + 8), [`close-surface --surface ${back}`]);
    assert.ok(!fs.existsSync(path.join(env.PJMAN_HOME, 'dock', 'W1.json')));
    // dock: false turns it off: a start opens nothing
    const cfg = path.join(env.PJMAN_HOME, 'config.yaml');
    const saved = fs.readFileSync(cfg, 'utf8');
    fs.writeFileSync(cfg, saved + 'dock: false\n');
    try {
      atW('W1a', 'SessionStart', { session_id: 'w-5', source: 'startup' });
      atW('W1a', 'UserPromptSubmit', { session_id: 'w-5', prompt: 'work on change:eight-week-test' });
      assert.equal(seen().length, mark + 9, 'dock: false opens no pane');
    } finally {
      fs.writeFileSync(cfg, saved);
    }
    // surfaces short of the dock open nothing either (change:store-first-surfaces), nor does no config at all
    for (const text of [saved.replace(/^surfaces:.*$/m, '') + 'surfaces: dashboard\n', null]) {
      if (text === null) fs.rmSync(cfg);
      else fs.writeFileSync(cfg, text);
      try {
        atW('W1a', 'SessionStart', { session_id: 'w-6', source: 'startup' });
        atW('W1a', 'UserPromptSubmit', { session_id: 'w-6', prompt: 'work on change:eight-week-test' });
        assert.equal(seen().length, mark + 9, `${text ? 'surfaces: dashboard' : 'no config'} opens no pane`);
      } finally {
        fs.writeFileSync(cfg, saved);
      }
    }
    // the hook reads the answer as the tool does: a trailing comment is no part of it, and a config with no answer (an
    // earlier pjman's) keeps the dock
    const noAnswer = saved.replace(/^surfaces:.*\n/m, '');
    for (const [text, what] of [
      [noAnswer + 'surfaces: dock # the whole dock\n', 'an answer with a comment'],
      [noAnswer, 'a config with no answer'],
    ]) {
      fs.writeFileSync(cfg, text);
      const n = seen().length;
      try {
        atW('W1a', 'SessionStart', { session_id: 'w-7', source: 'startup' });
        assert.ok(seen().length > n, `${what} docks`);
      } finally {
        atW('W1a', 'SessionEnd', { session_id: 'w-7', reason: 'prompt_input_exit' });
        fs.writeFileSync(cfg, saved);
      }
    }
  } finally {
    git(['checkout', '-q', home]);
    fs.rmSync(path.join(env.PJMAN_HOME, 'serve.json'), { force: true });
  }
});

test('the follow window: a prompt tells the dashboard the session; the start in the desktop app opens one window when told to (change:follow-window, change:desktop-app)', async () => {
  const { createServer } = await import('node:http');
  const { promisify } = await import('node:util');
  const { execFile } = await import('node:child_process');
  const run = promisify(execFile);
  const posts: { route: string; body: Record<string, unknown> }[] = [];
  let answer = { open: true };
  const dash = createServer((req, res) => {
    let text = '';
    req.on('data', (c: Buffer) => (text += c.toString()));
    req.on('end', () => {
      const route = (req.url ?? '').replace('/api/v1', '');
      posts.push({ route, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: route === '/follow/ensure' ? answer : {} }));
    });
  });
  await new Promise<void>((r) => dash.listen(0, '127.0.0.1', () => r()));
  const url = `http://127.0.0.1:${(dash.address() as { port: number }).port}`;
  const cfg = path.join(env.PJMAN_HOME, 'config.yaml');
  const savedCfg = fs.readFileSync(cfg, 'utf8');
  const serve = path.join(env.PJMAN_HOME, 'serve.json');
  const savedServe = fs.existsSync(serve) ? fs.readFileSync(serve, 'utf8') : null;
  const opened = path.join(tmp, 'opened.jsonl');
  try {
    fs.writeFileSync(cfg, savedCfg.replace('follow_window: false\n', ''));
    fs.writeFileSync(serve, JSON.stringify({ pid: process.pid, url }));
    // a prompt in a main session: the person is on it
    const prompt = execFile(process.execPath, [HOOK, 'UserPromptSubmit'], { env, encoding: 'utf8' });
    prompt.stdin?.end(JSON.stringify({ cwd: project, session_id: 'sess-a', prompt: 'hello' }));
    await new Promise((r) => prompt.on('exit', r));
    assert.deepEqual(
      posts.filter((p) => p.route === '/follow').map((p) => p.body.session),
      ['sess-a'],
    );
    // the detached half of a desktop start: told to open, it opens the window at /follow
    posts.length = 0;
    const fw = {
      ...env,
      PJMAN_FOLLOW_SESSION: 'sess-a',
      PJMAN_OPEN_LOG: opened,
      CLAUDE_CODE_ENTRYPOINT: 'claude-desktop',
    };
    await run(process.execPath, [HOOK, 'FollowWindow'], { cwd: project, env: fw, encoding: 'utf8' });
    assert.deepEqual(
      posts.map((p) => p.route),
      ['/follow', '/follow/ensure'],
    );
    const lines = fs
      .readFileSync(opened, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { url: string });
    assert.deepEqual(
      lines.map((l) => l.url),
      [`${url}/follow`],
    );
    // one is open already: nothing more is opened
    answer = { open: false, reason: 'open' } as unknown as { open: true };
    await run(process.execPath, [HOOK, 'FollowWindow'], { cwd: project, env: fw, encoding: 'utf8' });
    assert.equal(fs.readFileSync(opened, 'utf8').trim().split('\n').length, 1);
    // a session's start: in a plain terminal no window is asked for, in the desktop app one is (decision
    // desktop-app/desktop-view); the start hands the opening to a detached copy of the hook, so it is waited for
    answer = { open: true };
    fs.rmSync(opened, { force: true });
    const start = async (extra: Record<string, string>, sid: string, tries: number) => {
      posts.length = 0;
      execFileSync(process.execPath, [HOOK, 'SessionStart'], {
        input: JSON.stringify({ cwd: project, session_id: sid, source: 'startup' }),
        encoding: 'utf8',
        env: { ...env, PJMAN_OPEN_LOG: opened, ...extra },
      });
      for (let i = 0; i < tries && !fs.existsSync(opened); i++) await new Promise((r) => setTimeout(r, 100));
    };
    await start({ CLAUDE_CODE_ENTRYPOINT: 'cli' }, 'sess-term', 10);
    assert.equal(fs.existsSync(opened), false);
    assert.deepEqual(
      posts.filter((p) => p.route === '/follow/ensure'),
      [],
    );
    await start({ CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' }, 'sess-desk', 100);
    assert.deepEqual(
      fs
        .readFileSync(opened, 'utf8')
        .trim()
        .split('\n')
        .map((l) => (JSON.parse(l) as { url: string }).url),
      [`${url}/follow`],
    );
    assert.ok(posts.some((p) => p.route === '/follow' && p.body.session === 'sess-desk'));
  } finally {
    fs.writeFileSync(cfg, savedCfg);
    if (savedServe === null) fs.rmSync(serve, { force: true });
    else fs.writeFileSync(serve, savedServe);
    dash.close();
  }
});

// last: the changes it files lengthen the board every later start injects
test('the refusals print a decision command that runs; after an unbind the hook follows the record, a change taken before included (change:pjman-23)', () => {
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [path.resolve(here, '..', '..', 'bin', 'pjman.js'), ...args], {
      cwd: project,
      encoding: 'utf8',
      env,
    });
  for (const slug of ['abc-1', 'abc-2']) {
    change(store, slug, { title: slug, summary: 's', writer: 'person:tester' });
    step(store, `change:${slug}`, 'add', undefined, { text: 'first' });
  }
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-ub', ...input });
  const shell = (...args: string[]) => {
    cli(...args);
    at('PostToolUse', { tool_name: 'Bash', tool_input: { command: `pjman ${args.join(' ')}` } });
  };
  const wrote = () =>
    at('PostToolUse', { tool_name: 'Write', tool_input: { file_path: path.join(project, 'src/ub.ts') } });
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'work change:abc-1' });
  // the agent binds a second change, then backs it out: the hook goes back to the first, which it had taken before
  shell('session', 'bind', 'sess-ub', 'change:abc-2');
  at('UserPromptSubmit', { prompt: 'go' });
  wrote();
  let reason = (JSON.parse(at('Stop', { last_assistant_message: 'Wrote.' })) as { reason: string }).reason;
  assert.match(reason, /^pjman: change:abc-2 has /);
  at('Stop', { last_assistant_message: 'Wrote.', stop_hook_active: true });
  shell('session', 'unbind', 'sess-ub', 'change:abc-2');
  at('UserPromptSubmit', { prompt: 'go' });
  wrote();
  reason = (JSON.parse(at('Stop', { last_assistant_message: 'Which one?\n- a\n- b' })) as { reason: string }).reason;
  assert.match(reason, /^pjman: change:abc-1 has /);
  // both refusals print the decision command as the tool takes it, and it runs as printed
  const printed = [...reason.matchAll(/pjman decision (\S+)\/<slug>/g)].map((m) => m[1]);
  assert.deepEqual(printed, ['abc-1', 'abc-1']);
  cli(
    'decision',
    `${printed[0]}/which-one`,
    '--name',
    'Which one',
    '--gist',
    'g',
    '--question',
    'q',
    '--option',
    'a=A',
    '--option',
    'b=B',
    '--recommend',
    'a=why',
  );
  assert.ok(loadStore(store).byKey.has('decision:project/abc-1/which-one'));
  at('Stop', { last_assistant_message: 'Which one?\n- a\n- b', stop_hook_active: true });
  // the last change backed out: the hook holds none, and a turn that wrote code is not judged on a change (only, now that
  // the session has neither change nor name, sent back to name it: change:pjman-20)
  shell('session', 'unbind', 'sess-ub', 'change:abc-1');
  at('UserPromptSubmit', { prompt: 'go' });
  wrote();
  reason = (JSON.parse(at('Stop', { last_assistant_message: 'Wrote more.' })) as { reason: string }).reason;
  assert.match(reason, /^pjman: this session has no change and no name/);
  assert.ok(!/not at a resting point/.test(reason));
});

test('a session bound to no change that ran a tool is sent back once to be named; a named or bound one, or a subagent, is not (change:pjman-20)', () => {
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [path.resolve(here, '..', '..', 'bin', 'pjman.js'), ...args], {
      cwd: project,
      encoding: 'utf8',
      env,
    });
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-q', ...input });
  const passes = (out: string, what: string) => assert.ok(!/"decision":"block"/.test(out), `${what}: ${out}`);
  const read = () =>
    at('PostToolUse', { tool_name: 'Read', tool_input: { file_path: path.join(project, 'README.md') } });
  at('SessionStart', { source: 'startup' });
  pullAs(at, 'sess-q');
  // a turn that only talked ends where it likes, named or not
  at('UserPromptSubmit', { prompt: 'what does the stop hook do?' });
  passes(at('Stop', { last_assistant_message: 'It judges the turn.' }), 'a turn that ran no tool');
  // a turn of questions that ran a tool, with no change and no name: refused once, handed the naming command
  at('UserPromptSubmit', { prompt: 'and where does it live?' });
  read();
  const out = at('Stop', { last_assistant_message: 'In the adapter.' });
  assert.match(out, /"decision":"block"/);
  const reason = (JSON.parse(out) as { reason: string }).reason;
  assert.match(reason, /^pjman: this session has no change and no name/);
  assert.match(reason, /pjman session name sess-q "<one to four words>" --kind review\|backlog\|chat\|other/);
  assert.match(reason, /one to four words/);
  passes(at('Stop', { last_assistant_message: 'In the adapter.', stop_hook_active: true }), 'the marked retry');
  // named through the shell, as the refusal says: the record says so, and the stop passes from then on
  at('UserPromptSubmit', { prompt: 'thanks' });
  cli('session', 'name', 'sess-q', 'Stop hook questions', '--kind', 'chat');
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'pjman session name sess-q "Stop hook questions" --kind chat' },
  });
  passes(at('Stop', { last_assistant_message: 'Named.' }), 'the session named this turn');
  at('UserPromptSubmit', { prompt: 'one more' });
  read();
  passes(at('Stop', { last_assistant_message: 'Read it.' }), 'a named session');
  const rec = loadStore(store).byKey.get('session:sess-q')![0];
  assert.equal(rec.data.name, 'Stop hook questions');
  // a bound session is judged on its change, never on a name
  const bound = (event: string, input: Record<string, unknown> = {}) =>
    hook(event, { session_id: 'sess-qb', ...input });
  bound('SessionStart', { source: 'startup' });
  bound('UserPromptSubmit', { prompt: 'look at change:eight-week-test' });
  bound('PostToolUse', { tool_name: 'Read', tool_input: { file_path: path.join(project, 'README.md') } });
  passes(bound('Stop', { last_assistant_message: 'Read it.' }), 'a bound session');
  // a subagent is never refused
  hook('SubagentStart', { agent_id: 'sub-q', agent_type: 'Explore' });
  hook('PostToolUse', {
    agent_id: 'sub-q',
    tool_name: 'Read',
    tool_input: { file_path: path.join(project, 'README.md') },
  });
  passes(hook('SubagentStop', { agent_id: 'sub-q', last_assistant_message: 'Found it.' }), 'a subagent');
});

test('a turn arms the repository sync for a commit, merge or pull, not for one that only asks or backs out', () => {
  const sid = 'sess-moves';
  const armed = (command: string): boolean => {
    const file = path.join(env.PJMAN_HOME, 'claude-code', 'state', `${sid}.json`);
    const st = JSON.parse(fs.readFileSync(file, 'utf8')) as { committed?: number };
    fs.writeFileSync(file, JSON.stringify({ ...st, committed: 0 }));
    hook('PostToolUse', { session_id: sid, tool_name: 'Bash', tool_input: { command } });
    return Boolean((JSON.parse(fs.readFileSync(file, 'utf8')) as { committed?: number }).committed);
  };
  hook('SessionStart', { session_id: sid, source: 'startup' });
  hook('PostToolUse', { session_id: sid, tool_name: 'Bash', tool_input: { command: 'ls' } });
  for (const yes of [
    'git commit -m "feat: x"',
    'git -C ../web merge --no-ff cart',
    'git rebase main',
    'git rebase --continue',
    'git pull',
    'gh pr merge 12 --squash',
    'git commit --help; git commit -m x',
    'git commit -m "drop the --dry-run flag"',
  ])
    assert.equal(armed(yes), true, yes);
  for (const no of [
    'git commit --help',
    'git rebase --abort',
    'git merge --abort && git status',
    'git commit --dry-run',
    'git pull -h',
    'git log --grep commit',
  ])
    assert.equal(armed(no), false, no);
});

test('an edit or a store write before the pull is held once with the pull named in a line; a pull seen in the shell lets them through; compaction re-arms with the rules', () => {
  const at = (event: string, input: Record<string, unknown>) => hook(event, { session_id: 'sess-g', ...input });
  const held = (out: string) =>
    (JSON.parse(out) as { hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string } })
      .hookSpecificOutput;
  at('SessionStart', { source: 'startup' });
  assert.equal(at('PreToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' } }), '', 'a read passes');
  const first = held(at('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: 'a.ts' } }));
  assert.equal(first.permissionDecision, 'deny');
  assert.equal(first.permissionDecisionReason, 'pjman: this edit was held once: run `pjman brief` first, then retry.');
  assert.equal(at('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: 'a.ts' } }), '', 'the retry passes');
  // compaction: due again, with the rules; a subagent goes by its parent's pull
  at('SessionStart', { source: 'compact' });
  const sub = held(
    at('PreToolUse', { agent_id: 'sub-g', tool_name: 'Bash', tool_input: { command: 'pjman set x a=b' } }),
  );
  assert.equal(
    sub.permissionDecisionReason,
    'pjman: this store write was held once: run `pjman brief --rules` first, then retry.',
    'the rules again after compaction, named, not carried',
  );
  assert.equal(at('PreToolUse', { tool_name: 'Write', tool_input: {} }), '', 'held once for the run, then allowed');
  // a pull the session ran itself, seen in what the shell printed
  at('SessionStart', { source: 'resume' });
  at('PostToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'pjman brief --rules' },
    tool_response: {
      stdout: '# pjman\n\nrules\n\npjman: this run is session:sess-g; records it writes carry that session.\n',
    },
  });
  assert.equal(at('PreToolUse', { tool_name: 'Edit', tool_input: {} }), '', 'pulled: nothing held');
});

test("a turn that ran shell commands without the pull is not held at the stop; a subagent's pull counts for its parent", () => {
  const at = (event: string, input: Record<string, unknown>) => hook(event, { session_id: 'sess-s', ...input });
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'look around' });
  at('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, tool_response: { stdout: '' } });
  // held only for its name (the unnamed check), never for the pull
  assert.doesNotMatch(at('Stop', { last_assistant_message: 'done' }), /pulled its brief|# pjman/);
  // a bound session that only read through the shell, unpulled, passes the stop
  const b = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-sb', ...input });
  b('SessionStart', { source: 'startup' });
  b('UserPromptSubmit', { prompt: 'look at change:eight-week-test' });
  b('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'git status' }, tool_response: { stdout: '' } });
  assert.equal(b('Stop', { last_assistant_message: 'Clean.' }), '');
  // the subagent pulls: the parent's next edit passes
  at('PostToolUse', {
    agent_id: 'sub-s',
    tool_name: 'Bash',
    tool_input: { command: 'pjman brief --rules' },
    tool_response: { stdout: '# pjman\n\npjman: this run is session:sess-s; records it writes carry that session.\n' },
  });
  assert.equal(at('PreToolUse', { tool_name: 'Edit', tool_input: {} }), '');
});

test('the turn notice is said once, and again after a pull or a new run; it arms the gate again', () => {
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-n', ...input });
  at('SessionStart', { source: 'startup' });
  pullAs(at, 'sess-n');
  const notice = 'pjman: bound to change:eight-week-test · run `pjman brief` before writing';
  assert.equal(context(at('UserPromptSubmit', { prompt: 'work on change:eight-week-test' })), notice);
  assert.equal(at('UserPromptSubmit', { prompt: 'more' }), '', 'said once');
  at('SessionStart', { source: 'resume' });
  assert.equal(context(at('UserPromptSubmit', { prompt: 'more' })), notice, 'a new run says it again');
  // a pull seen in the shell lets the same notice be said again (the watermark here stands where it was)
  pullAs(at, 'sess-n', 'change:eight-week-test');
  assert.equal(context(at('UserPromptSubmit', { prompt: 'more' })), notice, 'said again after a pull');
  const gate = JSON.parse(at('PreToolUse', { tool_name: 'Edit', tool_input: {} })) as {
    hookSpecificOutput: { permissionDecision: string };
  };
  assert.equal(gate.hookSpecificOutput.permissionDecision, 'deny', 'the notice armed the gate again');
});

test('an unbound, unnamed session that ran shell commands unpulled is asked only for its name at the stop, never handed the brief', () => {
  const at = (event: string, input: Record<string, unknown> = {}) => hook(event, { session_id: 'sess-u', ...input });
  at('SessionStart', { source: 'startup' });
  at('UserPromptSubmit', { prompt: 'look around' });
  at('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, tool_response: { stdout: '' } });
  const stop = JSON.parse(at('Stop', { last_assistant_message: 'done' })) as { reason: string };
  assert.match(stop.reason, /^pjman: this session has no change and no name/);
  assert.ok(!/# pjman|pulled its brief/.test(stop.reason), stop.reason);
  assert.ok(stop.reason.split('\n').length <= 3, 'a refusal fits in a few lines');
});
