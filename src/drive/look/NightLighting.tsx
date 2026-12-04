/**
 * Night lighting. The street lamps' light is baked into the road tiles (see
 * road/lamps.ts); here are the live parts: a faint sky-and-city ambient on
 * everything and a cool city glow through the windscreen onto the cabin, all
 * driven by the `light` tunables.
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { DirectionalLight, HemisphereLight } from 'three/webgpu';
import { lamps } from '../road/materials';
import { introLook } from '../intro/state';
import { tune } from '../tunables';

export function NightLighting() {
  const ambient = useRef<HemisphereLight>(null);
  const fill = useRef<DirectionalLight>(null);
  useFrame(() => {
    const t = tune.light;
    lamps.strength.value = t.lampStrength;
    lamps.headGlow.value = t.headGlow;
    if (ambient.current) ambient.current.intensity = t.ambient * introLook.ambient;
    if (fill.current) fill.current.intensity = t.cabinFill * introLook.fill;
  }, -40);
  return (
    <>
      <hemisphereLight ref={ambient} args={['#2b3d5c', '#0b0c12', 1.5]} />
      {/* Eye space: from ahead, a little up and to the left (the city side). */}
      <directionalLight ref={fill} position={[-1, 1.2, -4]} color="#7d8fb8" intensity={0.8} />
    </>
  );
}
