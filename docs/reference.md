# pjman reference

The tool in full: the store, `pjman init`, every command, the product tree, trackers, the dashboard and the API, the rules it enforces, the adapter, development and releases. The short version is the [README](../README.md); the record contract is [SCHEMA.md](../SCHEMA.md).

## The store

One global store per person: `~/.pjman/store`, its own git repository. `pjman init` in a repository creates the store the first time, registers the repository as a project (`project:<folder-name>`, or `--name`), and maps the repository's path to that project in `~/.pjman/config.yaml`. The tool commits every write it makes there. A change belongs to the project of the directory it was created from; `pjman context` is that project's board, `--all` every project's.

Resolution from any directory: `--store <path>` / `PJMAN_STORE`; else a store root walking up; else the user map, which also names the current project; else, outside any git repository, the global store with no project.

A project may name its `tracker` (`pjman set project:<slug> tracker=linear`): the source kind of its tickets. A ticket id or ticket URL then resolves through the getter to the change that binds it, and the adapter binds a session to that change, creating it when none binds the ticket.

```
pjman.yaml                                             name, layers, vocabulary, source_kinds, version (the format the store is in)
products/<p>/product.md                                product:<p>                 the root and the namespace
products/<p>/features/<slug>/feature.md                feature:<p>/<slug>          nests by its parent field, never by folder
products/<p>/changes/<slug>/change.md                  change:<p>/<slug>           carries its project (a project of <p>)
products/<p>/changes/<c>/decisions/<date>-<slug>.md    decision:<p>/<c>/<slug>
products/<p>/decisions/<date>-<slug>.md                decision:<p>/<slug>         (product level)
products/<p>/aspects/<slug>/aspect.md                  aspect:<p>/<slug>           what applies across the product; the body is the base
products/<p>/aspects/<a>/places/<place>.md             aspect:<p>/<a>/<place>      where it applies (a feature); the body is the fork
products/<p>/releases/<version>.md                     release:<p>/<version>       a version the product shipped, and the changes it ships
decisions/<date>-<slug>.md                             decision:/<slug>            (store level)
projects/<slug>.md                                     project:<slug>              a repository, naming its product
sources/<kind>/<key-slug>.md                 <kind>:<key>                (optional; a source may exist as a key only)
sessions/<date>-<id>.md                      session:<id>
actors/<handle>.md                                     person:<handle> · agent:<handle>  (a person's accounts are links: github-user:<login>, email:<address>)
index.db                                     derived, git-ignored, rebuilt by `pjman index` and before each `pjman query`
```

Keys are a namespace and a slug: the product for features, changes and decisions, the store for the rest. Position in
the tree is a field, never part of a key. Inside a project the slug alone names a record (`change:schema`,
`feature:store`, `decision:schema/keys`): the tool resolves the short form in the project's product, store-wide when
one product has the slug, and refuses it as ambiguous otherwise. The store writes full keys; text output read inside a
project drops the product segment, JSON keeps it.

The store names the format it is in (`version:` in `pjman.yaml`, the pjman version that introduced its latest move), stamped by `pjman init` and by `pjman migrate` and never by an ordinary write; a store with no stamp reads as 0.1.0. `pjman migrate` makes the one move the store still waits for, in order: the layout (from the flat layout before keys were paths under the product), the foundation (changes and decisions into their shape), the kinds (every change another change names as parent a milestone by its kind, its own steps kept as a note), then the stamp. A pjman older than the store refuses to write it and names the version to install; one newer says to migrate. Each move names the version that introduced it, and the release that ships a new move is at least a minor. When an installed pjman asks for a migration, run `pjman migrate` until it reports nothing to migrate: each run makes one move and says what still waits, the stamp last.

## `pjman init` in full

`pjman init` creates the global store if missing, registers the repository as a project, sets you as the actor (a handle of your own, from your committer name, else this machine's account name, so there is always one; your git email is linked on your person record), installs the Claude Code plugin from the installed package when `claude` is on PATH (hooks, skills, brief, Linear's MCP server), and prints what exists and what is left, which is at most signing in to the tracker from inside a session with `/mcp`. The first time on a machine it asks what runs beside the store, one answer on a ladder: `store` (the record and the agent's guidance, nothing running beside it; the default), `dashboard` (also the dashboard: init runs `pjman start`, detached, and the brief names it) or `dock` (also the dashboard beside each session: the cmux pane, the desktop app's follow window). `--surfaces` answers without asking, and `pjman configure` changes the answer later; a config an earlier pjman wrote, with no answer, reads `dock`, what it ran. It also asks whether a product map should be proposed from the repository (yes by default; `--map` or `--no-map` answers without asking), and records that answer on the project. It also inventories the repository, docs (a README that says more than a title, a docs folder, a spec), code (a manifest, a directory of source), both or nothing yet, records that as the project's `holds`, and says how the map will come: while the answer is yes and the product has no feature, `pjman context` opens with one line saying the product has no map and what the repository holds, and `pjman intake` opens with the same the first time a change is filed, so the map comes with that change, in the same breath. With docs or code the change is filed with no feature and the map skill proposes the whole tree in a proposed decision naming it; a bare repository grows its map through intake instead, a capability under the feature it correlates to per change, until the context says the map has outgrown its shape (more than seven top-level features) and a regrouping is offered, which only the person asks for. A session started outside any registered repository (a parent directory, the home folder) is recorded in the global store with no project and resolved to the project of the repository it first works in. Running it again is the health check; it repairs what is missing and never undoes anything, and it ends with who you are, the same read as `pjman whoami`. `pjman stop` stops the dashboard. A brief block an earlier pjman wrote into `~/.claude/CLAUDE.md` is taken out: a session pulls its brief with `pjman brief`.

After that nothing is asked of you: a session in any git repository registers it as a project (`auto_register: false` in `~/.pjman/config.yaml` turns that off), starts with the brief and the board in front of the model, binds to the change or ticket a prompt names, observes the files, branch and pull request it works on, and docks the dashboard beside itself.

## Commands

<!-- commands: generated by npm run docs from src/cli/surface.ts -->

