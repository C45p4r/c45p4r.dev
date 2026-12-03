/**
 * The overhead gantry: two posts on the parapets, a box truss across all five lanes,
 * and one panel centred over each lane, facing the traffic. Built once in its own
 * frame (the road frame at the gantry: +X right, +Y up, −Z the direction of travel)
 * and cloned into whichever tile holds a gantry.
 */
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three/webgpu';
import { roadMat } from '../road/materials';
import { LANE, laneCentre, MARGIN } from '../road/layout';
import { GANTRY_PANELS, PANEL, panelTexture } from './panels';

/** Underside of the panels above the road (m). HK headroom is at least 5.1 m; to confirm. */
const PANEL_BOTTOM = 5.5;

export function buildGantry(): Group {
  const g = new Group();
  g.name = 'gantry';
  const left = laneCentre(1) - LANE / 2 - MARGIN - 0.3;
  const right = laneCentre(5) + LANE / 2 + MARGIN + 0.3;
  const postTop = PANEL_BOTTOM + PANEL.height + 0.2;

  for (const x of [left, right]) {
    const post = new Mesh(new BoxGeometry(0.45, postTop - 1.1, 0.45), roadMat.steel);
    post.position.set(x, 1.1 + (postTop - 1.1) / 2, 0);
    g.add(post);
  }
  const span = right - left + 0.45;
  const beam = new Mesh(new BoxGeometry(span, 0.9, 0.7), roadMat.steel);
  beam.position.set((left + right) / 2, PANEL_BOTTOM + 1.2, 0);
  g.add(beam);
  const walkway = new Mesh(new BoxGeometry(span, 0.08, 0.9), roadMat.steel);
  walkway.position.set((left + right) / 2, PANEL_BOTTOM - 0.15, -0.2);
  g.add(walkway);

  GANTRY_PANELS.forEach((spec, i) => {
    const x = laneCentre(i + 1);
    const y = PANEL_BOTTOM + PANEL.height / 2;
    const back = new Mesh(new BoxGeometry(PANEL.width, PANEL.height, 0.08), roadMat.steel);
    back.position.set(x, y, 0.45);
    const face = new Mesh(new PlaneGeometry(PANEL.width, PANEL.height), new MeshBasicMaterial({ map: panelTexture(spec) }));
    face.name = `panel-${i + 1}`;
    // Faces +Z: toward the oncoming car.
    face.position.set(x, y, 0.5);
    g.add(back, face);
  });

  g.traverse((o) => {
    o.matrixAutoUpdate = false;
    o.updateMatrix();
  });
  return g;
}

/** Free the gantry's own GPU resources (geometries, panel textures and materials). */
export function disposeGantry(g: Group) {
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    if (o.material instanceof MeshBasicMaterial) {
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}
