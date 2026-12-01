// The milestone's model (change:milestone-detail; decisions children-in-order, milestone-leads-the-dock,
// milestones-on-the-rail): what the milestone page, the dock framed by a milestone and the Milestones index read, as
// pure derivations. A milestone's children are its plan: in the milestone's order, the done folded under one line at
// the top, the child in work opened, the next one marked. The milestone bar is the change bar read over everything
// beneath: children done, who is on it beneath now, what waits and what is blocked beneath, last touched, target. The
// index is the milestones in flight nearest to done first, each with the same figures, the done folded; a milestone
// beneath another is a stage of it, drawn on its parent's card.
import type { ChangeContext, ChangeRow, LiveSession, WaitingDecision } from '@/data/contract';
import type { Segment } from '@/features/change/model';
import { waitsLine } from '@/features/change/model';
import { agoWords, plural } from '@/lib/format';
import { short } from '@/lib/keys';
import { isAlone, milestoneProgress } from '@/lib/milestone';

type Child = ChangeContext['children'][number];

/** A child as the children list draws it: the record's row and what the product's rows know of it. */
export interface ChildView {
  key: string;
  name: string;
  gist?: string;
  /** `bug` for a reported fault, as the row says. */
  kind?: string;
  status: string;
  /** Done or dropped: behind the work, folded. */
  behind: boolean;
  /** A session is on it now. */
  live: boolean;
  /** Decisions waiting on the person on it. */
  waits: number;
  blockedOn?: string;
  /** The child is itself a milestone: the work beneath it done over the work beneath it, or itself (progressOfRow). */
  milestone?: { done: number; total: number };
  /** The plan's progress and the step the work stands on, as the product's rows carry them. */
  plan?: { done: number; total: number };
  step?: ChangeRow['step'];
  moved?: string;
  position?: number;
  /** Its place among its siblings in the order the work can run (decision milestone-order/order-rule). */
  childOrder?: number;
  created?: string;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const BEHIND = new Set(['done', 'dropped']);

/** The children in the order the work can run (decision milestone-order/order-rule): what they depend on first, then
 *  the roadmap's position, then creation. The server derives it: the product's rows carry it as childOrder, and the
 *  change context lists the children in it, which stands when a child has no row here. Each read with the product's
 *  row for it when there is one, the sessions on it and the decisions waiting on it. */
export function childrenInOrder(
  children: readonly Child[],
  rows: ReadonlyMap<string, ChangeRow>,
  sessions: readonly Pick<LiveSession, 'on'>[] = [],
  waiting: readonly Pick<WaitingDecision, 'change'>[] = [],
): ChildView[] {
  const on = new Set(sessions.map((s) => s.on).filter(Boolean));
  const list = children.map((c): ChildView => {
    const r = rows.get(c.key);
    const status = c.status ?? r?.status ?? 'open';
    return {
      key: c.key,
      name: c.name ?? r?.name ?? c.gist ?? r?.gist ?? short(c.key),
      gist: c.gist ?? r?.gist,
      kind: r?.kind,
      status,
      behind: BEHIND.has(status),
      live: on.has(c.key) || !!r?.live,
      waits: waiting.filter((d) => d.change === c.key).length || (r?.waiting ?? 0),
      blockedOn: r?.blockedOn ?? str(c.data?.['blocked-on']),
      milestone: r?.kind === 'milestone' ? progressOfRow({ ...r, status }) : undefined,
      plan: r?.plan,
      step: r?.step,
      moved: r?.moved,
      position: r?.position,
      childOrder: r?.childOrder,
      created: c.created ?? r?.created,
    };
  });
  // every child with its place from the rows: read them (fresher than the context); one without, the context's order
  return list.every((c) => c.childOrder !== undefined) ? list.toSorted((a, b) => a.childOrder! - b.childOrder!) : list;
}

/** The fold (decision children-in-order): what is behind the work, the done and the dropped, folds under one line at
 *  the top; the rest are shown in order. The next child is the first not behind after the open one, wrapping to the
 *  first when nothing follows; with no open child, the first not behind. */
export function childrenFold(
  list: readonly ChildView[],
  open?: string,
  now = Date.now(),
): { behind: ChildView[]; shown: ChildView[]; sum?: string; next?: string } {
  const behind = list.filter((c) => c.behind);
  const shown = list.filter((c) => !c.behind);
  const done = behind.filter((c) => c.status === 'done');
  const dropped = behind.length - done.length;
  const last = done.toSorted((a, b) => (b.moved ?? '').localeCompare(a.moved ?? ''))[0];
  const sum = behind.length
    ? [
        done.length ? `${done.length} done` : '',
        dropped ? `${dropped} dropped` : '',
        last ? `last ${last.name}${last.moved ? `, ${agoWords(last.moved, now)}` : ''}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;
  const at = open ? shown.findIndex((c) => c.key === open) : -1;
  const after = at >= 0 ? [...shown.slice(at + 1), ...shown.slice(0, at)] : shown;
  const next = after.find((c) => c.key !== open)?.key;
  return { behind, shown, sum, next };
}

/** The head's line: "6 of 12 done · the one in work open · next: Public". */
export function childrenHead(list: readonly ChildView[], open?: string, next?: string): string {
  const counted = list.filter((c) => c.status !== 'dropped');
  const done = counted.filter((c) => c.status === 'done').length;
  const nextName = next ? list.find((c) => c.key === next)?.name : undefined;
  // nothing counted: no count of none, which would read against the bar's count of the milestone itself
  if (!counted.length) return list.length ? `no children but ${plural(list.length, 'dropped one')}` : 'no children yet';
  return [
    `${done} of ${counted.length} done`,
    open ? 'the one in work open' : '',
    nextName ? `next: ${nextName}` : counted.length === done && counted.length ? 'every child done' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A segment a child, sorted by state as the step bars are (decision children-bar-sorted/bar-order): done, the one in
 *  work in the lane's colour, review, active, planning, blocked, open; the list's order within a state; dropped left
 *  out, as the head's count leaves them. */
const FILL = ['done', 'on', 'review', 'active', 'planning', 'blocked'];
const rank = (s: string) => (FILL.includes(s) ? FILL.indexOf(s) : FILL.length);
export const childSegments = (list: readonly ChildView[], open?: string): string[] =>
  list
    .filter((c) => c.status !== 'dropped')
    .map((c) => (c.key === open && !c.behind ? 'on' : c.status))
    .toSorted((a, b) => rank(a) - rank(b));

/** The open child's steps bar, from the row's progress and the step the work stands on: the done segments, then the one
 *  on when the step is active, then the rest open (change:step-bar-in-order: by count alone, since the step's number
 *  counts dropped steps while the bar does not); nothing without a plan. */
export function stepSegments(c: Pick<ChildView, 'plan' | 'step'>): Segment[] {
  if (!c.plan?.total) return [];
  const { done, total } = c.plan;
  const on = c.step?.state === 'active' && done < total ? 1 : 0;
  return [
    ...Array<Segment>(Math.min(done, total)).fill('done'),
    ...Array<Segment>(on).fill('on'),
    ...Array<Segment>(Math.max(0, total - done - on)).fill('open'),
  ];
}

/** The keys beneath a change among the product's rows: its children, their children, all the way down. */
export function beneathOf(key: string, rows: Iterable<Pick<ChangeRow, 'key' | 'parent'>>): Set<string> {
  const kids = new Map<string, string[]>();
  for (const r of rows) if (r.parent) kids.set(r.parent, [...(kids.get(r.parent) ?? []), r.key]);
  const out = new Set<string>();
  const walk = (k: string) => {
    for (const c of kids.get(k) ?? [])
      if (!out.has(c)) {
        out.add(c);
        walk(c);
      }
  };
  walk(key);
  return out;
}

/** A milestone row's progress by the one rule (lib/milestone), a row that carries none read as nothing beneath it. */
export const progressOfRow = (r: Pick<ChangeRow, 'status' | 'progress'>): { done: number; total: number } =>
  milestoneProgress({ status: r.status, progress: r.progress ?? { done: 0, total: 0 } })!;

/** The figures a milestone is read by, over everything beneath it: the work beneath done (with nothing beneath, the
 *  milestone itself, by lib/milestone), sessions on it beneath now, decisions waiting beneath, children blocked, last
 *  touched beneath, the target. `status` is the milestone's own as the page read it fresh, over the product's row. */
export interface MilestoneFigures {
  progress: { done: number; total: number };
  live: number;
  waits: number;
  blocked: number;
  moved?: string;
  target?: string;
  /** Nothing counted beneath it: the progress is the milestone's own (change:childless-milestone-progress). */
  alone?: boolean;
}

export function figuresOf(
  key: string,
  rows: ReadonlyMap<string, ChangeRow>,
  sessions: readonly Pick<LiveSession, 'on'>[],
  waiting: readonly Pick<WaitingDecision, 'change'>[],
  status?: string,
): MilestoneFigures {
  const beneath = beneathOf(key, rows.values());
  const row = rows.get(key);
  const own = row && status ? { ...row, status } : row;
  const children = [...beneath].map((k) => rows.get(k)).filter((r): r is ChangeRow => !!r && r.parent === key);
  const counted = children.filter((r) => r.status !== 'dropped');
  const under = (k: string | undefined) => !!k && (k === key || beneath.has(k));
  // nothing counted beneath it: the count and the wording both read the milestone itself (progressOfRow)
  const alone =
    !!own && !counted.length && isAlone({ status: own.status, progress: own.progress ?? { done: 0, total: 0 } });
  const moved = [own?.moved, ...[...beneath].map((k) => rows.get(k)?.moved)]
    .filter((t): t is string => !!t)
    .toSorted()
    .at(-1);
  return {
    progress: alone
      ? progressOfRow(own)
      : (own?.progress ?? { done: counted.filter((r) => r.status === 'done').length, total: counted.length }),
    live: sessions.filter((s) => under(s.on)).length,
    waits: waiting.filter((d) => under(d.change)).length,
    blocked: children.filter((r) => r.status === 'blocked').length,
    moved,
    target: own?.target,
    ...(alone ? { alone: true } : {}),
  };
}

/** The milestone bar's parts, in order (decision milestone-body): who is on it beneath now; what is blocked beneath;
 *  when it was last touched; the target; then what waits, the last part, in the waits colour when something does. */
export function milestoneBar(
  f: MilestoneFigures,
  now = Date.now(),
): { parts: string[]; live: boolean; waits: string; alarm: boolean } {
  const parts: string[] = [];
  const where = f.alone ? 'on it now' : 'on it beneath now';
  parts.push(f.live === 0 ? 'nobody on it now' : `${plural(f.live, 'session')} ${where}`);
  if (f.blocked) parts.push(`${f.blocked} blocked beneath`);
  if (f.moved) parts.push(`last touched ${agoWords(f.moved, now)}`);
  if (f.target) parts.push(`target ${f.target}`);
  return { parts, live: f.live > 0, waits: waitsLine(f.waits), alarm: f.waits > 0 };
}

/** The frame a session works inside (decision milestone-leads-the-dock): the last change it bound that is a milestone
 *  and is the shown change or stands above it. With `own`, the dock's rule (change:milestone-dock): bound or not, a
 *  change under a milestone is framed by it, and a milestone shown frames itself. */
export function frameOf(
  binds: readonly string[],
  shown: string | undefined,
  rows: ReadonlyMap<string, Pick<ChangeRow, 'key' | 'parent' | 'kind'>>,
  own = false,
): string | undefined {
  if (!shown) return undefined;
  for (const b of binds.toReversed()) {
    const r = rows.get(b);
    if (r?.kind !== 'milestone') continue;
    if (b === shown) return b;
    for (let k: string | undefined = rows.get(shown)?.parent; k; k = rows.get(k)?.parent) if (k === b) return b;
  }
  if (!own) return undefined;
  if (rows.get(shown)?.kind === 'milestone') return shown;
  const parent = rows.get(shown)?.parent;
  return parent && rows.get(parent)?.kind === 'milestone' ? parent : undefined;
}

/** One milestone as the index lists it. */
export interface MilestoneIndexRow extends MilestoneFigures {
  key: string;
  name: string;
  gist?: string;
  status: string;
  /** Under another milestone. */
  parent?: string;
  /** The child in work (a session on it), else the first child not done. */
  next?: { key: string; name: string; live: boolean };
  /** Its stages, the milestones beneath it, in its order (change:nested-milestones); dropped ones left out. */
  stages: MilestoneIndexRow[];
}

const share = (p: { done: number; total: number }) => (p.total ? p.done / p.total : 0);
const inOrder = (a: ChangeRow, b: ChangeRow) =>
  (a.childOrder ?? Infinity) - (b.childOrder ?? Infinity) ||
  (a.position ?? Infinity) - (b.position ?? Infinity) ||
  (a.created ?? '').localeCompare(b.created ?? '');

/** The index (decision milestones-on-the-rail): the product's milestones at the top level, the ones in flight nearest to
 *  done first, then by last touch; the done ones apart, latest first. A milestone beneath another is a stage of it
 *  (decision nested-milestones/index-layout): listed on its parent, never on its own. Read from the roadmap's scope with
 *  the done shown. */
export function milestonesIndex(scope: {
  changes: readonly ChangeRow[];
  sessions: readonly Pick<LiveSession, 'on'>[];
  waitingOn: readonly Pick<WaitingDecision, 'change'>[];
}): {
  inFlight: MilestoneIndexRow[];
  done: MilestoneIndexRow[];
} {
  const rows = new Map(scope.changes.map((r) => [r.key, r]));
  const on = new Set(scope.sessions.map((s) => s.on));
  const counted = scope.changes.filter((r) => r.kind === 'milestone' && r.status !== 'dropped');
  const milestones = new Map(counted.map((r) => [r.key, r]));
  // a stage of its parent while the parent is in flight; under a done parent only a done stage is (an open one is a
  // goal of its own again, as intake and the filter read it)
  const nested = (r: ChangeRow) => {
    const p = milestones.get(r.parent ?? '');
    return !!p && (p.status !== 'done' || r.status === 'done');
  };
  const indexRow = (r: ChangeRow, seen: ReadonlySet<string>): MilestoneIndexRow => {
    const kids = scope.changes.filter((c) => c.parent === r.key && c.status !== 'dropped').toSorted(inOrder);
    const inWork = kids.find((c) => c.status !== 'done' && (on.has(c.key) || c.live));
    const first = inWork ?? kids.find((c) => c.status !== 'done');
    const within = new Set([...seen, r.key]);
    return {
      key: r.key,
      name: r.name ?? r.gist ?? short(r.key),
      gist: r.gist,
      status: r.status ?? 'open',
      parent: r.parent,
      ...figuresOf(r.key, rows, scope.sessions, scope.waitingOn),
      next: first
        ? { key: first.key, name: first.name ?? first.gist ?? short(first.key), live: first === inWork }
        : undefined,
      stages: kids
        .filter((c) => milestones.has(c.key) && nested(c) && !within.has(c.key))
        .map((c) => indexRow(c, within)),
    };
  };
  const list = counted.filter((r) => !nested(r)).map((r) => indexRow(r, new Set()));
  const byMoved = (a: MilestoneIndexRow, b: MilestoneIndexRow) => (b.moved ?? '').localeCompare(a.moved ?? '');
  return {
    inFlight: list
      .filter((m) => m.status !== 'done')
      .toSorted((a, b) => share(b.progress) - share(a.progress) || byMoved(a, b) || a.name.localeCompare(b.name)),
    done: list.filter((m) => m.status === 'done').toSorted(byMoved),
  };
}

/** A milestone's stages as its card draws them (decision nested-milestones/index-layout): the ones not done in order,
 *  the done folded under one line. */
export function stagesFold(stages: readonly MilestoneIndexRow[]): {
  shown: MilestoneIndexRow[];
  done: MilestoneIndexRow[];
} {
  return { shown: stages.filter((s) => s.status !== 'done'), done: stages.filter((s) => s.status === 'done') };
}

/** The index's one figures line: "6 of 12 done · 2 sessions on it now · target …", then what waits and what is
 *  blocked, each in its own colour. */
export function indexLine(m: MilestoneIndexRow): { parts: string[]; waits?: string; blocked?: string } {
  const parts = [`${m.progress.done} of ${m.progress.total} done`];
  if (m.live) parts.push(`${plural(m.live, 'session')} on it now`);
  if (m.target) parts.push(`target ${m.target}`);
  return {
    parts,
    waits: m.waits ? waitsLine(m.waits) : undefined,
    blocked: m.blocked ? `${m.blocked} blocked` : undefined,
  };
}
