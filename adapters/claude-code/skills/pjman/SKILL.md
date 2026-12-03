---
name: pjman
description: >-
  Working in a project that has a pjman store (`pjman where` succeeds). Use before starting, resuming or handing off
  work on a change, and before any choice that forecloses options: read the change's context, open a decision
  `proposed` before acting, keep the plan's steps true. Prescribes what gets recorded, never how the work is done.
---

## What the store is

A pjman store holds the project's structure: changes (units of work), decisions (what was chosen and why),
sources (tickets, PRs, docs, files), sessions (runs like this one) and actors. The session-start hook has
already put `pjman context` in front of you; this run's records carry `session:<id>` automatically.

Every write goes through the `pjman` command. Never edit a file under the store directly.

Keys are a namespace and a slug: a feature, a change and a decision are keyed under their product
(`change:<product>/<slug>`, `decision:<product>/<change>/<slug>`); people, projects, sessions and sources are keyed
in the store. Inside this project the slug alone names a record (`change:<slug>`, `feature:<slug>`), and that is how
the context prints them; write the full key only for something in another product. JSON output carries full keys.

## What a record is made of

A change and a decision read as a ladder (decision record-foundation/the-ladder): a **name** (one to four words:
which one in a crowd), a **gist** (one line: what it is and why), then the **foundation**, written in full and never
summarised. A change's foundation is its sections, in order of depth: **Origin** (where the work came from, as it was
said: the person's words quoted, or the key of the ticket, change or decision it came from, linked and never copied),
**Intent** (the need, and for whom; it opens with the need in a sentence or two), **Done when** (the outcome that
closes it), then as the work reaches them **Scope** (in, and deliberately out), the **plan** (steps as data, through
`pjman step`), **Open questions**, **Blocked on** (an outside blocker; a blocking change is `depends_on`), **Notes**.
A decision's foundation is a **thread**, append-only: the question, criteria, options with their case, the
recommendation with its reasoning, the person's comments in their own words, rejections, the acceptance. Status,
progress, the next step, what waits on whom and what happened since are derived; never write them as text. There is
no title, summary or next: a title is a name or a gist, a summary is the Intent, next is the plan's first open step.

The name and gist are written from the foundation. A write to Origin, Intent or Done when (a decision's question,
recommendation or acceptance) without them leaves them **stale**, and the context says so: rewrite them in the same
write. An ingested or migrated record says what it still **needs** (name, gist, intent, done when): write those before
working it.

## Rules

