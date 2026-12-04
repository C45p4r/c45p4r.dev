/**
 * Street-lamp light, baked into each road tile's vertices (no lights at run time):
 * each head throws light down and outward in a wide cone (road luminaires cut off
 * near the horizontal), falling off with distance, so the deck gets pools under
 * the lamps and the parapets catch light beside them. Heads that are out give none.
 *
 * Values are per unit lamp strength (about 1 straight under a head 9 m up); the
 * road shader multiplies them by the lamp colours and the `light` tunables.
 */
import { Vector3 } from 'three/webgpu';
import type { LightFn } from './builder';

export type LampHead = {
  /** Where the light leaves the head, in world space. */
  p: Vector3;
  /** The road's up at the post. */
  up: Vector3;
  sodium: boolean;
};

/** Scale so a head 9 m straight up gives about 1. */
const K = 100;
/** Light fades to nothing at this distance (smoothly, so tile joins don't show a step). */
const REACH = 45;
const REACH2 = REACH * REACH;

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * How much of a head's light reaches a point `d2` square metres away, `below` being
 * how far under the head it lies (1 straight down, 0 level with it): the cut-off
 * cone, the fade to the reach, and the distance falloff. Shared with the cabin's
 * spill (look/Spill.tsx), so a lamp lights the dash as it lights the road.
 */
export function lampFalloff(below: number, d2: number): number {
  if (d2 >= REACH2) return 0;
  const cone = smoothstep(0.08, 0.55, below);
  const window = (1 - d2 / REACH2) ** 2;
  return (K * cone * window) / (d2 + 1);
}

export function lampLight(heads: readonly LampHead[]): LightFn {
  const l = new Vector3();
  return (p, n) => {
    let sodium = 0;
    let led = 0;
    for (const h of heads) {
      l.subVectors(h.p, p);
      const d2 = l.lengthSq();
      if (d2 >= REACH2) continue;
      const d = Math.sqrt(d2) || 1e-3;
      // Thin double-sided surfaces: light either face (deck normals point down).
      const facing = Math.abs(n.dot(l)) / d;
      const e = facing * lampFalloff(l.dot(h.up) / d, d2);
      if (h.sodium) sodium += e;
      else led += e;
    }
    return [sodium, led] as const;
  };
}
