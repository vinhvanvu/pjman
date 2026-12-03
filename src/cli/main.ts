import { find, findLine } from '../model/find.js';
import { deeper, formatChangeAt, formatRecordAt, nextRungLine, parseDepth, type Depth } from '../model/depth.js';
import '../store/quiet.js';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import {
  findStore,
  globalStore,
  globalStorePath,
  ownsRepository,
  readUserConfig,
  requireStore,
  surfacesReach,
  type Store,
} from '../store/config.js';
import { briefFor, removeInstalledBrief } from './brief.js';
import { start, stop } from './start.js';
import { openPage, openUrl } from './open.js';
import { openWindow } from './follow-window.js';
import { withStoreLock, withoutStoreLock } from '../store/lock.js';
import { buildIndex, query } from '../ops/indexdb.js';
import { resetIndex } from '../store/store-index.js';
import { loadStore, resolve, storeScope, unresolvedError, type Rec } from '../store/records.js';
import { ambiguous, CliError, notFound, plural, usageError } from '../store/util.js';
import { argsFor, commandOf, FLAG_TYPES, flagsFor, GLOBAL_FLAGS, helpFor, overview, RETIRED_FLAGS } from './surface.js';
import { formatProblems, summarise, validate } from '../model/validate.js';
import { trackerOf } from '../model/refs.js';
import {
  formatPeopleOn,
  formatPerson,
  formatPocs,
  people,
  peopleOn,
  personAt,
  personView,
  pocsOf,
} from '../model/people.js';
import { personIntake, tie } from '../ops/people.js';
import { entireOn, pendingLine } from '../entire/entire.js';
import { syncEntire } from '../sync/entire.js';
import { branchesOf, syncGit } from '../sync/git.js';
import { localHeads } from '../store/merged.js';
import { toplevel } from '../store/git.js';
import { codeLink, codeMove, codeSeed, codeUnlink, codeUpkeep, upkeepLine, type CodeWrite } from '../ops/code.js';
import { formatNodeCode, nodeCode, projectDirs, SHOWN } from '../model/code.js';
import { mergeChange } from '../sync/merge.js';
import {
  addFinding,
  closeRound,
  followUp,
  formatLoop,
  formatReviewBrief,
  handLens,
  readFindings,
  reviewBrief,
  reviewLoop,
  runReview,
  shortHead,
  settleFinding,
  type LoopReport,
  type RoundResult,
} from '../sync/review.js';
import { formatFinding } from '../model/findings.js';
import { formatWhy, parseWhere, searchPast, why } from '../sync/why.js';
import { reconcileTrail, trailLines, type TrailReconcile } from '../sync/trail.js';
import {
  fieldRef,
  findReferences,
  formatNeighbourhood,
  formatReferences,
  get,
  resolveArg,
  resolveRef,
} from '../model/graph.js';
import { renderView, watchStore } from '../ops/pane.js';
import { follow, formatEvent, lastSeq, readEvents, rebuildEvents } from '../store/events.js';
import { installedTool, readServeAddress, startServer } from '../server/server.js';
import { syncLinear } from '../sync/linear.js';
import { syncGithub } from '../sync/github.js';
import { init } from './init.js';
import { configure, configureLines, SURFACE_LINES, surfacesFlag } from './configure.js';
import { newRecord, type NewFlags } from '../ops/new.js';
import {
  sessionBind,
  sessionFocus,
  type BindReason,
  sessionLog,
  sessionObserve,
  sessionStart,
  sessionUnbind,
  sessionUnobserve,
  sessionProject,
  sessionName,
} from '../ops/session.js';
import { brief, pull, pullCheck, followWakes, formatBriefSize, type Wake } from '../ops/hydrate.js';
import { note } from '../ops/note.js';
import { envelope } from '../ops/write.js';
import { fmt } from '../ops/fmt.js';
import { mv } from '../ops/mv.js';
import { rm } from '../ops/rm.js';
import { apply, applyLines, undo } from '../ops/apply.js';
import { liftsOfStore } from '../ops/lift.js';
import { formatRest, heldByReview, restOf } from '../model/rest.js';
import { reviewMode } from '../model/review.js';
import { formatTree, live, tree } from '../model/tree.js';
import { formatReceipt, receipt } from '../model/receipt.js';
import { activity, formatActivity } from '../model/activity.js';
import { formatHistory, history, HISTORY_KINDS } from '../model/history.js';
import { set } from '../ops/set.js';
import { decision, entriesFromFlags, entriesFromJson } from '../ops/decision.js';
import { formatPlan, step } from '../ops/step.js';
import { sequenceOf, workOrder } from '../model/order.js';
import { order } from '../ops/order.js';
import { formatIntake, intake, words } from '../model/intake.js';
import {
  changeContext,
  formatLs,
  siblingsInWorkOrder,
  formatStoreContext,
  ls,
  row,
  show,
  storeContext,
  mapState,
  MOVED_SINCE,
  type MapState,
  branchNote,
  branchOf,
  localBranchesFor,
  observedBranches,
} from '../model/view.js';
import { describeMigration, formatMismatch, migrate, pendingMigration } from '../ops/migrate.js';
import { doctor, formatFindings } from './doctor.js';
import { TOOL_VERSION } from '../store/version.js';
import { sessionHost } from '../hosts/host.js';
import { hostHere, hostLabel, hostLaunch, hostOpen, hostSend, hostStatus } from '../ops/host.js';
import { formatIdentity, identity } from '../model/identity.js';
import { fieldKind, parseKey, RECORD_KINDS, shortenText, shortKey, typedRef } from '../store/keys.js';

const PARSE_OPTIONS = FLAG_TYPES;

/** The arguments parsed, then held to the command's own declaration (decision interface-audit/flags-per-command): a
 *  flag it does not take is refused naming the ones it does, a retired flag with where its job went, and more
 *  positionals than it takes are refused (a text with spaces is one quoted argument). */
/** The review a write just made due: the loop, when the change's project reviews every change and it has not ended. */
function reviewDue(store: Store, key: string): LoopReport | undefined {
  try {
    const loop = reviewLoop(store, key, printed);
    return loop.due ? loop : undefined;
  } catch {
    return undefined; // a change that is not reviewed (a milestone, an invalid record) has none
  }
}

/** What closing a round, or moving findings to the follow-up change, did: the round, what moved, where the loop stands. */
function roundLines(r: RoundResult, printed: (key: string) => string): string[] {
  const lines: string[] = [];
  if (r.round)
    lines.push(
      `${printed(r.change)}: the ${r.round.round === 'fix' ? 're-review of the fix' : 'full review'} is closed${r.round.head ? ` at ${shortHead(r.round.head)}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
    );
  if (r.moved.length)
    lines.push(
      `${plural(r.moved.length, 'finding')} that ${r.moved.length === 1 ? 'does' : 'do'} not hold the merge moved to ${printed(r.followUp!)} (${r.moved.map((n) => `#${n}`).join(', ')})`,
    );
  else if (!r.round) lines.push(`${printed(r.change)}: no open finding to move`);
  if (r.filed.length) lines.push(`entire: ${r.filed.join(', ')} on the Trail`);
  for (const reason of r.pending) lines.push(pendingLine({ reason }));
  lines.push(formatLoop(r.loop, printed));
  return lines;
}

function parse(args: string[]) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      strict: true,
      options: PARSE_OPTIONS,
    });
  } catch (e) {
    throw usageError(
      `${(e as Error).message.split('\n')[0].replace(/\. To specify a positional argument.*$/, '')} (a value that starts with a dash is passed as --flag=value)`,
    );
  }
  const { values: v, positionals: pos } = parsed;
  const cmd = commandOf(pos[0] ?? '');
  if (cmd && !v.help) {
    // flags and arity by subcommand where the declaration keys them so
    const bySub = !Array.isArray(cmd.flags) || (cmd.args !== undefined && typeof cmd.args === 'object');
    const sub = bySub ? pos[cmd.subAt ?? 1] : undefined;
    const allowed = flagsFor(cmd, sub);
    const label = `pjman ${cmd.name}${sub && allowed ? ` ${sub}` : ''}`;
    if (allowed) {
      for (const f of Object.keys(v)) {
        if ((GLOBAL_FLAGS as readonly string[]).includes(f) || allowed.includes(f)) continue;
        const pointer = RETIRED_FLAGS[f] ?? (sub ? cmd.retired?.[sub]?.[f] : undefined);
        if (pointer) throw usageError(`--${f} is retired here: ${pointer}`);
        // a near flag it does take (--feature for --features), or where the flag belongs
        const near = allowed.find((x) => x === `${f}s` || `${x}s` === f || x.replace(/-/g, '') === f.replace(/-/g, ''));
        const there = cmd.elsewhere?.[f];
        throw usageError(
          `${label} takes no --${f}${near ? ` (did you mean --${near}?)` : there ? ` (${there})` : ''}; it takes ${allowed.length ? allowed.map((x) => `--${x}`).join(' ') : 'no flags of its own'} (pjman help ${cmd.name})`,
        );
      }
    }
    const max = argsFor(cmd, sub);
    const given = pos.length - 1 - (sub !== undefined ? 1 : 0);
    if (max !== undefined && given > max) {
      const extra = pos.slice(pos.length - (given - max));
      throw usageError(
        `${label} takes ${max === 0 ? 'no arguments' : max === 1 ? 'one argument' : `${max} arguments`}; got ${extra.map((x) => `'${x}'`).join(' ')} besides (quote a text with spaces as one argument; pjman help ${cmd.name})`,
      );
    }
  }
  return parsed;
}

// Inside a product the slug alone names a record: text output drops the product segment of the current project's product
// (JSON keeps the full keys). Set once the store is known.
let scopeProduct: string | null = null;
const scoped = (store: ReturnType<typeof requireStore>) => {
  try {
    scopeProduct = storeScope(store);
  } catch {
    scopeProduct = null;
  }
  return store;
};
const out = (s: string) => {
  const t = shortenText(s, scopeProduct);
  process.stdout.write(t.endsWith('\n') ? t : t + '\n');
};
// JSON keeps the full keys: it is read by programs, and the product segment is part of the key
const json = (x: unknown) => process.stdout.write(JSON.stringify(x, null, 2) + '\n');
// a key as it prints inside the project (the one formatter, decision pjman-22/key-form), carried in JSON as `printed`
// beside the full key where a program relays it to a person or an agent (decision pjman-22/hook-printed-keys)
const printed = (key: string): string => shortKey(key, scopeProduct);

/** In a project that opted in to Entire, the Trail of a change a command just wrote is brought to where the change
 *  now stands (change:trail-lifecycle). Never fails the command: what Entire does not answer is printed as pending. */
function followTrail(store: Store, key: string, session?: string, through = false): TrailReconcile | null {
  // the command's own write has landed: Entire gets a few seconds, and the next sync does what it did not
  // (`through`: the command merged the branch through the Trail, whose gates Entire checked). The lock is let go
  // meanwhile: the reconcile takes it around its own writes
  return withoutStoreLock(store.root, () => {
    try {
      return reconcileTrail(store, key, { session, budget: 12_000, through });
    } catch (e) {
      return {
        change: key,
        acts: [],
        moved: [],
        pending: [(e as Error).message.split('\n')[0]],
        commit: null,
      };
    }
  });
}
/** The map a change just filed brings: its project's product has none, the project did not say skip, and the
 *  repository has something to survey. */