1. **Read before acting.** When a change is named or implied, run `pjman context change:<slug>` first. It is the
   record of what was decided, what was tried, and where the plan stands. Given a ticket, a URL or a file instead, run
   `pjman get <it>`: it finds the change through the graph. The context is the change's own record; what came
   before on the same part of the product is not in it. When the work needs that (what was built on this node and
   the ones above it, what was decided there and what it linked), reach for it: `pjman history change:<slug>`. It
   answers as an index (each node's counts, its changes a line each); ask for more with `--decisions`, `--sources`
   or `--all`, narrow it with `--match <words>` or `--node`, and read the one record you want by its key. Its **Aspects** section, when there is one, is the
   contract the work is done under (how text reads, how the app moves, a shared component): follow the `aspect`
   skill for it, and for anything that creates or edits an aspect. Its **May be an aspect** section lists decisions
   on the change that read as holding across the product while no aspect answers them: propose one (below).
   Whenever the person states a rule for every surface, or the work builds one thing several views draw, that is an
   aspect too: unless one covers it, propose it in the same turn as a decision with the base and places drafted, and
   create it only on the go.
2. **Open a decision `proposed` before acting on a choice that forecloses options** (a data model, a boundary, a
   dependency, a scope cut, anything a later reader would ask "why?" about), with the options laid out and one
   recommended:
   ```
   pjman decision <change-slug>/<decision-slug> --name "…" --gist "<what is being decided, in a line>" \
     --question "…" [--criterion "…"]… --option <id>="<one line: what it is>" --option <id>="…" \
     [--case <id>="<its points, one per line: what it gives, what it costs, what it rules out>"]… \
     --recommend <id>="<why it beats the others, in a line>"
   ```
   The views draw a decision in that order: the name, the gist, the options one line each with the recommended one
   marked once and its case as bullets, then the why. So the gist never restates the recommendation, an option's text
   is one line, and its case is points, short enough to read on a card. It is created `proposed`. The same command
   adds to it later: a reframed `--question`, a new `--option`, the same `--option <id>` again to restate it (its text
   and case replace the earlier ones; the thread keeps both), the person's words as `--comment "…" --by
   person:<handle>` (with `--on <id>` when they are about one option, so the views draw them beneath it), `--reject <id>="why"`, a moved `--recommend`; large ones as JSON on stdin (`--from -`). A question laid out for the person with options to choose from is such a choice, wherever it comes up: the open
   questions a proposal ends on, a fork met mid-build, a question put through the harness's own prompt. Open each as
   a decision in the same turn it is asked, with its options and one recommended, and never leave it as chat; a reply
   that asks the person to choose while no decision was opened or added this turn is sent back once by the harness to
   record them. A question that is not a choice (a fact only the person knows) is asked as it is. **Never accept a
   decision on your own judgment**; deciding is the person's. Say in your reply that a decision is open and what you
   recommend. **When the person decides in chat ("agreed", "go", "accept
   it"), that is the decision: record it at once**, never hand them the command:
   `pjman decision <change>/<slug> --accept <id>="<their words>" --by person:<handle> [--revisit "<when to look again>"]`.
   The agreement also covers what follows from it: the build, the merge once reviewed (rule 8: in the session, waiting
   on its gates), the install, the worktree's removal, the change's status. Carry that chain out and report it; an approval that repeats one already given
   ties up the person. Ask only for what the agreement did not settle. A change or a decision that spawns new work
   is the new change's Origin.
   **Name what a decision rests on.** A decision that only makes sense given an earlier one on the change (the
   backfill given the uid type) names it: `--depends-on <decision>` when it is opened or later. The change's **key
   decision**, the one the rest of the change is built on, is derived from that tree: the decision the most others
   rest on, the earliest on a tie; never written. While no decision on the change has dependents, mark a decision
   that stands alone yet plainly decides the change key by hand, with the reason against the bar (decided
   differently, it would be a different change; most of the plan rewritten, not adjusted):
   `pjman decision <key> --mark-key "<why>"`, `--unmark-key "<why>"` to take it back. One per change; marking
   another moves the mark. Most lone decisions are not key; mark none rather than a minor one. Once a tree forms
   it decides, and context names a hand mark it leaves out: name the missing edge or unmark it.
3. **Keep the plan true.** The plan is steps written only through commands: `pjman step <change> add "…" "…"` (each
   quoted text a step, one commit; or `--step "…"` on `pjman new change`), `start <n>`, `done <n>… [--note "…"]`,
   `drop <n>`, `note <n> "<where the work stands>"`, `edit <n> "…"`, `move <n> --before <m>`. Before
   you stop on a change, leave the plan where the work stands: the step in progress noted, the next one first among
   the open ones, an outside blocker in `blocked-on=…`, and the status if it moved to `blocked` or `dropped`;
   `planning`, `active` and `review` follow the plan by themselves (a step added, a step started, a file written for
   the change, the last step done), and `done` is set once the branch is merged. Whoever resumes reads the next step,
   not a handoff paragraph.
4. **Run the plan to its end.** Once the person has given the go, the whole plan is the work, not its first step: do
   not end a turn with steps open to report progress, to ask whether to continue, or because the turn has been long.
   A change rests only where its record says so, and `pjman rest <change>` says whether it does: a decision you
   opened `proposed` waits on the person; a blocker is recorded (`blocked-on=…`, or a dependency not done); or every
   step is done and the work is committed on the worktree for review. Where the change is to be landed in the session
   (rule 8), the plan's end is not the stop: the review, then the landing, are the work left, and it rests only once
   landed or at a gate a person passes (`pjman rest` answers for the record, which says `review`; the landing is
   yours). A question that comes up
   mid-build is a decision, opened in the same turn (rule 2); then the build goes on around it where it can, and
   stops at it where it cannot. A stop anywhere else on a turn that wrote code is refused once by the harness, which
   names the open steps and these ways out; if the person asked you to stop there, leave the plan where it stands
   and end the turn again.
5. **A new unit of work is a change, filed through intake.** Follow the `intake` skill first: `pjman intake "<the
   request>"` shows what already exists (duplicates, the nodes it may alter, the milestones, the order's tail); then
   ```
   pjman new change <slug> --name "…" --gist "…" --origin "<the request in the person's words, or the key it came from>" \
     --intent "…" --done-when "…" [--scope "…"] [--open-questions "…"]
   ```
   with its answers; the tool binds this run to the change it
   creates. Otherwise a session binds only from what it does: a change the person's prompt names (one; a prompt naming
   several binds none), its branch. Never from your reply, and a write to a change does not bind it. Reading a change's
   context (`pjman context change:<slug>`) moves the session's focus, which the dock follows, so read it when the
   conversation moves to another change. Name the change as `change:<slug>` in your reply so the person can too. When
   the work is a change you did not create and the prompt did not name, bind it: `pjman session bind <session-id>
   change:<slug>` (the id is in the session-start context); one bound in error is backed out with `pjman session unbind`.
   One edge observed in error (a branch or a pull request that is not the change's, which can make its `branch:` line
   wrong) is taken back alone, the binding and every other edge kept: `pjman session unobserve <session-id> links
   change:<slug> branch:<name>` (`pjman show session:<id>` lists what it observed). Each session holding the
   edge takes its own back, and the command names the ones left and how to put the edge back.
   Work that belongs to no change (a review, a backlog pass, a planning chat) is still recorded: the session is named
   with a kind, `pjman session name <session-id> "<one to four words>" --kind review|backlog|chat|other` (a kind the store lacks is
   created; `pjman ls session-kind` lists them). A PR the person's prompt names does this by itself; name the session
   yourself as soon as the person's words make the work clear, and it keeps the name if it later binds a change.
   On every prompt the harness hands you the brief: what others changed on your bound change, its milestone, its
   decisions and its dependencies since your last brief, and other live sessions near it. Act on what it says.
