// Find (change:brief-on-disk, decision brief-on-disk/find): what the brief and a read at depth did not reach, by its
// words. Ranked by the store index's full-text table; read from the records when the index is off or cannot open.
import type { Loaded, Rec } from '../store/records.js';
import { findInIndex, textOf } from '../store/store-index.js';
import { words } from './intake.js';
import { effectsOf, live, structuralParent } from './tree.js';
import { lineOfRow, row } from './view.js';

export interface FindOpts {
  kind?: string;
  /** A resolved feature key: records on it or beneath it. */
  feature?: string;
  status?: string;
  limit: number;
}

/** The records carrying the text's words, best first; filters are applied before the limit. */
export function find(loaded: Loaded, text: string, opts: FindOpts): Rec[] {
  const ask = words(text);
  if (!ask.length) return [];
  const byPath = new Map(loaded.records.map((r) => [r.path, r]));
  let ranked: Rec[];
  try {
    if (process.env.PJMAN_INDEX === '0') throw new Error('index off');
    ranked = findInIndex(loaded.store, ask).flatMap((p) => byPath.get(p) ?? []);
  } catch {
    // shortcut: without the index a match is ranked by how many of the words it carries, not by bm25
    const scored = loaded.records.map((r) => {
      const hay = textOf(JSON.stringify(r.parsed)).toLowerCase();
      return { r, n: ask.filter((w) => hay.includes(w)).length };
    });
    ranked = scored
      .filter((s) => s.n > 0)
      .toSorted((a, b) => b.n - a.n)
      .map((s) => s.r);
  }
  const on = opts.feature ? beneath(loaded, opts.feature) : undefined;
  return ranked
    .filter((r) => r.valid)
    .filter((r) => !opts.kind || r.type === opts.kind)
    .filter((r) => !opts.status || row(r).status === opts.status)
    .filter((r) => !on || on(r))
    .slice(0, opts.limit);
}

/** Whether a record sits on a feature: the feature and those beneath it, a change naming one, a decision on such a change. */
function beneath(loaded: Loaded, feature: string): (r: Rec) => boolean {
  const under = (rec: Rec | undefined): boolean => {
    const seen = new Set<string>();
    for (let cur = rec; cur && !seen.has(cur.key); cur = structuralParent(loaded, cur)) {
      if (cur.key === feature) return true;
      seen.add(cur.key);
    }
    return false;
  };
  const changeOn = (c: Rec | undefined) => !!c && effectsOf(c).some((e) => under(live(loaded, e.key)));
  return (r) =>
    r.type === 'feature'
      ? under(r)
      : r.type === 'change'
        ? changeOn(r)
        : r.type === 'decision'
          ? changeOn(live(loaded, r.changeKey))
          : false;
}

/** A match in a line: its key, status and one line. */
export function findLine(r: Rec, printed: (key: string) => string): string {
  const w = row(r);
  const line = lineOfRow(w) ?? w.name;
  return `- ${printed(r.key)}${w.status ? ` [${w.status}]` : ''}${line ? ` — ${line}` : ''}`;
}
