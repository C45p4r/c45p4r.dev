/**
 * The cabin's main surfaces as planes in eye space. Parts project their traced
 * outlines onto these, so neighbouring parts agree on where the dash is.
 *
 * Depths follow the skill's table where it gives one, adjusted to real sizes:
 * the windscreen base sits further than the table's guess (about 1.2 m at the
 * driver's centre line) so the dash top is a believable 34 cm deep, and the
 * A-pillar base meets the dash top instead of floating 9 cm in front of it.
 */
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';
import { at, Face, type Polygon } from './trace';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A plane through three eye-space points, normal turned toward the eye. */
function through(a: Vector3, b: Vector3, c: Vector3, uHint?: Vector3): Face {
  const n = new Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
  if (n.dot(a) > 0) n.negate();
  return new Face(a, n, uHint);
}

export const faces = {
  /** Dash top: from the windscreen base (y −0.015) sloping down toward the driver. */
  top: new Face(v(0, -0.0145, -1.21), v(0, 0.974, 0.226)),
  /** Passenger-side dash face, left of the centre stack, leaning back toward the bottom. */
  passenger: new Face(v(-0.764, -0.079, -0.93), v(0, 0.35, 0.94)),
  /** Centre stack face: vents, hazard, POWER and climate panel (skill table anchors). */
  stack: through(at(300, 387, 0.95), at(489, 384, 0.85), at(314, 471, 0.9)),
  /** Screen hood cradle on top of the dash. */
  screenHood: Face.at(345, 322, 1.04, v(-0.12, 0.25, 0.96)),
  /** The 10.3-inch screen, angled toward the driver. */
  screen: Face.at(386, 297, 1.0, v(-0.3, 0.12, 0.95)),
  /** Instrument cluster face, recessed under its hood. */
  cluster: Face.at(700, 405, 0.9, v(-0.03, 0.18, 0.98)),
  /** Front lip of the cluster hood. */
  clusterHood: Face.at(704, 312, 0.8, v(0, 0.35, 0.94)),
  /** Dash face right of the cluster: right vent and switch bank. */
  right: Face.at(972, 400, 0.8, v(-0.25, 0.15, 0.96)),
  /** Lower dash and knee bolster behind the wheel. */
  knee: Face.at(700, 640, 0.82, v(0, 0.25, 0.97)),
  /** Upper console: audio unit, shift gate, P switch. Leans back about 45°. */
  consoleUpper: Face.at(357, 585, 0.8, v(-0.22, 0.66, 0.72)),
  /** Drive-mode row, flatter again. */
  consoleMode: Face.at(300, 672, 0.7, v(-0.18, 0.84, 0.51)),
  /** Front of the armrest with the Remote Touch controller: nearly level. */
  armrest: Face.at(296, 722, 0.62, v(-0.08, 0.97, 0.22)),
  /** Door trim, facing into the cabin. "Right" on this face points forward. */
  door: new Face(v(0.34, 0, -0.6), v(-1, 0, 0), v(0, 0, -1)),
  /** Door armrest top, level, protruding from the door. */
  doorArmrest: new Face(v(0.3, -0.36, -0.5), v(0, 1, 0), v(0, 0, -1)),
  /** Outside door mirror glass: halfway between facing the eye and facing back. */
  mirror: Face.at(1255, 305, 1.05, v(-0.304, 0.016, 0.953)),
  /** Rear-view mirror, turned toward the driver. */
  rearMirror: Face.at(249, 34, 0.6, v(0.43, -0.05, 0.9)),
  /** Headliner underside along the windscreen header. */
  headliner: new Face(v(-0.37, 0.235, -0.7), v(0, -1, 0.15)),
} as const;

/**
 * A-pillar and door seal depth by photo row: the base meets the dash top at about
 * 1.04 m, the top reaches the windscreen header at about 0.68 m (a 60° rake).
 */
export function pillarDepth(py: number): number {
  const t = Math.min(1.2, Math.max(-0.2, (315 - py) / 315));
  return 1.04 + (0.68 - 1.04) * t;
}

/**
 * A solid whose front surface follows a traced outline with a depth per pixel
 * (for surfaces that are not flat, like the A-pillar), pushed back by `offset`.
 */
export function ruledSlab(outline: Polygon, depthAt: (px: number, py: number) => number, offset: Vector3): BufferGeometry {
  const front = outline.map(([x, y]) => at(x, y, depthAt(x, y)));
  const back = front.map((p) => p.clone().add(offset));
  const tris = ShapeUtils.triangulateShape(
    outline.map(([x, y]) => new Vector2(x, y)),
    [],
  );
  const pos: number[] = [];
  const push = (p: Vector3) => pos.push(p.x, p.y, p.z);
  for (const [a, b, c] of tris) {
    push(front[a]);
    push(front[b]);
    push(front[c]);
    push(back[a]);
    push(back[c]);
    push(back[b]);
  }
  for (let i = 0; i < front.length; i++) {
    const j = (i + 1) % front.length;
    push(front[i]);
    push(back[i]);
    push(front[j]);
    push(front[j]);
    push(back[i]);
    push(back[j]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