6. **Things outside the store are sources:** link them by key (`--links file:path`, `github-pr:owner/repo#1`,
   `url:https://…`); a record for a source is optional. The key says what a source is; the field says the part it
   plays on the change: `binds` the one primary (the ticket the change is, shown as its `index:`), `delivers` the pull
   request that ships it, `design` what it is built to (its context says to open it before building), `links` the
   rest. The code a capability is built from is a source of its own
   (`code:<project>/<path>`): a change's context lists, under Code, the files of the capabilities it names. Read
   those before searching. When a search finds a file that implements one of them, link it then
   (`pjman code link <capability> <path>…`); when a listed path is gone or wrong, fix it then (`pjman code mv <old>
   <new>`, `pjman code unlink <capability> <path>`). The merge keeps the counts; you keep what you found.
7. **Nothing harness-specific in a record.** No tool names, model names or session mechanics in titles, summaries or
   decisions. Those belong to this adapter.
8. **One worktree per change; the harness makes it, you name it, you clean it up.** Before the first edit on a change,
   enter a worktree named for it: the name is the change slug (`pjman context change:<slug>` shows it on the `branch:`
   line; `pjman new change` prints it), the harness creates the worktree and its branch (`claude --worktree <slug>`, or
   the enter-worktree tool in a running session). A session on a branch so named is bound to the change at start, with
   no prompt. Two sessions on one change share its worktree. When you stop, leave the worktree clean or committed so the
   harness can remove it on exit. **Land it in the session.** When the change is ready to land, the person's go on the
   work covers the landing: merge with `pjman merge <change>` without asking, and never leave it for the person to
   click on the forge or the Trail. Ready means, by how the project is reviewed (`ext.review.mode`): `auto`, the
   review has ended with nothing holding the merge (`pjman review <change>` says so); `request` or `off`, the person
   has given their go on the finished work (or asked for a review, and it has ended). It merges the branch into the
   base and sets the change done; in a project that opted in to Entire the merge is the change's Trail's, whose gates
   decide; `entire trail merge --branch <branch> --dry-run` names what blocks. A gate still running (the branch's
   checks in progress) is waited on: poll it in the background, every half minute or so, for up to half an hour, then
   run `pjman merge` again; a gate still pending past that is said with the Trail's URL, and the change rests there.
   What fails on the branch is the work's: a failed check (read why, fix it, push, wait again), a branch behind its
   base or in conflict with it (merge the base in, resolve, push, wait again). What is not the branch's is said, not
   waited on: the base branch's own checks failing, and a gate only a person passes (an approval, where the project
   requires one); say it with the Trail's URL, and the change rests there until it clears. Never
   merge around a gate by hand, never bypass one, and never approve: the approval is the person's, on Entire. A merge
   made elsewhere (a pull request merged on the forge, squashed or rebased) is followed by itself: `pjman sync git`
   sets its change done. Then, in the same session, run what the project's own instructions say follows a merge (its
   install, a store migration) and remove the worktree and its branch (`git worktree remove <path> && git branch -D
   <branch>`), and report the landing; the session-start context names any
   worktree whose change is done and whose branch is merged, so a leftover is seen the next time someone sits down.
   pjman creates and removes no worktree itself.
   In a project that opted in to Entire (`pjman where --json` says `entire: true`) a change's Trail on Entire follows
   the change by itself: created with the change's branch when its first step starts, its body kept to the change's
   intent, done-when and accepted decisions, marked ready when the last step is done, closed when the change is done
   or dropped. Creating a Trail publishes the change's branch on origin: the command that did it prints
   `entire: pushed <branch> to origin`, which you relay to the person. **A change you work always has its Trail, and
   starting it is never asked for:** the opt-in was the person's yes. A command run on the change starts it (a step
   started, `pjman review <change> --run`); where the change you are working still has none, start it
   yourself with `pjman sync entire --start <change>`, in the same turn. `pjman sync entire` alone starts none: it
   names each branch that has none, for whoever works that change. Nor is the merge asked for: once the review has
   ended with nothing holding it, `pjman merge <change>` follows, and only a gate a person passes on Entire waits.
   `pjman context` shows it under Trail (phase, gates, open findings). Push the branch as the work lands,
   so the Trail shows it; never run `entire trail approve`, `entire login` or `entire enable`, which are the person's,
   and never merge past a gate. A line `entire: pending (…)` means Entire did not answer: the write stands, and
   `pjman sync entire` takes it up again.
   A review is pjman's own, with or without Entire: `pjman review <change>` prints what to judge the branch by (the
   done-when, the decisions accepted and the options turned down, the branch's diff), and each thing found is filed
   with `pjman review <change> --finding "…" --severity high|medium|low --kind intent|drift|correctness [--file <path>
   --line <n>]`, then settled with `--resolve <n>` or `--dismiss <n> --note "why"`. A finding holds the merge when
   it is of high severity (wrong in normal use, or data lost) or of kind intent (the done-when is not met): its fix
   is re-reviewed, so never raise a severity to be heard and never lower one to pass. **Every finding is the
   change's own, whatever its severity**: fix each on the change's branch, in the same commits as what holds the
   merge, and resolve it; dismiss one that is not a fault, with why. `pjman merge` refuses while any finding is
   open. One is deferred only when the person says so in so many words, never on your judgment: `pjman review
   <change> --defer <n> --note "<why, as they said it>" --by person:<handle>`; it stays on the change as deferred.
   A finding that is a choice for the person is a decision, opened proposed, and the merge waits on it.
   The review is a loop with an end, and the session that wrote a change does not review it. One full review: three
   fresh agents with no part of your conversation, one per lens, each told only to run `pjman review <change> --lens
   intent|drift|correctness` and do what it says (hand them the command, never your account of the work: the
   command records that the lens went out, and a round is not closed without its lenses); then `pjman review <change>
   --reviewed` closes the round. Fix every finding, commit, and settle each.
   Where one held the merge, one re-review of the fix alone follows (`--lens fix`, one fresh agent; `--reviewed`
   again); what it finds is fixed on the branch too, and no fix is reviewed after that. The review has ended once
   no finding is open; a finding that still holds after the re-review is the person's to settle. Never start a
   third round, and never make a follow-up change, branch, Trail or pull request for what a review found: the tool
   makes none by itself, and `pjman review <change> --follow-up --note "<why>" --by person:<handle>` moves what is left to
   `<change>-follow-ups` only when the person asks for one, in so many words. A change worked on again after its review ended, its plan run to its end
   once more with new commits, is due again: that is a new pass with its own two rounds, and the tool says so. How a project is reviewed is a line on its
   record, the person's to set: `ext.review.mode` is `off`, `request` (the default: review when asked) or `auto`,
   where a change reaching review is reviewed without being asked: the command that finishes the plan says so,
   `pjman rest` holds the stop, naming what moves the review on, until it has ended, and `pjman merge` refuses a
   change not yet reviewed. Where the project reviews every change, review before landing; where the
   project opted in to Entire the findings go onto the Trail and hold its merge until resolved, and what is posted on
   the Trail (by Entire's own review, or a person) is read onto the change by each sync and by `pjman merge` before it
   merges: Entire lists a Trail's findings only while its branch is open. A round handed to Entire's review
   (`pjman review <change> --run`) is closed only once what it posted was read: with no Trail the command starts one
   and says the branch was pushed, and only where one cannot be started (it says why) is the review not run; where
   the read fails the round stays open,
   the review stays due, the command exits 1, and `pjman review <change> --reviewed` reads the Trail and closes it.
   Where Entire will never list it (the Trail closed or merged), hand the round to reviewers of your own (`--lens`),
   whose record takes the place of Entire's.

## Tickets

The project may name its tracker (`pjman where --json` shows `tracker`). A Linear ticket is reached through the
harness's own Linear MCP connection (this plugin declares it; the person signs in once with `/mcp`); pjman never
signs in anywhere. When a ticket is named, or the project's board should reflect the tracker:

1. Read it with the tracker's tools (Linear: `get_issue` for one, `list_issues` for the team; GitHub:
   the `gh api graphql` command that `pjman sync github` prints when run without `--from`; it carries sub-issue
   parents, which `gh issue list --json` does not) and hand pjman the answer,
   as JSON, exactly as the tool returned it (`pjman sync github --from -` for GitHub):
   ```
   pjman sync linear --from - <<'EOF'
   { …the tool's result… }
   EOF
   ```
   pjman makes the source (`linear:ABC-1234`, observed state under `ext.linear`) and, when no change binds it yet, the
   change: its Origin links the ticket, its gist is a draft from the ticket's title, and it says what it needs. pjman
   is the source of truth (decision record-foundation/pjman-is-the-source-of-truth): the ticket is one more source,
   often inaccurate or unfounded, so read it as input and write the change's name, intent and done-when from your own
   analysis before working it; status and parent are pjman's, and later syncs touch only the source and the binding.
