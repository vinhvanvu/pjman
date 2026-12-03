// The command line's surface, declared once (decisions interface-audit/flags-per-command, interface-audit/help-groups):
// each command's flags, usage and purpose, and the entities read with their operations in one place. The parser
// refuses a flag a command does not declare, `pjman --help` and `pjman help <entity|command>` print from here, and
// docs/reference.md's command section is generated from the same tables (npm run docs; a test keeps it in step).

import { GUIDES } from './brief.js';

/** The flags every command takes. */
export const GLOBAL_FLAGS = ['store', 'writer', 'session', 'created', 'json', 'help', 'version'] as const;

/** Every flag the parser knows, with its type. A command takes only those it declares (plus the global ones). */
export const FLAG_TYPES = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'V' },
  json: { type: 'boolean' },
  depth: { type: 'string' },
  limit: { type: 'string' },
  hydrate: { type: 'boolean' },
  'no-brief': { type: 'boolean' },
  rules: { type: 'boolean' },
  store: { type: 'string' },
  writer: { type: 'string' },
  session: { type: 'string' },
  created: { type: 'string' },
  'no-start': { type: 'boolean' },
  surfaces: { type: 'string' },
  'no-adapter': { type: 'boolean' },
  open: { type: 'boolean' },
  all: { type: 'boolean' },
  project: { type: 'string' },
  tracker: { type: 'string' },
  name: { type: 'string' },
  title: { type: 'string' },
  status: { type: 'string' },
  summary: { type: 'string' },
  plan: { type: 'string' },
  next: { type: 'string' },
  gist: { type: 'string' },
  origin: { type: 'string' },
  intent: { type: 'string' },
  'done-when': { type: 'string' },
  scope: { type: 'string' },
  'open-questions': { type: 'string' },
  'blocked-on': { type: 'string' },
  notes: { type: 'string' },
  note: { type: 'string' },
  question: { type: 'string' },
  criterion: { type: 'string', multiple: true },
  option: { type: 'string', multiple: true },
  case: { type: 'string', multiple: true },
  recommend: { type: 'string' },
  comment: { type: 'string' },
  on: { type: 'string' },
  reject: { type: 'string', multiple: true },
  accept: { type: 'string' },
  revisit: { type: 'string' },
  reopen: { type: 'boolean' },
  'mark-key': { type: 'string' },
  'unmark-key': { type: 'string' },
  by: { type: 'string' },
  binds: { type: 'string', multiple: true },
  delivers: { type: 'string', multiple: true },
  design: { type: 'string', multiple: true },
  links: { type: 'string', multiple: true },
  features: { type: 'string', multiple: true },
  aspects: { type: 'string', multiple: true },
  feature: { type: 'string' },
  'depends-on': { type: 'string', multiple: true },
  kind: { type: 'string' },
  severity: { type: 'string' },
  target: { type: 'string' },
  sequence: { type: 'string', multiple: true },
  levels: { type: 'string', multiple: true },
  level: { type: 'string' },
  tag: { type: 'string' },
  at: { type: 'string' },
  commit: { type: 'string' },
  ships: { type: 'string', multiple: true },
  product: { type: 'string' },
  days: { type: 'string' },
  'decided-by': { type: 'string' },
  'decided-on': { type: 'string' },
  supersedes: { type: 'string' },
  url: { type: 'string' },
  agent: { type: 'string' },
  parent: { type: 'string' },
  started: { type: 'string' },
  body: { type: 'string' },
  check: { type: 'boolean' },
  out: { type: 'string' },
  since: { type: 'string' },
  port: { type: 'string' },
  register: { type: 'boolean' },
  'no-register': { type: 'boolean' },
  host: { type: 'string' },
  static: { type: 'string' },
  team: { type: 'string' },
  repo: { type: 'string' },
  from: { type: 'string' },
  watch: { type: 'boolean' },
  detach: { type: 'boolean' },
  full: { type: 'boolean' },
  follow: { type: 'boolean' },
  wake: { type: 'boolean' },
  start: { type: 'string' },
  finding: { type: 'string' },
  run: { type: 'boolean' },
  read: { type: 'boolean' },
  profile: { type: 'string' },
  file: { type: 'string' },
  line: { type: 'string' },
  resolve: { type: 'boolean' },
  dismiss: { type: 'boolean' },
  defer: { type: 'boolean' },
  lens: { type: 'string' },
  reviewed: { type: 'boolean' },
  'follow-up': { type: 'boolean' },
  receipt: { type: 'boolean' },
  reason: { type: 'string' },
  via: { type: 'string' },
  log: { type: 'string' },
  branch: { type: 'string' },
  before: { type: 'string' },
  after: { type: 'string' },
  first: { type: 'boolean' },
  last: { type: 'boolean' },
  later: { type: 'boolean' },
  for: { type: 'string' },
  map: { type: 'boolean' },
  'no-map': { type: 'boolean' },
  step: { type: 'string', multiple: true },
  'no-host': { type: 'boolean' },
  clear: { type: 'boolean' },
  changes: { type: 'boolean' },
  decisions: { type: 'boolean' },
  sources: { type: 'boolean' },
  node: { type: 'boolean' },
  match: { type: 'string' },
  dropped: { type: 'boolean' },
  role: { type: 'string' },
  account: { type: 'string', multiple: true },
  alias: { type: 'string', multiple: true },
  handle: { type: 'string' },
  new: { type: 'boolean' },
  said: { type: 'boolean' },
  remove: { type: 'boolean' },
} as const satisfies Record<string, { type: 'string' | 'boolean'; multiple?: boolean; short?: string }>;

/** Flags of models since replaced: refused wherever they are given, with where their job went. */
export const RETIRED_FLAGS: Record<string, string> = {
  plan: 'the plan is steps: pjman step <change> add "…" (or --step "…" on pjman new change)',
  next: "next is retired: the next step is the plan's first open step (pjman step), an outside blocker is --blocked-on",
  'decided-by':
    'a decision is decided by a person in its thread: pjman decision <key> --accept <id> --by person:<handle>',
  'decided-on':
    'a decision is decided by a person in its thread: pjman decision <key> --accept <id> --by person:<handle>',
};

export type Group = 'records' | 'reading' | 'session' | 'dashboard' | 'batch' | 'setup' | 'maintenance';

export interface Command {
  name: string;
  group: Group;
  /** One line: what it is for. */
  line: string;
  /** The full text `pjman help <command>` prints. */
  about: string;
  usage: string[];
  /** The flags it takes beyond the global ones; by subcommand (its first positional) where they differ. */
  flags: string[] | Record<string, string[]>;
  /** The most positionals it takes after its name, its subcommand not counted; unset: no limit. */
  args?: number | Record<string, number>;
  /** Where its subcommand stands among the positionals, when not first (step <change> <verb>). */
  subAt?: number;
  /** Flags another form of the record takes that this one does not, refused with where their job went, by subcommand. */
  retired?: Record<string, Record<string, string>>;
  /** What a flag of another command an agent reaches for here is, said where it is refused. */
  elsewhere?: Record<string, string>;
}

const CHANGE_NEW = [
  'name',
  'gist',
  'origin',
  'intent',
  'done-when',
  'scope',
  'open-questions',
  'blocked-on',
  'notes',
  'status',
  'project',
  'parent',
  'features',
  'aspects',
  'depends-on',
  'binds',
  'delivers',
  'design',
  'links',
  'kind',
  'severity',
  'target',
  'step',
  'body',
];

