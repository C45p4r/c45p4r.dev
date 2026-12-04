/**
 * The wet road, just after rain (brief: Wet road). Lamps and signs reflect in the
 * asphalt as long vertical streaks: sharper in the puddles, smeared on the damp
 * surface in between.
 *
 * - One planar reflection of the road ahead, drawn by WetRoad.tsx into
 *   `reflectionTarget` at part resolution. It only draws what's bright enough to
 *   matter at night: lamp heads, the gantry and the parapets (the `REFLECT` layer),
 *   not the cabin or the road itself, so it costs little.
 * - The road shader samples it several times along the screen's vertical to stretch
 *   it into streaks, weighs it by Fresnel (strong at the grazing angles we see the
 *   road at), and masks puddles with seeded noise laid along the road.
 *
 * The brief suggests screen-space reflections at High. They'd only see what's on
 * screen, and the cabin covers most of it; this planar reflection sees lamps and
 * signs even when the dash hides them, for less.
 */
import {
  attribute,
  float,
  materialColor,
  mix,
  mx_noise_float,
  normalView,
  positionViewDirection,
  positionWorld,
  rand,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { HalfFloatType, LinearMipmapLinearFilter, type Node, RenderTarget, Vector2, Vector3 } from 'three/webgpu';
import { SEED } from '../rng';

/** The layer of objects drawn into the road reflection. */
export const REFLECT = 2;

/** The mirrored view of the road ahead, flipped left to right (see WetRoad.tsx). */
export const reflectionTarget = new RenderTarget(1, 1, {
  type: HalfFloatType,
  depthBuffer: true,
});
const reflection = texture(reflectionTarget.texture);
/** The reflection's size in pixels (kept current by WetRoad.tsx). */
export const reflectionSize = uniform(new Vector2(1, 1));

/** Refreshed from the `wet` tunables every frame. */
export const wet = {
  wetness: uniform(1),
  puddles: uniform(0.35),
  reflection: uniform(1),
  streak: uniform(0.07),
  ripple: uniform(0.003),
};

/**
 * The hazard lights' orange glow on the wet road around the car's nose: a world
 * position and a linear colour, black between flashes (kept current by Spill.tsx).
 */
export const hazardGlow = {
  position: uniform(new Vector3(0, -100, 0)),
  color: uniform(new Vector3(0, 0, 0)),
};

/** Streak taps along the screen's vertical, and their weights (a soft bell). */
const TAPS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const WEIGHTS = TAPS.map((t) => Math.exp(-2.2 * t * t));
const WEIGHT_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

/** A per-visit offset into the noise, so every seed lays its own puddles. */
const seedOffset = float((SEED % 9973) / 37);

const roadUv = attribute('roadUv', 'vec2');

/** 1 in a puddle, 0 on damp asphalt. Puddles run along the road (about 15 m by 3 m), with ragged edges. */
const puddleMask = (() => {
  const broad = mx_noise_float(vec3(roadUv.x.mul(0.33), roadUv.y.mul(0.065), seedOffset));
  const ragged = mx_noise_float(vec3(roadUv.x.mul(1.4), roadUv.y.mul(0.45), seedOffset.add(7.3))).mul(0.3);
  const threshold = mix(float(0.75), float(-0.35), wet.puddles);
  return smoothstep(threshold, threshold.add(0.12), broad.add(ragged)).mul(wet.wetness);
})();

/** The reflection, stretched into vertical streaks (shorter and sharper in puddles). */
const streaks = (() => {
  // A little sideways wobble from the uneven surface.
  const wobble = mx_noise_float(vec3(roadUv.x.mul(2.1), roadUv.y.mul(0.9), seedOffset.add(3.1))).mul(wet.ripple);
  const base = screenUV.flipX();
  const reach = mix(wet.streak, wet.streak.mul(0.3), puddleMask);
  // Blur each tap about as much as the gap to the next (in mip levels of the reflection),
  // and shift the taps by a fixed per-pixel amount, so they run together into a streak.
  const step = 2 / (TAPS.length - 1);
  const gap = reach.mul(reflectionSize.y).mul(step / 2).max(1);
  const blur = gap.log2().add(1);
  const jitter = rand(screenUV).sub(0.5).mul(step);
  let sum: Node<'vec3'> = vec3(0);
  TAPS.forEach((t, i) => {
    const uv = base.add(vec2(wobble, reach.mul(jitter.add(t))));
    sum = sum.add(reflection.sample(uv).level(blur).rgb.mul(WEIGHTS[i] / WEIGHT_SUM));
  });
  return sum;
})();

/** Schlick Fresnel for water on asphalt (F0 = 0.02). */
const fresnel = (() => {
  const nv = normalView.dot(positionViewDirection).abs().clamp(0, 1);
  return float(0.02).add(float(0.98).mul(float(1).sub(nv).pow(5)));
})();

/**
 * Nodes for a wet road surface: darker where wet, lit by the baked lamps, plus the
 * stretched reflection. `gloss` scales how much it reflects (paint less than water).
 */
export function wetSurface(lampLight: Node<'vec3'>, gloss: number) {
  const damp = float(0.35 * gloss);
  const pooled = float(0.95 * gloss);
  const reflectivity = mix(damp.mul(wet.wetness), pooled, puddleMask);
  const albedo = materialColor.rgb.mul(mix(float(1), float(0.55), wet.wetness.mul(0.6).add(puddleMask.mul(0.4))));
  // The flashers light the water more than the asphalt, fading over a few metres.
  const hazard = hazardGlow.color.mul(positionWorld.distance(hazardGlow.position).div(-5).exp()).mul(reflectivity.add(0.12));
  return {
    color: albedo,
    emissive: albedo.mul(lampLight).add(streaks.mul(fresnel).mul(reflectivity).mul(wet.reflection)).add(hazard),
  };
}
