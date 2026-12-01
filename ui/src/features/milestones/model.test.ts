import { describe, expect, it } from 'vitest';
import type { ChangeContext, ChangeRow } from '@/data/contract';
import {
  beneathOf,
  childrenFold,
  childrenHead,
  childrenInOrder,
  childSegments,
  figuresOf,
  frameOf,
  indexLine,
  milestoneBar,
  milestonesIndex,
  stagesFold,
  stepSegments,
} from './model';
import { inFlight, inFlightTree } from '@/features/feature-lens/model';

type Child = ChangeContext['children'][number];
const child = (key: string, status: string, created = '2026-11-01'): Child =>
  ({ key: `change:p/${key}`, name: key, status, created, data: {} }) as unknown as Child;
const row = (key: string, o: Partial<ChangeRow> = {}): ChangeRow =>
  ({
    key: `change:p/${key}`,
    name: key,
    status: 'open',
    features: [],
    waiting: 0,
    decided: 0,
    live: false,
    children: 0,
    needs: [],
    stale: false,
    ...o,
  }) as ChangeRow;
const rowsOf = (...rows: ChangeRow[]) => new Map(rows.map((r) => [r.key, r]));

describe('the children as the plan', () => {
  const children = [child('b', 'active'), child('a', 'done', '2026-10-30'), child('c', 'open'), child('d', 'dropped')];
  const rows = rowsOf(
    row('a', { status: 'done', position: 1, childOrder: 0, moved: '2026-11-07T00:00:00Z' }),
    row('b', {
      status: 'active',
      position: 3,
      childOrder: 2,
      plan: { done: 1, total: 4 },
      step: { n: 2, text: 'draw', state: 'active' },
    }),
    row('c', { status: 'open', position: 2, childOrder: 1, blockedOn: 'Public' }),
    row('d', { status: 'dropped', childOrder: 3 }),
  );
  it("orders the children by the rows' work order and reads each with the product's row", () => {
    const list = childrenInOrder(children, rows, [{ on: 'change:p/b' }], [{ change: 'change:p/c' }]);
    expect(list.map((c) => c.key.split('/')[1])).toEqual(['a', 'c', 'b', 'd']);
    const b = list.find((c) => c.key.endsWith('/b'))!;
    expect(b.live).toBe(true);
    expect(b.step?.text).toBe('draw');
    expect(list.find((c) => c.key.endsWith('/c'))!.waits).toBe(1);
    expect(list.find((c) => c.key.endsWith('/c'))!.blockedOn).toBe('Public');
  });
  it('reads the order the work can run before the roadmap (decision milestone-order/order-rule)', () => {
    const ordered = rowsOf(
      row('a', { status: 'done', position: 1, childOrder: 2 }),
      row('b', { status: 'active', position: 3, childOrder: 0 }),
      row('c', { status: 'open', position: 2, childOrder: 1 }),
      row('d', { status: 'dropped', childOrder: 3 }),
    );
    expect(childrenInOrder(children, ordered).map((c) => c.key.split('/')[1])).toEqual(['b', 'c', 'a', 'd']);
  });
  it("keeps the context's order when a child has no row to place it", () => {
    const partial = rowsOf(row('a', { childOrder: 1 }), row('b', { childOrder: 0 }));
    const given = [child('c', 'open'), child('a', 'open'), child('b', 'open')];
    expect(childrenInOrder(given, partial).map((c) => c.key.split('/')[1])).toEqual(['c', 'a', 'b']);
  });
  it('folds what is behind the work under one line and marks the next child after the open one', () => {
    const list = childrenInOrder(children, rows);
    const fold = childrenFold(list, 'change:p/b', Date.parse('2026-11-08T00:00:00Z'));
    expect(fold.behind.map((c) => c.status)).toEqual(['done', 'dropped']);
    expect(fold.shown.map((c) => c.key.split('/')[1])).toEqual(['c', 'b']);
    expect(fold.sum).toBe('1 done · 1 dropped · last a, 1 d ago');
    // nothing follows b, so the next wraps to the first not behind
    expect(fold.next).toBe('change:p/c');
    expect(childrenFold(list).next).toBe('change:p/c');
    expect(childrenFold(list, 'change:p/c').next).toBe('change:p/b');
  });
  it('heads the list and draws a segment a child, the open one on', () => {
    const list = childrenInOrder(children, rows);
    expect(childrenHead(list, 'change:p/b', 'change:p/c')).toBe('1 of 3 done · the one in work open · next: c');
    expect(childSegments(list, 'change:p/b')).toEqual(['done', 'on', 'open']);
    const mixed = ['open', 'done', 'blocked', 'review', 'done', 'active', 'planning', 'dropped', 'open'].map(
      (s, i) => childrenInOrder([child(String(i), s)], new Map())[0]!,
    );
    expect(childSegments(mixed, 'change:p/0')).toEqual([
      'done',
      'done',
      'on',
      'review',
      'active',
      'planning',
      'blocked',
      'open',
    ]);
    expect(childrenHead(childrenInOrder([child('a', 'done')], new Map()))).toBe('1 of 1 done · every child done');
  });
  it("draws the open child's steps from its row", () => {
    expect(stepSegments({ plan: { done: 1, total: 4 }, step: { n: 2, text: '', state: 'active' } })).toEqual([
      'done',
      'on',
      'open',
      'open',
    ]);
    // step 2 dropped, step 3 active: the step's number counts the dropped one, the bar does not
    expect(stepSegments({ plan: { done: 1, total: 3 }, step: { n: 3, text: '', state: 'active' } })).toEqual([
      'done',
      'on',
      'open',
    ]);
    // steps 1 and 3 done, step 2 active: the one on still shows
    expect(stepSegments({ plan: { done: 2, total: 3 }, step: { n: 2, text: '', state: 'active' } })).toEqual([
      'done',
      'done',
      'on',
    ]);
    expect(stepSegments({ plan: { done: 1, total: 3 }, step: { n: 2, text: '', state: 'open' } })).toEqual([
      'done',
      'open',
      'open',
    ]);
    expect(stepSegments({ plan: { done: 2, total: 2 } })).toEqual(['done', 'done']);
    expect(stepSegments({})).toEqual([]);
  });
});