export const COMMANDS: Command[] = [
  // ---- records: the generic verbs, over every entity --------------------------------------------------------------
  {
    name: 'new',
    group: 'records',
    line: 'create a record of any entity; refused if it would not validate',
    about:
      'create a record; refused if it would not validate. Keys are paths under the product (feature:<product>/<slug>, change:<product>/<slug>, decision:<product>/<change>/<slug>); inside a project the slug alone names a record. A decision is created with pjman decision, a session with pjman session start',
    usage: [
      'pjman new product <slug> --title <sentence> [--name <one to three words>] [--levels <label>]... [--sequence <change>]... [--summary <s>] [--links <key>]...',
      'pjman new feature <slug> --title <sentence> [--name <one to three words>] --product <product> | --parent <feature> [--status planned|building|live|retired] [--level <label>] [--summary <s>] [--links <key>]...',
      'pjman new project <slug> --title <t> [--product <product>] [--parent <project>] [--tracker <source-kind>] [--links <key>]...',
      'pjman new aspect <slug> --title <t> [--name <one to three words>] [--parent <aspect>] [--body <base>|-] [--links <key>]...',
      'pjman new place <aspect>/<place> --feature <feature> [--body <fork>|-] [--links <key>]...',
      "pjman new change <slug> --name <one to four words> --gist <one line> --origin <the request in the person's words, or the key it came from> --intent <the need, for whom> --done-when <the outcome that closes it>",
      '        [--scope …] [--open-questions …] [--blocked-on …] [--notes …] [--status open] [--project <key>] [--parent <change>] [--step <text>]...',
      '        [--features "adds feature:<slug>"]... [--aspects "changes aspect:<slug>"]... [--depends-on <change>]... [--binds <key>] [--delivers <pr>]... [--design <key>]... [--links <key>]...',
      '        [--kind bug --severity product|feature|capability|nuisance|cosmetic] [--kind milestone] [--target <date>]',
      'pjman new release <version> --at <timestamp> [--tag v<version>] [--level patch|minor|major] [--commit <sha>] [--url <u>] [--ships <change>]... [--links <key>]... [--body <notes>|-]',
      'pjman new source <kind>:<key> [--title <t>] [--url <u>] [--links <key>]... [--body <text>]',
      'pjman new actor person:<handle> | agent:<handle> [--name <n>] [--url <u>] [--links github-user:<login>]... [--links email:<address>]...',
      'pjman new session <id> --agent <agent> [--parent <session>] [--started <ts>] [--project <key>]   (the bare record; pjman session start is the start)',
      'pjman new session-kind <slug> [--name <one to four words>] [--gist <one line>] [--links <key>]...   (review, backlog, chat and other come with the store; pjman session name creates one it is handed)',
    ],
    flags: {
      product: ['title', 'name', 'levels', 'sequence', 'summary', 'links', 'body'],
      feature: ['title', 'name', 'product', 'parent', 'status', 'level', 'summary', 'links', 'body'],
      project: ['title', 'product', 'parent', 'tracker', 'links', 'body'],
      aspect: ['title', 'name', 'parent', 'links', 'body'],
      place: ['feature', 'links', 'body'],
      change: CHANGE_NEW,
      decision: [],
      release: ['at', 'tag', 'level', 'commit', 'url', 'ships', 'links', 'body'],
      source: ['title', 'url', 'links', 'body'],
      actor: ['name', 'url', 'links', 'body'],
      session: ['agent', 'parent', 'started', 'project', 'body'],
      'session-kind': ['name', 'gist', 'links', 'body'],
    },
    retired: {
      change: {
        title: 'a change has no title: --name (one to four words) and --gist (one line)',
        summary: 'a change has no summary: its --intent opens with the need, its --gist is the line views show',
      },
    },
    elsewhere: {
      feature: 'a change names a node with --features "adds feature:<slug>"',
      product: 'a change belongs to the product of its --project',
    },
    args: 1,
  },
  {
    name: 'show',
    group: 'records',
    line: 'one record as it is stored',
    about:
      'print one record by its key or slug, as it is stored (an aspect with every place it reaches; a place read through its aspect); --depth head|gist reads it at that rung of its ladder instead',
    usage: ['pjman show <ref> [--depth head|gist|full] [--json]'],
    flags: ['depth'],
    args: 1,
  },
  {
    name: 'ls',
    group: 'records',
    line: 'list records of an entity, filtered',
    about:
      "list records, by entity, status, kind and where they sit: --project for a change's project, --product for anything under a product, --parent for a milestone's children or a feature's nodes, --feature for the changes naming a node or anything beneath it. Inside a project, what belongs to another product is left out unless one of those names where to look or --all. A status or kind outside the vocabulary is refused. Bugs come worst first, then oldest",
    usage: [
      'pjman ls [product|feature|aspect|place|project|change|decision|release|source|session|session-kind|actor] [--status <s>] [--kind work|bug|milestone] [--project <key>] [--product <key>] [--parent <key>] [--feature <key>] [--all] [--json]',
      'pjman ls session --kind <session kind>   (the sessions with no change given that kind)',
    ],
    flags: ['status', 'kind', 'project', 'product', 'parent', 'feature', 'all'],
    args: 1,
  },
  {
    name: 'set',
    group: 'records',
    line: 'change authored fields on one record or several',
    about:
      "change authored fields on one or several records, one commit (pjman undo reverts it). field=value replaces (an empty value removes the field); on a list field (links, binds, delivers, design, features, aspects, depends_on, levels, sequence) field+=item adds one item when absent and field-=item removes one; field=- reads one value from stdin. A change's sections are set by name: origin, intent, done-when, scope, open-questions, blocked-on, notes; a product's or feature's summary likewise; body sets an aspect's base or a place's fork whole. A decision's supersedes only adds, and marks each named decision superseded: supersedes+=<decision> and supersedes=<decision> are the same write, and supersedes-= is refused. A change's or decision's name and gist are the rungs views show; written from a changed foundation they are said to be stale until rewritten",
    usage: [
      'pjman set <ref>... <field>=<value> | <field>+=<item> | <field>-=<item> ...',
      'pjman set <ref> <field>=- < file   (one value from stdin)',
    ],
    flags: [],
    elsewhere: {
      step: 'a step is added with pjman step <change> add "…"',
      note: 'a note is pjman note <change> "…"; a step\'s note is pjman step <change> note <n> "…"',
      first: 'the order is moved with pjman order <change> --first',
    },
  },
  {
    name: 'rm',
    group: 'records',
    line: 'remove one record or several',
    about:
      "remove one or several records, one commit (a change takes its decisions with it). Refused while anything refers to one, naming each referrer; --detach drops the references that can be dropped (a key in a list, a parent, a superseded decision, an observed edge) in the same commit. A change's project, a writer or a session can never be dropped",
    usage: ['pjman rm <ref>... [--detach] [--json]'],
    flags: ['detach'],
  },
  {
    name: 'mv',
    group: 'records',
    line: 'rename a record; every reference follows',
    about:
      'rename a product (every key beneath it follows), a feature or a change (the folder moves, the old slug stays as an alias; <product>/<slug> moves it to another product), an aspect or a place, a project (directories bound to it follow), a decision (within or across changes), a person (the old handle stays as an alias; the user config follows) or a session kind (every session carrying it follows; the old slug stays as an alias); every reference is rewritten in the same commit. Sources and sessions keep their keys, which are external; a release keeps its version, which is a fact',
    usage: [
      'pjman mv <kind>:<old> <kind>:<new>   (product, feature, aspect, place, project, change, decision, person, agent, session-kind)',
    ],
    flags: [],
    args: 2,
  },
  {
    name: 'decision',
    group: 'records',
    line: 'write a decision at any size: create it, add to its thread, a person accepts or reopens it',
    about:
      "write a decision at any size, one commit: created when it does not exist (then --name, --gist, --question and one --option are required), added to otherwise. Its foundation is a thread of entries: the question, criteria, options with their case, the recommendation with its reasoning, the person's comments in their words (--on <id> when about one option), rejections, the acceptance (a person's, with their words and when to revisit), a reopening, the key mark and its removal. Status, decider and date follow the thread. A change's key decision is derived: the one the most others on the change rest on (--depends-on), the earliest on a tie; a decision standing alone that plainly decides its change is marked key by hand (--mark-key \"why\"), one per change, and marking another moves the mark. --from - takes {name, gist, entries:[{type, text, id, case, option, by, revisit}]} as JSON on stdin",
    usage: [
      'pjman decision <change>/<slug> --name <one to four words> --gist <one line> --question <text> [--criterion <text>]... --option <id>=<text>... [--case <id>=<points, one per line>]... [--recommend <id>[=<why>]] [--supersedes <decision>] [--links <key>]...',
      "pjman decision <ref> [--question <reframed>] [--option <id>=<text>]... [--comment <words> [--on <option id>] [--by person:<handle>]] [--reject <id>[=<why>]]... [--recommend <id>[=<why>]] [--name …] [--gist …]   (a comment without --by is the writer's own)",
      'pjman decision <key> --accept <id>[=<their words>] --by person:<handle> [--revisit <when to look again>]   (the person decides; an agent never does)',
      'pjman decision <key> --reopen [--comment <why>]',
      'pjman decision <key> --depends-on <decision>...   (the decisions it rests on; pjman set <decision> depends_on-=<decision> takes one off)',
      'pjman decision <key> --mark-key "<why it is key>" | --unmark-key "<why not>"   (a lone decision that plainly decides its change; the tree of depends_on decides otherwise)',
      'pjman decision <key> --from -   (entries as JSON on stdin)',
    ],
    flags: [
      'name',
      'gist',
      'question',
      'criterion',
      'option',
      'case',
      'recommend',
      'comment',
      'on',
      'reject',
      'accept',
      'revisit',
      'reopen',
      'mark-key',
      'unmark-key',
      'by',
      'supersedes',
      'depends-on',
      'links',
      'from',
    ],
    args: 1,
  },
  {
    name: 'step',
    group: 'records',
    line: "a change's plan: add, start, done, drop, reopen, note, edit, move steps",
    about:
      "a change's plan, written only through commands: steps as data, each with a text, a state (open, active, done, dropped) and a note of where the work stands; every write is one commit and one event on the change. add takes several texts, each its own step, in one commit (--from - reads them one per line); edit rewrites a step's text; a step added in error is dropped, never removed. The next step (the active one, else the first open), the plan's progress and the active step's note are derived",
    usage: [
      'pjman step <change> add <text>... [--before <n>|--after <n>|--first|--last] [--note <text>]   (each quoted text a step)',
      'pjman step <change> add --from - [--before <n>|…]   (one step per line on stdin)',
      'pjman step <change> start|done|drop|reopen <n>... [--note <where the work stands>]   (several numbers: one commit)',
      'pjman step <change> note <n> <text>',
      'pjman step <change> edit <n> <text>',
      'pjman step <change> move <n> --before <m>|--after <m>|--first|--last',
    ],
    flags: {
      add: ['before', 'after', 'first', 'last', 'note', 'from'],
      start: ['note'],
      done: ['note'],
      drop: ['note'],
      reopen: ['note'],
      note: [],
      edit: [],
      move: ['before', 'after', 'first', 'last'],
    },
    args: { move: 2 },
    subAt: 2,
  },
  {
    name: 'order',
    group: 'records',
    line: "the product's order, the roadmap: print it, or move a change in it",
    about:
      "the product's sequence, the roadmap's order. With a product (or nothing, inside a project), print it; with a change and a move, put it before or after another entry, first, last, or off the sequence (later). The rest of the order is never touched",
    usage: [
      'pjman order [<product>] [--json]',
      'pjman order <change> --before <change> | --after <change> | --first | --last | --later',
    ],
    flags: ['before', 'after', 'first', 'last', 'later'],
    args: 1,
  },
  {
    name: 'note',
    group: 'records',
    line: 'a note to whoever works a change, or to one running session',
    about:
      "a note to whoever works a change, or to one running session: one line under Notes on that record, given in full in the session's next brief; a session working the change, or the one addressed, is woken for it where its adapter can (pjman undo <commit> takes it back)",
    usage: ['pjman note <change|session:<id>> <text>'],
    flags: [],
  },
  {
    name: 'sync',
    group: 'records',
    line: "a tracker's tickets applied to the store: sources and the changes they bind",
    about:
      "apply a tracker's tickets to the store, as observed by whoever holds the connection (the harness's MCP session): each ticket becomes a source and the change that binds it; title, status and parent follow the ticket; everything pjman adds is kept. --from takes the issues as JSON, in whatever shape the tracker's tools answered. sync git follows merges pjman did not make: every change of the project in review whose branch is on the base branch or its fetched remote, by a merge commit (git's or a pull request's), a squash, a rebase or a fast-forward, is set done, one write each. sync entire, for a project that opted in to Entire (ext.entire.enabled=true), reads the repository's own commits: each Entire-Checkpoint trailer becomes a source (entire-checkpoint:<id>, opening on entire.com at its commit) linked to the change the commit names (change:<slug>) or its branch was cut for, and observed by the sessions that contributed to it; what Entire does not answer is printed as pending and read again next time. It also brings each change's Trail to where the change stands (decision entire-opt-in/trail-granularity: one change, one Trail): created with the change's branch, name, intent, done-when and accepted decisions when work has started on it (by a command run on the change, the step that starts the work or pjman review --run: creating a Trail pushes the branch, so sync entire itself starts none and names each branch that has no Trail; --start <change> starts that one), its body kept to the change, marked ready when the plan has run to its end and returned to draft when work resumes, closed when the change is done or dropped; and reads back its phase, the branch's state, the gates and the open findings, which the change's context shows; the findings posted on a Trail are read onto its change while its branch is open (a merged Trail lists none). A branch merged on Entire sets its change done; where a blocking gate held the merge when it was last read (pending, failed or in error; never one skipped or unread), the merge is said with that gate named and noted on the change, by whichever command read it, sync git among them (a merge made on GitHub does not wait for the Trail's gates: Entire's check on the pull request stays pending, and is closed as not applying once the branch is merged, unless the base branch requires it; one made on Entire does, so the gate may have passed since that read, and a merge pjman merge made through the Trail is not said so). pjman step, pjman set and pjman merge do the same for the one change they wrote. --wake (the dashboard's follower passes it) leaves a note on a change whose Trail moved, which wakes the session waiting on it. pjman never approves a Trail and never merges past a gate",
    usage: [
      'pjman sync linear --from <file|-> [--project <key>] [--team <KEY>] [--json]',
      'pjman sync github --from <file|-> [--project <key>] [--repo <owner/name>] [--json]',
      'pjman sync github            (no --from: prints the gh command that reads the issues)',
      "pjman sync entire [--start <change>] [--json]   (the checkpoints on the repository's commits, linked to their changes and sessions; each Trail followed)",
    ],
    flags: ['from', 'project', 'team', 'repo', 'wake', 'start'],
    args: 1,
  },

  // ---- reading across the store -------------------------------------------------------------------------------------
  {
    name: 'context',
    group: 'reading',
    line: 'what an agent reads first: the board, or one change in full',
    about:
      "what an agent reads first: this project's open changes (--all: every project; project:<slug>: that project), or one change with its decisions, sources and sessions; a product or a feature with its tree and activity. --depth reads a change (or any record) at a rung of its ladder (a product or a feature: head is its tree, gist adds its activity, full its code; the board lists changes at head only): head (name, gist, status, next step, what waits), gist (adds each section's first line and each decision's answer) or full (the default); a read short of full ends with the command for the next rung and its length",
    usage: [
      'pjman context [<change> | project:<slug> | product:<slug> | feature:<slug>] [--depth head|gist|full] [--all] [--json]',
    ],
    flags: ['all', 'project', 'depth'],
    args: 1,
  },
  {
    name: 'get',
    group: 'reading',
    line: 'anything in (key, slug, ticket, URL, file): the record, its edges, the changes in reach',
    about:
      "the getter: a key (full, short or former), a source key, a URL, a ticket id, <change>/<slug>, a file path or a slug in; the record, every edge into and out of it, and the full context of every change within two hops out. Every command's argument resolves the same way. A bare ticket id (ABC-12) resolves only where exactly one tracker of the project claims its prefix (ext.linear.team, or a change of the project binding a ticket of that prefix); elsewhere write the prefixed key (linear:ABC-12) or the URL. --depth head|gist reads each change in reach at that rung instead of in full",
    usage: ['pjman get <ref> [--depth head|gist|full] [--json]'],
    flags: ['depth'],
    args: 1,
  },
  {
    name: 'tree',
    group: 'reading',
    line: 'the product by its features, with derived status and backlog',
    about:
      "the product tree: products, their features at every level (label from the template or the node), each with its authored and derived status and the changes beneath it by status and project (--depth: head, the default, a line a node; gist adds the changes beneath; full the people on it); a product also counts the open changes under its projects that name no feature. Inside a project, with no root, the project's product (--all: every product)",
    usage: ['pjman tree [<product>|<feature>] [--depth head|gist|full] [--all] [--json]'],
    flags: ['all', 'depth'],
    args: 1,
  },
  {
    name: 'activity',
    group: 'reading',
    line: 'the events beneath any node and what they say about health',
    about:
      'the activity of a subtree: every event beneath a key (a product, feature, project or change, through every chain) in a window, with what it says about health: when it last moved, what got done, what is new, what is blocked, what waits on a person. A batch (pjman apply, a bulk set or rm, several steps added) is one entry',
    usage: ['pjman activity <ref> [--days 14] [--since <iso>] [--json]'],
    flags: ['days', 'since'],
    args: 1,
  },
  {
    name: 'find',
    group: 'reading',
    line: 'records by their words, best first: what the brief and a read at depth did not reach',
    about:
      "every record carrying any of the words (in its name, gist, sections, a decision's thread, a source's title), ranked best first, a line each (key, status, one line); --kind, --feature (that node and beneath it) and --status narrow before --limit (10) cuts; --depth gist or full reads each match at that rung instead; the last line is the command to read the first match deeper. Never writes",
    usage: [
      'pjman find <words…> [--kind <type>] [--feature <key>] [--status <status>] [--limit <n>] [--depth head|gist|full] [--json]',
    ],
    flags: ['kind', 'feature', 'status', 'limit', 'depth'],
  },
  {
    name: 'history',
    group: 'reading',
    line: 'what came before on a part of the product: the changes on a node and on each parent, their decisions and sources',
    about:
      "the history of a part of the product, reached for when the work needs it (a change's context carries none of it): the changes naming a node, the decisions on them and the sources they bind and link, for the node and every parent up the map, under a heading per node with the nearest first. A change stands for the nodes it names, and is left out of its own history. It answers as an index: each node counts everything on it, then lists the changes, a line each (key, status, date, effect, name and gist); the depth of one is pjman context <change> or pjman show <decision>. --decisions and --sources ask for those kinds, --changes for the changes, --all for every kind: with the changes, a change's decisions and sources sit beneath its line; without them, each kind is a flat list per node. --match narrows to the records that carry every word given (in a key, a name, a gist or a source's title); a change that carries them is shown with all that was asked for beneath it. --node reads the node alone, without its parents. Only what names a node itself is read, never what names a node beneath it (pjman ls change --feature reads downward). What stands and what is moving is listed, with its status, the changes newest first: a dropped change, with the decisions and sources beneath it, and a superseded or reverted decision are left out and counted on their node, and --dropped lists them too, each said as dropped. Sources that record a run and not the product (Entire's checkpoints and Trails) are left out and not counted. A change naming no node says so. Never writes",
    usage: [
      'pjman history <change|feature> [--node] [--changes] [--decisions] [--sources] [--all] [--match <words>] [--dropped] [--json]',
    ],
    flags: ['node', 'changes', 'decisions', 'sources', 'all', 'match', 'dropped'],
    args: 1,
  },
  {
    name: 'intake',
    group: 'reading',
    line: 'what already exists for a request, before it is filed',
    about:
      "what already exists for a request, before it is filed: open changes that share its words or are named in it (duplicates), done ones like it, the nodes of the map it may alter with their path, the milestones in flight, the order's tail. Inside a project, only its product's (a change named in the request wherever it lives; --all: the whole store). Never writes; the intake skill answers its four questions from this; and the past sessions that did work like it, from the store's own sessions and, in a project that opted in to Entire, from Entire's search over what its sessions said and did",
    usage: ['pjman intake <text> [--all] [--json]', 'pjman intake - [--all] [--json]   (text on stdin)'],
    flags: ['all'],
  },
  {
    name: 'refs',
    group: 'reading',
    line: 'every reference in a text and the change it leads to',
    about:
      "every reference in a text that resolves to something, in order, each with the change it leads to: change:<slug>, a URL, a ticket in any shape the store's source kinds know, an existing slug; the last mention is what a prompt is about. Never writes",
    usage: ['pjman refs <text> [--json]', 'pjman refs - [--json]   (text on stdin)'],
    flags: [],
  },
  {
    name: 'view',
    group: 'reading',
    line: 'one reference as a Markdown document',
    about:
      "one reference as a Markdown document, or the project's board without one; --out writes a file, --watch re-renders whenever the store changes. A session's view is the dashboard's: pjman open --session",
    usage: ['pjman view [<ref>] [--out <file>] [--watch]'],
    flags: ['out', 'watch'],
    args: 1,
  },
  {
    name: 'review',
    group: 'records',
    line: "a change's branch judged against its done-when and decisions; what is found, filed",
    about:
      "the review of a change, pjman's own: with no flag it prints the brief a reviewer judges by (the change's intent and done-when, each decision accepted on it with the options turned down, the branch's commits and changed files with the command that prints its diff, and the findings so far). --finding files one thing found, with its severity (high, medium, low; medium when not said) and, when it points at code, --file and --line; --resolve <n>, --dismiss <n> (with --note saying why it does not hold) and --reopen <n> settle one by its number; --defer <n> with --note and --by person:<handle> defers one, which only a person does, in so many words: it stays on the change as deferred, the reason and who on it. Findings are data on the change, shown in its context. In a project that opted in to Entire each is also filed onto the change's Trail, whose Findings gate holds the merge until it is resolved, and settling one here settles it there; what Entire does not answer is printed as pending and filed by the next review or pjman sync entire. With no Entire the review is local. --run, in a project that opted in to Entire, hands the review to Entire's own (several agents and a judge) with this brief added to their task, then reads what they posted on the Trail onto the change; a change in work that has no Trail gets one started first, which pushes its branch to origin and is said; the review profile is the person's to set up (entire review --configure --set-output trail), and with none nothing runs. Entire is named a profile each time: --profile, else the one it marks default, else the only one; several with no default are not guessed. A profile saved for the person alone (--local) lives in the main checkout's .entire/settings.local.json, which a worktree lacks: it is copied into the worktree the branch is checked out in wherever that worktree lacks the profile the review needs (none at all, the one asked for, or several and no default), said when done, and never over a file of the worktree's own: only over a copy pjman made that is unchanged, once yours has changed (whatever yours now names, and removed with it once yours is gone). It is never copied where git would show it (a branch that does not ignore the file gets it in the repository's exclude list first, or no copy), a copy that brings nothing is taken back, and one that cannot be made is said as pending. A listing pjman cannot read is said as that: a profile named with --profile is still asked of Entire, but for a review that is due, which is not run where the listing does not say that its verdict goes to the Trail (the session's own reviewers take that round). --read only reads the Trail's findings onto the change: those the change does not hold are added, and one settled on Entire is settled here. A finding says whether it holds the merge: one of high severity, or one of --kind intent (the done-when is not met; the other kinds are drift and correctness), holds it while it stands, and its fix is re-reviewed. Every finding, of either sort, is the change's own to handle before it merges (decision review-fixes-in-place/where-findings-go): pjman merge refuses while one is open, until each is fixed and resolved on the change's branch, dismissed with the reason, or deferred by a person. The review is a loop with an end (decision review-loop/stop-rule): one full review by reviewers that did not write the change, one through each lens (--lens intent|drift|correctness prints what that reviewer is handed and records that it went out; a round is closed only once each of its lenses did), closed with --reviewed once the change is in review; the findings that hold the merge are fixed and settled; one re-review of the fix alone (--lens fix), closed with --reviewed; then its rounds are over and it says why. The findings that do not hold the merge are fixed on the same branch as well, with no further review of those fixes, and the review has ended once none is open; nothing is moved to another change by itself. Only when the person asks for a follow-up change, in so many words, does --follow-up (with --note saying why and --by person:<handle>, as a deferral) move every open finding that does not hold the merge to one (<change>-follow-ups, a step each; a later pass files to <change>-follow-ups-<pass> once that one is done or dropped) and off the Trail. A change worked on again after its review ended (its plan reopened or added to and run to its end once more, with commits the last round did not see) is due for review again: a new pass, with its own full review and re-review. How a project's changes are reviewed is a line on its record (decision review-loop/setting): pjman set <project> ext.review.mode=off (no review), request (the default: only when asked) or auto (a change reaching review is reviewed without being asked: the command that finishes its plan says the review is due, pjman rest holds the stop until the review has ended and says what moves it on, and pjman merge refuses a change whose full review, or the re-review of its fix, has not been made)",
    usage: [
      'pjman review <change> [--json]',
      'pjman review <change> --finding "<text>" [--severity high|medium|low] [--kind intent|drift|correctness] [--file <path> [--line <n>]]',
      'pjman review <change> --resolve <n> [--note "…"] | --dismiss <n> --note "…" | --reopen <n>',
      'pjman review <change> --defer <n> --note "…" --by person:<handle>',
      'pjman review <change> --lens intent|drift|correctness|fix',
      'pjman review <change> --reviewed',
      'pjman review <change> --follow-up --note "…" --by person:<handle>',
      'pjman review <change> --run [--profile <name>] | --read',
    ],
    flags: [
      'finding',
      'severity',
      'kind',
      'file',
      'line',
      'resolve',
      'dismiss',
      'defer',
      'by',
      'reopen',
      'note',
      'lens',
      'reviewed',
      'follow-up',
      'run',
      'read',
      'profile',
    ],
    args: 2,
  },
  {
    name: 'merge',
    group: 'records',
    line: "a change's branch landed on the base, and the change set done",
    about:
      "land a change's branch on the base branch and set the change done. In a project that opted in to Entire (ext.entire.enabled=true) the merge is its Trail's: entire trail merge checks the gates (review, findings, checks, up to date) and merges the pull request, then the base is fetched and fast-forwarded; a gate that blocks is printed and nothing is merged, here or locally (pjman never forces a merge past a gate and never approves one). Elsewhere it is a local merge commit on the base naming the change, refused when the checkout is not on the base, has uncommitted changes or the merge conflicts. A branch already merged (by a merge commit, a squash, a rebase or a fast-forward) only sets the change done. It is refused while any finding of the change's review is open, whatever its severity, with or without Entire: each is fixed and resolved on the branch, dismissed with the reason, or deferred by a person first (pjman review); and in a project that reviews every change, while its full review or the re-review of a fix has not been made",
    usage: ['pjman merge <change> [--json]'],
    flags: [],
    args: 1,
  },
  {
    name: 'why',
    group: 'reading',
    line: 'why a line of code exists: its commit, session, change, intent and decisions',
    about:
      "why a line exists, as far down as the record goes: the commit that last wrote it (git); in a project that opted in to Entire (ext.entire.enabled=true), the checkpoint, the session and the prompt behind that commit (entire why); and what only the store holds, the change the line was written for with its intent and the decisions accepted on it. The change is the one the commit's message names (change:<slug>), else the one its checkpoint is linked on, else what its session worked on. Without Entire the answer starts at git and still reaches the change; what Entire does not answer is printed as pending. Never writes",
    usage: ['pjman why <file>:<line> [--json]', 'pjman why <file> --line <n> [--json]'],
    flags: ['line'],
    args: 1,
  },
  {
    name: 'code',
    group: 'records',
    line: 'the files a capability is built from: read, link, unlink, follow a move, learn from a merge, seed',
    about:
      "the code a capability is built from (decision capability-code-paths/code-field): each file is a source of kind code, keyed by its project and its path in that repository (code:<project>/<path>), whose record says which capabilities it implements, who linked it (a person: pinned; an agent that found it; a merge whose diff touched it), how many merged changes to that capability touched it and the last of them. With a node it reads: a capability's own files ranked (most touched first, a person's before the rest), then for a feature or the product the files beneath it rolled up, never stored on them; a file in no checkout of its project on this machine is said gone, to relink once found; --all lists every file. A change's context lists the files of the capabilities it names, and pjman get and pjman context on a feature or product carry them too. link, as the agent does on finding a file by search or as a person does to pin one, adds files (paths relative to here or to the repository's root; a glob where a capability owns a folder); unlink takes them off, and a file that implements nothing else goes; mv follows a file that moved, its links joining any at the new path. The merge keeps the rest (decision capability-code-paths/upkeep): once a change's branch is on the base, by pjman merge or as pjman sync git finds it (a pull request merged on GitHub, a squash, a rebase), its diff is read: a renamed file's links follow it, a deleted file's go, every file it touched joins or counts once more on each capability the change names, and a link no person wrote drops once five merged changes to its capability pass without touching it. learn runs that by hand for one change (--branch when its branch is not found). seed gives a project its first links from its history: each commit naming one change and touching at most 15 files gives those files, where they still exist, to the capabilities that change names; --check prints what it would give. Every write is one commit, pjman undo puts it back",
    usage: [
      'pjman code <capability|feature|product> [--all] [--json]',
      'pjman code link <capability> <path>…',
      'pjman code unlink <capability> <path>…',
      'pjman code mv <old path> <new path>',
      'pjman code learn <change> [--branch <branch>]',
      'pjman code seed [--check]',
    ],
    flags: ['all', 'branch', 'check'],
  },
  {
    name: 'person',
    group: 'records',
    line: 'person intake: find the person a mention names, else create them; add their role, accounts and aliases',
    about:
      "person intake (decision people-in-graph/person-intake): a mention (a name, person:<handle>, or an account such as github-user:<login> or email:<address>) is matched against the store's people, so each human is one record. An account given is exact and wins; then the handle, an alias or the full name. One match is used, and what is given is added to them: --role (their job), --account (an account they hold; one account is one person's), --alias. No match creates the person, named by the mention (--handle to choose the handle). Several matches, or only part of a name (a first name alone), are listed as candidates and nothing is written: name one by its key, or pass --new when the person is someone else. A role new to the store is added to its roles. Every write is one commit, pjman undo puts it back",
    usage: [
      'pjman person <name | person:<handle> | account> [--name <full name>] [--role <role>] [--account <account>]... [--alias <alias>]... [--new] [--handle <handle>] [--json]',
    ],
    flags: ['name', 'role', 'account', 'alias', 'new', 'handle'],
    args: 1,
  },
  {
    name: 'tie',
    group: 'records',
    line: 'tie a person to a node or a source by a typed edge: a stake on the map, a part anywhere else',
    about:
      "a person's typed tie (decisions people-in-graph/typed-ties, where-ties-live): an edge from the person whose type is the relationship, held on the person's record. To a product or feature it is a stake (owner, contributor, reviewer, stakeholder), inherited by every node beneath it until a nearer node names its own; to anything else (a source, a change, a decision) it is a part (author, assignee, reviewer, requested-by, mentioned). A word new to the store is added to its stakes or parts. --said records what was said in conversation (decision people-in-graph/ownership-from): a tie set without it is set outright and replaces what was said of the same type and target; on a target, a type set outright by anyone shadows what was said of that type there, and a later --said changes nothing. --remove takes the tie back, said or set. Every write is one commit, pjman undo puts it back",
    usage: ['pjman tie <person> <type> <node | source | record> [--said] [--remove] [--json]'],
    flags: ['said', 'remove'],
    args: 3,
  },
  {
    name: 'people',
    group: 'reading',
    line: "who is on something (its stakes, parts and the POCs to reference), or a person read whole; the store's people with none",
    about:
      "with a person (or an account they hold): their dossier (decision person-dossier/derived-or-written), read live from the keys and titles the store holds, nothing ingested: their role, accounts, stakes on the map, parts, the sources that name their accounts with each one's title and state, the open changes they are on and how (a stake on a feature it names, a tie to it, a ticket it binds naming them; a stake on the product root alone is not counted), the decisions they took part in (decided while their acceptance stands, reopened once it no longer does, rejected, commented; the newest ten, --all for every one), and when they were last in the store (their newest write or word on a decision) with the session that wrote it. Each line is a key to open when depth is needed. With a map node: the people with a stake on it, held there or inherited from above (the nearest node naming a stake wins it). With a change: its POCs, the people with a stake on the nodes it names and those tied to the change itself, the ones to reference on its pull request and in messages. With a source: the people tied to it and those its accounts name (a ticket's assignee and author, as synced), an account no person claims shown as itself. With nothing: the store's people, each with their role and how many ties they hold. Writes nothing",
    usage: ['pjman people [<person | node | change | source>] [--all] [--json]'],
    flags: ['all'],
    args: 1,
  },
  {
    name: 'rest',
    group: 'reading',
    line: 'whether a stop on a change is one the record allows (exit 1 when not)',
    about:
      "where a change may rest: whether a stop on it is one the record allows, and why. It rests when a decision on it is proposed, a blocker is recorded (blocked-on, a dependency not done), a person set it blocked, review, done or dropped, or its plan has run to its end; with steps still open and none of those it does not rest, and the open steps are listed (exit 1). In a project that reviews every change (ext.review.mode=auto) a change in review does not rest until its review has ended: what moves the review on is printed. The adapter's stop hook reads this; never writes",
    usage: ['pjman rest <change> [--json]'],
    flags: [],
    args: 1,
  },
  {
    name: 'events',
    group: 'reading',
    line: "the store's event stream, one event per write",
    about:
      "the store's event stream: one event per write (seq, at, op, key, type, path, fields, writer, session, commit); --receipt says what the store received, one line per record, for a person; `rebuild` rewrites the stream from the store's git history",
    usage: [
      'pjman events [--since <seq>] [--session <key>] [--json]',
      'pjman events --receipt [--since <seq>] [--session <key>] [--json]',
      'pjman events rebuild',
    ],
    flags: ['since', 'receipt'],
    args: 1,
  },
  {
    name: 'follow',
    group: 'reading',
    line: 'print events as they are appended',
    about:
      'print events as they are appended, after --since (default: only new ones), until interrupted; what a view subscribes to',
    usage: ['pjman follow [--since <seq>] [--json]'],
    flags: ['since'],
    args: 0,
  },

  // ---- sessions -------------------------------------------------------------------------------------------------------
  {
    name: 'session',
    group: 'session',
    line: "a session's record: start it, log to it, bind it to a change, observe an edge",
    about:
      'a session is a run of an agent, its record append-only: start creates it (unless it exists) with the start line, binds the change its branch names and returns the brief (--no-brief: none, the watermark left where it is, for an adapter whose session pulls its brief); log, bind, unbind, observe, unobserve, focus and project append to it. unbind backs out a binding made in error (the change, the edges observed on it), logging that it did. unobserve takes back one edge observed in error and leaves the binding and every other edge: it is how a wrong branch line on a change is corrected, since the branch: line reads the branch edges sessions observed on the change (one named for it first, else the newest that names no change). Each session that holds the edge takes its own back, and the command names the ones left. pjman undo reverts it until something else writes to the session; after that observe --at puts the edge back with the time it was first seen, and the command prints both',
    usage: [
      'pjman session start <id> --agent <agent> [--parent session:<id>] [--log <line>] [--branch <name>] [--full] [--no-brief] [--no-host] [--json]',
      'pjman session log <id> <text>',
      'pjman session bind <id> <change> [--reason prompt|created|branch] [--via <source>]   (--via: the source that led to the change; the log line names how the change relates to it)',
      'pjman session unbind <id> <change>',
      'pjman session observe <id> <edge> <from> <to> [--at <time>] [--branch <name>]   (--at: when it was observed, for an edge put back; --branch: the branch the session stood on: an edge from a change lands on the change a written link or the branch name gives the branch to, on <from> otherwise)',
      'pjman session unobserve <id> <edge> <from> <to>   (a wrong branch line: unobserve <id> links change:<slug> branch:<name>)',
      'pjman session focus <id> <change>   (what the session is looking at; pjman context <change> sets it for the session in PJMAN_SESSION)',
      'pjman session project <id> <project>   (a session that started outside any project, resolved to the one whose repository it works in)',
      'pjman session name <id> ["<one to four words>"] [--kind <session kind>] [--json]   (a session with no change: what is not given is inferred from its own record; a kind the store lacks is created)',
    ],
    flags: {
      start: ['agent', 'parent', 'log', 'branch', 'full', 'no-brief', 'no-host'],
      log: [],
      bind: ['reason', 'via'],
      unbind: [],
      observe: ['at', 'branch'],
      unobserve: [],
      focus: [],
      project: [],
      name: ['kind'],
    },
    args: {
      start: 1,
      bind: 2,
      unbind: 2,
      observe: 4,
      unobserve: 4,
      focus: 2,
      project: 2,
      name: 2,
    },
  },
  {
    name: 'brief',
    group: 'session',
    line: "what a session pulls first: the rules on a run's first pull, then its own part every pull",
    about:
      "the pull (change:brief-on-disk): the session comes from PJMAN_SESSION in the shell, or --session <id> where the harness cannot set it. A run's first pull (start, or after the conversation was compacted, resumed or cleared, when the hook resets it) hands the rules and the session part; later pulls the session part only, and the rules again when the tool's version changed since (said in a line) or --rules asks. The session part: the session line, the bound change's head (name, gist, status, next step, what waits; bounded), what changed on it since the last pull (bounded, the rest named), and the commands to pull more. The whole is held under 9,000 characters, so a refusal can carry it on any harness. A pull that says nothing new writes nothing. With no session, the rules alone. --check reads, writing nothing, whether the session has something to pull: the change it is bound to, whether that moved since its last pull, how many lines of news wait, and whether the rules changed (what an adapter's turn notice says). Tickets and the product tree are pjman help tickets and pjman help product-tree. --hydrate --session <id> is what the hook injects each prompt until it stops pushing: the bound change's context in full when the binding moved (or --full), else what changed on it, one line per record, recording how far it reached",
    usage: [
      'pjman brief [--session <id>] [--rules] [--json]',
      'pjman brief --check [--session <id>] --json',
      'pjman brief --hydrate --session <id> [--full] [--json]',
    ],
    flags: ['full', 'hydrate', 'rules', 'check'],
    args: 0,
  },
  {
    name: 'host',
    group: 'session',
    line: "the host a session runs in, asked for something: a label, text typed in, its block to the front, its program's status",
    about:
      "where a session runs (a terminal multiplexer: cmux), through the adapter for it; the session's record says which host from the environment its start ran in. label writes the change and where the work stands onto the session's block (`Host adapter · 4/7`, `Host adapter · waits: Adapter versioning`; --clear takes it off); send types text into it; open brings it to the front; status asks what the program reports; launch opens a session for a change on the host this machine runs, in the project's directory with the harness in the change's worktree. With no verb: the host this machine runs, its version, and whether the adapter validated that version",
    usage: [
      'pjman host [--json]',
      'pjman host label [<session-id>] [--clear]',
      'pjman host send [<session-id>] <text>',
      'pjman host open [<session-id>]',
      'pjman host status [<session-id>] [--json]',
      'pjman host launch <change> [--json]',
    ],
    flags: ['clear'],
  },
  {
    name: 'wakes',
    group: 'session',
    line: 'the events that wake a session',
    about:
      "the events that wake a session: a decision on its bound change set decided, a note on that change or on the session, by anyone but the session; --follow keeps printing them as they land, from the stream's tail (or --since), until the session's process ends",
    usage: ['pjman wakes --session <id> [--since <seq>] [--follow] [--json]'],
    flags: ['since', 'follow'],
    args: 0,
  },

  // ---- batches and history ------------------------------------------------------------------------------------------
  {
    name: 'apply',
    group: 'batch',
    line: 'many writes of any kind as one commit',
    about:
      "many writes as one commit: the commands one per line (new, set, decision, step, mv, rm, order, session, note; as typed after pjman), run in order with every commit held, then one commit and the events with it, closed by one 'applied' event on the record --for names (a decision that proposed a map, a change). A line that fails refuses the whole batch and nothing is written",
    usage: ['pjman apply [<file>|-] [--for <ref>]'],
    flags: ['for'],
    args: 1,
  },
  {
    name: 'undo',
    group: 'batch',
    line: 'revert the last batch, or the commit named',
    about:
      'revert the last batch (or the commit named) as one commit, every record put back; refused while a later write touched a record of that batch',
    usage: ['pjman undo [<commit>]'],
    flags: [],
    args: 1,
  },

  // ---- the dashboard ------------------------------------------------------------------------------------------------
  {
    name: 'start',
    group: 'dashboard',
    line: 'start the dashboard and print its URL',
    about:
      'the dashboard: install and build the app if the checkout has none, start the server detached if none is running, print its URL',
    usage: ['pjman start [--port <n>] [--open]'],
    flags: ['port', 'open'],
    args: 0,
  },
  {
    name: 'open',
    group: 'dashboard',
    line: "open the dashboard, at a session's page when one is named",
    about:
      "the dashboard brought back: started if none is running, opened at a session's page when one is named (--session, else PJMAN_SESSION), its front page otherwise; docked beside the terminal where the terminal can (cmux), in the default browser elsewhere. --follow opens the follow window instead: a window of its own that shows the session the person last prompted (an app window on a Chromium browser, a new window in Safari and Firefox; follow_browser in ~/.pjman/config.yaml names another browser)",
    usage: ['pjman open [--session <id>]', 'pjman open --follow'],
    flags: ['follow'],
    args: 0,
  },
  {
    name: 'stop',
    group: 'dashboard',
    line: 'stop the dashboard',
    about: 'stop the dashboard server',
    usage: ['pjman stop'],
    flags: [],
    args: 0,
  },
  {
    name: 'serve',
    group: 'dashboard',
    line: 'the store over HTTP: the API under /api/v1 and the app',
    about:
      "the store over HTTP: the library's results as JSON under /api/v1 (records by key, the getter as /resolve, a session's view, a project's board, the event stream as server-sent events) and the bundled app; writes its address to ~/.pjman/serve.json while it runs. PORT from the environment when --port is absent; with neither, a registered server comes back on the port it last had (~/.pjman/port) when that is free, so docks already open keep working, and takes a new one when it is taken; a checkout registers only with --register",
    usage: ['pjman serve [--port <n>] [--host <addr>] [--static <dir>] [--register|--no-register]'],
    flags: ['port', 'host', 'static', 'register', 'no-register'],
    args: 0,
  },

  // ---- setup --------------------------------------------------------------------------------------------------------
  {
    name: 'init',
    group: 'setup',
    line: 'the whole onboarding, in one command; again, the health check',
    about:
      'the whole onboarding: join the global store (~/.pjman/store, its own git repository), register this repository as a project under a product (one made with its name, or --product names an existing one), set the actor (a person keyed by their handle, from the committer name else the machine account name, holding their git email as an account), ask what runs beside the store the first time (the store alone, the dashboard too, or the dock too: --surfaces answers without asking; pjman configure changes it later), ask whether the first session should propose a product map (--map or --no-map answers without asking), install the harness adapter found on the machine, start the dashboard when the answer reaches it, report. Run again, it is the health check',
    usage: [
      'pjman init [--name <project-name>] [--product <product>] [--surfaces store|dashboard|dock] [--map|--no-map] [--no-adapter] [--no-start] [--port <n>]',
    ],
    flags: ['name', 'product', 'surfaces', 'map', 'no-map', 'no-adapter', 'no-start', 'port'],
    args: 0,
  },
  {
    name: 'configure',
    group: 'setup',
    line: 'what runs beside the store: the store alone, the dashboard, the dock',
    about:
      'set what runs beside the store, one answer on a ladder: store (the record and the agent’s guidance, nothing running beside it; a new install’s default), dashboard (also the dashboard, started by init and named in the brief), dock (also the dashboard beside each session: the cmux pane, the desktop app’s follow window). --surfaces answers; with none it asks on a terminal, else prints the answer. Raised to the dashboard or the dock, the dashboard starts (--no-start leaves it); lowered to the store, a running dashboard keeps running until pjman stop. A config an earlier pjman wrote reads dock, what it ran',
    usage: ['pjman configure [--surfaces store|dashboard|dock] [--no-start] [--port <n>] [--json]'],
    flags: ['surfaces', 'no-start', 'port'],
    args: 0,
  },
  {
    name: 'where',
    group: 'setup',
    line: 'the store this directory resolves to, its project and product',
    about:
      'print the store this directory resolves to and its mode; --json adds the project, its product, its tracker, whether it opted in to Entire, and the actor',
    usage: ['pjman where [--json]'],
    flags: [],
    args: 0,
  },
  {
    name: 'whoami',
    group: 'setup',
    line: 'who you are: the configured person and their record',
    about:
      'who you are: the actor the user config names (actor: in ~/.pjman/config.yaml) and their record in the store. What is off is said with the command that resolves it. Writes nothing',
    usage: ['pjman whoami [--json]'],
    flags: [],
    args: 0,
  },
  {
    name: 'doctor',
    group: 'setup',
    line: 'what is wrong with this install, and the command that fixes each thing (writes nothing)',
    about:
      "check this install without changing it: every pjman on the PATH and whether one shadows another, where the Claude Code plugin's marketplace reads from (this install, another, a folder that is gone, a versioned Homebrew folder) and the installed plugin's version against the tool's, Claude Code processes started before the plugin was last refreshed, the adapter's folder and the hook log's errors of the last day, the dashboard's process and whether it answers, the store's validation and pending migrations, the registered project folders, and, for a project that opted in to Entire (ext.entire.enabled=true), the entire binary, the repository's enablement, the login and that Entire's hooks run beside pjman's. One line per thing that is off, with the command that fixes it (--all shows what is fine too); exit 1 when anything is off. pjman init makes the fixes; doctor only reports, and what is Entire's to set up (entire enable, entire login) it names for the person and never runs",
    usage: ['pjman doctor [--all] [--json]'],
    flags: ['all'],
    args: 0,
  },

  // ---- maintenance --------------------------------------------------------------------------------------------------
  {
    name: 'validate',
    group: 'maintenance',
    line: 'check every record and every reference (exit 1 on errors)',
    about: 'check every record and every reference; errors are reported, never dropped (exit 1 on errors)',
    usage: ['pjman validate [--json]'],
    flags: [],
    args: 0,
  },
  {
    name: 'fmt',
    group: 'maintenance',
    line: 'rewrite records in canonical form',
    about:
      'rewrite records in canonical form: field order, the YAML rule, repaired quoting (--check reports only, exit 1 when any differ)',
    usage: ['pjman fmt [--check]'],
    flags: ['check'],
    args: 0,
  },
  {
    name: 'lift',
    group: 'maintenance',
    line: 'move every change up to what its plan says, as one batch',
    about:
      'move every open, planning or active change up to what its plan says, as one batch (pjman undo reverts it): planning once it has a step, active once a step has started, review once every step is done. The same rule runs after every write; this is the backfill for a store written before it (--check lists the lifts only)',
    usage: ['pjman lift [--check]'],
    flags: ['check'],
    args: 0,
  },
  {
    name: 'migrate',
    group: 'maintenance',
    line: 'the one move the store still waits for',
    about:
      'the one move the store still waits for, one commit, one event, pjman undo <commit> reverts it: the layout (every product a folder holding its features and changes, keys under the product), the foundation (every change and decision mapped into its shape, nothing dropped, each marked migrated until it is next written), then the stamp (pjman.yaml names the format the store is in, so a store from a newer pjman is refused by an older one)',
    usage: ['pjman migrate'],
    flags: [],
    args: 0,
  },
  {
    name: 'index',
    group: 'maintenance',
    line: 'read every file again and rebuild index.db (exit 1 on conflicts)',
    about:
      'read every file again (the index this machine keeps of the store is thrown away and rebuilt) and rebuild index.db: ids, reverse edges, conflicts (exit 1 on conflicts)',
    usage: ['pjman index [--json]'],
    flags: [],
    args: 0,
  },
  {
    name: 'query',
    group: 'maintenance',
    line: 'a read-only SQL query against the index, rebuilt first so it answers from the record as it stands',
    about: 'rebuild the index, then run a read-only SQL query against it; the answer is JSON',
    usage: ['pjman query "<sql>"'],
    flags: [],
    args: 1,
  },
];

