/**
 * Dev only: the sun visor as the camera sees it, in CSS pixels, for baking into the
 * Lite poster (scripts/visor-projection.mjs). Each part is the convex outline of its
 * projected mesh; the papers are their visible quads, as the links use them.
 */
import { Vector3, type Camera, type Mesh, type Scene } from 'three/webgpu';
import { projectVisorPapers } from '../cabin/VisorLinks';

/** Drawn in this order: visor, papers, then what sits over the papers. */
const PARTS = [
  'visor',
  'paper-work',
  'paper-notes',
  'paper-cv',
  'paper-about',
  'paper-contact',
  'visor-pouch',
  'visor-strap',
  'octopus-card',
  'parking-ticket',
];

type P = [number, number];

/** Convex hull (Andrew's monotone chain), counter-clockwise. */
function hull(points: P[]): P[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P[]) => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half([...pts].reverse())];
}

const round = (p: P): P => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

export function visorShapes(scene: Scene, camera: Camera, width: number, height: number) {
  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  const v = new Vector3();
  const parts: Record<string, P[]> = {};
  for (const name of PARTS) {
    const mesh = scene.getObjectByName(name) as Mesh | undefined;
    if (!mesh) continue;
    const pos = mesh.geometry.getAttribute('position');
    const pts: P[] = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).project(camera);
      pts.push([((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height]);
    }
    parts[name] = hull(pts).map(round);
  }
  const papers = Object.fromEntries(
    Object.entries(projectVisorPapers(camera, width, height)).map(([id, q]) => [id, q.map(round)]),
  );
  return { size: [width, height], papers, parts };
}