describe('what is beneath a milestone', () => {
  const rows = rowsOf(
    row('m', {
      kind: 'milestone',
      children: 2,
      progress: { done: 1, total: 2 },
      moved: '2026-11-06T00:00:00Z',
      target: '2026-12-01',
    }),
    row('a', { parent: 'change:p/m', status: 'done', moved: '2026-11-07T00:00:00Z' }),
    row('n', {
      parent: 'change:p/m',
      kind: 'milestone',
      children: 1,
      status: 'blocked',
      moved: '2026-11-05T00:00:00Z',
    }),
    row('g', { parent: 'change:p/n', status: 'active', moved: '2026-11-08T00:00:00Z' }),
    row('x', { status: 'active' }),
  );
  it('walks the children all the way down', () => {
    expect([...beneathOf('change:p/m', rows.values())].toSorted()).toEqual(['change:p/a', 'change:p/g', 'change:p/n']);
    expect(beneathOf('change:p/x', rows.values()).size).toBe(0);
  });
  it('reads the figures over everything beneath', () => {
    const f = figuresOf(
      'change:p/m',
      rows,
      [{ on: 'change:p/g' }, { on: 'change:p/x' }],
      [{ change: 'change:p/n' }, { change: 'change:p/x' }],
    );
    expect(f).toEqual({
      progress: { done: 1, total: 2 },
      live: 1,
      waits: 1,
      blocked: 1,
      moved: '2026-11-08T00:00:00Z',
      target: '2026-12-01',
    });
    const bar = milestoneBar(f, Date.parse('2026-11-08T01:00:00Z'));
    expect(bar.parts).toEqual([
      '1 session on it beneath now',
      '1 blocked beneath',
      'last touched 1 h ago',
      'target 2026-12-01',
    ]);
    expect(bar.waits).toBe('1 waits on you');
    expect(bar.alarm).toBe(true);
    expect(milestoneBar({ progress: { done: 0, total: 0 }, live: 0, waits: 0, blocked: 0 }).parts).toEqual([
      'nobody on it now',
    ]);
  });
  it('reads a milestone with nothing beneath it as itself, from the row the server sends', () => {
    // the scope row of a milestone with no child, or only dropped ones, carries 0 of 0
    const lone = rowsOf(
      row('solo', { kind: 'milestone', status: 'done', progress: { done: 0, total: 0 } }),
      row('gone', { parent: 'change:p/solo', status: 'dropped' }),
      row('empty', { kind: 'milestone', progress: { done: 0, total: 0 } }),
      row('off', { kind: 'milestone', status: 'dropped', progress: { done: 0, total: 0 } }),
    );
    const f = figuresOf('change:p/solo', lone, [{ on: 'change:p/solo' }], []);
    expect(f.progress).toEqual({ done: 1, total: 1 });
    expect(f.alone).toBe(true);
    expect(milestoneBar(f).parts[0]).toBe('1 session on it now');
    expect(figuresOf('change:p/empty', lone, [], []).progress).toEqual({ done: 0, total: 1 });
    expect(figuresOf('change:p/off', lone, [], []).progress).toEqual({ done: 0, total: 0 });
    expect(figuresOf('change:p/m', rows, [], []).alone).toBeUndefined();
    // a page read before the product's rows arrive says nothing of the milestone itself
    expect(figuresOf('change:p/solo', new Map(), [], [])).toMatchObject({ progress: { done: 0, total: 0 } });
    expect(figuresOf('change:p/solo', new Map(), [], []).alone).toBeUndefined();
  });
  it('draws a childless milestone child on its parent by its own status', () => {
    const kids = [child('ms-done', 'done'), child('ms-open', 'open')];
    const lone = rowsOf(
      row('ms-done', { kind: 'milestone', status: 'done', progress: { done: 0, total: 0 } }),
      row('ms-open', { kind: 'milestone', progress: { done: 0, total: 0 } }),
    );
    const list = childrenInOrder(kids, lone);
    expect(list.find((c) => c.key === 'change:p/ms-done')!.milestone).toEqual({ done: 1, total: 1 });
    expect(list.find((c) => c.key === 'change:p/ms-open')!.milestone).toEqual({ done: 0, total: 1 });
    // the page's fresh status stands over the product's row; the Children head counts none as words
    expect(figuresOf('change:p/ms-open', lone, [], [], 'done').progress).toEqual({ done: 1, total: 1 });
    expect(childrenHead([])).toBe('no children yet');
    expect(childrenHead(childrenInOrder([child('x', 'dropped')], new Map()))).toBe('no children but 1 dropped one');
  });
  it('frames a session by the last milestone it bound that stands over the shown change', () => {
    expect(frameOf(['change:p/m'], 'change:p/g', rows)).toBe('change:p/m');
    expect(frameOf(['change:p/m', 'change:p/n'], 'change:p/g', rows)).toBe('change:p/n');
    expect(frameOf(['change:p/m'], 'change:p/m', rows)).toBe('change:p/m');
    expect(frameOf(['change:p/m'], 'change:p/x', rows)).toBeUndefined();
    expect(frameOf(['change:p/a'], 'change:p/a', rows)).toBeUndefined();
    expect(frameOf([], 'change:p/g', rows)).toBeUndefined();
  });
  it("frames the dock by the shown change's own milestone, bound or not", () => {
    expect(frameOf([], 'change:p/a', rows, true)).toBe('change:p/m');
    expect(frameOf([], 'change:p/m', rows, true)).toBe('change:p/m');
    expect(frameOf([], 'change:p/x', rows, true)).toBeUndefined();
    // a milestone the session bound over it still frames it first
    expect(frameOf(['change:p/m'], 'change:p/g', rows, true)).toBe('change:p/m');
  });
});