export const GROUP_TITLES: Record<Exclude<Group, 'records'>, string> = {
  reading: 'Reading across the store',
  session: 'Sessions',
  batch: 'Batches and history',
  dashboard: 'The dashboard',
  setup: 'Setup',
  maintenance: 'Maintenance',
};

/** An entity and its operations, each the command that does it. An operation that is absent by design says why. */
export interface Entity {
  name: string;
  what: string;
  ops: [op: string, how: string][];
}

export const ENTITIES: Entity[] = [
  {
    name: 'product',
    what: 'the root: the thing with a name and users',
    ops: [
      ['create', 'pjman new product <slug> --title <sentence> [--name …]'],
      ['read', 'pjman show <product> · pjman tree <product> · pjman context <product> · pjman activity <product>'],
      ['list', 'pjman ls product'],
      ['update', 'pjman set <product>... <field>=… | <list>+=<item> | <list>-=<item>'],
      ['order', "pjman order [<product>]   (print the roadmap's order)"],
      ['rename', 'pjman mv product:<old> product:<new>   (every key beneath it follows)'],
      ['delete', 'pjman rm <product>'],
    ],
  },
  {
    name: 'feature',
    what: 'what the product does for a person; a capability is a feature beneath one, nesting',
    ops: [
      [
        'create',
        'pjman new feature <slug> --title <sentence> [--name <one to three words>] --product <product> | --parent <feature>',
      ],
      ['read', 'pjman show <feature> · pjman tree <feature> · pjman context <feature> · pjman activity <feature>'],
      [
        'history',
        'pjman history <feature> [--node] [--decisions] [--sources] [--all] [--match <words>] [--dropped]   (what came before on it and on each parent, as an index)',
      ],
      ['list', 'pjman ls feature [--product <p>] [--parent <feature>] [--status …]'],
      ['update', 'pjman set <feature>... <field>=… | <list>+=<item> | <list>-=<item>'],
      ['rename', 'pjman mv feature:<old> feature:<new>   (the old slug stays an alias)'],
      ['delete', 'pjman rm <feature>... [--detach]'],
    ],
  },
  {
    name: 'project',
    what: 'where the code lives: one or more repositories, attached to a product',
    ops: [
      [
        'create',
        'pjman new project <slug> --title <t> --product <product>   (pjman init registers a repository as one)',
      ],
      ['read', 'pjman context project:<slug> · pjman show project:<slug>'],
      ['list', 'pjman ls project [--product <p>]'],
      ['update', 'pjman set project:<slug> <field>=… | <list>+=<item> | <list>-=<item>'],
      ['rename', 'pjman mv project:<old> project:<new>'],
      ['delete', 'pjman rm project:<slug>   (refused while changes are in it)'],
    ],
  },
  {
    name: 'aspect',
    what: 'what applies across the product (how text reads, a shared component), with a base; a place is where it applies, with its fork',
    ops: [
      [
        'create',
        'pjman new aspect <slug> --title <t> [--body -] · pjman new place <aspect>/<place> --feature <feature> [--body -]',
      ],
      ['read', 'pjman show aspect:<slug> (the base and every place) · pjman show aspect:<aspect>/<place> (read there)'],
      ['list', 'pjman ls aspect · pjman ls place'],
      ['update', 'pjman set aspect:<slug> body=- < base.md · pjman set aspect:<aspect>/<place> body=- < fork.md'],
      ['rename', 'pjman mv aspect:<old> aspect:<new> · pjman mv aspect:<a>/<old> aspect:<a>/<new>'],
      ['delete', 'pjman rm aspect:<slug> · pjman rm aspect:<aspect>/<place>'],
    ],
  },
  {
    name: 'change',
    what: 'a unit of work: name, gist, sections, a plan of steps; a milestone is a change of kind milestone, whose plan is its children',
    ops: [
      ['create', 'pjman new change <slug> --name … --gist … --origin … --intent … --done-when … [--step <text>]...'],
      [
        'read',
        'pjman context <change> (to work it) · pjman show <change> (as stored) · pjman get <ref> (with its neighbourhood) · pjman view <change>',
      ],
      [
        'history',
        'pjman history <change> [--node] [--decisions] [--sources] [--all] [--match <words>] [--dropped]   (what came before on the nodes it names and on each parent, as an index)',
      ],
      [
        'list',
        'pjman ls change [--status …] [--kind bug|milestone] [--parent <milestone>] [--feature <node>] [--project <p>] · pjman context (the board)',
      ],
      [
        'update',
        'pjman set <change>... <field>=… | <list>+=<item> | <list>-=<item>   (sections by name: origin, intent, done-when, scope, …)',
      ],
      [
        'promote',
        'pjman set <change> kind=milestone   (each open step is filed as a child change, the finished ones stay as its earlier steps; pjman undo reverts it)',
      ],
      ['plan', 'pjman step <change> add|start|done|drop|reopen|note|edit|move …   (see step)'],
      ['order', 'pjman order <change> --before <change> | --after <change> | --first | --last | --later'],
      ['note', 'pjman note <change> <text>   (to whoever works it)'],
      ['rename', 'pjman mv change:<old> change:<new>   (the old slug stays an alias)'],
      ['delete', 'pjman rm <change>... [--detach]   (takes its decisions with it)'],
      ['bulk', 'pjman sync linear|github --from -   (tickets to changes) · pjman apply'],
    ],
  },
  {
    name: 'step',
    what: "one step of a change's plan: a text, a state (open, active, done, dropped), a note",
    ops: [
      [
        'create',
        'pjman step <change> add <text>... [--before <n>|--after <n>|--first|--last]   (several quoted texts, or --from -: one commit)',
      ],
      ['read', 'pjman context <change>   (the plan, with the next step)'],
      [
        'update',
        'pjman step <change> start|done|drop|reopen <n>... [--note …] · note <n> <text> · edit <n> <text> · move <n> --before <m>',
      ],
      ['delete', 'pjman step <change> drop <n>   (kept as dropped: the plan keeps its history)'],
    ],
  },
  {
    name: 'decision',
    what: 'what was chosen and why: an append-only thread a person decides',
    ops: [
      ['create', 'pjman decision <change>/<slug> --name … --gist … --question … --option <id>=… --recommend <id>=…'],
      ['read', 'pjman show <decision> · pjman context <change>   (its decisions in full)'],
      [
        'list',
        'pjman ls decision [--status proposed|decided|superseded|reverted] [--parent <change>]   (--status proposed: what waits on a person)',
      ],
      [
        'update',
        'pjman decision <key> --option|--comment|--reject|--recommend … · --accept <id> --by person:<handle> · --reopen · --depends-on <decision> · --mark-key|--unmark-key "why" · pjman set <decision> name|gist|links|supersedes|depends_on',
      ],
      ['rename', 'pjman mv decision:<change>/<old> decision:<change>/<new>'],
      ['delete', 'pjman rm <decision>'],
      ['bulk', 'pjman decision <key> --from -   (entries as JSON)'],
    ],
  },
  {
    name: 'source',
    what: 'something outside the store, by key: a ticket, a PR, a branch, a doc, a file, a URL',
    ops: [
      [
        'create',
        'pjman new source <kind>:<key> [--title …] [--url …] · pjman sync linear|github · --links <key> on any record (no record needed)',
      ],
      ['read', 'pjman get <ref> · pjman show <kind>:<key>'],
      ['list', 'pjman ls source'],
      ['update', 'pjman set <kind>:<key> title=… url=… links+=…'],
      ['rename', "— (its key is the outside thing's)"],
      ['delete', 'pjman rm <kind>:<key> [--detach]'],
    ],
  },
  {
    name: 'actor',
    what: 'a person or an agent, with their accounts',
    ops: [
      [
        'create',
        'pjman new actor person:<handle> | agent:<handle> [--links github-user:<login>]...   (pjman init makes yours)',
      ],
      ['find or create', 'pjman person "<name>" [--role …] [--account …]   (person intake: one human, one record)'],
      ['read', 'pjman people person:<handle> · pjman whoami · pjman show person:<handle>'],
      ['list', 'pjman people · pjman ls actor'],
      [
        'update',
        'pjman person <person> --role … --account … · pjman set person:<handle> name=… role=… links+=email:<address>',
      ],
      ['tie', 'pjman tie <person> <stake|part> <node|source> [--said] [--remove]   (a typed edge held on the person)'],
      ['rename', 'pjman mv person:<old> person:<new>   (the old handle stays an alias)'],
      ['delete', 'pjman rm person:<handle>   (refused while it wrote anything)'],
    ],
  },
  {
    name: 'session',
    what: 'a run of an agent: append-only',
    ops: [
      ['create', 'pjman session start <id> --agent <agent>   (the adapter does it)'],
      ['read', 'pjman show session:<id> · pjman brief --session <id> · pjman open --session <id>'],
      ['list', 'pjman ls session'],
      [
        'update',
        'pjman session log|bind|unbind|observe|unobserve|focus|project <id> … · pjman session name <id> ["…"] [--kind <kind>]   (a session with no change: its name and kind, inferred from its record when not given) · pjman note session:<id> <text>',
      ],
      ['rename', "— (its id is the harness's)"],
      ['delete', 'pjman rm session:<id>   (refused while anything was written in it)'],
    ],
  },
  {
    name: 'session-kind',
    what: 'what a session with no change is doing: review, backlog, chat, other, or one a person made',
    ops: [
      [
        'create',
        'pjman new session-kind <slug> [--name …] [--gist …]   (the four come with the store; pjman session name --kind <new> creates one)',
      ],
      ['read', 'pjman show session-kind:<slug> · pjman get session-kind:<slug>   (the sessions given it)'],
      ['list', 'pjman ls session-kind · pjman ls session --kind <slug>'],
      ['update', 'pjman set session-kind:<slug> name=… gist=… links+=…'],
      [
        'rename',
        'pjman mv session-kind:<old> session-kind:<new>   (every session carrying it follows; the old slug stays an alias)',
      ],
      ['delete', 'pjman rm session-kind:<slug>   (refused while a session carries it)'],
    ],
  },
  {
    name: 'release',
    what: 'a version the product shipped',
    ops: [
      ['create', 'pjman new release <version> --at <timestamp> [--ships <change>]...   (npm run release writes it)'],
      ['read', 'pjman show release:<version>'],
      ['list', 'pjman ls release [--product <p>]'],
      ['update', 'pjman set release:<version> url=… links+=…   (the version, tag and what it ships are facts)'],
      ['rename', '— (a version is a fact)'],
      ['delete', 'pjman rm release:<version>'],
    ],
  },
];

