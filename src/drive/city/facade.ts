/**
 * Building facades, drawn entirely in the shader: no textures. Each face knows, per
 * vertex, where it is on its building in metres (`uvm`: along the face, height above
 * ground) and what the building is like (`bld`, `bld2`), and the shader lays out a
 * grid of floors and bays on it and decides, per window, whether someone is home.
 *
 * Kinds of face (FACE below): residential tower, glass office, public housing
 * (window side and corridor side, whose fluorescent corridor lights make long
 * strips), older composite buildings with AC units and iron grilles, podiums with
 * shopfronts, LED facades, and blank walls and roofs.
 *
 * Far away a window is smaller than a pixel, so the shader blends to each block's
 * average light as the grid shrinks (no shimmer), and lit windows come in clusters
 * (some floors busy, some dark) so even a far tower has texture.
 *
 * Nothing human: lit rooms are flat colour, never figures.
 */
import { attribute, exp2, float, floor, fract, Fn, fwidth, hash, If, max, mix, oneMinus, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { Color, FrontSide, MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { lookTime } from '../look/clock';
import { city, haze } from './sky';

/** Face kinds, as stored in `bld.w`. */
export const FACE = {
  residential: 0,
  office: 1,
  housing: 2,
  composite: 3,
  blank: 4,
  podium: 5,
  corridor: 6,
  led: 7,
} as const;

export type FaceKind = (typeof FACE)[keyof typeof FACE];

/** Metres along the face, height above ground. */
const uvm = attribute('uvm', 'vec2');
/** Seed (0–999), floor height, bay width, face kind. */
const bld = attribute('bld', 'vec4');
/** Building height, crown hue (0–1, or −1 for none), lit fraction, wall tint (0 grey concrete … 1 warm tile). */
const bld2 = attribute('bld2', 'vec4');

/** 1 inside [a, b], antialiased over the pixel footprint w. */
const span = (x: Node<'float'>, a: number, b: number, w: Node<'float'>) =>
  smoothstep(float(a).sub(w), float(a).add(w), x).mul(oneMinus(smoothstep(float(b).sub(w), float(b).add(w), x)));

const hex = (h: string) => {
  const c = new Color(h);
  return vec3(c.r, c.g, c.b);
};
/** The brief's neon (red, amber, magenta, cyan, green) and a cool white. */
const NEON = ['#FF2D3C', '#FFC21A', '#FF2E88', '#22B8FF', '#2EE07A', '#E8F0FF'].map(hex);

/** One of the neon colours, by t in [0, 1). */
const neon = (t: Node<'float'>) => {
  const x = fract(t).mul(NEON.length);
  return NEON.slice(1).reduce<Node<'vec3'>>((c, next, i) => mix(c, next, step(i + 1, x)), NEON[0]);
};

const WARM = vec3(1.0, 0.46, 0.16);
const WHITE = vec3(1.0, 0.74, 0.46);
const COOL = vec3(0.7, 0.83, 1.0);
const FLUO = vec3(0.76, 1.0, 0.86);
const GLASS = vec3(0.01, 0.013, 0.026);

export function facadeMaterial(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({ side: FrontSide, fog: false });
  m.colorNode = Fn(() => {
    const seed = bld.x;
    const kind = bld.w;
    const height = bld2.x;
    const crownHue = bld2.y;
    const litBase = bld2.z.mul(city.litFraction);

    const cell = uvm.div(bld.zy);
    const id = floor(cell);
    const f = fract(cell);
    // Derivatives only in uniform control flow: take them before any branch.
    const fw = fwidth(cell).max(vec2(1e-4)).toVar();
    const fx = fw.x;
    const fy = fw.y;
    const far = smoothstep(0.3, 0.9, max(fx, fy)).toVar();

    const n = id.x.add(id.y.mul(1031)).add(seed.mul(7919));
    const h1 = hash(n);
    const h2 = hash(n.add(5003));
    const h3 = hash(n.add(9551));
    // Clusters of 4 bays by 3 floors: some busy, some dark.
    const g = floor(id.div(vec2(4, 3)));
    const hg = hash(g.x.add(g.y.mul(613)).add(seed.mul(3571)).add(77));
    const litP = litBase.mul(hg.mul(1.4).add(0.2)).clamp(0, 1);
    // Far away a cluster reads as lit or dark as a whole: blocks of light, not an even grey.
    const cluster = smoothstep(0.35, 0.8, hg).mul(litBase).mul(2.4);

    // Wall: concrete or old tile, faintly lit by the city and by the street lamps below.
    const wallAlbedo = mix(vec3(0.06, 0.062, 0.066), vec3(0.11, 0.08, 0.07), bld2.w);
    const ground = exp2(uvm.y.div(-10)).mul(vec3(0.5, 0.3, 0.16));
    const wall = wallAlbedo.mul(vec3(0.1, 0.11, 0.16).add(ground));

    // A lit room's colour: mostly warm at home, some cool LED and fluorescent.
    const homeTone = mix(mix(WARM, WHITE, smoothstep(0.25, 0.6, h2)), mix(COOL, FLUO, step(0.9, h2)), step(0.66, h2));
    const glow = h3.mul(h3).mul(0.7).add(0.3).mul(city.windows).mul(0.42);
    const averageHome = vec3(1.0, 0.62, 0.34)
      .mul(0.53 * 0.42)
      .mul(city.windows);

    const col = vec3(0).toVar();

    If(kind.lessThan(0.5), () => {
      // Residential tower: a window per bay, AC units under some.
      const win = span(f.x, 0.12, 0.88, fx).mul(span(f.y, 0.3, 0.84, fy));
      const ac = span(f.x, 0.56, 0.86, fx)
        .mul(span(f.y, 0.06, 0.24, fy))
        .mul(step(0.5, h3));
      const lit = step(h1, litP);
      const room = mix(GLASS, homeTone.mul(glow), lit);
      const near = mix(mix(wall, wall.mul(1.8), ac), room, win);
      const avg = mix(wall, GLASS.add(averageHome.mul(cluster)), 0.55);
      col.assign(mix(near, avg, far));
    })
      .ElseIf(kind.lessThan(1.5), () => {
        // Glass office: whole floors lit behind mullions, dark spandrels at each slab.
        const floorLit = step(hash(id.y.add(seed.mul(7919)).add(31)), litP.mul(1.15));
        const lit = floorLit.mul(step(h1, 0.9));
        const pane = span(f.x, 0.05, 0.95, fx).mul(span(f.y, 0.24, 0.98, fy));
        const sheen = vec3(0.025, 0.022, 0.045).mul(uvm.y.div(height).mul(0.8).add(0.2));
        const office = mix(COOL, WHITE, step(0.55, h2)).mul(h3.mul(0.25).add(0.75)).mul(city.windows).mul(0.55);
        const near = mix(wall.mul(0.6), mix(GLASS.add(sheen), office, lit), pane);
        const avg = mix(
          GLASS.add(sheen),
          mix(COOL, WHITE, 0.45)
            .mul(0.55 * 0.8)
            .mul(city.windows),
          floorLit.mul(0.85),
        );
        const body = mix(near, avg, far).toVar();
        // A lit crown on the top floors.
        If(crownHue.greaterThanEqual(0).and(uvm.y.greaterThan(height.sub(bld.y.mul(3)))), () => {
          const band = span(f.y, 0.15, 0.85, fy).mul(oneMinus(far)).add(far.mul(0.7));
          body.assign(mix(body, neon(crownHue).mul(1.4).mul(city.signs), band));
        });
        col.assign(body);
      })
      .ElseIf(kind.lessThan(2.5), () => {
        // Public housing, window side: small windows, mostly lit, more fluorescent.
        const win = span(f.x, 0.3, 0.72, fx).mul(span(f.y, 0.36, 0.8, fy));
        const lit = step(h1, litP.mul(1.2));
        const tone = mix(homeTone, FLUO, step(0.55, h2).mul(0.5));
        const near = mix(wall, mix(GLASS, tone.mul(glow), lit), win);
        const avg = mix(wall, GLASS.add(averageHome.mul(cluster).mul(1.2)), 0.3);
        col.assign(mix(near, avg, far));
      })
      .ElseIf(kind.lessThan(3.5), () => {
        // Older composite building: smaller windows behind iron grilles, an AC unit beside each.
        const win = span(f.x, 0.08, 0.72, fx).mul(span(f.y, 0.26, 0.8, fy));
        const ac = span(f.x, 0.78, 0.96, fx)
          .mul(span(f.y, 0.3, 0.56, fy))
          .mul(step(0.3, h3));
        const bars = smoothstep(0.1, 0.3, fract(f.x.mul(6)).sub(0.5).abs());
        const grille = mix(float(0.8), mix(float(0.55), float(1), bars), oneMinus(far));
        const lit = step(h1, litP);
        const room = mix(GLASS, homeTone.mul(glow).mul(grille), lit);
        const near = mix(mix(wall, wall.mul(2), ac), room, win);
        const avg = mix(wall, GLASS.add(averageHome.mul(cluster).mul(0.7)), 0.45);
        col.assign(mix(near, avg, far));
      })
      .ElseIf(kind.lessThan(4.5), () => {
        // Blank wall or roof.
        col.assign(wall.mul(0.7));
      })
      .ElseIf(kind.lessThan(5.5), () => {
        // Podium: shopfronts on the ground floor, offices and clinics above.
        const shop = oneMinus(step(0.5, id.y));
        const front = span(f.x, 0.04, 0.96, fx).mul(span(f.y, 0.05, 0.78, fy));
        const open = step(h1, 0.75);
        const shopLight = mix(WHITE, WARM, step(0.6, h2)).mul(1.2).mul(city.windows);
        const shutter = wall.mul(1.5).mul(
          span(fract(f.y.mul(14)), 0.1, 0.9, fy.mul(14))
            .mul(0.3)
            .add(0.7),
        );
        const shopCol = mix(wall, mix(shutter, shopLight, open), front);
        const win = span(f.x, 0.05, 0.95, fx).mul(span(f.y, 0.3, 0.86, fy));
        const upper = mix(wall, mix(GLASS, COOL.mul(glow), step(h1, litP)), win);
        const near = mix(upper, shopCol, shop);
        const avg = mix(wall, mix(GLASS, COOL.mul(0.5), litP), 0.6);
        col.assign(mix(near, avg, far));
      })
      .ElseIf(kind.lessThan(6.5), () => {
        // Public housing, corridor side: a fluorescent strip along every floor, gates between.
        const strip = span(f.y, 0.8, 0.9, fy).mul(step(0.08, h1));
        const parapet = span(f.y, 0.5, 0.8, fy);
        const gate = span(f.x, 0.35, 0.65, fx)
          .mul(span(f.y, 0.1, 0.48, fy))
          .mul(step(h2, litP));
        const lightCol = FLUO.mul(0.95).mul(city.windows);
        const near = mix(mix(mix(wall.mul(0.6), homeTone.mul(0.35).mul(city.windows), gate), wall.mul(1.4), parapet), lightCol, strip);
        const avg = mix(wall, lightCol, 0.14);
        col.assign(mix(near, avg, far));
      })
      .Else(() => {
        // LED facade: two of the neon colours, a slow wave of light rolling up between them.
        const hue = hash(seed.add(101))
          .mul(NEON.length - 1)
          .floor()
          .div(NEON.length);
        const wave = uvm.y.div(height).mul(2.2).sub(lookTime.mul(0.12)).add(seed).sin().mul(0.5).add(0.5);
        const pitch = uvm.mul(2);
        const dot = span(fract(pitch.x), 0.15, 0.85, fx.mul(bld.z).mul(2)).mul(span(fract(pitch.y), 0.15, 0.85, fy.mul(bld.y).mul(2)));
        const lamp = mix(neon(hue), neon(hue.add(2 / NEON.length)), smoothstep(0.2, 0.8, wave))
          .mul(wave.mul(0.5).add(0.35))
          .mul(city.signs);
        col.assign(mix(lamp.mul(dot), lamp.mul(0.5), far));
      });

    return haze(col);
  })();
  return m;
}

/** Red aircraft warning lights on the tall roofs: `blink` is a phase (0–1), or −1 for a steady light. */
export function warningLightMaterial(): MeshBasicNodeMaterial {
  const blink = attribute('blink', 'float');
  const m = new MeshBasicNodeMaterial({ fog: false });
  const on = step(0.5, fract(lookTime.mul(0.8).add(blink)));
  const level = mix(float(1.8), mix(float(0.12), float(3.2), on), step(0, blink));
  m.colorNode = haze(vec3(1.0, 0.06, 0.04).mul(level));
  return m;
}
