/**
 * Seeded randomness for everything that repeats (CLAUDE.md non-negotiable 8).
 *
 * One visit = one seed: `?seed=1997` fixes it (golden frames); otherwise a fresh
 * one is drawn per visit. Each system takes its own stream (`rng('road')`,
 * `rng('lamps')` …) so adding draws in one system never shifts another.
 */
import { createNoise2D } from 'simplex-noise';

/** mulberry32: small, fast, good enough for scene dressing. Returns [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a, for turning stream names into seeds. */
export function hash(text: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function visitSeed(): number {
  if (typeof location !== 'undefined') {
    const asked = Number(new URLSearchParams(location.search).get('seed'));
    if (Number.isFinite(asked) && asked > 0) return asked >>> 0;
  }
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    return crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  }
  return (Date.now() ^ 0x5eed) >>> 0;
}

export const SEED = visitSeed();

export class Rng {
  private next: () => number;
  constructor(seed: number) {
    this.next = mulberry32(seed);
  }
  /** [0, 1) */
  float(): number {
    return this.next();
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}

/** A named random stream for this visit (or for a sub-key such as a tile index). */
export function rng(stream: string, key: number | string = ''): Rng {
  return new Rng(hash(`${stream}:${key}`, SEED));
}

/** Smooth seeded noise in [-1, 1] along one axis (simplex), per named stream. */
export function noise1(stream: string): (x: number) => number {
  const r = rng(stream);
  const n2 = createNoise2D(() => r.float());
  return (x: number) => n2(x, 0.5);
}