const mapDueFor = (store: Store, key: string): MapState | undefined => {
  const loaded = loadStore(store);
  const project = live(loaded, loaded.byKey.get(key)?.[0]?.data.project);
  if (!project) return undefined;
  const m = mapState(loaded, project, store.project === project.key ? store.projectDir : undefined);
  return m?.due ? m : undefined;
};
/** The product of the project a command runs in, as a key: what tree, ls and intake read unless --all. */
const hereProduct = (store: Store): string | null => {
  const slug = storeScope(store);
  return slug ? `product:${slug}` : null;
};

/** An existing decision named by its slug alone: refused when none or several have it (a new decision is keyed
 *  <change>/<slug>, which says where it lives). */
function decisionBySlug(loaded: ReturnType<typeof loadStore>, slug: string): string {
  const hits = loaded.records.filter((r) => r.type === 'decision' && r.decisionSlug === slug).map((r) => r.key);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) throw ambiguous(slug, hits);
  throw notFound(slug, {
    as: 'decision',
    hint: 'a new decision is keyed <change>/<slug>',
  });
}

/** The same act over several records as one commit and one undo (decision interface-audit/bulk-writes): the lines
 *  held as a batch, each run by `run`; in a store the tool does not commit, one by one. */
function batch(
  store: ReturnType<typeof requireStore>,
  v: { session?: string; writer?: string },
  lines: string[][],
  run: (argv: string[]) => void,
): { commit: string | null } {
  if (!ownsRepository(store)) {
    for (const l of lines) run(l);
    return { commit: null };
  }
  return applyLines(
    store,
    lines.map((argv, i) => ({ line: i + 1, argv })),
    run,
    { session: v.session, writer: v.writer },
  );
}

/** The one change a sync created, bound to the session the sync ran within (reason created); null when it created
 *  none or several, or runs within no session the store has. */
function syncBind(
  store: ReturnType<typeof requireStore>,
  session: string | undefined,
  created: string[],
): { session: string; change: string } | null {
  if (!session || created.length !== 1) return null;
  // the line names the ticket the change binds, as a prompt's bind does (aspect key-printing)
  const ticket = loadStore(store).byKey.get(created[0])?.[0]?.data.binds;
  const via = Array.isArray(ticket) && typeof ticket[0] === 'string' ? ticket[0] : undefined;
  try {
    return sessionBind(store, session, created[0], 'created', via).added ? { session, change: created[0] } : null;
  } catch {
    return null; // no such session record: nothing to bind
  }
}

function main(argv: string[]): number {
  const { values: v, positionals: pos } = parse(argv);
  const cmd = pos[0];
  if (v.version) {
    out(`pjman ${TOOL_VERSION}`);
    return 0;
  }
  if (v.help || cmd === 'help') {
    const name = cmd === 'help' ? pos[1] : cmd;
    if (!name) {
      out(overview());
      return 0;
    }
    const text = helpFor(name);
    if (!text) throw usageError(`no entity or command '${name}'; pjman --help lists them`);
    out(text);
    return 0;
  }
  if (!cmd) {
    out(overview());
    return 2;
  }
  if (!commandOf(cmd)) throw usageError(`unknown command '${cmd}'; pjman --help lists them`);
  const cwd = process.cwd();
  // a session's brief records its watermark, and a session reading a change's context moves its focus: both write
  // sync entire waits on Entire for minutes, every minute from the dashboard: it takes the lock around each write
  const entireSync = cmd === 'sync' && pos[1] === 'entire';
  const writes =
    (WRITE_COMMANDS.has(cmd) && !entireSync) ||
    // a review that files, settles, hands out a lens or closes a round writes the change (three reviewers are started
    // together, each with its lens); Entire's own review (--run, --read) and merge wait on Entire for minutes, so they
    // take the lock around each of their writes instead (sync/review.ts, sync/merge.ts, sync/trail.ts)
    (cmd === 'review' &&
      (v.finding !== undefined ||
        !!v.resolve ||
        !!v.dismiss ||
        !!v.defer ||
        !!v.reopen ||
        v.lens !== undefined ||
        !!v.reviewed ||
        !!v['follow-up'])) ||
    // code writes with link, unlink, mv, learn and seed; its other verbs and seed --check only read
    (cmd === 'code' && (['link', 'unlink', 'mv', 'learn'].includes(pos[1]) || (pos[1] === 'seed' && !v.check))) ||
    (cmd === 'brief' && !!(v.session || process.env.PJMAN_SESSION)) ||
    (cmd === 'context' && !!pos[1] && !!process.env.PJMAN_SESSION);
  // the store names its format: a store newer than this pjman is not written, an older one is migrated first; read
  // under the lock, so a stamp landing from another writer is seen
  const formatted = (): void => {
    if (FORMAT_EXEMPT.has(cmd)) return;
    const store = findStore(cwd, v.store);
    const mismatch = store ? formatMismatch(store, TOOL_VERSION) : null;
    if (mismatch) throw new CliError(`refused: ${mismatch}`);
  };
  if (!writes && !entireSync) return dispatch(v, pos, cmd, cwd);
  const root = findStore(cwd, v.store)?.root ?? globalStorePath();
  if (entireSync) {
    withStoreLock(root, formatted);
    return dispatch(v, pos, cmd, cwd);
  }
  // one writer at a time per store: the lock is held from before the first file is touched to after the commit
  return withStoreLock(root, () => {
    formatted();
    return dispatch(v, pos, cmd, cwd);
  });
}

/** The commands that write the store. */
const WRITE_COMMANDS = new Set([
  'init',
  'new',
  'set',
  'decision',
  'step',
  'note',
  'session',
  'mv',
  'rm',
  'fmt',
  'sync',
  'order',
  'apply',
  'undo',
  'migrate',
  'lift',
  'person',
  'tie',
]);
/** The writes that move a store between formats, or make one: never refused for the store's format. */
const FORMAT_EXEMPT = new Set(['init', 'migrate', 'undo']);

type Parsed = ReturnType<typeof parse>;