Every record is one of these entities. The verbs `new`, `show`, `ls`, `set`, `rm` and `mv` work on all of them; an entity with operations of its own (a change's plan, a decision's thread, a session's log) has its own command. A dash says an operation is absent by design, and why.

### product

The root: the thing with a name and users.

| operation | command |
|---|---|
| create | `pjman new product <slug> --title <sentence> [--name …]` |
| read | `pjman show <product> · pjman tree <product> · pjman context <product> · pjman activity <product>` |
| list | `pjman ls product` |
| update | `pjman set <product>... <field>=… \| <list>+=<item> \| <list>-=<item>` |
| order | `pjman order [<product>]   (print the roadmap's order)` |
| rename | `pjman mv product:<old> product:<new>   (every key beneath it follows)` |
| delete | `pjman rm <product>` |

### feature

What the product does for a person; a capability is a feature beneath one, nesting.

| operation | command |
|---|---|
| create | `pjman new feature <slug> --title <sentence> [--name <one to three words>] --product <product> \| --parent <feature>` |
| read | `pjman show <feature> · pjman tree <feature> · pjman context <feature> · pjman activity <feature>` |
| history | `pjman history <feature> [--node] [--decisions] [--sources] [--all] [--match <words>] [--dropped]   (what came before on it and on each parent, as an index)` |
| list | `pjman ls feature [--product <p>] [--parent <feature>] [--status …]` |
| update | `pjman set <feature>... <field>=… \| <list>+=<item> \| <list>-=<item>` |
| rename | `pjman mv feature:<old> feature:<new>   (the old slug stays an alias)` |
| delete | `pjman rm <feature>... [--detach]` |

### project

Where the code lives: one or more repositories, attached to a product.

| operation | command |
|---|---|
| create | `pjman new project <slug> --title <t> --product <product>   (pjman init registers a repository as one)` |
| read | `pjman context project:<slug> · pjman show project:<slug>` |
| list | `pjman ls project [--product <p>]` |
| update | `pjman set project:<slug> <field>=… \| <list>+=<item> \| <list>-=<item>` |
| rename | `pjman mv project:<old> project:<new>` |
| delete | `pjman rm project:<slug>   (refused while changes are in it)` |

### aspect

What applies across the product (how text reads, a shared component), with a base; a place is where it applies, with its fork.

| operation | command |
|---|---|
| create | `pjman new aspect <slug> --title <t> [--body -] · pjman new place <aspect>/<place> --feature <feature> [--body -]` |
| read | `pjman show aspect:<slug> (the base and every place) · pjman show aspect:<aspect>/<place> (read there)` |
| list | `pjman ls aspect · pjman ls place` |
| update | `pjman set aspect:<slug> body=- < base.md · pjman set aspect:<aspect>/<place> body=- < fork.md` |
| rename | `pjman mv aspect:<old> aspect:<new> · pjman mv aspect:<a>/<old> aspect:<a>/<new>` |
| delete | `pjman rm aspect:<slug> · pjman rm aspect:<aspect>/<place>` |

### change

A unit of work: name, gist, sections, a plan of steps; a milestone is a change of kind milestone, whose plan is its children.

| operation | command |
|---|---|
| create | `pjman new change <slug> --name … --gist … --origin … --intent … --done-when … [--step <text>]...` |
| read | `pjman context <change> (to work it) · pjman show <change> (as stored) · pjman get <ref> (with its neighbourhood) · pjman view <change>` |
| history | `pjman history <change> [--node] [--decisions] [--sources] [--all] [--match <words>] [--dropped]   (what came before on the nodes it names and on each parent, as an index)` |
| list | `pjman ls change [--status …] [--kind bug\|milestone] [--parent <milestone>] [--feature <node>] [--project <p>] · pjman context (the board)` |
| update | `pjman set <change>... <field>=… \| <list>+=<item> \| <list>-=<item>   (sections by name: origin, intent, done-when, scope, …)` |
| promote | `pjman set <change> kind=milestone   (each open step is filed as a child change, the finished ones stay as its earlier steps; pjman undo reverts it)` |
| plan | `pjman step <change> add\|start\|done\|drop\|reopen\|note\|edit\|move …   (see step)` |
| order | `pjman order <change> --before <change> \| --after <change> \| --first \| --last \| --later` |
| note | `pjman note <change> <text>   (to whoever works it)` |
| rename | `pjman mv change:<old> change:<new>   (the old slug stays an alias)` |
| delete | `pjman rm <change>... [--detach]   (takes its decisions with it)` |
| bulk | `pjman sync linear\|github --from -   (tickets to changes) · pjman apply` |

### step

One step of a change's plan: a text, a state (open, active, done, dropped), a note.

| operation | command |
|---|---|
| create | `pjman step <change> add <text>... [--before <n>\|--after <n>\|--first\|--last]   (several quoted texts, or --from -: one commit)` |
| read | `pjman context <change>   (the plan, with the next step)` |
| update | `pjman step <change> start\|done\|drop\|reopen <n>... [--note …] · note <n> <text> · edit <n> <text> · move <n> --before <m>` |
| delete | `pjman step <change> drop <n>   (kept as dropped: the plan keeps its history)` |

### decision

What was chosen and why: an append-only thread a person decides.

| operation | command |
|---|---|
| create | `pjman decision <change>/<slug> --name … --gist … --question … --option <id>=… --recommend <id>=…` |
| read | `pjman show <decision> · pjman context <change>   (its decisions in full)` |
| list | `pjman ls decision [--status proposed\|decided\|superseded\|reverted] [--parent <change>]   (--status proposed: what waits on a person)` |
| update | `pjman decision <key> --option\|--comment\|--reject\|--recommend … · --accept <id> --by person:<handle> · --reopen · --depends-on <decision> · --mark-key\|--unmark-key "why" · pjman set <decision> name\|gist\|links\|supersedes\|depends_on` |
| rename | `pjman mv decision:<change>/<old> decision:<change>/<new>` |
| delete | `pjman rm <decision>` |
| bulk | `pjman decision <key> --from -   (entries as JSON)` |

### source

Something outside the store, by key: a ticket, a PR, a branch, a doc, a file, a URL.

| operation | command |
|---|---|
| create | `pjman new source <kind>:<key> [--title …] [--url …] · pjman sync linear\|github · --links <key> on any record (no record needed)` |
| read | `pjman get <ref> · pjman show <kind>:<key>` |
| list | `pjman ls source` |
| update | `pjman set <kind>:<key> title=… url=… links+=…` |
| rename | `— (its key is the outside thing's)` |
| delete | `pjman rm <kind>:<key> [--detach]` |

### actor

A person or an agent, with their accounts.

| operation | command |
|---|---|
| create | `pjman new actor person:<handle> \| agent:<handle> [--links github-user:<login>]...   (pjman init makes yours)` |
| find or create | `pjman person "<name>" [--role …] [--account …]   (person intake: one human, one record)` |
| read | `pjman people person:<handle> · pjman whoami · pjman show person:<handle>` |
| list | `pjman people · pjman ls actor` |
| update | `pjman person <person> --role … --account … · pjman set person:<handle> name=… role=… links+=email:<address>` |
| tie | `pjman tie <person> <stake\|part> <node\|source> [--said] [--remove]   (a typed edge held on the person)` |
| rename | `pjman mv person:<old> person:<new>   (the old handle stays an alias)` |
| delete | `pjman rm person:<handle>   (refused while it wrote anything)` |

### session

A run of an agent: append-only.

| operation | command |
|---|---|
| create | `pjman session start <id> --agent <agent>   (the adapter does it)` |
| read | `pjman show session:<id> · pjman brief --session <id> · pjman open --session <id>` |
| list | `pjman ls session` |
| update | `pjman session log\|bind\|unbind\|observe\|unobserve\|focus\|project <id> … · pjman session name <id> ["…"] [--kind <kind>]   (a session with no change: its name and kind, inferred from its record when not given) · pjman note session:<id> <text>` |
| rename | `— (its id is the harness's)` |
| delete | `pjman rm session:<id>   (refused while anything was written in it)` |

### session-kind

What a session with no change is doing: review, backlog, chat, other, or one a person made.

| operation | command |
|---|---|
| create | `pjman new session-kind <slug> [--name …] [--gist …]   (the four come with the store; pjman session name --kind <new> creates one)` |
| read | `pjman show session-kind:<slug> · pjman get session-kind:<slug>   (the sessions given it)` |
| list | `pjman ls session-kind · pjman ls session --kind <slug>` |
| update | `pjman set session-kind:<slug> name=… gist=… links+=…` |
| rename | `pjman mv session-kind:<old> session-kind:<new>   (every session carrying it follows; the old slug stays an alias)` |
| delete | `pjman rm session-kind:<slug>   (refused while a session carries it)` |

### release

A version the product shipped.

| operation | command |
|---|---|
| create | `pjman new release <version> --at <timestamp> [--ships <change>]...   (npm run release writes it)` |
| read | `pjman show release:<version>` |
| list | `pjman ls release [--product <p>]` |
| update | `pjman set release:<version> url=… links+=…   (the version, tag and what it ships are facts)` |
| rename | `— (a version is a fact)` |
| delete | `pjman rm release:<version>` |

### Reading across the store

- `pjman context`: what an agent reads first: the board, or one change in full
- `pjman get`: anything in (key, slug, ticket, URL, file): the record, its edges, the changes in reach
- `pjman tree`: the product by its features, with derived status and backlog
- `pjman activity`: the events beneath any node and what they say about health
- `pjman find`: records by their words, best first: what the brief and a read at depth did not reach
- `pjman history`: what came before on a part of the product: the changes on a node and on each parent, their decisions and sources
- `pjman intake`: what already exists for a request, before it is filed
- `pjman refs`: every reference in a text and the change it leads to
- `pjman view`: one reference as a Markdown document
- `pjman why`: why a line of code exists: its commit, session, change, intent and decisions
- `pjman people`: who is on something (its stakes, parts and the POCs to reference), or a person read whole; the store's people with none
- `pjman rest`: whether a stop on a change is one the record allows (exit 1 when not)
- `pjman events`: the store's event stream, one event per write
- `pjman follow`: print events as they are appended

### Sessions

- `pjman session`: a session's record: start it, log to it, bind it to a change, observe an edge
- `pjman brief`: what a session pulls first: the rules on a run's first pull, then its own part every pull
- `pjman host`: the host a session runs in, asked for something: a label, text typed in, its block to the front, its program's status
- `pjman wakes`: the events that wake a session

### Batches and history

- `pjman apply`: many writes of any kind as one commit
- `pjman undo`: revert the last batch, or the commit named

### The dashboard

- `pjman start`: start the dashboard and print its URL
- `pjman open`: open the dashboard, at a session's page when one is named
- `pjman stop`: stop the dashboard
- `pjman serve`: the store over HTTP: the API under /api/v1 and the app

### Setup

- `pjman init`: the whole onboarding, in one command; again, the health check
- `pjman configure`: what runs beside the store: the store alone, the dashboard, the dock
- `pjman where`: the store this directory resolves to, its project and product
- `pjman whoami`: who you are: the configured person and their record
- `pjman doctor`: what is wrong with this install, and the command that fixes each thing (writes nothing)

### Maintenance

- `pjman validate`: check every record and every reference (exit 1 on errors)
- `pjman fmt`: rewrite records in canonical form
- `pjman lift`: move every change up to what its plan says, as one batch
- `pjman migrate`: the one move the store still waits for
- `pjman index`: read every file again and rebuild index.db (exit 1 on conflicts)
- `pjman query`: a read-only SQL query against the index, rebuilt first so it answers from the record as it stands

### Every command in full

```
pjman new product <slug> --title <sentence> [--name <one to three words>] [--levels <label>]... [--sequence <change>]... [--summary <s>] [--links <key>]...
pjman new feature <slug> --title <sentence> [--name <one to three words>] --product <product> | --parent <feature> [--status planned|building|live|retired] [--level <label>] [--summary <s>] [--links <key>]...
pjman new project <slug> --title <t> [--product <product>] [--parent <project>] [--tracker <source-kind>] [--links <key>]...
pjman new aspect <slug> --title <t> [--name <one to three words>] [--parent <aspect>] [--body <base>|-] [--links <key>]...
pjman new place <aspect>/<place> --feature <feature> [--body <fork>|-] [--links <key>]...
pjman new change <slug> --name <one to four words> --gist <one line> --origin <the request in the person's words, or the key it came from> --intent <the need, for whom> --done-when <the outcome that closes it>
        [--scope …] [--open-questions …] [--blocked-on …] [--notes …] [--status open] [--project <key>] [--parent <change>] [--step <text>]...
        [--features "adds feature:<slug>"]... [--aspects "changes aspect:<slug>"]... [--depends-on <change>]... [--binds <key>] [--delivers <pr>]... [--design <key>]... [--links <key>]...
        [--kind bug --severity product|feature|capability|nuisance|cosmetic] [--kind milestone] [--target <date>]
pjman new release <version> --at <timestamp> [--tag v<version>] [--level patch|minor|major] [--commit <sha>] [--url <u>] [--ships <change>]... [--links <key>]... [--body <notes>|-]
pjman new source <kind>:<key> [--title <t>] [--url <u>] [--links <key>]... [--body <text>]
pjman new actor person:<handle> | agent:<handle> [--name <n>] [--url <u>] [--links github-user:<login>]... [--links email:<address>]...
pjman new session <id> --agent <agent> [--parent <session>] [--started <ts>] [--project <key>]   (the bare record; pjman session start is the start)
pjman new session-kind <slug> [--name <one to four words>] [--gist <one line>] [--links <key>]...   (review, backlog, chat and other come with the store; pjman session name creates one it is handed)
    create a record; refused if it would not validate. Keys are paths under the product (feature:<product>/<slug>, change:<product>/<slug>, decision:<product>/<change>/<slug>); inside a project the slug alone names a record. A decision is created with pjman decision, a session with pjman session start

pjman show <ref> [--depth head|gist|full] [--json]
    print one record by its key or slug, as it is stored (an aspect with every place it reaches; a place read through its aspect); --depth head|gist reads it at that rung of its ladder instead

pjman ls [product|feature|aspect|place|project|change|decision|release|source|session|session-kind|actor] [--status <s>] [--kind work|bug|milestone] [--project <key>] [--product <key>] [--parent <key>] [--feature <key>] [--all] [--json]
pjman ls session --kind <session kind>   (the sessions with no change given that kind)
    list records, by entity, status, kind and where they sit: --project for a change's project, --product for anything under a product, --parent for a milestone's children or a feature's nodes, --feature for the changes naming a node or anything beneath it. Inside a project, what belongs to another product is left out unless one of those names where to look or --all. A status or kind outside the vocabulary is refused. Bugs come worst first, then oldest

pjman set <ref>... <field>=<value> | <field>+=<item> | <field>-=<item> ...
pjman set <ref> <field>=- < file   (one value from stdin)
    change authored fields on one or several records, one commit (pjman undo reverts it). field=value replaces (an empty value removes the field); on a list field (links, binds, delivers, design, features, aspects, depends_on, levels, sequence) field+=item adds one item when absent and field-=item removes one; field=- reads one value from stdin. A change's sections are set by name: origin, intent, done-when, scope, open-questions, blocked-on, notes; a product's or feature's summary likewise; body sets an aspect's base or a place's fork whole. A decision's supersedes only adds, and marks each named decision superseded: supersedes+=<decision> and supersedes=<decision> are the same write, and supersedes-= is refused. A change's or decision's name and gist are the rungs views show; written from a changed foundation they are said to be stale until rewritten

pjman rm <ref>... [--detach] [--json]
    remove one or several records, one commit (a change takes its decisions with it). Refused while anything refers to one, naming each referrer; --detach drops the references that can be dropped (a key in a list, a parent, a superseded decision, an observed edge) in the same commit. A change's project, a writer or a session can never be dropped

pjman mv <kind>:<old> <kind>:<new>   (product, feature, aspect, place, project, change, decision, person, agent, session-kind)
    rename a product (every key beneath it follows), a feature or a change (the folder moves, the old slug stays as an alias; <product>/<slug> moves it to another product), an aspect or a place, a project (directories bound to it follow), a decision (within or across changes), a person (the old handle stays as an alias; the user config follows) or a session kind (every session carrying it follows; the old slug stays as an alias); every reference is rewritten in the same commit. Sources and sessions keep their keys, which are external; a release keeps its version, which is a fact

pjman decision <change>/<slug> --name <one to four words> --gist <one line> --question <text> [--criterion <text>]... --option <id>=<text>... [--case <id>=<points, one per line>]... [--recommend <id>[=<why>]] [--supersedes <decision>] [--links <key>]...
pjman decision <ref> [--question <reframed>] [--option <id>=<text>]... [--comment <words> [--on <option id>] [--by person:<handle>]] [--reject <id>[=<why>]]... [--recommend <id>[=<why>]] [--name …] [--gist …]   (a comment without --by is the writer's own)
pjman decision <key> --accept <id>[=<their words>] --by person:<handle> [--revisit <when to look again>]   (the person decides; an agent never does)
pjman decision <key> --reopen [--comment <why>]
pjman decision <key> --depends-on <decision>...   (the decisions it rests on; pjman set <decision> depends_on-=<decision> takes one off)
pjman decision <key> --mark-key "<why it is key>" | --unmark-key "<why not>"   (a lone decision that plainly decides its change; the tree of depends_on decides otherwise)
pjman decision <key> --from -   (entries as JSON on stdin)
    write a decision at any size, one commit: created when it does not exist (then --name, --gist, --question and one --option are required), added to otherwise. Its foundation is a thread of entries: the question, criteria, options with their case, the recommendation with its reasoning, the person's comments in their words (--on <id> when about one option), rejections, the acceptance (a person's, with their words and when to revisit), a reopening, the key mark and its removal. Status, decider and date follow the thread. A change's key decision is derived: the one the most others on the change rest on (--depends-on), the earliest on a tie; a decision standing alone that plainly decides its change is marked key by hand (--mark-key "why"), one per change, and marking another moves the mark. --from - takes {name, gist, entries:[{type, text, id, case, option, by, revisit}]} as JSON on stdin

pjman step <change> add <text>... [--before <n>|--after <n>|--first|--last] [--note <text>]   (each quoted text a step)
pjman step <change> add --from - [--before <n>|…]   (one step per line on stdin)
pjman step <change> start|done|drop|reopen <n>... [--note <where the work stands>]   (several numbers: one commit)
pjman step <change> note <n> <text>
pjman step <change> edit <n> <text>
pjman step <change> move <n> --before <m>|--after <m>|--first|--last
    a change's plan, written only through commands: steps as data, each with a text, a state (open, active, done, dropped) and a note of where the work stands; every write is one commit and one event on the change. add takes several texts, each its own step, in one commit (--from - reads them one per line); edit rewrites a step's text; a step added in error is dropped, never removed. The next step (the active one, else the first open), the plan's progress and the active step's note are derived

pjman order [<product>] [--json]
pjman order <change> --before <change> | --after <change> | --first | --last | --later
    the product's sequence, the roadmap's order. With a product (or nothing, inside a project), print it; with a change and a move, put it before or after another entry, first, last, or off the sequence (later). The rest of the order is never touched

pjman note <change|session:<id>> <text>
    a note to whoever works a change, or to one running session: one line under Notes on that record, given in full in the session's next brief; a session working the change, or the one addressed, is woken for it where its adapter can (pjman undo <commit> takes it back)

pjman sync linear --from <file|-> [--project <key>] [--team <KEY>] [--json]
pjman sync github --from <file|-> [--project <key>] [--repo <owner/name>] [--json]
pjman sync github            (no --from: prints the gh command that reads the issues)
pjman sync entire [--start <change>] [--json]   (the checkpoints on the repository's commits, linked to their changes and sessions; each Trail followed)
    apply a tracker's tickets to the store, as observed by whoever holds the connection (the harness's MCP session): each ticket becomes a source and the change that binds it; title, status and parent follow the ticket; everything pjman adds is kept. --from takes the issues as JSON, in whatever shape the tracker's tools answered. sync git follows merges pjman did not make: every change of the project in review whose branch is on the base branch or its fetched remote, by a merge commit (git's or a pull request's), a squash, a rebase or a fast-forward, is set done, one write each. sync entire, for a project that opted in to Entire (ext.entire.enabled=true), reads the repository's own commits: each Entire-Checkpoint trailer becomes a source (entire-checkpoint:<id>, opening on entire.com at its commit) linked to the change the commit names (change:<slug>) or its branch was cut for, and observed by the sessions that contributed to it; what Entire does not answer is printed as pending and read again next time. It also brings each change's Trail to where the change stands (decision entire-opt-in/trail-granularity: one change, one Trail): created with the change's branch, name, intent, done-when and accepted decisions when work has started on it (by a command run on the change, the step that starts the work or pjman review --run: creating a Trail pushes the branch, so sync entire itself starts none and names each branch that has no Trail; --start <change> starts that one), its body kept to the change, marked ready when the plan has run to its end and returned to draft when work resumes, closed when the change is done or dropped; and reads back its phase, the branch's state, the gates and the open findings, which the change's context shows; the findings posted on a Trail are read onto its change while its branch is open (a merged Trail lists none). A branch merged on Entire sets its change done; where a blocking gate held the merge when it was last read (pending, failed or in error; never one skipped or unread), the merge is said with that gate named and noted on the change, by whichever command read it, sync git among them (a merge made on GitHub does not wait for the Trail's gates: Entire's check on the pull request stays pending, and is closed as not applying once the branch is merged, unless the base branch requires it; one made on Entire does, so the gate may have passed since that read, and a merge pjman merge made through the Trail is not said so). pjman step, pjman set and pjman merge do the same for the one change they wrote. --wake (the dashboard's follower passes it) leaves a note on a change whose Trail moved, which wakes the session waiting on it. pjman never approves a Trail and never merges past a gate

pjman context [<change> | project:<slug> | product:<slug> | feature:<slug>] [--depth head|gist|full] [--all] [--json]
    what an agent reads first: this project's open changes (--all: every project; project:<slug>: that project), or one change with its decisions, sources and sessions; a product or a feature with its tree and activity. --depth reads a change (or any record) at a rung of its ladder (a product or a feature: head is its tree, gist adds its activity, full its code; the board lists changes at head only): head (name, gist, status, next step, what waits), gist (adds each section's first line and each decision's answer) or full (the default); a read short of full ends with the command for the next rung and its length

pjman get <ref> [--depth head|gist|full] [--json]
    the getter: a key (full, short or former), a source key, a URL, a ticket id, <change>/<slug>, a file path or a slug in; the record, every edge into and out of it, and the full context of every change within two hops out. Every command's argument resolves the same way. A bare ticket id (ABC-12) resolves only where exactly one tracker of the project claims its prefix (ext.linear.team, or a change of the project binding a ticket of that prefix); elsewhere write the prefixed key (linear:ABC-12) or the URL. --depth head|gist reads each change in reach at that rung instead of in full

pjman tree [<product>|<feature>] [--depth head|gist|full] [--all] [--json]
    the product tree: products, their features at every level (label from the template or the node), each with its authored and derived status and the changes beneath it by status and project (--depth: head, the default, a line a node; gist adds the changes beneath; full the people on it); a product also counts the open changes under its projects that name no feature. Inside a project, with no root, the project's product (--all: every product)

pjman activity <ref> [--days 14] [--since <iso>] [--json]
    the activity of a subtree: every event beneath a key (a product, feature, project or change, through every chain) in a window, with what it says about health: when it last moved, what got done, what is new, what is blocked, what waits on a person. A batch (pjman apply, a bulk set or rm, several steps added) is one entry

pjman find <words…> [--kind <type>] [--feature <key>] [--status <status>] [--limit <n>] [--depth head|gist|full] [--json]
    every record carrying any of the words (in its name, gist, sections, a decision's thread, a source's title), ranked best first, a line each (key, status, one line); --kind, --feature (that node and beneath it) and --status narrow before --limit (10) cuts; --depth gist or full reads each match at that rung instead; the last line is the command to read the first match deeper. Never writes

pjman history <change|feature> [--node] [--changes] [--decisions] [--sources] [--all] [--match <words>] [--dropped] [--json]
    the history of a part of the product, reached for when the work needs it (a change's context carries none of it): the changes naming a node, the decisions on them and the sources they bind and link, for the node and every parent up the map, under a heading per node with the nearest first. A change stands for the nodes it names, and is left out of its own history. It answers as an index: each node counts everything on it, then lists the changes, a line each (key, status, date, effect, name and gist); the depth of one is pjman context <change> or pjman show <decision>. --decisions and --sources ask for those kinds, --changes for the changes, --all for every kind: with the changes, a change's decisions and sources sit beneath its line; without them, each kind is a flat list per node. --match narrows to the records that carry every word given (in a key, a name, a gist or a source's title); a change that carries them is shown with all that was asked for beneath it. --node reads the node alone, without its parents. Only what names a node itself is read, never what names a node beneath it (pjman ls change --feature reads downward). What stands and what is moving is listed, with its status, the changes newest first: a dropped change, with the decisions and sources beneath it, and a superseded or reverted decision are left out and counted on their node, and --dropped lists them too, each said as dropped. Sources that record a run and not the product (Entire's checkpoints and Trails) are left out and not counted. A change naming no node says so. Never writes

pjman intake <text> [--all] [--json]
pjman intake - [--all] [--json]   (text on stdin)
    what already exists for a request, before it is filed: open changes that share its words or are named in it (duplicates), done ones like it, the nodes of the map it may alter with their path, the milestones in flight, the order's tail. Inside a project, only its product's (a change named in the request wherever it lives; --all: the whole store). Never writes; the intake skill answers its four questions from this; and the past sessions that did work like it, from the store's own sessions and, in a project that opted in to Entire, from Entire's search over what its sessions said and did

pjman refs <text> [--json]
pjman refs - [--json]   (text on stdin)
    every reference in a text that resolves to something, in order, each with the change it leads to: change:<slug>, a URL, a ticket in any shape the store's source kinds know, an existing slug; the last mention is what a prompt is about. Never writes

pjman view [<ref>] [--out <file>] [--watch]
    one reference as a Markdown document, or the project's board without one; --out writes a file, --watch re-renders whenever the store changes. A session's view is the dashboard's: pjman open --session

pjman review <change> [--json]
pjman review <change> --finding "<text>" [--severity high|medium|low] [--kind intent|drift|correctness] [--file <path> [--line <n>]]
pjman review <change> --resolve <n> [--note "…"] | --dismiss <n> --note "…" | --reopen <n>
pjman review <change> --defer <n> --note "…" --by person:<handle>
pjman review <change> --lens intent|drift|correctness|fix
pjman review <change> --reviewed
pjman review <change> --follow-up --note "…" --by person:<handle>
pjman review <change> --run [--profile <name>] | --read
    the review of a change, pjman's own: with no flag it prints the brief a reviewer judges by (the change's intent and done-when, each decision accepted on it with the options turned down, the branch's commits and changed files with the command that prints its diff, and the findings so far). --finding files one thing found, with its severity (high, medium, low; medium when not said) and, when it points at code, --file and --line; --resolve <n>, --dismiss <n> (with --note saying why it does not hold) and --reopen <n> settle one by its number; --defer <n> with --note and --by person:<handle> defers one, which only a person does, in so many words: it stays on the change as deferred, the reason and who on it. Findings are data on the change, shown in its context. In a project that opted in to Entire each is also filed onto the change's Trail, whose Findings gate holds the merge until it is resolved, and settling one here settles it there; what Entire does not answer is printed as pending and filed by the next review or pjman sync entire. With no Entire the review is local. --run, in a project that opted in to Entire, hands the review to Entire's own (several agents and a judge) with this brief added to their task, then reads what they posted on the Trail onto the change; a change in work that has no Trail gets one started first, which pushes its branch to origin and is said; the review profile is the person's to set up (entire review --configure --set-output trail), and with none nothing runs. Entire is named a profile each time: --profile, else the one it marks default, else the only one; several with no default are not guessed. A profile saved for the person alone (--local) lives in the main checkout's .entire/settings.local.json, which a worktree lacks: it is copied into the worktree the branch is checked out in wherever that worktree lacks the profile the review needs (none at all, the one asked for, or several and no default), said when done, and never over a file of the worktree's own: only over a copy pjman made that is unchanged, once yours has changed (whatever yours now names, and removed with it once yours is gone). It is never copied where git would show it (a branch that does not ignore the file gets it in the repository's exclude list first, or no copy), a copy that brings nothing is taken back, and one that cannot be made is said as pending. A listing pjman cannot read is said as that: a profile named with --profile is still asked of Entire, but for a review that is due, which is not run where the listing does not say that its verdict goes to the Trail (the session's own reviewers take that round). --read only reads the Trail's findings onto the change: those the change does not hold are added, and one settled on Entire is settled here. A finding says whether it holds the merge: one of high severity, or one of --kind intent (the done-when is not met; the other kinds are drift and correctness), holds it while it stands, and its fix is re-reviewed. Every finding, of either sort, is the change's own to handle before it merges (decision review-fixes-in-place/where-findings-go): pjman merge refuses while one is open, until each is fixed and resolved on the change's branch, dismissed with the reason, or deferred by a person. The review is a loop with an end (decision review-loop/stop-rule): one full review by reviewers that did not write the change, one through each lens (--lens intent|drift|correctness prints what that reviewer is handed and records that it went out; a round is closed only once each of its lenses did), closed with --reviewed once the change is in review; the findings that hold the merge are fixed and settled; one re-review of the fix alone (--lens fix), closed with --reviewed; then its rounds are over and it says why. The findings that do not hold the merge are fixed on the same branch as well, with no further review of those fixes, and the review has ended once none is open; nothing is moved to another change by itself. Only when the person asks for a follow-up change, in so many words, does --follow-up (with --note saying why and --by person:<handle>, as a deferral) move every open finding that does not hold the merge to one (<change>-follow-ups, a step each; a later pass files to <change>-follow-ups-<pass> once that one is done or dropped) and off the Trail. A change worked on again after its review ended (its plan reopened or added to and run to its end once more, with commits the last round did not see) is due for review again: a new pass, with its own full review and re-review. How a project's changes are reviewed is a line on its record (decision review-loop/setting): pjman set <project> ext.review.mode=off (no review), request (the default: only when asked) or auto (a change reaching review is reviewed without being asked: the command that finishes its plan says the review is due, pjman rest holds the stop until the review has ended and says what moves it on, and pjman merge refuses a change whose full review, or the re-review of its fix, has not been made)

pjman merge <change> [--json]
    land a change's branch on the base branch and set the change done. In a project that opted in to Entire (ext.entire.enabled=true) the merge is its Trail's: entire trail merge checks the gates (review, findings, checks, up to date) and merges the pull request, then the base is fetched and fast-forwarded; a gate that blocks is printed and nothing is merged, here or locally (pjman never forces a merge past a gate and never approves one). Elsewhere it is a local merge commit on the base naming the change, refused when the checkout is not on the base, has uncommitted changes or the merge conflicts. A branch already merged (by a merge commit, a squash, a rebase or a fast-forward) only sets the change done. It is refused while any finding of the change's review is open, whatever its severity, with or without Entire: each is fixed and resolved on the branch, dismissed with the reason, or deferred by a person first (pjman review); and in a project that reviews every change, while its full review or the re-review of a fix has not been made

pjman why <file>:<line> [--json]
pjman why <file> --line <n> [--json]
    why a line exists, as far down as the record goes: the commit that last wrote it (git); in a project that opted in to Entire (ext.entire.enabled=true), the checkpoint, the session and the prompt behind that commit (entire why); and what only the store holds, the change the line was written for with its intent and the decisions accepted on it. The change is the one the commit's message names (change:<slug>), else the one its checkpoint is linked on, else what its session worked on. Without Entire the answer starts at git and still reaches the change; what Entire does not answer is printed as pending. Never writes

pjman code <capability|feature|product> [--all] [--json]
pjman code link <capability> <path>…
pjman code unlink <capability> <path>…
pjman code mv <old path> <new path>
pjman code learn <change> [--branch <branch>]
pjman code seed [--check]
    the code a capability is built from (decision capability-code-paths/code-field): each file is a source of kind code, keyed by its project and its path in that repository (code:<project>/<path>), whose record says which capabilities it implements, who linked it (a person: pinned; an agent that found it; a merge whose diff touched it), how many merged changes to that capability touched it and the last of them. With a node it reads: a capability's own files ranked (most touched first, a person's before the rest), then for a feature or the product the files beneath it rolled up, never stored on them; a file in no checkout of its project on this machine is said gone, to relink once found; --all lists every file. A change's context lists the files of the capabilities it names, and pjman get and pjman context on a feature or product carry them too. link, as the agent does on finding a file by search or as a person does to pin one, adds files (paths relative to here or to the repository's root; a glob where a capability owns a folder); unlink takes them off, and a file that implements nothing else goes; mv follows a file that moved, its links joining any at the new path. The merge keeps the rest (decision capability-code-paths/upkeep): once a change's branch is on the base, by pjman merge or as pjman sync git finds it (a pull request merged on GitHub, a squash, a rebase), its diff is read: a renamed file's links follow it, a deleted file's go, every file it touched joins or counts once more on each capability the change names, and a link no person wrote drops once five merged changes to its capability pass without touching it. learn runs that by hand for one change (--branch when its branch is not found). seed gives a project its first links from its history: each commit naming one change and touching at most 15 files gives those files, where they still exist, to the capabilities that change names; --check prints what it would give. Every write is one commit, pjman undo puts it back

pjman person <name | person:<handle> | account> [--name <full name>] [--role <role>] [--account <account>]... [--alias <alias>]... [--new] [--handle <handle>] [--json]
    person intake (decision people-in-graph/person-intake): a mention (a name, person:<handle>, or an account such as github-user:<login> or email:<address>) is matched against the store's people, so each human is one record. An account given is exact and wins; then the handle, an alias or the full name. One match is used, and what is given is added to them: --role (their job), --account (an account they hold; one account is one person's), --alias. No match creates the person, named by the mention (--handle to choose the handle). Several matches, or only part of a name (a first name alone), are listed as candidates and nothing is written: name one by its key, or pass --new when the person is someone else. A role new to the store is added to its roles. Every write is one commit, pjman undo puts it back

pjman tie <person> <type> <node | source | record> [--said] [--remove] [--json]
    a person's typed tie (decisions people-in-graph/typed-ties, where-ties-live): an edge from the person whose type is the relationship, held on the person's record. To a product or feature it is a stake (owner, contributor, reviewer, stakeholder), inherited by every node beneath it until a nearer node names its own; to anything else (a source, a change, a decision) it is a part (author, assignee, reviewer, requested-by, mentioned). A word new to the store is added to its stakes or parts. --said records what was said in conversation (decision people-in-graph/ownership-from): a tie set without it is set outright and replaces what was said of the same type and target; on a target, a type set outright by anyone shadows what was said of that type there, and a later --said changes nothing. --remove takes the tie back, said or set. Every write is one commit, pjman undo puts it back

pjman people [<person | node | change | source>] [--all] [--json]
    with a person (or an account they hold): their dossier (decision person-dossier/derived-or-written), read live from the keys and titles the store holds, nothing ingested: their role, accounts, stakes on the map, parts, the sources that name their accounts with each one's title and state, the open changes they are on and how (a stake on a feature it names, a tie to it, a ticket it binds naming them; a stake on the product root alone is not counted), the decisions they took part in (decided while their acceptance stands, reopened once it no longer does, rejected, commented; the newest ten, --all for every one), and when they were last in the store (their newest write or word on a decision) with the session that wrote it. Each line is a key to open when depth is needed. With a map node: the people with a stake on it, held there or inherited from above (the nearest node naming a stake wins it). With a change: its POCs, the people with a stake on the nodes it names and those tied to the change itself, the ones to reference on its pull request and in messages. With a source: the people tied to it and those its accounts name (a ticket's assignee and author, as synced), an account no person claims shown as itself. With nothing: the store's people, each with their role and how many ties they hold. Writes nothing

pjman rest <change> [--json]
    where a change may rest: whether a stop on it is one the record allows, and why. It rests when a decision on it is proposed, a blocker is recorded (blocked-on, a dependency not done), a person set it blocked, review, done or dropped, or its plan has run to its end; with steps still open and none of those it does not rest, and the open steps are listed (exit 1). In a project that reviews every change (ext.review.mode=auto) a change in review does not rest until its review has ended: what moves the review on is printed. The adapter's stop hook reads this; never writes

pjman events [--since <seq>] [--session <key>] [--json]
pjman events --receipt [--since <seq>] [--session <key>] [--json]
pjman events rebuild
    the store's event stream: one event per write (seq, at, op, key, type, path, fields, writer, session, commit); --receipt says what the store received, one line per record, for a person; `rebuild` rewrites the stream from the store's git history

pjman follow [--since <seq>] [--json]
    print events as they are appended, after --since (default: only new ones), until interrupted; what a view subscribes to

pjman session start <id> --agent <agent> [--parent session:<id>] [--log <line>] [--branch <name>] [--full] [--no-brief] [--no-host] [--json]
pjman session log <id> <text>
pjman session bind <id> <change> [--reason prompt|created|branch] [--via <source>]   (--via: the source that led to the change; the log line names how the change relates to it)
pjman session unbind <id> <change>
pjman session observe <id> <edge> <from> <to> [--at <time>] [--branch <name>]   (--at: when it was observed, for an edge put back; --branch: the branch the session stood on: an edge from a change lands on the change a written link or the branch name gives the branch to, on <from> otherwise)
pjman session unobserve <id> <edge> <from> <to>   (a wrong branch line: unobserve <id> links change:<slug> branch:<name>)
pjman session focus <id> <change>   (what the session is looking at; pjman context <change> sets it for the session in PJMAN_SESSION)
pjman session project <id> <project>   (a session that started outside any project, resolved to the one whose repository it works in)
pjman session name <id> ["<one to four words>"] [--kind <session kind>] [--json]   (a session with no change: what is not given is inferred from its own record; a kind the store lacks is created)
    a session is a run of an agent, its record append-only: start creates it (unless it exists) with the start line, binds the change its branch names and returns the brief (--no-brief: none, the watermark left where it is, for an adapter whose session pulls its brief); log, bind, unbind, observe, unobserve, focus and project append to it. unbind backs out a binding made in error (the change, the edges observed on it), logging that it did. unobserve takes back one edge observed in error and leaves the binding and every other edge: it is how a wrong branch line on a change is corrected, since the branch: line reads the branch edges sessions observed on the change (one named for it first, else the newest that names no change). Each session that holds the edge takes its own back, and the command names the ones left. pjman undo reverts it until something else writes to the session; after that observe --at puts the edge back with the time it was first seen, and the command prints both

pjman brief [--session <id>] [--rules] [--json]
pjman brief --check [--session <id>] --json
pjman brief --hydrate --session <id> [--full] [--json]
    the pull (change:brief-on-disk): the session comes from PJMAN_SESSION in the shell, or --session <id> where the harness cannot set it. A run's first pull (start, or after the conversation was compacted, resumed or cleared, when the hook resets it) hands the rules and the session part; later pulls the session part only, and the rules again when the tool's version changed since (said in a line) or --rules asks. The session part: the session line, the bound change's head (name, gist, status, next step, what waits; bounded), what changed on it since the last pull (bounded, the rest named), and the commands to pull more. The whole is held under 9,000 characters, so a refusal can carry it on any harness. A pull that says nothing new writes nothing. With no session, the rules alone. --check reads, writing nothing, whether the session has something to pull: the change it is bound to, whether that moved since its last pull, how many lines of news wait, and whether the rules changed (what an adapter's turn notice says). Tickets and the product tree are pjman help tickets and pjman help product-tree. --hydrate --session <id> is what the hook injects each prompt until it stops pushing: the bound change's context in full when the binding moved (or --full), else what changed on it, one line per record, recording how far it reached

pjman host [--json]
pjman host label [<session-id>] [--clear]
pjman host send [<session-id>] <text>
pjman host open [<session-id>]
pjman host status [<session-id>] [--json]
pjman host launch <change> [--json]
    where a session runs (a terminal multiplexer: cmux), through the adapter for it; the session's record says which host from the environment its start ran in. label writes the change and where the work stands onto the session's block (`Host adapter · 4/7`, `Host adapter · waits: Adapter versioning`; --clear takes it off); send types text into it; open brings it to the front; status asks what the program reports; launch opens a session for a change on the host this machine runs, in the project's directory with the harness in the change's worktree. With no verb: the host this machine runs, its version, and whether the adapter validated that version

pjman wakes --session <id> [--since <seq>] [--follow] [--json]
    the events that wake a session: a decision on its bound change set decided, a note on that change or on the session, by anyone but the session; --follow keeps printing them as they land, from the stream's tail (or --since), until the session's process ends

pjman apply [<file>|-] [--for <ref>]
    many writes as one commit: the commands one per line (new, set, decision, step, mv, rm, order, session, note; as typed after pjman), run in order with every commit held, then one commit and the events with it, closed by one 'applied' event on the record --for names (a decision that proposed a map, a change). A line that fails refuses the whole batch and nothing is written

pjman undo [<commit>]
    revert the last batch (or the commit named) as one commit, every record put back; refused while a later write touched a record of that batch

pjman start [--port <n>] [--open]
    the dashboard: install and build the app if the checkout has none, start the server detached if none is running, print its URL

pjman open [--session <id>]
pjman open --follow
    the dashboard brought back: started if none is running, opened at a session's page when one is named (--session, else PJMAN_SESSION), its front page otherwise; docked beside the terminal where the terminal can (cmux), in the default browser elsewhere. --follow opens the follow window instead: a window of its own that shows the session the person last prompted (an app window on a Chromium browser, a new window in Safari and Firefox; follow_browser in ~/.pjman/config.yaml names another browser)

pjman stop
    stop the dashboard server

pjman serve [--port <n>] [--host <addr>] [--static <dir>] [--register|--no-register]
    the store over HTTP: the library's results as JSON under /api/v1 (records by key, the getter as /resolve, a session's view, a project's board, the event stream as server-sent events) and the bundled app; writes its address to ~/.pjman/serve.json while it runs. PORT from the environment when --port is absent; with neither, a registered server comes back on the port it last had (~/.pjman/port) when that is free, so docks already open keep working, and takes a new one when it is taken; a checkout registers only with --register

pjman init [--name <project-name>] [--product <product>] [--surfaces store|dashboard|dock] [--map|--no-map] [--no-adapter] [--no-start] [--port <n>]
    the whole onboarding: join the global store (~/.pjman/store, its own git repository), register this repository as a project under a product (one made with its name, or --product names an existing one), set the actor (a person keyed by their handle, from the committer name else the machine account name, holding their git email as an account), ask what runs beside the store the first time (the store alone, the dashboard too, or the dock too: --surfaces answers without asking; pjman configure changes it later), ask whether the first session should propose a product map (--map or --no-map answers without asking), install the harness adapter found on the machine, start the dashboard when the answer reaches it, report. Run again, it is the health check

pjman configure [--surfaces store|dashboard|dock] [--no-start] [--port <n>] [--json]
    set what runs beside the store, one answer on a ladder: store (the record and the agent’s guidance, nothing running beside it; a new install’s default), dashboard (also the dashboard, started by init and named in the brief), dock (also the dashboard beside each session: the cmux pane, the desktop app’s follow window). --surfaces answers; with none it asks on a terminal, else prints the answer. Raised to the dashboard or the dock, the dashboard starts (--no-start leaves it); lowered to the store, a running dashboard keeps running until pjman stop. A config an earlier pjman wrote reads dock, what it ran

pjman where [--json]
    print the store this directory resolves to and its mode; --json adds the project, its product, its tracker, whether it opted in to Entire, and the actor

pjman whoami [--json]
    who you are: the actor the user config names (actor: in ~/.pjman/config.yaml) and their record in the store. What is off is said with the command that resolves it. Writes nothing

pjman doctor [--all] [--json]
    check this install without changing it: every pjman on the PATH and whether one shadows another, where the Claude Code plugin's marketplace reads from (this install, another, a folder that is gone, a versioned Homebrew folder) and the installed plugin's version against the tool's, Claude Code processes started before the plugin was last refreshed, the adapter's folder and the hook log's errors of the last day, the dashboard's process and whether it answers, the store's validation and pending migrations, the registered project folders, and, for a project that opted in to Entire (ext.entire.enabled=true), the entire binary, the repository's enablement, the login and that Entire's hooks run beside pjman's. One line per thing that is off, with the command that fixes it (--all shows what is fine too); exit 1 when anything is off. pjman init makes the fixes; doctor only reports, and what is Entire's to set up (entire enable, entire login) it names for the person and never runs

pjman validate [--json]
    check every record and every reference; errors are reported, never dropped (exit 1 on errors)

pjman fmt [--check]
    rewrite records in canonical form: field order, the YAML rule, repaired quoting (--check reports only, exit 1 when any differ)

pjman lift [--check]
    move every open, planning or active change up to what its plan says, as one batch (pjman undo reverts it): planning once it has a step, active once a step has started, review once every step is done. The same rule runs after every write; this is the backfill for a store written before it (--check lists the lifts only)

pjman migrate
    the one move the store still waits for, one commit, one event, pjman undo <commit> reverts it: the layout (every product a folder holding its features and changes, keys under the product), the foundation (every change and decision mapped into its shape, nothing dropped, each marked migrated until it is next written), then the stamp (pjman.yaml names the format the store is in, so a store from a newer pjman is refused by an older one)

pjman index [--json]
    read every file again (the index this machine keeps of the store is thrown away and rebuilt) and rebuild index.db: ids, reverse edges, conflicts (exit 1 on conflicts)

pjman query "<sql>"
    rebuild the index, then run a read-only SQL query against it; the answer is JSON

```

```
global flags: --store <path>  --writer <actor>  --session <session>  --created <date>  --json  --help  --version
environment:  PJMAN_STORE  PJMAN_WRITER  PJMAN_SESSION  PJMAN_HOME
exit codes:   0 ok · 1 refused or not found · 2 usage; with --json an error is {"error":{"code","message","tried"?}} on stdout
```

<!-- /commands -->

With `--session` (or `PJMAN_SESSION`) set, every write is refused until that session record exists: create the session first.

One writer at a time: every write command takes a lock on the store (a file under `~/.pjman/locks`) before it touches a file and releases it after its commit, so two sessions writing at once never commit each other's half-written records; a second writer waits a few seconds, then refuses naming the holder; a lock whose process is gone is reclaimed.

## The product tree

Three lenses onto the same changes in the library: **project**, where the code lives (a grouping of code shipped together, with one or more repositories), **feature**, what the product does, and **milestone**, toward what (a change of kind `milestone`, its plan its children and its progress their done count). The dashboard shows two of them, feature and milestone; a project is a chip on a card and a record on the getter page, not a place to stand. Project and feature sit under a product; a milestone lives in the work. A `product:<slug>` is the fixed root. Features are one nestable kind, `feature:<slug>`, any depth; the level names (feature, then capability, by default; `tree_levels` in pjman.yaml, or `levels` on the product) are labels, not kinds. Each level is defined by the question it answers and who asks it, not by size: a **product** is the thing with a name and users, asked about by everyone; a **feature** is what the product does for a person, nameable in a sentence a user would recognise, asked about by users, the top level of the map; a **capability** is a distinct behaviour a change can add, change or remove, asked about by builders and agents, the most specific node a change names, which is why capabilities nest. A product that outgrows one map sets its own levels (`area`, `feature`, `capability`); there is no industry standard to follow, so the definitions are the contract. Projects attach to the product (`product`), and nest too (`parent`). A change names the features it affects with an effect, `adds`, `changes` or `removes`, and a feature's status is derived from those changes (live once an adding change is done, retired once a removing one is), with an authored status shown beside it when they differ. `pjman tree` renders the tree with roll-ups; `pjman activity <key>` is the event stream of everything beneath a node, which is where health is read from: when it last moved, what got done, what is new, what is blocked, what waits on a person.

### Aspects

Some work is not one place on the tree: how text reads, how the app moves, a component reused across views. An **aspect** records it once, as its own small tree under the product (`aspect:<slug>`, nesting by `parent`), beside the features and never inside them. Its body is the base, the one source of truth. Each **place** (`aspect:<aspect>/<place>`) names one existing feature where the aspect applies; its body is the fork, only what differs there, empty when the base holds as it is. A place at a feature covers everything beneath it, and a place nearer a feature layers over one above it, so a place reads as the base, then the forks above it, then its own (`pjman show aspect:<aspect>/<place>`). Because places are links, the feature tree keeps one parent per node and nothing is counted twice. A change's context carries an Aspects section for the features it names: each aspect over them read in full, and the places beneath a broad feature one line each; a change that names the aspect itself (`--aspects "changes aspect:<slug>"`) carries the base and every place. Writing a base (`pjman set aspect:<slug> body=- < base.md`) prints every place it reaches with each fork, to be reconciled in the same batch. The store holds no shape for a base or a fork; the `aspect` skill shapes them by the kind of aspect.

Aspects are also noticed as the work goes. A decision whose thread reads as holding across the product ("every surface", "one component", "everywhere", "across the app") is a cue: while its change names no aspect and no aspect answers it (an aspect's base or fork names the decision, or a change that works on an aspect names it in its sections), the change's context lists it under **May be an aspect**, and `pjman decision` says so when the decision is opened or accepted. A cue is only ever a prompt to propose an aspect, or a place on one, as a decision; nothing is created from it.

## Trackers: Linear and GitHub

pjman never signs in to a tracker. The harness holds the connection (the Claude Code plugin declares Linear's MCP server; the person signs in there once) and reads tickets with the tracker's own tools; pjman is the translation layer. A project names its tracker and its team (`pjman set project:<slug> tracker=linear ext.linear.team=ABC`). `pjman sync linear --from <file|->` (or `pjman sync github --from -` for a project whose tracker is `github-issue`: the reader is the `gh api graphql` command that `pjman sync github` prints when run without `--from`, since `gh issue list --json` has no sub-issue parent; open maps to open or to the vocabulary's word for a label, closed to done, closed as not planned to dropped, a sub-issue's parent to the change's parent) takes the issues as JSON, in whatever shape the tracker's tools answered (one issue, a list, a page, or the tool result pasted whole), and applies them: each becomes a source record `linear:ABC-1234` with its observed state under `ext.linear`, and the change that binds it is created when none does, with the ticket linked in its Origin and a draft gist from its title; afterwards a sync writes the source and the binding, never the change's name, status or parent. Status on ingestion maps through the store's vocabulary by state name, then by state type, then the built-in map (triage and backlog → open, unstarted → planning, started → active, completed → done, canceled → dropped). Issues from another team are skipped and named; nothing is written back. Each run is a session by `agent:linear-sync`, one commit, one event per record. The translation does not depend on who held the connection: another harness, or a pushed feed, hands pjman the same JSON.

## The dashboard and the API

`pjman serve` serves the store over HTTP: the library's results as JSON under `/api/v1` and the bundled dashboard, a React app with one shell and two lenses: the product map (what the product is) and the roadmap (in what order it comes). The shell is a rail (product, lens, view, theme, person), a one-line top bar (the node's breadcrumb in this lens, presence, ⌘K to jump to any record) and two panes at desktop width, one column below 860px. A page is a node of the product tree (the product, a feature, a change) seen through a lens: `/feature/<key>` is the product map, features only with connectors from parent to child, state as a dot, and an overview in the record pane whose body follows the node's level (the product's portfolio, a feature's capabilities and work, a capability's work by intent); `/roadmap/<key>` is the roadmap: lanes on one horizontal axis, the features of the map as rows (nested, collapsible), left of now the past by time (a change is a bar from when it began to when it was done, in flight reaching the seam), right of now the future by sequence (a column per entry of the product's order, a milestone holding its children, later closing the list), dependencies drawn when an entry is focused, a warning where the order contradicts a dependency or a date, and drag to reorder (one of the app's writes). A milestone selected is its page: a ring, the next line first, the children as a checklist, the decisions, the features touched. Views are a search param (`?view=tree|lanes|inbox|bugs`): lanes are the work beneath the node grouped by status, by milestone or by who moves it next (`?group=status|milestone|actor`); the inbox lists every change that needs a person (a decision proposed, in review, blocked) with its asks beneath it; bugs is the queue beneath the node, worst first then oldest, grouped by what is lost, each listed once at its home (the rail counts it only while a product or a feature is out); activity is a tab of the record pane. Done changes and retired features are hidden until asked for (`?done=1`, `?retired=1`); the window is 14 days (`?days=`). A link opens a node in the current lens when it lives there, else in its home lens. A feature's short `name` (one to three words, `--name` on `pjman new feature`) is what trees, chips and crumbs show; the title stays the sentence. Themes are token files under `ui/src/themes` (Graphite is the default; Paper, Nord, Catppuccin, Tokyo Night and Gruvbox ship) picked in the rail and remembered. A session's page (`/session/<id>`) follows what the session is on; `/get/<ref>` opens whatever a reference resolves to.

The API is the contract any UI can build on: the page as data (`/scope?lens=&key=&days=&done=&retired=`, with the tree, the flat changes, the roll-up, live sessions, the decisions waiting beneath the node, the recent events, the open bugs beneath it worst first, and the roadmap: the product's sequence as it falls in the scope, what comes after it, and where the order contradicts a dependency or a date), records by key (`/records/{kind}/{rest}`, `…/neighbourhood`), the getter for anything (`/resolve?ref=`), the references in a text (`/refs?text=`), the product tree (`/tree?key=`), the activity beneath a node (`/activity?key=&days=`), a session's view (`/sessions/{id}/view`), a project's board (`/projects/{slug}/board`), the listing (`/records?type=&status=&kind=&project=&product=&parent=&feature=`, the filters of pjman ls), the store (`/store`) and the stream (`/events?since=`, live with `Accept: text/event-stream`). Every read takes `at=` (an event's sequence number, or an instant that resolves to the last event at or before it) and answers as of that moment: the records at the event's commit, read from the store's history without touching the working tree and cached by commit, the stream cut after it, the clock set to it; such a response carries `moment` ({seq, at, commit}), and `/events?since=&until=` lists the events between two points. In the app the cursor is the `at` search param: every query carries it, the page holds still at that moment while the stream keeps running, and a chip in the top bar says what it resolved to with the way back to now. Every response carries `seq`, the stream position, in the body and in `X-Pjman-Seq`; errors are `{ error: { code, message, tried } }`, with the codes the CLI uses (not-found 404, ambiguous 409, bad-request 400). `GET /api/v1` is the index as data: every route with its method, path, query or body and purpose. One style throughout: a collection's member is named in the path (`/records/{kind}/{rest}`, `/products/{slug}/…`, `/projects/{slug}/…`, `/sessions/{id}/…`), a view over any record takes it as `key`, and filters are named as the CLI's flags. The API reads, and writes through three routes, each the same function the command calls, as the configured person: `POST /order` (`{change, before|after|first|last|later}`), the dashboard's reorder; `POST /decide` (`{decision}`), a proposed decision decided, which wakes the sessions bound to its change; and `POST /reopen` (`{decision}`), its reverse, back to proposed. A proposed decision shown with its text has Accept, which asks Confirm in place before it writes; a decided one has Reopen on its change's Decisions tab. The server writes as the person even when a session's shell started it. The app's architecture (three kinds of state with one owner each, feature-sliced folders with enforced import boundaries, contract types from the tool's declarations) is in `ui/README.md`.

The server answers only its own pages and the person's own tools (decision local-server-cross-origin/who-may-call): a request's Host must be a loopback name, the bound address or any `*.localhost` name (the port is not compared, so a proxy such as portless passes), a request that carries an Origin must come from such a name, a write must say `Content-Type: application/json`, and no CORS header is ever sent, so a page on another site reads nothing and writes nothing and a site rebound to the address is refused by its Host. A refusal is 403 `forbidden-host` or `forbidden-origin`, a write in another type 415 `unsupported-media-type`; curl and the CLI, which send no Origin, are unaffected.

The app lives in `ui/` (React, Vite) and builds into `dist/ui`, which ships with the tool (`npm run build:ui`); the runtime has no UI dependency. For development, `npm run dev` builds the tool and runs this checkout's own `pjman serve` and the app's Vite server under [portless](https://github.com/vercel-labs/portless), each at a stable name: `http://pjman.localhost:1355` for the app (which proxies `/api` to the server) and `http://api.pjman.localhost:1355` for the API, with the branch in front in a linked worktree (`http://live-sessions.pjman.localhost:1355`), so worktrees never collide and nobody picks a port. The proxy is plain HTTP on 1355 and starts itself on first use, with no root and no trusted certificate; a server change needs a restart, the app reloads itself. `npm --prefix ui run dev` alone still proxies `/api` to `PJMAN_SERVE`, else the installed dashboard on 7331. `pjman serve --static <dir>` serves a different app on the same API.

## Rules the tool enforces

- **References are keys** (`person:vinh`, `project:pjman`, `change:schema`, `decision:schema/keys`, `linear:ABC-1`, `file:README.md`). Projects, changes, decisions and sessions must exist; sources and actors need no record.
- **The YAML rule:** any scalar containing `: ` or `#`, or starting with a special character, is quoted. `validate` reports; `fmt` quotes.
- **A change and a decision read as a ladder.** A name (one to four words), a gist (one line), then the foundation in full: a change's sections in order of depth (Origin, Intent, Done when, then Scope, the plan as steps, Open questions, Blocked on, Notes), a decision's append-only thread. Status, progress, the next step and what waits are derived. The name and gist record the foundation they were written from (`rungs_from`); written without them, the foundation leaves them stale, and the context says so. A record mapped by `pjman migrate` from the old shape (title, summary, next, Decision and Why) carries `migrated` until it is next written through the tool.
- **A decision is decided by a person.** An acceptance is an entry in its thread by a `person:`; an agent never accepts. `supersedes` marks its targets `superseded`, at creation or later through `pjman set decision:<k> supersedes=<key>,…` (a decision made later retires the proposals it overtook; the list only grows, a target another decision already supersedes is refused).
- **A source binds at most one change.** A second bind is refused on write and reported as a conflict on hand edit.
- **Nothing is dropped.** An invalid record is reported with its path and reason; a reference to it is "resolved, invalid", not "missing".
- **Extensions** go under `ext.<owner>.<field>` and are never validated.

## The Claude Code adapter

`adapters/claude-code/` is a plugin: seven hooks and four skills. Every session starts from `pjman context`, binds to the change the prompt names, records observed edges for the files it writes, and leaves a log line per turn that acted. `pjman init` installs it from the installed package, at the path that survives an upgrade (under Homebrew, `$(brew --prefix)/opt/pjman/…`); run again after a switch between installs (npm to Homebrew, a removed copy), it points the plugin at the one it runs from. After an upgrade the plugin refreshes itself at the next session start. The adapter keeps its own files (the hook log, each session's state, the docks) in `~/.pjman/claude-code/`, so removing the plugin loses none of them. The manual routes are in [adapters/claude-code/README.md](../adapters/claude-code/README.md).

```
/plugin marketplace add vinhvanvu/pjman
/plugin install pjman@pjman
```

## Development

```bash
git clone https://github.com/vinhvanvu/pjman.git && cd pjman && npm install
npm test                            # the tool's tests; cd ui && npx vitest run for the app's
npm run dev                         # this checkout's own server and app at http://pjman.localhost:1355
npm run install:local               # install this checkout's build as the pjman on this machine
```

`npm run install:local` installs the tool as a copy of a built package, never a link to the checkout: it builds, packs, installs globally, points the Claude Code marketplace at the installed copy and refreshes the plugin, and restarts the dashboard when one was running. Run it again after every merge to main; a session's half-built checkout is then never another session's tool. When the installed tool asks for a store migration, run `pjman migrate` after the install until it reports nothing to migrate.

Work on a change happens in a git worktree named for it, which the Claude Code adapter creates; pjman itself is built with pjman, and its own record is the first store.

## Releases

```bash
npm run release -- --dry-run        # what the next release would be, and its changelog entry
npm run release                     # the release, from main: patch, minor or major derived from the record
npm run release -- minor            # a typed level overrides the derived one
```

A release is derived from the record, never from commit prose. The script reads every first-parent commit on main since the last `v*` tag and resolves each to a change by the trailer a merge carries, `(change:<slug>)`, or by the merged branch's name (`worktree-<slug>`); what each change is comes from the store. A bug (`kind: bug`) is a patch; a change that names a feature it adds, changes or removes is a minor; a change naming no node is a patch; a store migration the release ships makes it at least a minor; the highest level wins, and major is typed only. A commit resolving to no change is listed under Also and counts as a patch, so nothing is dropped silently. The script prints that derivation, then stamps the version into `package.json`, the lockfile and the plugin manifest, writes the entry into `CHANGELOG.md` (one line per change, its name and gist, grouped Added, Changed, Fixed, Removed, Store, Also), commits, tags `v<version>` with the entry, builds, packs, pushes, creates the GitHub release with the tarball attached and the entry as its notes, publishes the same tarball to npm, writes the Homebrew formula for it into the tap (`vinhvanvu/homebrew-pjman`, `Formula/pjman.rb` from `scripts/pjman.rb`: the package by its registry URL and checksum, so `brew install` and `brew upgrade` follow the release), and records the release in the store (`release:<version>`, the changes it ships). It refuses off main, on a dirty tree, on an existing tag, with nothing since the last tag, with `gh` or `npm` signed out, or with the tap out of reach. From the push on, a step that fails prints exactly what is left to do by hand.

A store migration ships in the release that introduces it: its `since` in `src/ops/migrate.ts` is the next version, and the release refuses a move whose `since` is any other.

## License

Apache License 2.0. See `LICENSE` and `NOTICE`.
