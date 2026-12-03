// Read depth (change:brief-on-disk, decision brief-on-disk/depth): every read takes a rung of the record's ladder.
// head is the name, the gist, where it stands and what is next; gist adds each section's first line and each
// decision's answer; full is the record as the read always printed it. The same depth returns the same text whatever
// the session, so an agent chooses how much to read and the next rung is always one command away.
import type { Rec } from '../store/records.js';
import { usageError } from '../store/util.js';
import { decisionState, labelOf, rungsOf, threadOf } from './foundation.js';
import { formatChangeContext, lineOfRow, nextLine, type ChangeContext, type DecisionRow } from './view.js';

export const DEPTHS = ['head', 'gist', 'full'] as const;
export type Depth = (typeof DEPTHS)[number];

export function parseDepth(raw: string | undefined, fallback: Depth): Depth {
  if (raw === undefined) return fallback;
  if ((DEPTHS as readonly string[]).includes(raw)) return raw as Depth;
  throw usageError(`--depth takes ${DEPTHS.join(', ')}; got '${raw}'`);
}

/** The rung after this one, or nothing at full. */
export const deeper = (d: Depth): Depth | undefined => DEPTHS[DEPTHS.indexOf(d) + 1];

/** A text's first line, cut at a fixed length so a gist rung stays short whatever the record holds. */
const LINE_MAX = 200;
function firstLine(text: string): string {
  const line =
    text
      .trim()
      .split('\n')
      .find((l) => l.trim())
      ?.replace(/^>\s*/, '') ?? '';
  return line.length > LINE_MAX ? `${line.slice(0, LINE_MAX - 1)}…` : line;
}

/** A decision's answer in a line: the accepted option, else what is recommended, else that it waits. */
function answerLine(dec: Pick<DecisionRow, 'status' | 'state'>): string {
  const s = dec.state;
  const text = (id: string) => s.options.find((o) => o.id === id)?.text;
  if (s.accepted)
    return `${dec.status ?? 'decided'}: ${s.accepted.option}${text(s.accepted.option) ? ` — ${firstLine(text(s.accepted.option)!)}` : ''}`;
  if (s.recommendation) return `${dec.status ?? 'proposed'}, recommends ${s.recommendation.option}`;
  return dec.status ?? 'proposed';
}

/** A change at a depth: head and gist from its context, full as the context has always read. */
export function formatChangeAt(c: ChangeContext, depth: Depth): string {
  if (depth === 'full') return formatChangeContext(c);
  const r = c.change;
  const out = [`# ${r.key} — ${r.name ?? labelOf(r.data, r.key)}`];
  const line = lineOfRow(r);
  if (line && line !== r.name) out.push(line);
  const progress = c.planProgress ? ` · plan ${c.planProgress.done}/${c.planProgress.total}` : '';
  out.push(`status: ${r.status ?? '?'}${progress}`);
  if (c.next) out.push(`next: ${nextLine(c.next)}`);
  const waiting = c.decisions.filter((d) => d.status === 'proposed');
  if (waiting.length) out.push(`waits on the person: ${waiting.map((d) => d.key).join(', ')}`);
  if (depth === 'head') return out.join('\n') + '\n';
  const sections = Object.entries(c.sections).filter(([, v]) => v.trim());
  if (sections.length) out.push('', ...sections.map(([k, v]) => `${k}: ${firstLine(v)}`));
  if (c.decisions.length)
    out.push(
      '',
      'Decisions:',
      ...c.decisions.map((d) => `- ${d.key} — ${d.name ?? labelOf(d.data, d.key)}: ${answerLine(d)}`),
    );
  return out.join('\n') + '\n';
}

/** Any other record at head or gist, from the record itself: a decision with its answer, a node with its sections. */
export function formatRecordAt(rec: Rec, depth: Exclude<Depth, 'full'>): string {
  const { name, gist } = rungsOf(rec);
  const title = typeof rec.data.title === 'string' ? rec.data.title : undefined;
  const status = typeof rec.data.status === 'string' ? rec.data.status : undefined;
  const out = [`# ${rec.key} — ${name ?? labelOf(rec.data, rec.key)}`];
  const line = gist ?? title;
  if (line && line !== name) out.push(line);
  if (rec.type === 'decision') out.push(answerLine({ status, state: decisionState(threadOf(rec.data)) }));
  else if (status) out.push(`status: ${status}`);
  if (depth === 'head') return out.join('\n') + '\n';
  if (rec.type === 'decision') {
    const q = decisionState(threadOf(rec.data)).question;
    if (q) out.push('', `Question: ${q}`);
  }
  const sections = [...rec.sections].filter(([, v]) => v.trim());
  if (sections.length) out.push('', ...sections.map(([k, v]) => `${k}: ${firstLine(v)}`));
  return out.join('\n') + '\n';
}

/** The line under a read that was not full: the command for the next rung and how long that read is. */
export function nextRungLine(command: string, depth: Depth, size: number): string {
  const next = deeper(depth);
  return next ? `\nmore: ${command} --depth ${next} (${size} chars)\n` : '';
}