describe('the index', () => {
  const changes = [
    row('m', {
      kind: 'milestone',
      children: 2,
      status: 'open',
      progress: { done: 1, total: 2 },
      moved: '2026-11-06T00:00:00Z',
    }),
    row('a', { parent: 'change:p/m', status: 'done' }),
    row('b', { parent: 'change:p/m', status: 'active', position: 1, live: true }),
    row('k', {
      kind: 'milestone',
      children: 1,
      status: 'active',
      progress: { done: 0, total: 1 },
      moved: '2026-11-08T00:00:00Z',
    }),
    row('c', { parent: 'change:p/k', status: 'planning' }),
    row('old', {
      kind: 'milestone',
      children: 1,
      status: 'done',
      progress: { done: 1, total: 1 },
      moved: '2026-11-01T00:00:00Z',
    }),
    row('o', { parent: 'change:p/old', status: 'done' }),
    row('leaf', { status: 'active' }),
  ];
  it('lists the milestones in flight nearest to done first, the done apart, with the next thing on each', () => {
    const ix = milestonesIndex({ changes, sessions: [], waitingOn: [{ change: 'change:p/c' }] });
    expect(ix.inFlight.map((m) => m.name)).toEqual(['m', 'k']);
    expect(ix.done.map((m) => m.name)).toEqual(['old']);
    expect(ix.inFlight[0]!.next).toEqual({ key: 'change:p/b', name: 'b', live: true });
    expect(ix.inFlight[1]!.next).toEqual({ key: 'change:p/c', name: 'c', live: false });
    expect(ix.inFlight[1]!.waits).toBe(1);
    expect(indexLine(ix.inFlight[1]!)).toEqual({ parts: ['0 of 1 done'], waits: '1 waits on you', blocked: undefined });
  });
});

