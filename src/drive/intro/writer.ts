/**
 * Collects the car park's triangles, one writer per material, in car park coordinates
 * (x east, y up, z south). Quads are flat-shaded; each can be told which way it should
 * face, and turns itself round if it doesn't.
 */
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three/webgpu';

const e1 = new Vector3();
const e2 = new Vector3();
const n = new Vector3();

export type V3 = readonly [number, number, number];
type UV = readonly [number, number];

export class Writer {
  private pos: number[] = [];
  private nor: number[] = [];
  private uvs: number[] = [];

  /** A quad a-b-c-d; `facing` (optional) is a direction its front should face. */
  quad(
    a: V3,
    b: V3,
    c: V3,
    d: V3,
    facing?: V3,
    uv: readonly [UV, UV, UV, UV] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ) {
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(e1, e2);
    if (n.lengthSq() < 1e-12) {
      e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      n.crossVectors(e1, e2);
    }
    n.normalize();
    let pts = [a, b, c, d];
    let tex = [...uv];
    if (facing && n.x * facing[0] + n.y * facing[1] + n.z * facing[2] < 0) {
      pts = [a, d, c, b];
      tex = [uv[0], uv[3], uv[2], uv[1]];
      n.negate();
    }
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...pts[i]);
      this.nor.push(n.x, n.y, n.z);
      this.uvs.push(...tex[i]);
    }
  }

  /** An axis-aligned box from `min` to `max`, its faces outward (leave some out with `skip`: 'x+', 'y-', …). */
  box(min: V3, max: V3, skip = '') {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    if (!skip.includes('x+')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('x-')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('y+')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('y-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    if (!skip.includes('z+')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('z-')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  }

  /** A horizontal rectangle at height y, facing up (or down for a ceiling). */
  flat(x0: number, x1: number, z0: number, z1: number, y: number, down = false) {
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0]);
  }

  /** A vertical wall from (xa, za) to (xb, zb), y0 to y1, facing `facing`. */
  wall(xa: number, za: number, xb: number, zb: number, y0: number, y1: number, facing: V3) {
    this.quad([xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], facing);
  }

  get empty() {
    return this.pos.length === 0;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    g.computeBoundingSphere();
    return g;
  }
}
