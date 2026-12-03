/**
 * Roadside rhythm: every repeating object has a base spacing, plus a seeded random
 * offset, plus a small chance of being skipped, so nothing sits at a fixed interval
 * (skill: Road). Each sequence is global (indexed along the whole drive), so objects
 * line up across tile joins and the same seed always gives the same road.
 */
import { rng } from '../rng';

export type Placement = { s: number; n: number };

export type Sequence = { stream: string; spacing: number; jitter: number; skip: number };

export const LAMPS_RIGHT: Sequence = { stream: 'lamps-right', spacing: 38, jitter: 7, skip: 0.06 };
export const LAMPS_LEFT: Sequence = { stream: 'lamps-left', spacing: 41, jitter: 8, skip: 0.08 };
/** Deck expansion joints: the thumps you feel (32–48 m apart, as the motion tunables say). */
export const JOINTS: Sequence = { stream: 'joints', spacing: 40, jitter: 8, skip: 0 };
export const DRAINS: Sequence = { stream: 'drains', spacing: 6, jitter: 1.5, skip: 0.1 };

/** Positions of a sequence within [from, to). */
export function placements(seq: Sequence, from: number, to: number): Placement[] {
  const out: Placement[] = [];
  const first = Math.floor(from / seq.spacing) - 1;
  const last = Math.ceil(to / seq.spacing) + 1;
  for (let n = first; n <= last; n++) {
    const r = rng(seq.stream, n);
    const s = n * seq.spacing + r.range(-seq.jitter, seq.jitter);
    if (s < from || s >= to || r.chance(seq.skip)) continue;
    out.push({ s, n });
  }
  return out;
}

export type LampStyle = { sodium: boolean; out: boolean; lean: number };

/** Mixed sodium and LED heads, a few out, a slight lean (brief: Irregular roadside). */
export function lampStyle(seq: Sequence, n: number): LampStyle {
  const r = rng(`${seq.stream}-style`, n);
  return { sodium: r.chance(0.7), out: r.chance(0.05), lean: r.range(-0.6, 0.6) * (Math.PI / 180) };
}