describe('nested milestones in the index (change:nested-milestones)', () => {
  const changes = [
    row('loop', { kind: 'milestone', progress: { done: 2, total: 4 } }),
    row('s1', { kind: 'milestone', parent: 'change:p/loop', position: 2, progress: { done: 0, total: 1 } }),
    row('s2', {
      kind: 'milestone',
      parent: 'change:p/loop',
      status: 'done',
      position: 1,
      progress: { done: 0, total: 0 },
    }),
    row('s3', { kind: 'milestone', parent: 'change:p/loop', status: 'dropped' }),
    row('w1', { parent: 'change:p/s1' }),
    row('older', { kind: 'milestone' }),
    row('done-goal', { kind: 'milestone', status: 'done' }),
    row('d1', { kind: 'milestone', parent: 'change:p/done-goal', status: 'done' }),
  ];
  const ix = milestonesIndex({ changes, sessions: [], waitingOn: [] });
  it('lists the top level only; a stage is on its parent, in its order, dropped left out', () => {
    expect(ix.inFlight.map((m) => m.name)).toEqual(['loop', 'older']);
    expect(ix.done.map((m) => m.name)).toEqual(['done-goal']);
    expect(ix.inFlight[0]!.stages.map((s) => s.name)).toEqual(['s2', 's1']);
    expect(ix.inFlight[0]!.stages[1]!.next?.name).toBe('w1');
    expect(ix.inFlight[1]!.stages).toEqual([]);
    // a done stage with nothing beneath it reads 1 of 1, an open one with nothing beneath it 0 of 1
    expect(ix.inFlight[0]!.stages.map((s) => [s.name, s.progress])).toEqual([
      ['s2', { done: 1, total: 1 }],
      ['s1', { done: 0, total: 1 }],
    ]);
  });
  it('draws the stages in the order the work can run before the roadmap', () => {
    const ordered = changes.map((r) =>
      r.key === 'change:p/s1' ? { ...r, childOrder: 0 } : r.key === 'change:p/s2' ? { ...r, childOrder: 1 } : r,
    );
    const ix3 = milestonesIndex({ changes: ordered, sessions: [], waitingOn: [] });
    expect(ix3.inFlight[0]!.stages.map((s) => s.name)).toEqual(['s1', 's2']);
  });
  it('folds the done stages', () => {
    const fold = stagesFold(ix.inFlight[0]!.stages);
    expect(fold.shown.map((s) => s.name)).toEqual(['s1']);
    expect(fold.done.map((s) => s.name)).toEqual(['s2']);
  });
  it("the filter's milestones in flight are the top level; its picker lists the stages beneath, indented", () => {
    expect(inFlight(changes).map((r) => r.name)).toEqual(['loop', 'older']);
    expect(inFlightTree(changes).map(({ row: r, depth }) => [r.name, depth])).toEqual([
      ['loop', 0],
      ['s1', 1],
      ['older', 0],
    ]);
  });
  it('an open stage under a done parent is a goal of its own; a stage two deep sits on its stage', () => {
    const more = [
      ...changes,
      row('late', { kind: 'milestone', parent: 'change:p/done-goal' }),
      row('deep', { kind: 'milestone', parent: 'change:p/s1' }),
    ];
    const ix2 = milestonesIndex({ changes: more, sessions: [], waitingOn: [] });
    expect(ix2.inFlight.map((m) => m.name)).toContain('late');
    expect(ix2.done.find((m) => m.name === 'done-goal')!.stages.map((s) => s.name)).toEqual(['d1']);
    const s1 = ix2.inFlight.find((m) => m.name === 'loop')!.stages.find((s) => s.name === 's1')!;
    expect(s1.stages.map((s) => s.name)).toEqual(['deep']);
  });
});
