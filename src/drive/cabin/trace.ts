/**
 * Building the cabin from the photo trace (docs/refs/cockpit-2d-trace.py).
 *
 * The trace draws every part in the press photo's own pixels (1344×896). The skill's
 * eye-space table comes from a pinhole fit of that photo: optical centre (672, 448),
 * focal length 815 px (79° horizontal FOV) and the camera pitched down 12°. These
 * helpers run the fit backwards: a photo pixel becomes a ray from the eye, and a part
 * is built by projecting its traced outline onto a plane placed at a believable depth,
 * then extruding it into a solid. Whatever depth a plane gets, the part still lands
 * on its traced pixels at the default camera; the depth sets its real size and how it
 * moves with parallax.
 *
 * Eye space: origin at the driver's eye (eyeLift 0), +X right, +Y up, −Z forward,
 * not pitched. The fit is fixed here on purpose: tuning the camera moves the camera,
 * never the car.
 */
import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  MathUtils,
  Matrix4,
  Shape,
  ShapeUtils,
  Vector2,
  Vector3,
} from 'three/webgpu';

export const PHOTO = { width: 1344, height: 896, cx: 672, cy: 448, focal: 815, pitchDeg: -12 } as const;

const PITCH = MathUtils.degToRad(PHOTO.pitchDeg);
const COS = Math.cos(PITCH);
const SIN = Math.sin(PITCH);

export type Px = readonly [number, number];
export type Polygon = Px[];

/** Eye-space direction of the ray through photo pixel (px, py), scaled so camera-space depth is 1. */
export function ray(px: number, py: number, out = new Vector3()): Vector3 {
  const u = (px - PHOTO.cx) / PHOTO.focal;
  const v = -(py - PHOTO.cy) / PHOTO.focal;
  // Camera space (u, v, −1), rotated about X by the pitch.
  return out.set(u, v * COS + SIN, v * SIN - COS);
}

/** The point on the ray through (px, py) at a camera-space depth, as in the skill's table. */
export function at(px: number, py: number, depth: number): Vector3 {
  return ray(px, py).multiplyScalar(depth);
}

/** The photo pixel an eye-space point lands on (the inverse of `at`). */
export function photoOf(p: Vector3): Px {
  const depth = p.y * SIN - p.z * COS;
  const v = (p.y * COS + p.z * SIN) / depth;
  return [PHOTO.cx + (p.x / depth) * PHOTO.focal, PHOTO.cy - v * PHOTO.focal];
}

/** Size in metres of `pixels` photo pixels seen at a camera-space depth. */
export function metres(pixels: number, depth: number): number {
  return (pixels * depth) / PHOTO.focal;
}

/**
 * A flat face of the cabin. Outlines traced in photo pixels are projected onto it
 * and extruded toward the eye (positive thickness) or away from it (negative).
 */
export class Face {
  readonly point: Vector3;
  readonly normal: Vector3;
  readonly u: Vector3;
  readonly v: Vector3;
  private readonly basis: Matrix4;

  /**
   * @param point  any point on the face (eye space)
   * @param normal faces the driver; normalised here
   * @param uHint  direction that should read as "right" on the face (default +X)
   */
  constructor(point: Vector3, normal: Vector3, uHint = new Vector3(1, 0, 0)) {
    this.point = point.clone();
    this.normal = normal.clone().normalize();
    this.u = uHint.clone().sub(this.normal.clone().multiplyScalar(uHint.dot(this.normal))).normalize();
    this.v = new Vector3().crossVectors(this.normal, this.u);
    this.basis = new Matrix4().makeBasis(this.u, this.v, this.normal).setPosition(this.point);
  }

  /** A face through photo pixel (px, py) at a camera-space depth. */
  static at(px: number, py: number, depth: number, normal: Vector3, uHint?: Vector3): Face {
    return new Face(at(px, py, depth), normal, uHint);
  }

  /** Where the ray through photo pixel (px, py) meets this face. */
  project(px: number, py: number, out = new Vector3()): Vector3 {
    const d = ray(px, py, out);
    const t = this.point.dot(this.normal) / d.dot(this.normal);
    return d.multiplyScalar(t);
  }

  /**
   * Where the ray through (px, py) meets this face moved `lift` along its normal: the
   * spot for the top of a raised part (a knob's cap) that should land on its traced
   * pixel. `pointAt` lifts after projecting, which shifts the part on screen.
   */
  rayAt(px: number, py: number, lift: number, out = new Vector3()): Vector3 {
    const d = ray(px, py, out);
    const t = (this.point.dot(this.normal) + lift) / d.dot(this.normal);
    return d.multiplyScalar(t);
  }

  /** A point on the face, lifted `lift` metres along the normal. */
  pointAt(px: number, py: number, lift = 0): Vector3 {
    return this.project(px, py).addScaledVector(this.normal, lift);
  }

  /** Eye-space point at face-local metric coordinates (x along u, y along v). */
  local3(x: number, y: number, lift = 0): Vector3 {
    return this.point.clone().addScaledVector(this.u, x).addScaledVector(this.v, y).addScaledVector(this.normal, lift);
  }

