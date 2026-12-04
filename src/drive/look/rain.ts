/**
 * Drizzle on the windscreen, and the wipers that clear it (brief: Rain on the glass).
 *
 * All of it lives in the glass's shader and is worked out from the look clock alone,
 * with no state carried between frames, so a golden frame always shows the same
 * drops:
 * - The glass is cut into cells (two layers: fine drizzle and fewer, bigger drops).
 *   Each cell has a seeded chance of a drop, a size, a place in the cell, and a
 *   rhythm at which a fresh drop lands there.
 * - Each wiper sweeps up and back every few seconds (Drizzle.tsx starts each stroke). For any spot on the
 *   glass the last time a blade passed over it follows from the sweep, and a drop
 *   only shows if it landed after that.
 * - A drop shows the scene behind it upside down and squeezed, the way a lens does
 *   (read from what's already been drawn), with a darker rim, so lights behind it
 *   turn into small bright beads that the bloom softens into bokeh.
 *
 * Glass coordinates are metres: x as in eye space (+ right), s up the glass from
 * where it meets the dash.
 */
import {
  abs,
  asin,
  atan,
  clamp,
  cos,
  float,
  floor,
  fract,
  hash,
  length,
  max,
  min,
  mix,
  screenUV,
  select,
  sin,
  smoothstep,
  sqrt,
  uniform,
  uv,
  vec2,
  vec3,
  viewportSharedTexture,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { SEED } from '../rng';
import { lookTime } from './clock';

/** The glass, as laid out by Drizzle.tsx (metres). */
export const GLASS = {
  /** Where the glass meets the dash at the driver's centre line, in eye space. */
  base: [0, -0.0145, -1.21] as const,
  /** Where it meets the roof header. */
  header: [0, 0.235, -0.7] as const,
  /** Across: from beyond the left A-pillar to beyond the right one (the pillars hide the ends). */
  left: -1.35,
  right: 0.65,
  /** How far the glass runs on below the dash line and above the header, hidden. */
  below: 0.06,
  above: 0.05,
};

/** Refreshed from the `rain` tunables every frame. */
export const rain = {
  density: uniform(0.55),
  size: uniform(1),
  refraction: uniform(1),
  /**
   * When the current (or last) wiper stroke started, and the one before (look-clock
   * seconds). Drizzle.tsx starts the strokes, so the interval can change (the fan
   * sets it) without a blade jumping.
   */
  strokeStart: uniform(0),
  prevStrokeStart: uniform(-6),
};

/** Seconds a blade takes to sweep up and back. */
export const STROKE = 1.2;

type Wiper = { pivot: readonly [number, number]; r0: number; r1: number; top: number };

/**
 * Right-hand-drive tandem wipers, parked along the bottom of the glass pointing
 * left, sweeping up toward the right-hand pillar: the long driver's blade pivots
 * ahead of the wheel, the short passenger's blade on the car's centre line, and
 * their sweeps overlap in the middle, leaving the usual unwiped wedge at the top.
 * Blade lengths are the UK CT 200h's (26 in driver, 18 in passenger; docs/refs);
 * the pivots (x, s) and the angle each stops at (radians from +x) are still a best
 * guess. The blade runs from r0 to r1 along the arm.
 */
export const WIPERS: Wiper[] = [
  { pivot: [0.28, -0.08], r0: 0.08, r1: 0.74, top: (72 * Math.PI) / 180 },
  { pivot: [-0.36, -0.08], r0: 0.16, r1: 0.617, top: (82 * Math.PI) / 180 },
];

const t = lookTime;
const inCycle = t.sub(rain.strokeStart);

/** The blade's angle now: parked at π, up to `top` and back within STROKE. */
function bladeAngle(w: Wiper) {
  const k = clamp(inCycle.div(STROKE), 0, 1);
  return float(Math.PI).sub(float(Math.PI - w.top).mul(sin(k.mul(Math.PI)).pow(2)));
}

/** When a blade last passed over glass point p (seconds), or long ago if it never reaches it. */
function lastWiped(p: Node<'vec2'>, w: Wiper) {
  const rel = p.sub(vec2(w.pivot[0], w.pivot[1]));
  const r = length(rel);
  const phi = atan(rel.y, rel.x);
  const sweep = Math.PI - w.top;
  const reached = r.greaterThan(w.r0).and(r.lessThan(w.r1)).and(phi.greaterThan(w.top));
  const up = asin(sqrt(clamp(float(Math.PI).sub(phi).div(sweep), 0, 1))).mul(STROKE / Math.PI);
  const down = float(STROKE).sub(up);
  const start = rain.strokeStart;
  const last = select(inCycle.lessThan(up), rain.prevStrokeStart.add(down), select(inCycle.lessThan(down), start.add(up), start.add(down)));
  return select(reached, last, float(-1e6));
}

function lastWipedAny(p: Node<'vec2'>) {
  return max(lastWiped(p, WIPERS[0]), lastWiped(p, WIPERS[1]));
}

/** Where the glass point is, from the plane's UVs. */
const glass = (() => {
  const length = Math.hypot(GLASS.header[1] - GLASS.base[1], GLASS.header[2] - GLASS.base[2]) + GLASS.below + GLASS.above;
  const { x, y } = uv();
  return vec2(x.mul(GLASS.right - GLASS.left).add(GLASS.left), y.mul(length).sub(GLASS.below));
})();

const seedOffset = SEED % 65521;

type Layer = { cell: number; rMin: number; rMax: number; density: number; id: number };

const LAYERS: Layer[] = [
  { cell: 0.011, rMin: 0.0012, rMax: 0.0032, density: 0.75, id: 1 },
  { cell: 0.03, rMin: 0.004, rMax: 0.0085, density: 0.35, id: 2 },
];

/** One layer of drops at glass point p: how much drop covers it, and where it is in the drop. */
function drops(p: Node<'vec2'>, layer: Layer) {
  const shifted = p.add(vec2(2, 1)).div(layer.cell);
  const id = floor(shifted);
  const local = fract(shifted);
  const seed = id.x
    .add(id.y.mul(397))
    .add(layer.id * 100003 + seedOffset)
    .mul(8);
  const h = (k: number) => hash(seed.add(k));
  const exists = h(0).lessThan(rain.density.mul(layer.density));
  const radius = mix(float(layer.rMin), float(layer.rMax), h(1).pow(2)).mul(rain.size);
  const rc = min(radius.div(layer.cell), 0.45);
  const centre = vec2(h(2), h(3))
    .mul(float(1).sub(rc.mul(2)))
    .add(rc);
  const q = local.sub(centre).div(rc);
  const d = length(q);
  // A fresh drop lands every `every` seconds, offset per cell.
  const every = mix(float(2.5), float(9), h(4));
  const landed = floor(t.sub(h(5).mul(every)).div(every))
    .mul(every)
    .add(h(5).mul(every));
  const centreGlass = id.add(centre).mul(layer.cell).sub(vec2(2, 1));
  const clean = landed.lessThan(lastWipedAny(centreGlass));
  const fadeIn = clamp(t.sub(landed).div(0.25), 0, 1);
  const cover = select(exists.and(clean.not()), fadeIn.mul(float(1).sub(smoothstep(0.7, 1, d))), float(0));
  return { cover, q, d, radius };
}

/** A wiper's blade and arm, as a dark band on the glass: 1 on it, 0 off it. */
function blade(p: Node<'vec2'>, w: Wiper) {
  const a = bladeAngle(w);
  const dir = vec2(cos(a), sin(a));
  const rel = p.sub(vec2(w.pivot[0], w.pivot[1]));
  const along = rel.dot(dir);
  const across = abs(rel.x.mul(dir.y).sub(rel.y.mul(dir.x)));
  const onBlade = along.greaterThan(w.r0).and(along.lessThan(w.r1)).and(across.lessThan(0.009));
  const onArm = along.greaterThan(0).and(along.lessThan(w.r1)).and(across.lessThan(0.0045));
  return select(onBlade.or(onArm), float(1), float(0));
}

/** Colour and opacity for the windscreen glass. */
export function glassNodes() {
  const fine = drops(glass, LAYERS[0]);
  const big = drops(glass, LAYERS[1]);
  const useBig = big.cover.greaterThan(fine.cover);
  const cover = max(fine.cover, big.cover);
  const q = select(useBig, big.q, fine.q);
  const d = select(useBig, big.d, fine.d);
  const radius = select(useBig, big.radius, fine.radius);
  // The view through a drop: upside down and squeezed, from a patch a few drop-widths across.
  const reach = radius.mul(rain.refraction).mul(9);
  const refracted = viewportSharedTexture(screenUV.add(vec2(q.x.negate().mul(0.6), q.y).mul(reach))).rgb;
  const rim = smoothstep(0.45, 1, d);
  const sparkle = smoothstep(0.35, 0, length(q.sub(vec2(-0.35, 0.4)))).mul(0.06);
  const dropColour = refracted.mul(float(1.08).sub(rim.mul(0.45))).add(sparkle);

  const wiper = max(blade(glass, WIPERS[0]), blade(glass, WIPERS[1]));
  const colour = mix(dropColour, vec3(0.004, 0.004, 0.005), wiper);
  const opacity = max(cover, wiper);
  return { colour, opacity };
}
