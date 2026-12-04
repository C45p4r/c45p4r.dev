/**
 * The film look, as one post-processing pass over the scene (brief: Film look).
 *
 * HDR scene → bloom, its widest levels tinted warm red for halation, with a faint
 * colour fringe toward the edges → exposure and ACES tone mapping → a display-space
 * Wong Kar-wai grade (contrast, saturation, teal shadows, warm sodium highlights, a
 * slightly lifted teal-black, warmer with the driver's seat heater on) → film grain
 * → vignette.
 *
 * It also draws the frame: its useFrame has a positive priority, which tells R3F to
 * stop rendering the scene itself. Every other useFrame in the drive is negative,
 * so they all run before it.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '@nanostores/react';
import { useEffect, useMemo } from 'react';
import {
  ACESFilmicToneMapping,
  type Camera,
  MathUtils,
  RenderPipeline,
  type Scene,
  SRGBColorSpace,
  type TextureNode,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu';
import { float, Fn, fract, length, luminance, mix, pass, rand, renderOutput, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { car } from '../car';
import { $renderInfo, type Tier } from '../state';
import { introLook } from '../intro/state';
import { tune } from '../tunables';
import { advanceLookTime, lookTime } from './clock';

/** Uniforms the shader reads; refreshed from `tune` every frame. */
const u = {
  exposure: uniform(1),
  chroma: uniform(0.006),
  contrast: uniform(1),
  saturation: uniform(1),
  splitTone: uniform(0),
  lift: uniform(0),
  grain: uniform(0),
  vignette: uniform(0),
  /** The driver's seat heater warms the grade a touch (car.ts), 0 … 1. */
  warmth: uniform(0),
};

// Grade colours, as display-space (sRGB) values.
/** Shadows lean teal… */
const SHADOW = new Vector3(0.62, 1.12, 1.18);
/** …highlights lean sodium amber (both roughly unit luminance, so they shift hue, not level). */
const HIGHLIGHT = new Vector3(1.22, 0.98, 0.72);
const shadowTint = uniform(SHADOW);
const highlightTint = uniform(HIGHLIGHT);
/** Black lands on this teal-black at lift 1. */
const BLACK = vec3(0.031, 0.102, 0.122);
/** The seat heater's warm cast at full heat. */
const WARM = vec3(1.07, 1.0, 0.9);
/** Halation red, for the widest bloom levels. */
const HALO = new Vector3(1.0, 0.42, 0.22);
/** How much each bloom level (fine → wide) takes the halation tint. */
const HALO_WEIGHTS = [0, 0.1, 0.35, 0.7, 1];

/** Bloom resolution per tier (a fraction of the render size). */
const BLOOM_SCALE: Record<Tier, number> = { ultra: 0.5, high: 0.5, medium: 0.35 };

const grade = Fn(([hdrColor]: [ReturnType<typeof vec4>]) => {
  const ldr = renderOutput(vec4(hdrColor.rgb.mul(u.exposure), 1), ACESFilmicToneMapping, SRGBColorSpace);
  const c0 = ldr.rgb.sub(0.5).mul(u.contrast).add(0.5).clamp(0, 1);
  const c1 = mix(vec3(luminance(c0)), c0, u.saturation).clamp(0, 1);
  const l = luminance(c1).clamp(0, 1);
  const shadows = float(1)
    .sub(smoothstep(0, 0.5, l))
    .mul(u.splitTone);
  const highlights = smoothstep(0.35, 1, l).mul(u.splitTone);
  const c2 = mix(c1, c1.mul(shadowTint), shadows);
  const c3w = mix(c2, c2.mul(highlightTint), highlights);
  const c3 = mix(c3w, c3w.mul(WARM), u.warmth);
  // Lifted black: 0 maps to the teal-black, 1 stays 1.
  const c4 = mix(BLACK.mul(u.lift), vec3(1), c3.clamp(0, 1));
  // Grain, strongest in the mids and shadows, new every frame (frozen in golden frames).
  const seed = fract(lookTime.mul(vec2(0.1234, 0.5678)));
  const grain = rand(screenUV.add(seed))
    .sub(0.5)
    .mul(u.grain)
    .mul(float(1).sub(l.mul(0.6)));
  // Vignette, round in screen space.
  const p = screenUV.sub(0.5).mul(vec2(screenSize.x.div(screenSize.y), 1));
  const vignette = float(1).sub(smoothstep(0.3, 1.0, length(p)).mul(u.vignette));
  return vec4(c4.add(grain).mul(vignette), 1);
});

function buildPipeline(renderer: WebGPURenderer, scene: Scene, camera: Camera) {
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const glow = bloom(color, 0.8, 0.55, 0.9);
  // A faint colour fringe on the bloom, growing toward the edges.
  // (The typings call it getTexture(); three 0.187 ships getTextureNode().)
  const glowTex = (glow as unknown as { getTextureNode(): TextureNode }).getTextureNode();
  const off = screenUV.sub(0.5).mul(u.chroma);
  const fringe = vec3(glowTex.sample(screenUV.add(off)).r, glowTex.sample(screenUV).g, glowTex.sample(screenUV.sub(off)).b);
  const pipeline = new RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  pipeline.outputNode = grade(vec4(color.rgb.add(fringe), 1));
  return { pipeline, glow };
}

export function Post() {
  const gl = useThree((s) => s.gl) as unknown as WebGPURenderer;
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const tier = useStore($renderInfo, { keys: ['tier'] }).tier;
  const post = useMemo(() => buildPipeline(gl, scene, camera), [gl, scene, camera]);

  useEffect(() => () => post.pipeline.dispose(), [post]);
  useEffect(() => {
    post.glow.setResolutionScale(BLOOM_SCALE[tier]);
  }, [post, tier]);

  useFrame((_, dt) => {
    advanceLookTime(dt);
    const t = tune.look;
    u.exposure.value = t.exposure * introLook.exposure;
    u.chroma.value = t.chroma;
    u.contrast.value = t.contrast;
    u.saturation.value = t.saturation;
    u.splitTone.value = t.splitTone;
    u.lift.value = t.lift;
    u.grain.value = t.grain;
    u.vignette.value = t.vignette;
    u.warmth.value = MathUtils.damp(u.warmth.value, car.power === 'off' ? 0 : car.seatHeat[1] / 3, 1.5, dt);
    post.glow.strength.value = t.bloomStrength;
    post.glow.radius.value = t.bloomRadius;
    post.glow.threshold.value = t.bloomThreshold;
    post.glow.bloomTintColors.forEach((tint, i) => {
      tint.set(1, 1, 1).lerp(HALO, HALO_WEIGHTS[i] * t.halation);
    });
    post.pipeline.render();
  }, 1);

  return null;
}