2. Then `pjman get ABC-1234` or `pjman context change:abc-1234` and work as usual. A ticket named in the prompt binds
   its change when the store has one (for a GitHub issue the hook reads it with gh and syncs it itself); otherwise the
   hook tells you to read and sync it, and the sync creates the change. A pattern match alone never creates a record.

## People

A person is a record (`person:<handle>`), one per human: their role (their job), the accounts they hold
(`github-user:`, `linear-user:`, `email:`, `git-author:`), and their ties, each a typed edge held on the person
(decision people-in-graph/typed-ties): a **stake** on a product or feature (owner, contributor, reviewer, stakeholder),
inherited by every node beneath it until a nearer one names its own; a **part** on a source, a change or a decision
(author, assignee, reviewer, requested-by, mentioned). A word the store lacks is added on first use.

- **Someone is named in the conversation:** `pjman person "<their name>" [--role <job>] [--account <account>]` finds
  them (by an account, the handle, an alias or the full name) or creates them. When it lists candidates (several
  people, or only a first name matching), name the one meant by key, or pass `--new` when it is someone else; ask the
  person only when nothing said tells them apart.
- **What is said ties them:** `pjman tie <person> <type> <key> --said` when the conversation states it ("Sam owns
  checkout", "Priya wrote the design doc"), never from a passing mention ("ask Sam about checkout" ties no one). When
  the person sets one outright, drop `--said`: a type set outright on a target overrides what was said of it there.
  `--remove` takes a tie back; `pjman undo` reverts any write.
- **Who to reference:** `pjman people <change>` (also under People in its context) names the stakes on the nodes it
  names and the people tied to it: the ones to tag on its pull request and in messages. `pjman people <node|source|person>`
  reads the rest; a synced ticket's assignee and author reach their person through the account.
- **Before tagging or messaging someone:** `pjman people person:<handle>` is their dossier, read live from what the
  store holds (nothing ingested): their stakes, the open changes they are on and how, the tickets naming their
  accounts, the decisions they took part in, when they were last in the store. Open one source by its key only when the message
  needs it.

## The product tree

What the product *is* lives in a tree beside the work: a `product:<slug>` at the root, `feature:<slug>` records nested
beneath it (`--product` for a top-level feature, `--parent` below; the level label comes from the template, feature then
capability, or `--level`), projects attached to the product (`pjman set project:<slug> product=product:<slug>`).

The levels are defined by the question each answers and who asks it, never by size. **Product**: the thing with a name
and users; asked about by everyone. **Feature**: what the product does for a person, nameable in a sentence a user
would recognise; asked about by users; the top level of the map. **Capability**: a distinct behaviour a
change can add, change or remove; asked about by builders and agents; the most specific node a change names. A
capability may hold capabilities (anything deeper keeps the last label); a product that outgrows one map may set its
own levels (`--levels area feature capability`). File by these definitions: a new behaviour inside a feature is a
capability beneath it, not a new feature; a thing a user would name on its own is a feature. A change names the features it adds, changes
or removes: `--features "adds feature:<slug>"`, `"feature:<slug>"` (changes), `"removes feature:<slug>"`. Name the most
specific node, the capability rather than the feature above it; state rolls up. A feature's state is derived from those
changes (live once an adding change is done, retired once a removing one is), so prefer the verb to writing a status.
A milestone is a change of kind milestone (`--kind milestone`), named so at filing: its children (`--parent` on each) are its plan, its
progress is the work beneath it done (counted through any milestones among its children), it takes no steps of its own, and a change named as a parent must be one (a change that has grown into a goal is made one
where it stands: `pjman set <change> kind=milestone` files each open step as a child change, which then needs its name,
intent and done-when, and keeps the finished steps as its earlier steps); goals such as a release or a
second user are milestones, not features. `pjman tree [product:…|feature:…]` renders the tree with roll-ups; `pjman activity <key>` the events
beneath any node. Create a feature only when the person names a capability; a ticket label is not a feature. Give it `--name`, one to
three words: the label trees and chips show (the title stays the sentence). When `pjman context` opens with "no product
map", the map comes with the first change filed, through intake and by what the repository holds: docs or code, and the
`map` skill surveys, proposes the whole tree in a proposed decision and applies it only on the go, as one batch, the
change named as the first it houses; a bare repository grows its map from the work instead, a capability under the
feature it correlates to per change, until "map outgrown" offers a regrouping, which only the person asks for.

## Commands you will use

```
pjman help [<entity|command>]           the surface by entity (product, feature, project, aspect, change, step, decision, source, actor, session, release), each with its create, read, list, update, delete, rename
pjman context [change:<slug>] [--all]   this project's board (--all: every project), or one change with its decisions, sources and sessions
pjman get <ref>                          anything in (key, ticket id, URL, file path, slug): the record, its edges, and every change in reach
pjman sync linear|github --from -        apply tickets observed through the tracker's tools (JSON on stdin)
pjman refs <text>                        every reference in a text (a change, a ticket in any shape, a URL) and the change it leads to
pjman ls <entity> [--status s] [--parent <ref>] [--feature <ref>] [--kind bug]   e.g. ls decision --status proposed: what is waiting on a person
pjman show <ref>                         one record as stored
pjman new change|source …                create (refused if it would not validate): a change with its name, gist, origin, intent, done-when [--step "…"]…
pjman decision <change>/<slug> …         a decision at any size, one commit: created, added to, accepted by the person, reopened
pjman step <change> add|start|done|drop|reopen|note|edit|move …   the plan, steps as data; several texts or numbers in one commit
pjman order [<product>]                  the roadmap's order; with <change> --before|--after|--first|--last|--later, a move in it
pjman new product|feature …              the product tree: a root, then nested features
pjman tree [<product>|<feature>]         the product by features: levels, derived status (--depth gist: backlog by project)
pjman activity <ref> [--days 14]         the events beneath a node and what they say: last moved, done, new, blocked, waiting
pjman history <change|feature> [--node] [--decisions] [--sources] [--all] [--match <words>] [--dropped]   what came before on that part of the product, as an index by node: the changes on the node and on each parent, their decisions and sources when asked for
pjman set <ref>... field=value | list+=item | list-=item   authored fields: name, gist, status, links, binds, delivers, design; the sections origin, intent, done-when, scope, open-questions, blocked-on, notes; several records in one commit
pjman rm <ref>... [--detach]             remove records created by mistake; refused while anything refers to one
pjman mv <kind>:<old> <kind>:<new>       rename a change, a feature, an aspect, a decision… (the old slug stays an alias); every reference follows
pjman whoami                             who the person is: the configured actor and their record
pjman apply - --for <key>                many writes as one commit, the commands one per line on stdin; pjman undo reverts it
pjman note <change|session:<id>> <text>  a note to whoever works a change, or to one session; it arrives in full in the next brief
pjman person "<name>" [--role …] [--account …]   find the person a mention names, else create them
pjman tie <person> <type> <key> [--said] [--remove]   a stake on a map node or a part on anything else, held on the person
pjman people [<person|node|change|source>]   who is on it (a change: who to reference); a person read whole
pjman validate                           run before committing a store that lives in the project
```

A record argument takes a key or the slug alone; a slug two records share is refused naming both, so name one by its
key. A refusal says what was tried and exits 1; a usage error exits 2; with `--json` an error is
`{"error":{"code","message","tried"}}` on stdout.