/** The command a name names, or undefined. */
export function commandOf(name: string): Command | undefined {
  return COMMANDS.find((c) => c.name === name);
}

/** The flags a command takes, given its positionals (the subcommand picks them where they differ); null for a
 *  subcommand it does not have, which the command itself refuses. */
export function flagsFor(cmd: Command, sub: string | undefined): string[] | null {
  if (Array.isArray(cmd.flags)) return cmd.flags;
  if (sub === undefined) return [...new Set(Object.values(cmd.flags).flat())];
  return cmd.flags[sub] ?? null;
}

/** The most positionals a command takes after its name (and its subcommand), or undefined for no limit. */
export function argsFor(cmd: Command, sub: string | undefined): number | undefined {
  if (cmd.args === undefined || typeof cmd.args === 'number') return cmd.args;
  return sub === undefined ? undefined : cmd.args[sub];
}

const wrapOps = (e: Entity, indent: string): string[] => e.ops.map(([op, how]) => `${indent}${op.padEnd(8)}${how}`);

/** One entity's section: what it is, then a row per operation. */
export function entityHelp(e: Entity): string {
  return [`${e.name} — ${e.what}`, ...wrapOps(e, '  ')].join('\n');
}

/** The commands an entity's rows use, for the pointer to each in full. */
const commandsOf = (e: Entity): string[] =>
  [...new Set(e.ops.flatMap(([, how]) => [...how.matchAll(/pjman ([a-z]+)/g)].map((m) => m[1])))].filter((c) =>
    commandOf(c),
  );