function dispatch(v: Parsed['values'], pos: Parsed['positionals'], cmd: string, cwd: string): number {
  switch (cmd) {
    case 'init': {
      for (const line of init({
        cwd,
        name: v.name,
        adapter: !v['no-adapter'],
        start: !v['no-start'],
        surfaces: surfacesFlag(v.surfaces),
        port: v.port ? Number(v.port) : undefined,
        map: v['no-map'] ? false : v.map ? true : undefined,
        product: v.product,
      }))
        out(line);
      return 0;
    }
    case 'configure': {
      const given = surfacesFlag(v.surfaces);
      const r = configure({ surfaces: given, ask: !given && !v.json });
      let dashboard: string | null = null;
      if (r.changed && surfacesReach(r.surfaces, 'dashboard') && !v['no-start']) {
        try {
          const s = start({ cwd, port: v.port ? Number(v.port) : undefined, log: () => {} });
          dashboard = `${s.address.url}${s.started ? '' : ' (already running)'}`;
        } catch (e) {
          dashboard = `not started: ${(e as Error).message}`;
        }
      }
      if (v.json) {
        json({
          surfaces: r.surfaces,
          was: r.was,
          changed: r.changed,
          cleared: r.cleared,
          still_running: r.stillRunning,
          config: r.config,
          dashboard,
        });
        return 0;
      }
      out(`surfaces: ${r.surfaces}, ${SURFACE_LINES[r.surfaces]}${r.changed ? ` (was ${r.was})` : ''}`);
      for (const l of configureLines(r)) out(l);
      if (dashboard) out(`dashboard: ${dashboard}`);
      out(`in ${r.config}`);
      return 0;
    }
    case 'new': {
      const store = scoped(requireStore(cwd, v.store));
      const [, type, ident] = pos;
      if (!type || !ident)
        throw usageError(
          'usage: pjman new <product|feature|aspect|place|project|change|decision|release|source|actor|session|session-kind> <ident> [flags]',
        );
      const flags: NewFlags = {
        title: v.title,
        status: v.status,
        project: v.project,
        tracker: v.tracker,
        summary: v.summary,
        gist: v.gist,
        origin: v.origin,
        intent: v.intent,
        doneWhen: v['done-when'],
        scope: v.scope,
        openQuestions: v['open-questions'],
        blockedOn: v['blocked-on'],
        notes: v.notes,
        binds: v.binds,
        links: v.links,
        steps: v.step,
        supersedes: v.supersedes,
        name: v.name,
        url: v.url,
        agent: v.agent,
        parent: v.parent,
        started: v.started,
        product: v.product,
        features: v.features,
        level: v.level,
        levels: v.levels,
        dependsOn: v['depends-on'],
        kind: v.kind,
        severity: v.severity,
        target: v.target,
        sequence: v.sequence,
        aspects: v.aspects,
        feature: v.feature,
        tag: v.tag,
        at: v.at,
        commit: v.commit,
        ships: v.ships,
        created: v.created,
        body: v.body === '-' ? fs.readFileSync(0, 'utf8') : v.body,
        writer: v.writer,
        session: v.session,
      };
      // a value naming a record takes the slug alone, as an argument does; a source resolves as get resolves it (a
      // ticket's URL or id is the ticket's key, any other URL a url: source)
      let refLoaded: ReturnType<typeof loadStore> | undefined;
      const typed = (value: string | undefined, field: string) => {
        const kind = value === undefined ? null : fieldKind(type, field);
        if (!kind) return value;
        if (kind !== 'source') return typedRef(value!, kind);
        refLoaded ??= loadStore(store);
        return fieldRef(refLoaded, kind, value!, {
          cwd,
          projectDir: store.projectDir,
          project: store.project,
        });
      };
      const typedAll = (vs: string[] | undefined, field: string) => vs?.map((x) => typed(x, field)!);
      Object.assign(flags, {
        parent: typed(flags.parent, 'parent'),
        project: typed(flags.project, 'project'),
        feature: typed(flags.feature, 'feature'),
        dependsOn: typedAll(flags.dependsOn, 'depends_on'),
        ships: typedAll(flags.ships, 'ships'),
        links: typedAll(flags.links, 'links'),
        binds: typedAll(flags.binds, 'binds'),
        delivers: typedAll(flags.delivers, 'delivers'),
        design: typedAll(flags.design, 'design'),
      });
      // an origin that is one reference to a source (a ticket's URL or id, a key) is linked as the key it resolves to
      const origin = flags.origin?.trim();
      if (type === 'change' && origin && !/\s/.test(origin)) {
        const k = parseKey(typed(origin, 'links'));
        if (k && !RECORD_KINDS.has(k.kind) && store.config.source_kinds.includes(k.kind))
          flags.links = [...new Set([...(flags.links ?? []), k.raw])];
      }
      const r = newRecord(store, type, ident, flags);
      // a change the session creates is the session's work: it binds (decision hydration/binding-follows-writes), here
      // where a person or an agent files it and in a sync that creates one change; a batch binds nothing
      const session = envelope({ session: v.session }).session;
      if (r.type === 'change' && session) {
        try {
          if (sessionBind(store, session, r.key, 'created').added) r.notes.push(`bound ${session} (created)`);
        } catch {
          // no such session record: nothing to bind
        }
      }
      // a change filed on a product with no map and something to survey brings the map: said where it is filed, the line
      // the hook arms its stop on (decision pjman-27/trigger)
      const map = r.type === 'change' ? mapDueFor(store, r.key) : undefined;
      if (v.json) json(map ? { ...r, map: map.prompt } : r);
      else {
        out(`created ${r.key} at ${r.path}${r.commit ? ` (committed ${r.commit})` : ''}`);
        if (r.type === 'change') {
          // the line the context prints: a branch already cut for the slug is named, not recommended anew
          const now = loadStore(store);
          const rec = now.byKey.get(r.key)?.[0];
          const b = rec && branchOf(rec, observedBranches(now), undefined, localBranchesFor(store, rec));
          if (b) out(`branch: ${b.name}${branchNote(b)}`);
        }
        if (map) out(`no product map: ${map.prompt}`);
        for (const n of r.notes) out(`note: ${n}`);
      }
      return 0;
    }
    case 'decision': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1])
        throw usageError(
          'usage: pjman decision <change>/<slug> --name … --gist … --question … --option <id>=<text>… [--recommend <id>[=<why>]] | pjman decision <key> <entries…> | --from -',
        );
      const writer = envelope({ writer: v.writer }).writer;
      let name = v.name;
      let gist = v.gist;
      let entries = entriesFromFlags(
        {
          question: v.question,
          criterion: v.criterion,
          option: v.option,
          case: v.case,
          recommend: v.recommend,
          comment: v.comment,
          on: v.on,
          reject: v.reject,
          accept: v.accept,
          revisit: v.revisit,
          reopen: v.reopen,
          markKey: v['mark-key'],
          unmarkKey: v['unmark-key'],
          by: v.by,
        },
        writer,
      );
      if (v.from !== undefined) {
        if (v.from !== '-') throw new CliError('--from takes - (the entries as JSON on stdin)');
        const j = entriesFromJson(fs.readFileSync(0, 'utf8'), writer);
        name ??= j.name;
        gist ??= j.gist;
        entries = [...entries, ...j.entries];
      }
      // the slug alone names an existing decision, as it names any record; a new one is keyed <change>/<slug>
      const ref = pos[1].includes('/') || pos[1].includes(':') ? pos[1] : decisionBySlug(loadStore(store), pos[1]);
      const r = decision(store, ref, {
        name,
        gist,
        entries,
        supersedes: v.supersedes,
        dependsOn: v['depends-on'],
        links: v.links,
        created: v.created,
        session: v.session,
        writer: v.writer,
      });
      if (v.json) json(r);
      else {
        out(
          `${r.created ? 'created' : 'wrote'} ${r.key}${r.appended.length ? ` (${r.appended.join(', ')})` : ''}: ${r.status}${r.state.recommendation ? `, recommended ${r.state.recommendation.option}` : ''}${r.state.accepted ? `, accepted ${r.state.accepted.option}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
        for (const n of r.notes) out(`note: ${n}`);
      }
      return 0;
    }
    case 'step': {
      const store = scoped(requireStore(cwd, v.store));
      const [, ref, verb, ...rest] = pos;
      if (!ref || !verb)
        throw usageError(
          'usage: pjman step <change> add "<text>"... | start|done|drop|reopen <n>... [--note "…"] | note <n> "<text>" | edit <n> "<text>" | move <n> --before <m>|--after <m>|--first|--last',
        );
      const num = (s: string | undefined) => (s === undefined ? undefined : Number(s));
      const n = verb === 'add' ? undefined : num(rest[0]);
      let texts: string[] | undefined;
      if (verb === 'add') {
        if (v.from !== undefined) {
          if (v.from !== '-') throw usageError('--from takes - (the steps one per line on stdin)');
          if (rest.length) throw usageError('step add takes its texts as arguments or --from -, not both');
          texts = fs
            .readFileSync(0, 'utf8')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        } else {
          // several texts are several steps: a one-word text among several is words left unquoted, refused before it files them apart
          if (rest.length > 1 && rest.some((t) => !/\s/.test(t.trim())))
            throw usageError(
              `step add got ${rest.length} texts, some of one word ('${rest.find((t) => !/\s/.test(t.trim()))}'): each quoted text is a step; quote a step's words together`,
            );
          texts = rest;
        }
      }
      const text = verb === 'note' || verb === 'edit' ? rest.slice(1).join(' ') : undefined;
      const more = ['start', 'done', 'drop', 'reopen'].includes(verb) ? rest.slice(1).map((x) => Number(x)) : undefined;
      const r = step(store, ref, verb, n, {
        texts,
        text,
        more,
        note: v.note,
        before: num(v.before),
        after: num(v.after),
        first: v.first,
        last: v.last,
        session: v.session,
        writer: v.writer,
      });
      const trail = followTrail(store, r.key, v.session);
      // the last step done, in a project that reviews every change: the review is due, said by the command that made
      // it so (a turn that ran only commands meets no stop hook)
      const review = verb === 'done' && !r.next ? reviewDue(store, r.key) : undefined;
      if (v.json)
        json({
          ...r,
          ...(trail ? { trail } : {}),
          ...(review ? { review } : {}),
        });
      else
        out(
          `${r.key} step ${r.numbers.join(',')} ${r.verb}${r.progress ? ` · ${r.progress.done}/${r.progress.total} done` : ''}${r.next ? ` · next: ${r.next.n}. ${r.next.step.text}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}\n${formatPlan(r.steps)}${trail ? `\n${trailLines(trail, printed).join('\n')}` : ''}${review ? `\n${formatLoop(review, printed)}` : ''}`,
        );
      return 0;
    }
    case 'session': {
      const store = scoped(requireStore(cwd, v.store));
      const [, sub, id, ...rest] = pos;
      if (sub === 'start') {
        if (!id)
          throw usageError(
            'usage: pjman session start <id> --agent <agent> [--parent session:<id>] [--log <line>] [--branch <name>] [--full] [--json]',
          );
        // the host is read from this process's own environment: the hook runs inside the terminal the session runs in
        const r = sessionStart(store, id, {
          agent: v.agent,
          parent: v.parent,
          log: v.log,
          branch: v.branch,
          full: !!v.full,
          noBrief: !!v['no-brief'],
          writer: v.writer,
          session: v.session,
          host: v['no-host'] ? null : sessionHost(process.env),
        });
        // the brief's text is what the agent reads, named as the context names records; the rest keeps full keys
        if (v.json)
          json({
            ...r,
            brief: r.brief
              ? {
                  ...r.brief,
                  text: shortenText(r.brief.text, scopeProduct),
                  ...(r.brief.change ? { printed: printed(r.brief.change) } : {}),
                }
              : null,
          });
        else
          out(
            `${r.created ? 'created' : 'started'} ${r.key}${r.bound ? `, bound ${r.bound} (branch)` : ''}${r.brief ? `; ${formatBriefSize(r.brief)}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
          );
      } else if (sub === 'log') {
        if (!id || !rest.length) throw usageError('usage: pjman session log <id> <text>');
        const r = sessionLog(store, id, rest.join(' '));
        out(`logged to ${r.path}${r.commit ? ` (committed ${r.commit})` : ''}`);
      } else if (sub === 'bind') {
        if (!id || !rest[0])
          throw usageError('usage: pjman session bind <id> <change> [--reason prompt|created|branch] [--via <source>]');
        const reasons = ['prompt', 'created', 'branch', 'by hand'] as const;
        const reason = (v.reason ?? 'by hand') as BindReason;
        if (!reasons.includes(reason)) throw new CliError(`--reason takes ${reasons.join(', ')}`);
        const r = sessionBind(store, id, rest[0], reason, v.via);
        out(r.added ? `bound in ${r.path}${r.commit ? ` (committed ${r.commit})` : ''}` : `already bound in ${r.path}`);
      } else if (sub === 'unbind') {
        if (!id || !rest[0]) throw usageError('usage: pjman session unbind <id> <change>');
        const r = sessionUnbind(store, id, rest[0]);
        out(
          `unbound in ${r.path}${r.dropped ? `; ${r.dropped} observed edge${r.dropped === 1 ? '' : 's'} dropped` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
      } else if (sub === 'observe') {
        if (!id || rest.length < 3)
          throw usageError('usage: pjman session observe <id> <edge> <from> <to> [--at <time>] [--branch <name>]');
        const r = sessionObserve(store, id, rest[0], rest[1], rest[2], v.at, v.branch);
        const landed = v.branch ? ` on ${printed(r.from)}` : '';
        out(
          r.added
            ? `observed in ${r.path}${landed}${r.commit ? ` (committed ${r.commit})` : ''}`
            : `already observed in ${r.path}${landed}`,
        );
      } else if (sub === 'unobserve') {
        if (!id || rest.length < 3) throw usageError('usage: pjman session unobserve <id> <edge> <from> <to>');
        const r = sessionUnobserve(store, id, rest[0], rest[1], rest[2]);
        const sid = id.startsWith('session:') ? id.slice(8) : id;
        const [from, to] = [printed(r.from), printed(r.to)];
        const lines = [
          `took back ${r.dropped} observed edge${r.dropped === 1 ? '' : 's'} in ${r.path}${r.commit ? ` (committed ${r.commit})` : ''}`,
        ];
        // undo holds only until the next write to the session, and a running session is written to all the time
        const again = `pjman session observe ${sid} ${rest[0]} ${from} ${to}${r.at.length ? ` --at ${r.at.at(-1)}` : ''}`;
        lines.push(
          r.commit
            ? `  to put it back: pjman undo ${r.commit} until something else writes to the session, then ${again}`
            : `  to put it back: ${again}`,
        );
        for (const other of r.others)
          lines.push(
            `  still observed by ${other}: pjman session unobserve ${other.slice(8)} ${rest[0]} ${from} ${to}`,
          );
        out(lines.join('\n'));
      } else if (sub === 'focus') {
        if (!id || !rest[0]) throw usageError('usage: pjman session focus <id> <change>');
        const r = sessionFocus(store, id, rest[0]);
        out(
          r.moved
            ? `focus moved in ${r.path}${r.commit ? ` (committed ${r.commit})` : ''}`
            : `focus already there in ${r.path}`,
        );
      } else if (sub === 'project') {
        if (!id || !rest[0]) throw usageError('usage: pjman session project <id> <project>');
        const r = sessionProject(store, id, rest[0]);
        out(
          r.moved
            ? `resolved ${r.path} to ${r.project}${r.commit ? ` (committed ${r.commit})` : ''}`
            : `${r.path} is already ${r.project}'s`,
        );
      } else if (sub === 'name') {
        if (!id)
          throw usageError(
            'usage: pjman session name <id> ["<one to four words>"] [--kind <kind>]   (what is not given is inferred from the session\'s own record)',
          );
        const r = sessionName(store, id, {
          name: rest.length ? rest.join(' ') : undefined,
          kind: v.kind,
          writer: v.writer,
          session: v.session,
        });
        if (v.json) json(r);
        else
          out(
            `${r.commit ? 'named' : 'already named'} ${r.path}: "${r.name}" (${r.kind})${r.inferred ? `, read from ${r.inferred}` : ''}${r.createdKind ? `; created ${r.kind}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
          );
      } else
        throw usageError(
          'usage: pjman session start|log|bind|unbind|observe|unobserve|focus|project|name <id> … (pjman help session)',
        );
      return 0;
    }
    case 'note': {
      const store = scoped(requireStore(cwd, v.store));
      const [, ref, ...rest] = pos;
      if (!ref || !rest.length) throw usageError('usage: pjman note <change|session:<id>> <text>');
      const r = note(
        store,
        ref.startsWith('session:')
          ? ref
          : resolveArg(loadStore(store), ref, {
              cwd,
              projectDir: store.projectDir,
              project: store.project,
            }),
        rest.join(' '),
        { writer: v.writer, session: v.session },
      );
      out(`noted on ${r.key}${r.commit ? ` (committed ${r.commit}; pjman undo ${r.commit} takes it back)` : ''}`);
      return 0;
    }
    case 'wakes': {
      if (!v.session) throw usageError('usage: pjman wakes --session <id> [--since <seq>] [--follow] [--json]');
      const store = scoped(requireStore(cwd, v.store));
      const tail = lastSeq(store);
      const print = (w: Wake) => out(v.json ? JSON.stringify(w) : `#${w.seq} ${w.why}`);
      if (!v.follow) {
        const close = followWakes(store, v.session, v.since !== undefined ? Number(v.since) : 0, print);
        close();
        return 0;
      }
      followWakes(store, v.session, v.since !== undefined ? Number(v.since) : tail, print);
      // a follower outlives nothing: once the process that started it is gone, it goes too
      const parent = process.ppid;
      setInterval(() => {
        if (process.ppid !== parent) process.exit(0);
      }, 5000);
      return 0;
    }
    case 'validate': {
      const store = scoped(requireStore(cwd, v.store));
      const loaded = loadStore(store);
      const problems = validate(loaded);
      const s = summarise(problems);
      if (v.json)
        json({
          store: store.root,
          records: loaded.records.length,
          ...s,
          problems,
        });
      else {
        if (problems.length) out(formatProblems(problems));
        out(
          `${plural(loaded.records.length, 'record')}: ${plural(s.errors, 'error')}, ${plural(s.warnings, 'warning')}, ${plural(s.infos, 'note')}`,
        );
      }
      return s.errors ? 1 : 0;
    }
    case 'fmt': {
      const store = scoped(requireStore(cwd, v.store));
      const r = fmt(store, { check: v.check, session: v.session });
      if (v.json) json(r);
      else {
        for (const p of r.changed) out(`${v.check ? 'would format' : 'formatted'} ${p}`);
        for (const s of r.skipped) out(`skipped ${s.path}: ${s.reason}`);
        out(
          `${plural(r.changed.length, 'file')} ${v.check ? 'differ' : 'formatted'}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
      }
      return v.check && r.changed.length ? 1 : 0;
    }
    case 'ls': {
      const store = scoped(requireStore(cwd, v.store));
      const loaded = loadStore(store);
      const at = (raw: string | undefined, kinds: string[]) =>
        raw === undefined ? undefined : resolveArg(loaded, raw, { kinds });
      const listed = ls(store, {
        type: pos[1],
        status: v.status,
        kind: v.kind,
        project: at(v.project, ['project']),
        product: at(v.product, ['product']),
        parent: at(v.parent, ['change', 'feature', 'product']),
        feature: at(v.feature, ['feature']),
        here: v.all ? null : hereProduct(store),
      });
      const rows = siblingsInWorkOrder(listed, workOrder(loaded), (k) => live(loaded, k)?.key);
      v.json
        ? json(rows.map((r) => ({ ...r, printed: printed(r.key) })))
        : out(formatLs(rows, (k) => live(loaded, k)?.key));
      return 0;
    }
    case 'tree': {
      const store = scoped(requireStore(cwd, v.store));
      const loaded = loadStore(store);
      const root = pos[1]
        ? resolveArg(loaded, pos[1], { kinds: ['product', 'feature'] })
        : v.all
          ? undefined
          : (hereProduct(store) ?? undefined);
      const nodes = tree(loaded, root);
      if (root && !nodes.length) throw notFound(pos[1], { as: 'product or feature' });
      // a list: head by default (decision brief-on-disk/depth)
      const depth = parseDepth(v.depth, 'head');
      const next = deeper(depth);
      if (v.json) json(nodes);
      else if (!nodes.length) out('no products yet: pjman new product <slug> --title <t>');
      else
        out(
          formatTree(nodes, 0, depth) +
            (next
              ? nextRungLine(
                  `pjman tree${pos[1] ? ` ${pos[1]}` : ''}${v.all ? ' --all' : ''}`,
                  depth,
                  formatTree(nodes, 0, next).length,
                )
              : ''),
        );
      return 0;
    }
    case 'activity': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman activity <key> [--days 14]');
      const loaded = loadStore(store);
      const key = resolveArg(loaded, pos[1], {
        cwd,
        projectDir: store.projectDir,
        project: store.project,
      });
      const res = resolve(loaded, key);
      if (res.status !== 'ok' && res.status !== 'alias') throw unresolvedError(res, pos[1]);
      const a = activity(store, loaded, res.rec.key, {
        days: v.days ? Number(v.days) : undefined,
        since: v.since,
      });
      v.json ? json(a) : out(formatActivity(a, formatEvent));
      return 0;
    }
    case 'find': {
      const store = scoped(requireStore(cwd, v.store));
      const text = pos.slice(1).join(' ');
      if (!text.trim())
        throw usageError(
          'usage: pjman find <words…> [--kind <type>] [--feature <key>] [--status <status>] [--limit <n>] [--depth head|gist|full]',
        );
      const loaded = loadStore(store);
      const limit = v.limit === undefined ? 10 : Number(v.limit);
      if (!Number.isInteger(limit) || limit < 1)
        throw usageError(`--limit takes a whole number above 0; got '${v.limit}'`);
      const depth = parseDepth(v.depth, 'head');
      const found = find(loaded, text, {
        kind: v.kind,
        feature: v.feature === undefined ? undefined : resolveArg(loaded, v.feature, { kinds: ['feature'] }),
        status: v.status,
        limit,
      });
      if (v.json) {
        json(found.map((r) => ({ ...row(r), printed: printed(r.key) })));
        return 0;
      }
      if (!found.length) {
        out(`nothing carries ${words(text).length ? text : `${text} (too common a word to find by)`}\n`);
        return 0;
      }
      const at = (r: Rec, d: Depth) =>
        d === 'head'
          ? findLine(r, printed) + '\n'
          : d === 'full'
            ? r.type === 'change'
              ? formatChangeAt(changeContext(store, r.key), 'full')
              : `# ${r.path}\n${show(store, r.key).text}`
            : r.type === 'change'
              ? formatChangeAt(changeContext(store, r.key), 'gist')
              : formatRecordAt(r, 'gist');
      const first = found[0];
      const next = deeper(depth);
      out(
        found.map((r) => at(r, depth)).join(depth === 'head' ? '' : '\n') +
          (next ? nextRungLine(`pjman show ${printed(first.key)}`, depth, at(first, next).length) : ''),
      );
      return 0;
    }
    case 'history': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1])
        throw usageError(
          'usage: pjman history <change|feature> [--node] [--changes] [--decisions] [--sources] [--all] [--match <words>] [--dropped]',
        );
      const loaded = loadStore(store);
      const key = resolveArg(loaded, pos[1], {
        cwd,
        projectDir: store.projectDir,
        project: store.project,
        kinds: ['change', 'feature'],
      });
      const res = resolve(loaded, key);
      if (res.status !== 'ok' && res.status !== 'alias') throw unresolvedError(res, pos[1]);
      const h = history(loaded, res.rec.key, {
        node: !!v.node,
        kinds: v.all ? [...HISTORY_KINDS] : HISTORY_KINDS.filter((k) => v[k]),
        match: v.match,
        dropped: !!v.dropped,
      });
      v.json ? json(h) : out(formatHistory(h));
      return 0;
    }
    case 'context': {
      const store = scoped(requireStore(cwd, v.store));
      if (pos[1] && (pos[1].startsWith('product:') || pos[1].startsWith('feature:'))) {
        const loaded = loadStore(store);
        const nodes = tree(loaded, pos[1]);
        if (!nodes.length) throw notFound(pos[1], { as: 'product or feature' });
        const a = activity(store, loaded, nodes[0].key, {});
        // the node's code: its own files, its children's rolled up (change:capability-code-paths)
        const code = nodeCode(loaded, nodes[0].key, projectDirs(store, toplevel(cwd)));
        // one node: full by default; head is its tree, gist adds its activity, full its code
        const depth = parseDepth(v.depth, 'full');
        const at = (d: Depth) =>
          formatTree(nodes, 0, d) +
          (d === 'head' ? '' : '\n' + formatActivity(a, formatEvent)) +
          (d === 'full' && (code.own.length || code.rolled.length)
            ? `\n\n## Code\n\n${formatNodeCode(code).join('\n')}`
            : '');
        const next = deeper(depth);
        v.json
          ? json({ tree: nodes[0], activity: a, code })
          : out(at(depth) + (next ? nextRungLine(`pjman context ${pos[1]}`, depth, at(next).length) : ''));
        return 0;
      }
      if (pos[1] && !pos[1].startsWith('project:')) {
        const c = changeContext(store, pos[1]);
        // where the review stands is the repository's to say (a branch with work on it, commits since the last
        // round): the command reads it, where the view alone could only say the plan moved. Once it has, the view's
        // word that the plan moved is answered, so it goes whatever the loop says
        if (c.review && !c.review.startsWith('off')) {
          try {
            const loop = reviewLoop(store, c.change.key, printed);
            c.review = loop.words
              ? `${loop.mode === 'auto' ? 'auto' : 'on request'} · ${loop.words}`
              : c.review.replace(MOVED_SINCE, '');
          } catch {
            // a change that is not reviewed keeps the view's line
          }
        }
        const depth = parseDepth(v.depth, 'full');
        const next = deeper(depth);
        v.json
          ? json(c)
          : out(
              formatChangeAt(c, depth) +
                (next
                  ? nextRungLine(`pjman context ${printed(c.change.key)}`, depth, formatChangeAt(c, next).length)
                  : ''),
            );
        // the session reading it is looking at it: its focus moves there (never its binding). A read never fails for it
        const session = process.env.PJMAN_SESSION;
        if (session) {
          try {
            sessionFocus(store, session, c.change.key);
          } catch {
            // no such session record, or a store that would not take the write: the read stands
          }
        }
      } else {
        // the board is a list of changes at their head: a deeper rung is read a change at a time
        if (v.depth !== undefined && parseDepth(v.depth, 'head') !== 'head')
          throw usageError(
            `the board lists each change at its head; read one deeper with pjman context <change> --depth ${v.depth}`,
          );
        const c = storeContext(store, {
          project: v.all ? null : (pos[1] ?? v.project ?? store.project ?? null),
        });
        v.json ? json(c) : out(formatStoreContext(c));
      }
      return 0;
    }
    case 'get': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman get <ref>');
      const loaded = loadStore(store);
      const n = get(loaded, pos[1], {
        cwd,
        projectDir: store.projectDir,
        project: store.project,
      });
      if (n.resolution.status === 'none') throw notFound(pos[1], { tried: n.resolution.tried });
      // a feature or the product: its code, its own and rolled up from beneath (change:capability-code-paths)
      const code =
        n.record && (n.record.type === 'feature' || n.record.type === 'product')
          ? nodeCode(loaded, n.record.key, projectDirs(store, toplevel(cwd)))
          : undefined;
      const hasCode = !!code && (code.own.length > 0 || code.rolled.length > 0);
      const depth = parseDepth(v.depth, 'full');
      const at = (d: Depth) =>
        formatNeighbourhood(n, (c) => formatChangeAt(c, d)).trimEnd() +
        (hasCode && d === 'full' ? `\n\n## Code\n\n${formatNodeCode(code).join('\n')}` : '') +
        '\n';
      const next = deeper(depth);
      v.json
        ? json(hasCode ? { ...n, code } : n)
        : out(at(depth) + (next ? nextRungLine(`pjman get ${pos[1]}`, depth, at(next).length) : ''));
      return 0;
    }
    case 'intake': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman intake <text> | pjman intake - (text on stdin)');
      const text = pos[1] === '-' ? fs.readFileSync(0, 'utf8') : pos.slice(1).join(' ');
      const i = intake(store, loadStore(store), text.trim(), {
        cwd,
        projectDir: store.projectDir,
        project: store.project,
        product: v.all ? null : hereProduct(store),
      });
      // in a project that opted in to Entire, its search over past sessions joins what the store's own sessions gave
      const found = searchPast(store, i);
      v.json ? json(found) : out(formatIntake(found));
      return 0;
    }
    case 'refs': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman refs <text> | pjman refs - (text on stdin)');
      const text = pos[1] === '-' ? fs.readFileSync(0, 'utf8') : pos.slice(1).join(' ');
      const refs = findReferences(loadStore(store), text, {
        cwd,
        projectDir: store.projectDir,
        project: store.project,
      });
      v.json
        ? json(refs.map((r) => (r.change ? { ...r, printed: printed(r.change) } : r)))
        : out(formatReferences(refs));
      return 0;
    }
    case 'view': {
      const store = scoped(requireStore(cwd, v.store));
      const opts = {
        ref: pos[1],
        cwd,
        projectDir: store.projectDir,
        project: store.project,
      };
      const render = () => {
        const view = renderView(store, opts);
        view.markdown = shortenText(view.markdown, scopeProduct); // read by a person inside the project
        if (v.out) {
          const tmp = `${v.out}.tmp`;
          fs.writeFileSync(tmp, view.markdown);
          fs.renameSync(tmp, v.out);
        } else if (v.watch) {
          process.stdout.write(`\x1b[2J\x1b[H${view.markdown}`);
        } else {
          v.json ? json(view) : out(view.markdown);
        }
      };
      render();
      if (v.watch) {
        watchStore(store, () => {
          try {
            render();
          } catch (e) {
            process.stderr.write(`pjman: ${(e as Error).message}\n`);
          }
        });
        // the watchers keep the process alive until it is interrupted
      }
      return 0;
    }
    case 'show': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman show <key>');
      const r = show(
        store,
        resolveArg(loadStore(store), pos[1], {
          cwd,
          projectDir: store.projectDir,
          project: store.project,
        }),
      );
      const depth = parseDepth(v.depth, 'full');
      const at = (d: Depth) =>
        d === 'full'
          ? `# ${r.rec.path}\n${r.text}`
          : r.rec.type === 'change'
            ? formatChangeAt(changeContext(store, r.rec.key), d)
            : formatRecordAt(r.rec, d);
      const next = deeper(depth);
      v.json
        ? json({
            ...row(r.rec),
            body: r.rec.body,
            ...(r.keyDecision ? { keyDecision: r.keyDecision } : {}),
          })
        : out(at(depth) + (next ? nextRungLine(`pjman show ${printed(r.rec.key)}`, depth, at(next).length) : ''));
      return 0;
    }
    case 'set': {
      const store = scoped(requireStore(cwd, v.store));
      // the refs come first, then the pairs: a pair is the first argument with = in it (a key never has one)
      const at = pos.findIndex((p, i) => i > 0 && /^[a-z_][a-z0-9_.-]*[+-]?=/.test(p));
      const refs = at < 0 ? pos.slice(1) : pos.slice(1, at);
      const pairs = at < 0 ? [] : pos.slice(at);
      if (!refs.length || !pairs.length)
        throw usageError('usage: pjman set <ref>... <field>=<value> | <field>+=<item> | <field>-=<item> ...');
      const stray = pairs.find((p) => !/^[a-z_][a-z0-9_.-]*[+-]?=/.test(p));
      if (stray)
        throw usageError(
          `'${stray}' is not field=value; the records come first, then the fields (quote a value with spaces: gist="a longer line")`,
        );
      // one value may come from stdin, `field=-`: a multi-line text, such as an aspect's base or a place's fork
      if (pairs.filter((p) => p.endsWith('=-')).length > 1) throw usageError('only one field=- reads stdin');
      if (refs.length > 1 && pairs.some((p) => p.endsWith('=-'))) throw usageError('field=- sets one record; name one');
      const stdinPairs = pairs.map((p) =>
        p.endsWith('=-') && !p.endsWith('+=-') && !p.endsWith('-=-')
          ? `${p.slice(0, -1)}${fs.readFileSync(0, 'utf8')}`
          : p,
      );
      const loaded = loadStore(store);
      const keys = refs.map((r) =>
        resolveArg(loaded, r, {
          cwd,
          projectDir: store.projectDir,
          project: store.project,
        }),
      );
      if (keys.length === 1) {
        const r = set(store, keys[0], stdinPairs, { session: v.session });
        // a change's Trail follows what was just written of it: its status, name, gist or sections
        const trail = r.key.startsWith('change:') && r.changed.length ? followTrail(store, r.key, v.session) : null;
        v.json
          ? json(trail ? { ...r, trail } : r)
          : out(
              `${r.changed.length ? `set ${r.changed.join(', ')} on` : 'nothing to change on'} ${r.key}${r.commit ? ` (committed ${r.commit})` : ''}${r.notes.map((n) => `\nnote: ${n}`).join('')}${trail ? `\n${trailLines(trail, printed).join('\n')}` : ''}`,
            );
        return 0;
      }
      // several records: one batch, one commit, one undo (decision interface-audit/bulk-writes)
      const results: ReturnType<typeof set>[] = [];
      const b = batch(
        store,
        v,
        keys.map((k) => ['set', k, ...stdinPairs]),
        (line) => results.push(set(store, line[1], line.slice(2), { session: v.session })),
      );
      v.json
        ? json({ results, commit: b.commit })
        : out(
            `${results.map((r) => `set ${r.changed.join(', ')} on ${r.key}${r.notes.map((n) => `\nnote: ${n}`).join('')}`).join('\n')}\n${plural(results.length, 'record')} as one commit${b.commit ? ` (committed ${b.commit}; pjman undo reverts it)` : ''}`,
          );
      return 0;
    }
    case 'order': {
      const store = scoped(requireStore(cwd, v.store));
      const moves = [v.before, v.after, v.first, v.last, v.later].filter((x) => x !== undefined && x !== false).length;
      if (!moves) {
        const loaded = loadStore(store);
        const o = sequenceOf(
          loaded,
          pos[1]
            ? resolveArg(loaded, pos[1], {
                kinds: ['product', 'change', 'feature'],
              })
            : null,
        );
        v.json
          ? json(o)
          : out(
              o.sequence.length
                ? `${o.product} order:\n${o.sequence.map((k, i) => `${String(i + 1).padStart(3)}. ${k}`).join('\n')}\nthen later: ${plural(o.later, 'open change')}`
                : `${o.product} has no order yet: pjman order <change> --first`,
            );
        return 0;
      }
      if (!pos[1])
        throw usageError(
          'usage: pjman order <change> --before <change> | --after <change> | --first | --last | --later',
        );
      const r = order(store, pos[1], {
        before: v.before,
        after: v.after,
        first: v.first,
        last: v.last,
        later: v.later,
        session: v.session,
        writer: v.writer,
      });
      v.json
        ? json(r)
        : out(
            `${r.product} sequence: ${r.sequence.length ? r.sequence.join(' → ') : '(empty)'}${r.commit ? ` (committed ${r.commit})` : ''}`,
          );
      return 0;
    }
    case 'mv': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1] || !pos[2]) throw usageError('usage: pjman mv <key> <new key>  (change, project or decision)');
      const r = mv(
        store,
        resolveArg(loadStore(store), pos[1], {
          cwd,
          projectDir: store.projectDir,
          project: store.project,
        }),
        pos[2],
        { session: v.session },
      );
      if (v.json) json(r);
      else {
        out(
          `moved ${r.from} → ${r.to}; rewrote ${plural(r.rewritten.length, 'file')}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
      }
      return 0;
    }
    case 'apply': {
      const store = scoped(requireStore(cwd, v.store));
      const src = pos[1] ?? '-';
      const text = src === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(src, 'utf8');
      const r = apply(
        store,
        text,
        (line) => {
          const code = main([
            ...line,
            ...(v.store ? ['--store', v.store] : []),
            ...(v.session ? ['--session', v.session] : []),
            ...(v.writer ? ['--writer', v.writer] : []),
          ]);
          if (code !== 0) throw new CliError(`exit ${code}`);
        },
        { for: v.for, session: v.session, writer: v.writer },
      );
      if (v.json) json(r);
      else
        out(
          r.writes
            ? `applied ${plural(r.writes, 'write')} from ${plural(r.lines, 'line')} as one commit${r.for ? ` for ${r.for}` : ''}${r.commit ? ` (committed ${r.commit}; pjman undo reverts it)` : ''}`
            : `nothing to write in ${plural(r.lines, 'line')}`,
        );
      return 0;
    }
    case 'code': {
      const store = scoped(requireStore(cwd, v.store));
      const verb = pos[1];
      const opts = { cwd, session: v.session, writer: v.writer };
      const wrote = (w: CodeWrite, what: string) => {
        const parts = [
          w.created.length ? `${w.created.length} created` : '',
          w.updated.length ? `${w.updated.length} updated` : '',
          w.removed.length ? `${w.removed.length} removed` : '',
        ].filter(Boolean);
        out(`${what}: ${parts.join(', ') || 'nothing to write'}${w.commit ? ` (committed ${w.commit})` : ''}`);
      };
      if (verb === 'link' || verb === 'unlink') {
        if (!pos[2] || pos.length < 4) throw usageError(`usage: pjman code ${verb} <capability> <path>…`);
        const w = (verb === 'link' ? codeLink : codeUnlink)(store, pos[2], pos.slice(3), opts);
        v.json
          ? json(w)
          : wrote(
              w,
              `${verb}ed ${pos.slice(3).length} on ${printed(live(loadStore(store), pos[2].startsWith('feature:') ? pos[2] : `feature:${pos[2]}`)?.key ?? pos[2])}`,
            );
        return 0;
      }
      if (verb === 'mv') {
        if (!pos[2] || !pos[3]) throw usageError('usage: pjman code mv <old path> <new path>');
        const w = codeMove(store, pos[2], pos[3], opts);
        v.json ? json(w) : wrote(w, `moved ${pos[2]} → ${pos[3]}`);
        return 0;
      }
      if (verb === 'learn') {
        if (!pos[2]) throw usageError('usage: pjman code learn <change> [--branch <branch>]');
        const loaded = loadStore(store);
        const rec = resolveArg(loaded, pos[2], { kinds: ['change'] });
        const branch =
          v.branch ??
          (store.projectDir
            ? branchesOf(live(loaded, rec)!, observedBranches(loaded), localHeads(store.projectDir))[0]
            : undefined);
        const r = codeUpkeep(store, rec, { ...opts, branch });
        v.json
          ? json(r)
          : out(upkeepLine(r) ?? `nothing learned from ${printed(r.change)}${r.skipped ? ` (${r.skipped})` : ''}`);
        return 0;
      }
      if (verb === 'seed') {
        const r = codeSeed(store, { ...opts, write: !v.check });
        if (v.json) json(r);
        else {
          for (const c of r.capabilities)
            out(
              `${printed(c.feature)}: ${c.files.length} file${c.files.length === 1 ? '' : 's'}${
                c.files.length
                  ? ` (${c.files
                      .slice(0, 3)
                      .map((f) => `${f.path} ${f.n}×`)
                      .join(', ')}${c.files.length > 3 ? ', …' : ''})`
                  : ''
              }`,
            );
          v.check ? out('(--check: nothing written)') : wrote(r, 'seeded');
        }
        return 0;
      }
      if (!verb) throw usageError('usage: pjman code <node> [--all] | link | unlink | mv | learn | seed');
      // a read: a capability's files, a feature's and the product's rolled up from beneath
      const loaded = loadStore(store);
      const node = live(loaded, verb.includes(':') ? verb : `feature:${verb}`);
      if (!node || (node.type !== 'feature' && node.type !== 'product'))
        throw notFound(verb, { as: 'feature or product' });
      const dirs = projectDirs(store, toplevel(cwd));
      const n = nodeCode(loaded, node.key, dirs);
      v.json ? json(n) : out([printed(n.key), ...formatNodeCode(n, { limit: v.all ? Infinity : SHOWN })].join('\n'));
      return 0;
    }
    case 'person': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError(commandOf('person')!.usage[0]);
      const r = personIntake(store, pos[1], {
        name: v.name,
        role: v.role,
        accounts: v.account,
        aliases: v.alias,
        new: v.new,
        handle: v.handle,
        writer: v.writer,
        session: v.session,
      });
      if (v.json) json(r);
      else {
        if (r.status === 'created') out(`created ${r.key}${r.commit ? ` (committed ${r.commit})` : ''}`);
        else if (r.status === 'found')
          out(
            `found ${r.key} (by ${r.by})${r.added.length ? `: added ${r.added.join(', ')}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
          );
        else {
          out(
            r.status === 'conflict'
              ? `${pos[1]}: the accounts given and the name point at different people; nothing written`
              : r.candidates.length > 1
                ? `${pos[1]}: more than one person may be meant; nothing written`
                : `${pos[1]}: only part of a name matches; nothing written`,
          );
          for (const c of r.candidates) out(`- ${c.key}${c.name ? ` (${c.name})` : ''} · by ${c.by}`);
          out('name one by its key (pjman person person:<handle> …), or pass --new when it is someone else');
        }
        for (const n of r.notes) out(`note: ${n}`);
      }
      return r.status === 'found' || r.status === 'created' ? 0 : 1;
    }
    case 'tie': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1] || !pos[2] || !pos[3]) throw usageError(commandOf('tie')!.usage[0]);
      const r = tie(store, pos[1], pos[2], pos[3], {
        said: v.said,
        remove: v.remove,
        writer: v.writer,
        session: v.session,
      });
      if (v.json) json(r);
      else {
        out(
          `${r.op === 'unchanged' ? 'unchanged:' : r.op} ${printed(r.person)} ${r.type} ${printed(r.target)}${v.said ? ' (said)' : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
        for (const n of r.notes) out(`note: ${n}`);
      }
      return 0;
    }
    case 'people': {
      const store = scoped(requireStore(cwd, v.store));
      const loaded = loadStore(store);
      if (!pos[1]) {
        const rows = people(loaded).map((p) => ({ ...personView(loaded, p) }));
        if (v.json) json(rows);
        else if (!rows.length) out('no people');
        else
          for (const p of rows)
            out(
              `${printed(p.key)}${p.name ? ` — ${p.name}` : ''}${p.role ? ` · ${p.role}` : ''} · ${plural(p.accounts.length, 'account')} · ${plural(p.ties.length, 'tie')}`,
            );
        return 0;
      }
      const asPerson = !pos[1].includes(':') ? live(loaded, `person:${pos[1]}`) : undefined;
      const res = asPerson
        ? { status: 'record' as const, key: asPerson.key, tried: [] }
        : resolveRef(loaded, pos[1], {
            cwd,
            projectDir: store.projectDir,
            project: store.project,
          });
      const key = res.key;
      if (res.status === 'none' || !key) throw notFound(pos[1], { tried: res.tried });
      const owner = personAt(loaded, key);
      if (owner) {
        const view = personView(loaded, owner);
        v.json ? json(view) : out(formatPerson(view, { all: v.all }).join('\n'));
        return 0;
      }
      if (key.startsWith('change:')) {
        const pocs = pocsOf(loaded, key);
        v.json
          ? json({ key, pocs })
          : out(
              [
                `${printed(key)} — who to reference`,
                '',
                ...(pocs.length
                  ? formatPocs(pocs)
                  : ['(no one: no stake on the nodes it names, and no one tied to it)']),
              ].join('\n'),
            );
        return 0;
      }
      const on = peopleOn(loaded, key);
      v.json
        ? json({ key, people: on })
        : out([printed(key), '', ...(on.length ? formatPeopleOn(on) : ['(no one)'])].join('\n'));
      return 0;
    }
    case 'rest': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman rest <change> [--json]');
      // the argument resolves as every command's does: the slug alone names the project's change (change:rest-takes-the-slug)
      const loaded = loadStore(store);
      let r = restOf(loaded, resolveArg(loaded, pos[1], { kinds: ['change'] }));
      // in review, in a project that reviews every change: the stop is the review's to allow (change:review-loop)
      if (r.rests && r.status === 'review' && reviewMode(loaded, store.project) === 'auto') {
        try {
          r = heldByReview(r, reviewLoop(store, r.key, printed));
        } catch {
          // a change that cannot be reviewed (invalid, a milestone) rests as its status says
        }
      }
      v.json ? json({ ...r, printed: printed(r.key) }) : out(formatRest(r));
      return r.rests ? 0 : 1;
    }
    case 'why': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman why <file>:<line> [--json]');
      const w = why(store, parseWhere(pos[1], v.line), { cwd });
      v.json ? json(w) : out(formatWhy(w, printed));
      return 0;
    }
    case 'review': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman review <change> [--finding "…" --severity high|medium|low]');
      const key = resolveArg(loadStore(store), pos[1], { kinds: ['change'] });
      const settle = v.resolve ? 'resolved' : v.dismiss ? 'dismissed' : v.defer ? 'deferred' : v.reopen ? 'open' : null;
      const acts = [v.run, v.read, v.finding !== undefined, !!settle, v.lens !== undefined, v.reviewed, v['follow-up']];
      if (acts.filter(Boolean).length > 1)
        throw usageError(
          'one act per call: --finding, a settle (--resolve|--dismiss|--defer|--reopen <n>), --lens, --reviewed, --follow-up, --run or --read',
        );
      if (v.lens !== undefined) {
        out(handLens(store, key, v.lens, { session: v.session, writer: v.writer }, printed));
        return 0;
      }
      if (v.reviewed || v['follow-up']) {
        const o = { session: v.session, writer: v.writer };
        const r = v.reviewed ? closeRound(store, key, o) : followUp(store, key, { ...o, by: v.by, note: v.note });
        if (v.json) json(r);
        else for (const line of roundLines(r, printed)) out(line);
        return 0;
      }
      if (v.run || v.read) {
        const o = { session: v.session, writer: v.writer };
        const ran = v.run ? runReview(store, key, { ...o, profile: v.profile }) : undefined;
        const r = ran ?? readFindings(store, key, o);
        if (v.json) json(r);
        else {
          if (ran) {
            for (const line of ran.said) out(line);
            out(
              ran.ran
                ? `${printed(r.change)} reviewed by Entire's review (profile ${ran.profile})`
                : `${printed(r.change)} not reviewed`,
            );
          }
          out(
            r.read.length
              ? `${plural(r.read.length, 'finding')} read from the Trail${r.commit ? ` (committed ${r.commit})` : ''}`
              : 'nothing new on the Trail',
          );
          r.findings.forEach((f, i) => f.state === 'open' && out(`  ${formatFinding(i + 1, f)}`));
          for (const reason of r.pending) out(pendingLine({ reason }));
          if (ran?.round) for (const line of roundLines(ran.round, printed)) out(line);
        }
        // a review that did not run, or one that was due and closed no round, is not a review made
        return ran && (!ran.ran || ran.open) ? 1 : 0;
      }
      if (v.finding === undefined && !settle) {
        const b = reviewBrief(store, key);
        const loop = reviewLoop(store, key, printed);
        if (v.json) json({ ...b, review: loop });
        else {
          out(formatReviewBrief(b, printed));
          out(`\n## Where the review stands\n\n${formatLoop(loop, printed)}`);
        }
        return 0;
      }
      const r =
        v.finding !== undefined
          ? addFinding(
              store,
              key,
              {
                text: v.finding,
                severity: v.severity,
                kind: v.kind,
                file: v.file,
                line: v.line === undefined ? undefined : Number(v.line),
              },
              { session: v.session, writer: v.writer },
            )
          : settleFinding(store, key, Number(pos[2]), settle!, v.note, {
              session: v.session,
              writer: v.writer,
              by: v.by,
            });
      if (v.json) json(r);
      else {
        const f = r.findings[r.n! - 1];
        out(
          `${printed(r.change)} finding ${formatFinding(r.n!, f)}${r.commit ? ` (committed ${r.commit})` : r.filed.length ? '' : ' (unchanged)'}`,
        );
        if (r.filed.length) out(`entire: ${r.filed.join(', ')} on the Trail`);
        for (const reason of r.pending) out(pendingLine({ reason }));
      }
      return 0;
    }
    case 'merge': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman merge <change> [--json]');
      const loaded = loadStore(store);
      const r = mergeChange(store, resolveArg(loaded, pos[1], { kinds: ['change'] }), { session: v.session });
      const trail = followTrail(store, r.change, v.session, r.by === 'entire');
      if (v.json) json(trail ? { ...r, trail } : r);
      else {
        const how =
          r.by === 'entire'
            ? `merged ${r.branch} into ${r.base} through its Trail on Entire`
            : r.by === 'local'
              ? `merged ${r.branch} into ${r.base}`
              : `${r.branch} was already merged into ${r.base}`;
        out(
          r.undone
            ? `${how}; ${printed(r.change)} was not set done: ${r.undone}`
            : `${how}; ${printed(r.change)} is done${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
        for (const n of r.notes) out(`note: ${n}`);
        if (trail) for (const line of trailLines(trail, printed)) out(line);
      }
      return 0;
    }
    case 'lift': {
      const store = scoped(requireStore(cwd, v.store));
      const lifts = liftsOfStore(loadStore(store));
      if (v.check || !lifts.length) {
        if (v.json) json({ lifts, commit: null });
        else
          out(
            lifts.length
              ? lifts.map((l) => `${l.key}: ${l.from} → ${l.to}`).join('\n')
              : 'nothing to lift: every change stands at or past what its plan says',
          );
        return v.check && lifts.length ? 1 : 0;
      }
      const text = lifts.map((l) => `set ${l.key} status=${l.to}`).join('\n');
      const r = apply(
        store,
        text,
        (line) => {
          const code = main([
            ...line,
            ...(v.store ? ['--store', v.store] : []),
            ...(v.session ? ['--session', v.session] : []),
            ...(v.writer ? ['--writer', v.writer] : []),
          ]);
          if (code !== 0) throw new CliError(`exit ${code}`);
        },
        { session: v.session, writer: v.writer },
      );
      if (v.json) json({ lifts, commit: r.commit });
      else
        out(
          `${lifts.map((l) => `${l.key}: ${l.from} → ${l.to}`).join('\n')}\nlifted ${plural(lifts.length, 'change')} as one commit${r.commit ? ` (committed ${r.commit}; pjman undo reverts it)` : ''}`,
        );
      return 0;
    }
    case 'migrate': {
      const store = scoped(requireStore(cwd, v.store));
      const r = migrate(store, { session: v.session, writer: v.writer });
      if (v.json) json(r);
      else {
        const reverts = r.commit ? ` (committed ${r.commit}; pjman undo ${r.commit} reverts it)` : '';
        if (r.kind === 'stamp') out(`stamped: the store is in format ${r.version}${reverts}`);
        else if (r.kind === 'foundation')
          out(
            `migrated: ${plural(r.changes ?? 0, 'change')} and ${plural(r.decisions ?? 0, 'decision')} mapped into the foundation (introduced in ${r.since}), each marked migrated until it is next written${reverts}`,
          );
        else if (r.kind === 'kinds')
          out(
            `migrated: ${plural(r.changes ?? 0, 'parent change')} now a milestone by kind (introduced in ${r.since}); steps one carried are in its Notes, since a milestone's plan is its children${reverts}`,
          );
        else if (r.kind === 'entire-kinds')
          out(
            `migrated: ${plural(r.rewritten, 'source kind')} added (introduced in ${r.since}): Entire's checkpoints and Trails, linked only by a project that opted in${reverts}`,
          );
        else if (r.kind === 'source-roles')
          out(
            `migrated: ${plural(r.changes ?? 0, 'change')} and ${plural(r.rewritten - (r.changes ?? 0), 'session')} rewritten (introduced in ${r.since}): each change binds one primary and links the rest, a pull request delivers its change${reverts}`,
          );
        else if (r.kind === 'session-kinds')
          out(
            `migrated: ${plural(r.rewritten, 'session kind')} created (introduced in ${r.since}): what a session with no change may be given, each its own record${r.commit ? ` (at ${r.commit})` : ''}`,
          );
        else
          out(
            `migrated: ${plural(r.products, 'product')}, ${plural(r.moved, 'record folder')} moved beneath them, ${plural(r.rewritten, 'file')} rewritten with keys under the product (introduced in ${r.since})${reverts}`,
          );
        const next = pendingMigration(store);
        if (next) out(`the store still waits for ${describeMigration(next)}: run pjman migrate again`);
      }
      return 0;
    }
    case 'undo': {
      const store = scoped(requireStore(cwd, v.store));
      const r = undo(store, {
        commit: pos[1],
        session: v.session,
        writer: v.writer,
      });
      if (v.json) json(r);
      else
        out(
          `reverted ${r.reverted} (${r.subject}): ${plural(r.files, 'file')} as they were before it${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
      return 0;
    }
    case 'rm': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman rm <ref>... [--detach]');
      const loaded = loadStore(store);
      const keys = pos.slice(1).map((r) =>
        resolveArg(loaded, r, {
          cwd,
          projectDir: store.projectDir,
          project: store.project,
        }),
      );
      const said = (r: ReturnType<typeof rm>) =>
        `removed ${r.key} (${plural(r.removed.length, 'file')})${r.detached.length ? `; detached from ${r.detached.map((d) => `${d.key} ${d.fields.join(',')}`).join(', ')}` : ''}`;
      if (keys.length === 1) {
        const r = rm(store, keys[0], {
          detach: v.detach,
          session: v.session,
          writer: v.writer,
        });
        v.json ? json(r) : out(`${said(r)}${r.commit ? ` (committed ${r.commit})` : ''}`);
        return 0;
      }
      const results: ReturnType<typeof rm>[] = [];
      const b = batch(
        store,
        v,
        keys.map((k) => ['rm', k]),
        (line) =>
          results.push(
            rm(store, line[1], {
              detach: v.detach,
              session: v.session,
              writer: v.writer,
            }),
          ),
      );
      v.json
        ? json({ results, commit: b.commit })
        : out(
            `${results.map(said).join('\n')}\n${plural(results.length, 'record')} as one commit${b.commit ? ` (committed ${b.commit}; pjman undo reverts it)` : ''}`,
          );
      return 0;
    }
    case 'events': {
      const store = scoped(requireStore(cwd, v.store));
      if (pos[1] === 'rebuild') {
        const r = rebuildEvents(store);
        out(`rebuilt ${plural(r.events, 'event')} from ${plural(r.commits, 'commit')}`);
        return 0;
      }
      if (pos[1])
        throw usageError('usage: pjman events [--since <seq>] [--session <key>] [--receipt] | pjman events rebuild');
      if (v.receipt) {
        const r = receipt(store, {
          since: v.since ? Number(v.since) : 0,
          session: v.session,
        });
        // its lines are read by the person inside the project: printed as every key is
        v.json
          ? json({
              ...r,
              lines: r.lines.map((l) => shortenText(l, scopeProduct)),
            })
          : out(formatReceipt(r) || '(nothing recorded)');
        return 0;
      }
      const events = readEvents(store, v.since ? Number(v.since) : 0).filter(
        (e) => !v.session || e.session === v.session,
      );
      v.json ? json(events) : out(events.length ? events.map(formatEvent).join('\n') : '(no events)');
      return 0;
    }
    case 'follow': {
      const store = scoped(requireStore(cwd, v.store));
      const since = v.since !== undefined ? Number(v.since) : lastSeq(store);
      follow(store, since, (e) => out(v.json ? JSON.stringify(e) : formatEvent(e)));
      return 0; // the watcher keeps the process alive until it is interrupted
    }
    case 'start': {
      const s = start({
        cwd,
        port: v.port ? Number(v.port) : undefined,
        log: out,
      });
      out(
        `dashboard: ${s.address.url}${s.started ? '' : ' (already running)'}${s.ui ? '' : ' (API only: no built app)'}`,
      );
      if (v.open) openPage(s.address.url);
      return 0;
    }
    case 'host': {
      // the host of a session asked for something (change:rex-adapter); with no verb, the host this machine runs
      const [, sub, id, ...rest] = pos;
      if (!sub) {
        const here = hostHere();
        if (v.json) json(here);
        else
          out(
            here
              ? `${here.name} ${here.version ?? '(version unknown)'}: ${here.validated === null ? 'version unknown' : here.validated ? 'validated' : `not validated (the adapter validated ${here.range})`}; interface ${here.interface}`
              : 'no host: no terminal multiplexer the tool knows answers on this machine',
          );
        return 0;
      }
      const store = scoped(requireStore(cwd, v.store));
      const sid = id || process.env.PJMAN_SESSION;
      if (!sid)
        throw usageError(
          sub === 'launch'
            ? 'usage: pjman host launch <change>'
            : `usage: pjman host ${sub} <session-id> …  (or PJMAN_SESSION set)`,
        );
      if (sub === 'label') {
        const r = hostLabel(store, sid, { clear: !!v.clear });
        if (v.json) json(r);
        else
          out(
            r.ok
              ? `${r.host.name}: ${r.text ? `labelled "${r.text}"` : 'label cleared'}`
              : `${r.host.name} did not take the label`,
          );
        return r.ok ? 0 : 1;
      }
      if (sub === 'send') {
        if (!rest.length) throw usageError('usage: pjman host send <session-id> <text>');
        const r = hostSend(store, sid, rest.join(' '));
        if (v.json) json(r);
        else out(r.ok ? `${r.host.name}: sent` : `${r.host.name} did not take the text`);
        return r.ok ? 0 : 1;
      }
      if (sub === 'open') {
        const r = hostOpen(store, sid);
        if (v.json) json(r);
        else out(r.ok ? `${r.host.name}: opened` : `${r.host.name} did not open it`);
        return r.ok ? 0 : 1;
      }
      if (sub === 'launch') {
        const r = hostLaunch(store, sid);
        if (v.json) json(r);
        else out(`${r.host}: session ${r.id.session} launched for ${r.change} in ${r.cwd} (${r.command.join(' ')})`);
        return 0;
      }
      if (sub === 'status') {
        const r = hostStatus(store, sid);
        if (v.json) json(r);
        else
          out(
            r.status
              ? `${r.host.name}: ${r.status.state}${r.status.kind ? ` (${r.status.kind})` : ''}${r.status.title ? ` — ${r.status.title}` : ''}`
              : `${r.host.name}: no program status`,
          );
        return 0;
      }
      throw usageError(
        'usage: pjman host [label [--clear] | send <text> | open | status] <session-id> · pjman host launch <change>',
      );
    }
    case 'open': {
      if (v.follow) {
        // the follow window (change:follow-window): a window of its own, never docked, at the session the person is on
        const s = start({ cwd, log: out });
        const url = `${s.address.url}/follow`;
        const plan = openWindow(url, readUserConfig().follow_browser);
        out(
          `opened the follow window ${url} in ${plan.browser}${plan.how === 'app' ? ' (app window)' : plan.how === 'window' ? ' (new window)' : ''}${s.started ? ' (dashboard started)' : ''}`,
        );
        return 0;
      }
      const session = v.session || process.env.PJMAN_SESSION || undefined;
      if (session) {
        // a session the store does not hold would open an empty page: say so instead
        const store = scoped(requireStore(cwd, v.store));
        const key = session.startsWith('session:') ? session : `session:${session}`;
        const res = resolve(loadStore(store), key);
        if (res.status !== 'ok' || res.rec.type !== 'session') throw notFound(key, { as: 'session' });
      }
      const s = start({ cwd, log: out });
      const url = openUrl(s.address, session);
      const where = openPage(url, process.env, session);
      out(`${where === 'docked' ? 'docked' : 'opened'} ${url}${s.started ? ' (dashboard started)' : ''}`);
      return 0;
    }
    case 'stop': {
      const a = stop();
      out(a ? `stopped the dashboard at ${a.url} (pid ${a.pid})` : 'no dashboard was running');
      return 0;
    }
    case 'brief': {
      const rules = briefFor(readUserConfig().surfaces);
      if (!v.hydrate) {
        // the pull (change:brief-on-disk): the session from --session, else the shell's PJMAN_SESSION
        const sid = v.session || process.env.PJMAN_SESSION || undefined;
        // a block an earlier pjman wrote into Claude Code's always-on file is taken out on the way: the session pulls it now
        const removed = removeInstalledBrief();
        if (removed) process.stderr.write(`pjman: removed the brief block from ${removed}; sessions pull it now\n`);
        if (!sid) {
          out(rules.trimEnd());
          process.stderr.write(
            'pjman: no session named, so the rules alone; a session pulls its own part with PJMAN_SESSION set in its shell, or --session <id> where the harness cannot set it\n',
          );
          return 0;
        }
        if (v.check) {
          const c = pullCheck(scoped(requireStore(cwd, v.store)), sid, TOOL_VERSION);
          json(c.change ? { ...c, printed: printed(c.change) } : c);
          return 0;
        }
        const p = pull(scoped(requireStore(cwd, v.store)), sid, {
          rules,
          version: TOOL_VERSION,
          forceRules: !!v.rules,
        });
        v.json
          ? json({ ...p, text: shortenText(p.text, scopeProduct), part: shortenText(p.part, scopeProduct) })
          : out(shortenText(p.text, scopeProduct).trimEnd());
        return 0;
      }
      // what the hook injects each prompt, until it stops pushing (change:brief-on-disk step 8)
      if (!v.session) throw usageError('usage: pjman brief --hydrate --session <id> [--full] [--json]');
      const store = scoped(requireStore(cwd, v.store));
      const b = brief(store, v.session, { full: !!v.full });
      // the text is what the agent reads, so it names records as the context does inside the product; the rest of the
      // JSON keeps full keys
      if (v.json)
        json({
          ...b,
          text: shortenText(b.text, scopeProduct),
          ...(b.change ? { printed: printed(b.change) } : {}),
        });
      else if (b.mode === 'none') out('(nothing new for this session)');
      else
        out(`${b.text}
(${formatBriefSize(b)})`);
      return 0;
    }
    case 'serve': {
      const store = findStore(cwd, v.store) ?? globalStore();
      if (!store) throw new CliError('no store: run `pjman init` in a repository first');
      const register = v.register ? true : v['no-register'] ? false : installedTool();
      const running = readServeAddress();
      if (register && running && !v.port)
        throw new CliError(
          `a server is already running at ${running.url} (pid ${running.pid}); pass --port to start another`,
        );
      // the dashboard writes as the person, never as the session whose shell happened to start it: a write credited to
      // that session would not wake it, and its receipt would claim the person's act
      delete process.env.PJMAN_SESSION;
      delete process.env.PJMAN_WRITER;
      startServer(store, {
        port: v.port ? Number(v.port) : undefined,
        host: v.host,
        staticDir: v.static,
        register,
        followEntire: process.argv[1],
      })
        .then(({ address, registered }) =>
          out(
            `pjman serve: ${address.url} (store ${store.root}; api ${address.url}/api/v1; ctrl-c to stop)${registered ? '' : `\n  not registered: this is a checkout, so the machine's dashboard (${running?.url ?? 'none running'}) is left as it is; --register claims it`}`,
          ),
        )
        .catch((e: Error) => {
          process.stderr.write(`pjman: ${e.message}\n`);
          process.exit(1);
        });
      return 0;
    }
    case 'sync': {
      if (pos[1] !== 'linear' && pos[1] !== 'github' && pos[1] !== 'entire' && pos[1] !== 'git')
        throw usageError(
          'usage: pjman sync linear|github --from <file|-> [--project <key>], pjman sync git, or pjman sync entire (a project that opted in to Entire)',
        );
      const store = scoped(requireStore(cwd, v.store));
      if (pos[1] === 'git') {
        const r = syncGit(store, { session: v.session });
        // a change this ended has a Trail to close, where the project opted in; what that read says is printed: this
        // is the command that follows a merge made on GitHub, which waits for none of the Trail's gates
        const trails = r.done
          .map((d) => followTrail(store, d.change, v.session))
          .filter((t): t is TrailReconcile => !!t);
        if (v.json) json(trails.length ? { ...r, trails } : r);
        else {
          out(
            `git → ${r.project}: ${r.done.length ? `${plural(r.done.length, 'change')} merged into ${r.base} and set done` : `no change in review has been merged into ${r.base}`}`,
          );
          for (const d of r.done)
            out(`  ${printed(d.change)}: ${d.branch} (${d.how})${d.commit ? ` (committed ${d.commit})` : ''}`);
          for (const line of r.code ?? []) out(`  ${line}`);
          for (const t of trails) for (const line of trailLines(t, printed)) out(line);
        }
        return 0;
      }
      if (pos[1] === 'entire') {
        if (v.start !== undefined && !v.start.trim())
          throw usageError('usage: pjman sync entire --start <change>   (--start was given no change)');
        // the name goes on as it was typed: the sync says the opt-in first, then resolves it as any command's argument
        const r = syncEntire(store, {
          session: v.session,
          wake: v.wake,
          start: v.start,
        });
        if (v.json) json(r);
        else {
          out(
            `entire → ${r.project}: ${plural(r.checkpoints, 'checkpoint')} on the repository's commits; ${r.linked.length} linked${r.unplaced ? `, ${r.unplaced} on commits that name no change` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
          );
          for (const l of r.linked)
            out(`  ${l.checkpoint} → ${l.change}${l.sessions.length ? ` (${l.sessions.join(', ')})` : ''}`);
          for (const t of r.trails) for (const line of trailLines({ ...t, pending: [] }, printed)) out(line);
          for (const f of r.read)
            out(`entire: ${plural(f.read.length, 'finding')} read from the Trail onto ${printed(f.change)}`);
          for (const reason of r.pending) out(pendingLine({ reason }));
        }
        return 0;
      }
      const r =
        pos[1] === 'linear'
          ? syncLinear(store, {
              project: v.project,
              team: v.team,
              from: v.from,
              session: v.session,
            })
          : syncGithub(store, {
              project: v.project,
              repo: v.repo,
              from: v.from,
              session: v.session,
            });
      // the change a sync creates is the running session's work, as one it files is: it binds with reason created
      // (change:pjman-21). Only a single one: a sync that creates several is an import, and binds none
      // (decision pjman-21/sync-binds-one, proposed)
      const bound = syncBind(store, envelope({ session: v.session }).session, r.created);
      if (v.json) json({ ...r, bound });
      else
        out(
          `${pos[1]} ${r.team} → ${r.project}: ${plural(r.issues, 'issue')}; ${plural(r.created.length, 'change')} created, ${r.updated.length} updated, ${r.unchanged.length} unchanged${r.skipped.length ? `; skipped ${r.skipped.map((s) => `${s.id} (${s.reason})`).join(', ')}` : ''}${r.commit ? ` (committed ${r.commit})` : ''}`,
        );
      if (!v.json && bound) out(`note: bound ${bound.session} to ${bound.change} (created)`);
      return 0;
    }
    case 'index': {
      const store = scoped(requireStore(cwd, v.store));
      // the machine's index of the files is read again whole first, so the rebuild sees the files as they are
      resetIndex(store);
      const r = buildIndex(store);
      if (v.json) json(r);
      else {
        const recs = Object.entries(r.records)
          .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
          .join(', ');
        out(
          `indexed ${recs || 'no records'}${r.sources_as_keys ? `, ${r.sources_as_keys} source${r.sources_as_keys === 1 ? '' : 's'} as keys only` : ''}; ${plural(r.edges, 'edge')} → ${r.path}`,
        );
        for (const c of r.conflicts) out(`conflict ${c.kind} ${c.key}: ${c.message} (${c.paths.join(', ')})`);
        if (r.problems.errors) out(`${plural(r.problems.errors, 'validation error')}; run \`pjman validate\``);
      }
      return r.conflicts.length ? 1 : 0;
    }
    case 'query': {
      const store = scoped(requireStore(cwd, v.store));
      if (!pos[1]) throw usageError('usage: pjman query "<sql>"');
      json(query(store, pos[1]));
      return 0;
    }
    case 'where': {
      const store = findStore(cwd, v.store);
      if (!store) throw new CliError('no store found');
      scoped(store);
      // read once, and only for the answer that needs it
      const whereLoaded = v.json ? loadStore(store) : undefined;
      v.json
        ? json({
            root: store.root,
            name: store.config.name,
            project: store.project ?? null,
            product: scopeProduct ? `product:${scopeProduct}` : null,
            project_dir: store.projectDir ?? null,
            tracker: (store.project && trackerOf(whereLoaded!, store.project)) || null,
            entire: entireOn(whereLoaded!, store.project),
            actor: readUserConfig().actor ?? null,
            source_kinds: store.config.source_kinds,
          })
        : out(`${store.root}${store.project ? ` ${store.project}` : ''}`);
      return 0;
    }
    case 'doctor': {
      const findings = doctor();
      if (v.json)
        json({
          findings,
          off: findings.filter((f) => f.level !== 'ok').length,
        });
      else for (const line of formatFindings(findings, v.all)) out(line);
      return findings.some((f) => f.level !== 'ok') ? 1 : 0;
    }
    case 'whoami': {
      const store = globalStore() ?? requireStore(cwd, v.store);
      const id = identity(store);
      if (v.json) json(id);
      else for (const line of formatIdentity(id)) out(line);
      return 0;
    }
    default:
      throw new CliError(`unknown command '${cmd}'; run pjman --help`);
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  if (e instanceof CliError) {
    // one contract (decision interface-audit/error-contract): the message on stderr, or under --json the API's error
    // shape on stdout, where a program reading the answer looks
    const argv = process.argv.slice(2);
    if (argv.includes('--json'))
      json({
        error: {
          code: e.code,
          message: e.message,
          ...(e.tried ? { tried: e.tried } : {}),
        },
      });
    else process.stderr.write(`pjman: ${shortenText(e.message, scopeProduct)}\n`);
    process.exitCode = e.exitCode;
  } else {
    throw e;
  }
}
