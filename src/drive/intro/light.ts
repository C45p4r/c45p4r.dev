/**
 * How the car park is lit: the handful of lights nearest the eye right now (fluorescent
 * tubes, the ramp's sodium lamps, the street's neon, the car's own headlamps), chosen
 * every frame by Intro.tsx and added by every car park surface, and the car's body, in
 * its shader. No three.js lights, so nothing recompiles as lights come and go.
 *
 * Each light has a position and colour (eye space, linear, strength folded in) and an
 * aim: a direction and how tight its beam is (0 is all round). A tube in its reflector
 * throws most light down; a headlamp throws a beam. Shading is Lambert plus a
 * Blinn-Phong highlight, so the wet floor catches the tubes, added as emission. Like
 * the cabin's spill (look/cabinSpill.ts), which lights the cabin from the same list.
 */
import { cameraPosition, float, max, mix, normalize, normalWorld, positionWorld, uniform, vec3 } from 'three/tsl';
import { type Node, Vector3, Vector4 } from 'three/webgpu';

/** How many lights shade the car park at once. */
export const LIGHT_COUNT = 10;

export const parkLights = {
  position: Array.from({ length: LIGHT_COUNT }, () => uniform(new Vector3(0, 100, 0))),
  color: Array.from({ length: LIGHT_COUNT }, () => uniform(new Vector3(0, 0, 0))),
  /** Aim (unit vector, eye space) in xyz and beam tightness in w: 0 all round, 1 a tube's spread, 12 a headlamp. */
  aim: Array.from({ length: LIGHT_COUNT }, () => uniform(new Vector4(0, -1, 0, 0))),
};

/** Light bounced about the concrete, on everything (linear RGB). */
export const parkAmbient = uniform(new Vector3(0.012, 0.014, 0.013));

/**
 * The car park's light leaving a surface of this albedo, roughness and metalness, to add
 * to its emission. Roughness may vary across the surface (the floor's puddles).
 */
export function parkLight(albedo: Node<'vec3'>, roughness: Node<'float'> | number, metalness = 0): Node<'vec3'> {
  const p = positionWorld;
  const n = normalWorld;
  const view = normalize(cameraPosition.sub(p));
  const r = typeof roughness === 'number' ? float(roughness) : roughness;
  const r4 = r.mul(r).mul(r).mul(r).max(0.0004);
  const shininess = float(2).div(r4).sub(2).clamp(1, 512);
  const specScale = shininess
    .add(8)
    .div(8 * Math.PI)
    .min(8);
  const specColor = albedo.mul(metalness).add(vec3(0.04 * (1 - metalness)));
  const diffuse = albedo.mul(1 - metalness);
  let sum: Node<'vec3'> = diffuse.mul(parkAmbient);
  for (let i = 0; i < LIGHT_COUNT; i++) {
    const toLight = parkLights.position[i].sub(p);
    // Not closer than about 0.7 m: a lamp's own housing shades what's right beside it (the ceiling over a tube).
    const d2 = toLight.dot(toLight).max(0.5);
    const l = normalize(toLight);
    const aim = parkLights.aim[i];
    // Beam: the light's own direction against the way to this point (a floor, so a tube still lights the ceiling round it).
    const along = max(l.negate().dot(aim.xyz), 0);
    const beam = mix(float(1), along.pow(aim.w.max(0.001)).mul(0.78).add(0.22), aim.w.min(1));
    const ndl = max(n.dot(l), 0);
    const h = normalize(l.add(view));
    const spec = max(n.dot(h), 0).pow(shininess).mul(specScale);
    sum = sum.add(
      parkLights.color[i]
        .mul(diffuse.add(specColor.mul(spec)))
        .mul(ndl)
        .mul(beam)
        .div(d2),
    );
  }
  return sum;
}