/** `pjman --help`: the entities with their operations, then every other command one line each. */
export function overview(): string {
  const width = Math.max(...COMMANDS.map((c) => c.name.length)) + 2;
  const lines = [
    'pjman — a CLI for coding agents: the history of each part of your product, for every session',
    '',
    'usage: pjman <command> [<args>] [<flags>]   ·   pjman help <entity|command> for one in full',
    '',
    'Records, by entity (the verbs new, show, ls, set, rm and mv work on every one)',
    '',
    ...ENTITIES.flatMap((e) => [entityHelp(e), '']),
  ];
  for (const [group, title] of Object.entries(GROUP_TITLES)) {
    lines.push(title);
    for (const c of COMMANDS.filter((x) => x.group === group)) lines.push(`  ${c.name.padEnd(width)}${c.line}`);
    lines.push('');
  }
  lines.push(GLOBAL_HELP);
  return lines.join('\n');
}

export const GLOBAL_HELP = `global flags: --store <path>  --writer <actor>  --session <session>  --created <date>  --json  --help  --version
environment:  PJMAN_STORE  PJMAN_WRITER  PJMAN_SESSION  PJMAN_HOME
exit codes:   0 ok · 1 refused or not found · 2 usage; with --json an error is {"error":{"code","message","tried"?}} on stdout`;

