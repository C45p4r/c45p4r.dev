/**
 * Light from outside spilling into the cabin (brief: neon colour spills across the
 * red leather and dash as signs pass; passing lamps sweep across the dash, leather
 * and headliner).
 *
 * A handful of moving light sources (the best-placed street lamps, the brightest
 * signs near the road, the gantry's panels) are chosen every frame by Spill.tsx.
 * Every cabin surface adds their light in its shader, but only where the path from
 * that point to the light passes through the windscreen or a side window: the roof,
 * pillars and doors block the rest. So a lamp's light slides back across the dash
 * as it nears and cuts off at the roof header, and a sign's colour lands where the
 * glass lets it in.
 *
 * Shading is a plain Lambert term plus a Blinn-Phong highlight for the glossy trim,
 * added as emission on top of the cabin's own lighting. Everything is in eye space
 * (the scene's world space).
 */
import { cameraPosition, float, max, normalize, normalWorld, oneMinus, positionWorld, smoothstep, step, uniform, vec3 } from 'three/tsl';
import { type Node, Vector3 } from 'three/webgpu';
import { GLASS } from './rain';

/** How many lights spill in at once. */
export const SPILL_COUNT = 5;

/** A faint fill on the whole cabin, the city's glow from every window bounced about (linear RGB), kept current by Spill.tsx. */
export const cabinGlow = uniform(new Vector3(0, 0, 0));

/** Kept current by Spill.tsx: positions in eye space, linear colours (RGB in x, y, z) already scaled by strength. */
export const spill = {
  position: Array.from({ length: SPILL_COUNT }, () => uniform(new Vector3(0, 100, 0))),
  color: Array.from({ length: SPILL_COUNT }, () => uniform(new Vector3(0, 0, 0))),
};

// The windscreen plane (as Drizzle.tsx lays it out) and the visible glass on it, between the pillars.
const base = new Vector3(...GLASS.base);
const up = new Vector3(...GLASS.header).sub(base);
const rise = up.length();
up.normalize();
const normal = new Vector3(1, 0, 0).cross(up);

/** The side windows: vertical planes at x, open between z0–z1 (along the car) and y0–y1. */
const SIDE_WINDOWS = [
  { x: 0.62, z0: -0.85, z1: 0.35, y0: -0.1, y1: 0.28 },
  { x: -1.0, z0: -1.05, z1: 0.3, y0: -0.1, y1: 0.28 },
] as const;
/** Visible windscreen across x, and up the glass (m). */
const SCREEN = { x0: -0.95, x1: 0.5, v0: 0.02, v1: rise - 0.01 };

const EDGE = 0.03;

/** 1 inside [a, b], softened over EDGE. */
const within = (x: Node<'float'>, a: number, b: number) => smoothstep(a - EDGE, a + EDGE, x).mul(oneMinus(smoothstep(b - EDGE, b + EDGE, x)));

/** 1 where the segment from p to the light crosses open glass. */
function throughGlass(p: Node<'vec3'>, light: Node<'vec3'>): Node<'float'> {
  const d = light.sub(p);
  const n = vec3(normal.x, normal.y, normal.z);
  const b = vec3(base.x, base.y, base.z);
  const t = b.sub(p).dot(n).div(d.dot(n));
  const hit = p.add(d.mul(t));
  const v = hit.sub(b).dot(vec3(up.x, up.y, up.z));
  let open = step(0, t)
    .mul(step(t, 1))
    .mul(within(hit.x, SCREEN.x0, SCREEN.x1))
    .mul(within(v, SCREEN.v0, SCREEN.v1));
  for (const w of SIDE_WINDOWS) {
    const ts = float(w.x).sub(p.x).div(d.x);
    const side = p.add(d.mul(ts));
    open = max(
      open,
      step(0, ts)
        .mul(step(ts, 1))
        .mul(within(side.z, w.z0, w.z1))
        .mul(within(side.y, w.y0, w.y1)),
    );
  }
  return open;
}

/**
 * Spilled light (and the cabin glow) leaving a cabin surface of the given albedo, roughness and metalness,
 * to add to its emission.
 */
export function spillLight(albedo: Node<'vec3'>, roughness: number, metalness: number): Node<'vec3'> {
  const p = positionWorld;
  const n = normalWorld;
  const view = normalize(cameraPosition.sub(p));
  const shininess = Math.min(512, 2 / Math.max(0.02, roughness ** 4) - 2);
  // Normalised Blinn-Phong, kept modest so a glossy part shows a highlight, not a hot spot.
  const specScale = Math.min(6, (shininess + 8) / (8 * Math.PI));
  const specColor = albedo.mul(metalness).add(vec3(0.04 * (1 - metalness)));
  const diffuse = albedo.mul(1 - metalness);
  let sum: Node<'vec3'> = diffuse.mul(cabinGlow);
  for (let i = 0; i < SPILL_COUNT; i++) {
    const light = spill.position[i];
    const toLight = light.sub(p);
    const d2 = toLight.dot(toLight).max(0.25);
    const l = normalize(toLight);
    const ndl = max(n.dot(l), 0);
    const h = normalize(l.add(view));
    const spec = max(n.dot(h), 0).pow(shininess).mul(specScale);
    const shade = diffuse.add(specColor.mul(spec)).mul(ndl);
    sum = sum.add(spill.color[i].mul(shade).mul(throughGlass(p, light)).div(d2));
  }
  return sum;
}

/** The same test on the CPU, from one point: is the light visible through glass from p? (0 to 1) */
export function throughGlassCpu(p: Vector3, light: Vector3): number {
  const soft = (x: number, a: number, b: number) => {
    const s = (lo: number, hi: number, v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    return s(a - EDGE, a + EDGE, x) * s(b + EDGE, b - EDGE, x);
  };
  const d = light.clone().sub(p);
  let open = 0;
  const t = base.clone().sub(p).dot(normal) / d.dot(normal);
  if (t > 0 && t < 1) {
    const hit = p.clone().addScaledVector(d, t);
    open = soft(hit.x, SCREEN.x0, SCREEN.x1) * soft(hit.clone().sub(base).dot(up), SCREEN.v0, SCREEN.v1);
  }
  for (const w of SIDE_WINDOWS) {
    const ts = (w.x - p.x) / d.x;
    if (!(ts > 0 && ts < 1)) continue;
    const hit = p.clone().addScaledVector(d, ts);
    open = Math.max(open, soft(hit.z, w.z0, w.z1) * soft(hit.y, w.y0, w.y1));
  }
  return open;
}
