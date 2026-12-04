/**
 * The road's centreline: an endless, seeded 3D curve sampled by distance `s` in metres.
 *
 * Curvature, grade and bank are smooth simplex-noise functions of `s`, so the road
 * climbs and dips (±3% grade), bends in long shallow curves (radius rarely under
 * ~700 m) and banks slightly into them, and every join is continuous in position,
 * tangent and bank by construction. The curve is integrated in 1 m steps, a tile
 * (100 m) at a time, as the drive needs it.
 *
 * World axes: +X east-ish, +Y up, −Z the initial heading. Positions grow without
 * bound, but JS numbers are doubles and every object is placed relative to the car
 * on the CPU (Treadmill), so precision holds for hours of driving.
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import { noise1 } from '../rng';

export const TILE = 100;
const STEP = 1;
const PER_TILE = TILE / STEP;

/** Curvature (1/m): positive bends right. */
const curveA = noise1('road-curve-a');
const curveB = noise1('road-curve-b');
const gradeN = noise1('road-grade');

export function curvature(s: number): number {
  return (curveA(s / 900) * 0.8 + curveB(s / 330) * 0.2) / 650;
}

/** Grade (rise over run), within ±3%. */
export function grade(s: number): number {
  return 0.03 * gradeN(s / 520);
}

/** Bank in radians: a slight lean into the bend (about 1° at the tightest curves). */
export function bank(s: number): number {
  return Math.max(-0.02, Math.min(0.02, curvature(s) * 11));
}

/** Integrated state per metre: x, y, z, heading. */
type Chunk = Float64Array;

const chunks = new Map<number, Chunk>();
/** State at the start of each tile, so tiles can be integrated in order from 0. */
const starts = new Map<number, [number, number, number, number]>([[0, [0, 0, 0, 0]]]);

function integrateTile(k: number): Chunk {
  if (k < 0) throw new Error('Road tiles start at 0');
  let start = starts.get(k);
  if (!start) {
    // Integrate forward from the nearest tile we know.
    let j = k - 1;
    while (!starts.has(j)) j--;
    for (let i = j; i < k; i++) integrateTile(i);
    start = starts.get(k)!;
  }
  const out = new Float64Array((PER_TILE + 1) * 4);
  let [x, y, z, h] = start;
  const s0 = k * TILE;
  for (let i = 0; i <= PER_TILE; i++) {
    out.set([x, y, z, h], i * 4);
    if (i === PER_TILE) break;
    const sm = s0 + (i + 0.5) * STEP;
    const kappa = curvature(sm);
    const hm = h + kappa * STEP * 0.5;
    x += Math.sin(hm) * STEP;
    z -= Math.cos(hm) * STEP;
    y += grade(sm) * STEP;
    h += kappa * STEP;
  }
  starts.set(k + 1, [x, y, z, h]);
  chunks.set(k, out);
  return out;
}

function chunk(k: number): Chunk {
  return chunks.get(k) ?? integrateTile(k);
}

/** World x, y, z and heading at the start of tile k (tile 0's for k below 0), integrating up to it if needed. */
export function tileStart(k: number): readonly [number, number, number, number] {
  if (k <= 0) return starts.get(0)!;
  if (!starts.has(k)) chunk(k - 1);
  return starts.get(k)!;
}

/** Forget tiles well behind the car (their start states stay, they're tiny). */
export function releaseTilesBefore(k: number) {
  for (const key of chunks.keys()) if (key < k) chunks.delete(key);
}

export type Frame = {
  /** Centreline point. */
  p: Vector3;
  /** Unit tangent (forward, with grade). */
  t: Vector3;
  /** Unit right, banked. */
  r: Vector3;
  /** Unit up, banked. */
  u: Vector3;
};

const UP = new Vector3(0, 1, 0);

/** The centreline frame at distance s (linear between 1 m samples, which is plenty at these curvatures). */
export function frameAt(s: number, out?: Frame): Frame {
  const f = out ?? { p: new Vector3(), t: new Vector3(), r: new Vector3(), u: new Vector3() };
  const k = Math.floor(s / TILE);
  const local = (s - k * TILE) / STEP;
  const i = Math.min(PER_TILE - 1, Math.floor(local));
  const a = local - i;
  const c = chunk(k);
  const o = i * 4;
  const lerp = (n: number) => c[o + n] + (c[o + 4 + n] - c[o + n]) * a;
  f.p.set(lerp(0), lerp(1), lerp(2));
  const heading = lerp(3);
  const g = grade(s);
  f.t.set(Math.sin(heading), g, -Math.cos(heading)).normalize();
  f.r.crossVectors(f.t, UP).normalize();
  f.u.crossVectors(f.r, f.t);
  // Bank: right side down on right-hand bends.
  const b = bank(s);
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  const r = f.r.clone();
  f.r.multiplyScalar(cb).addScaledVector(f.u, -sb);
  f.u.multiplyScalar(cb).addScaledVector(r, sb);
  return f;
}

const tmp: Frame = { p: new Vector3(), t: new Vector3(), r: new Vector3(), u: new Vector3() };

/** A world point at distance s, `x` metres right of the centreline and `y` metres above it. */
export function pointAt(s: number, x: number, y: number, out = new Vector3()): Vector3 {
  const f = frameAt(s, tmp);
  return out.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y);
}

/**
 * World matrix of a road-aligned frame at s, offset x right and y up: columns are
 * right, up and backward (−forward), as for any three.js object facing −Z.
 */
export function matrixAt(s: number, x: number, y: number, out = new Matrix4()): Matrix4 {
  const f = frameAt(s, tmp);
  const p = f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y);
  const back = f.t.clone().negate();
  return out.makeBasis(f.r, f.u, back).setPosition(p);
}