/** One command in full: its usage lines and what it does. */
export function commandHelp(c: Command): string {
  return `usage:\n${c.usage.map((u) => `  ${u}`).join('\n')}\n      ${c.about}`;
}

/** `pjman help <name>`: an entity's section, a command in full, or both when the name is both. */
export function helpFor(name: string): string | null {
  if (Object.hasOwn(GUIDES, name)) return GUIDES[name];
  const e = ENTITIES.find((x) => x.name === name || `${x.name}s` === name);
  const c = commandOf(name);
  if (!e && !c) return null;
  const more = e
    ? `every flag of each, in full: ${commandsOf(e)
        .filter((x) => x !== c?.name)
        .map((x) => `pjman help ${x}`)
        .join(' · ')}`
    : null;
  return (
    [e ? entityHelp(e) : null, c ? commandHelp(c) : null, more].filter(Boolean).join('\n\n') + `\n\n${GLOBAL_HELP}`
  );
}

/** The command section of docs/reference.md, generated: the entities as tables, then the other commands. */
export function referenceMarkdown(): string {
  const cell = (s: string) => s.replace(/\|/g, '\\|');
  const out: string[] = [
    "Every record is one of these entities. The verbs `new`, `show`, `ls`, `set`, `rm` and `mv` work on all of them; an entity with operations of its own (a change's plan, a decision's thread, a session's log) has its own command. A dash says an operation is absent by design, and why.",
    '',
  ];
  for (const e of ENTITIES) {
    out.push(
      `### ${e.name}`,
      '',
      `${e.what[0].toUpperCase()}${e.what.slice(1)}.`,
      '',
      '| operation | command |',
      '|---|---|',
    );
    for (const [op, how] of e.ops) out.push(`| ${op} | \`${cell(how)}\` |`);
    out.push('');
  }
  for (const [group, title] of Object.entries(GROUP_TITLES)) {
    out.push(`### ${title}`, '');
    for (const c of COMMANDS.filter((x) => x.group === group)) out.push(`- \`pjman ${c.name}\`: ${c.line}`);
    out.push('');
  }
  out.push('### Every command in full', '', '```');
  for (const c of COMMANDS) out.push(...c.usage, `    ${c.about}`, '');
  out.push('```', '', '```', GLOBAL_HELP, '```');
  return out.join('\n');
}