  /**
   * An outline drawn in metres on this face, as photo pixels, so parts that are not in
   * the press photo (the visor, its papers) can still use `slab`.
   */
  metric(points: readonly (readonly [number, number])[]): Polygon {
    return points.map(([x, y]) => photoOf(this.local3(x, y)));
  }

  /** Face-local 2D coordinates of a photo pixel. */
  private local(px: number, py: number): Vector2 {
    const p = this.project(px, py).sub(this.point);
    return new Vector2(p.dot(this.u), p.dot(this.v));
  }

  /**
   * Extrude a traced outline into a solid sitting on the face.
   * @param outline   photo-pixel polygon (any winding)
   * @param thickness metres; positive builds toward the eye, negative behind the face
   * @param lift      start the solid this far off the face (e.g. buttons on a panel)
   * @param holes     photo-pixel polygons cut through the solid
   */
  slab(outline: Polygon, thickness: number, lift = 0, holes: Polygon[] = []): BufferGeometry {
    const toShape = (poly: Polygon, clockwise: boolean) => {
      let pts = poly.map(([x, y]) => this.local(x, y));
      if (ShapeUtils.isClockWise(pts) !== clockwise) pts = pts.reverse();
      return pts;
    };
    const shape = new Shape(toShape(outline, false));
    for (const hole of holes) shape.holes.push(new Shape(toShape(hole, true)));
    const geometry = new ExtrudeGeometry(shape, { depth: Math.abs(thickness), bevelEnabled: false, curveSegments: 4 });
    const offset = thickness < 0 ? lift + thickness : lift;
    geometry.applyMatrix4(new Matrix4().makeTranslation(0, 0, offset));
    geometry.applyMatrix4(this.basis);
    geometry.computeVertexNormals();
    return geometry;
  }

  /**
   * A flat quad over a photo-pixel rectangle with 0–1 UVs (u left→right, v bottom→top),
   * for canvas textures such as the cluster.
   */
  quad(x0: number, y0: number, x1: number, y1: number, lift = 0): BufferGeometry {
    const corners = [
      this.pointAt(x0, y1, lift),
      this.pointAt(x1, y1, lift),
      this.pointAt(x1, y0, lift),
      this.pointAt(x0, y0, lift),
    ];
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(corners.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return g;
  }

  /** Orientation that turns an object's +Y axis to this face's normal (for knobs and dials). */
  get uprightMatrix(): Matrix4 {
    return new Matrix4().makeBasis(this.u, this.normal, this.v.clone().negate());
  }
}

// ---------------------------------------------------------------------------
// Outlines in photo pixels.

export function rect(x0: number, y0: number, x1: number, y1: number): Polygon {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

export function roundRect(x: number, y: number, w: number, h: number, r: number, steps = 4): Polygon {
  const pts: Px[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  return pts;
}

export function circle(cx: number, cy: number, r: number, steps = 24): Polygon {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Px;
  });
}

/** Flatten an SVG path (absolute M L H V Q C Z, as the trace uses) into polygons. */
export function path(d: string, curveSteps = 8): Polygon[] {
  const tokens = d.match(/[MLHVQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const polys: Polygon[] = [];
  let current: Px[] = [];
  let x = 0;
  let y = 0;
  let i = 0;
  let cmd = '';
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Z]/i.test(tokens[i])) cmd = tokens[i++].toUpperCase();
    switch (cmd) {
      case 'M':
        if (current.length) polys.push(current);
        x = num();
        y = num();
        current = [[x, y]];
        cmd = 'L';
        break;
      case 'L':
        x = num();
        y = num();
        current.push([x, y]);
        break;
      case 'H':
        x = num();
        current.push([x, y]);
        break;
      case 'V':
        y = num();
        current.push([x, y]);
        break;
      case 'Q': {
        const [qx, qy, ex, ey] = [num(), num(), num(), num()];
        for (let s = 1; s <= curveSteps; s++) {
          const t = s / curveSteps;
          const a = (1 - t) * (1 - t);
          const b = 2 * (1 - t) * t;
          const c = t * t;
          current.push([a * x + b * qx + c * ex, a * y + b * qy + c * ey]);
        }
        x = ex;
        y = ey;
        break;
      }
      case 'C': {
        const [c1x, c1y, c2x, c2y, ex, ey] = [num(), num(), num(), num(), num(), num()];
        for (let s = 1; s <= curveSteps; s++) {
          const t = s / curveSteps;
          const mt = 1 - t;
          current.push([
            mt ** 3 * x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t ** 3 * ex,
            mt ** 3 * y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t ** 3 * ey,
          ]);
        }
        x = ex;
        y = ey;
        break;
      }
      case 'Z':
        if (current.length) polys.push(current);
        current = [];
        cmd = '';
        break;
      default:
        i++; // unsupported command: skip a token rather than loop forever
    }
  }
  if (current.length) polys.push(current);
  return polys.map((p) => dedupe(p));
}

/** The first polygon of a path, for single-shape outlines. */
export function outline(d: string, curveSteps?: number): Polygon {
  return path(d, curveSteps)[0];
}

function dedupe(poly: Px[]): Px[] {
  const out: Px[] = [];
  for (const p of poly) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.01) out.push(p);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (out.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01) out.pop();
  return out;
}
