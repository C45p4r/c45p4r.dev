/**
 * Right of the cluster: the outer vent with the switch bank below it (two buttons
 * and a round knob), and the phone on a clip mount on that vent, right of the wheel.
 */
import { BoxGeometry, Matrix4, Vector3 } from 'three/webgpu';
import { faces } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { circle, Face, rect, roundRect } from './trace';

function build(): MeshSpec[] {
  const { right } = faces;
  const out: MeshSpec[] = [];
  const add = (name: string, geometry: MeshSpec['geometry'], material: MeshSpec['material']) =>
    out.push({ name, geometry, material });

  add('right-dash-face', right.slab(rect(900, 340, 1036, 546), -0.06), mat.shell);
  add('right-vent-bezel', right.slab(roundRect(924, 352, 96, 98, 12), 0.01), mat.panel);
  add('right-vent-throat', right.slab(rect(936, 368, 1012, 438), 0.0006, 0.0101), mat.recess);
  for (const y of [380, 392, 404, 416, 428]) add('right-vent-slat', right.slab(rect(940, y - 1.8, 1008, y + 1.8), 0.004, 0.0106), mat.button);
  add('right-vent-knob', right.slab(roundRect(954, 398, 34, 10, 3), 0.006, 0.0146), mat.button);
  add('right-vent-thumbwheel', right.slab(roundRect(926, 384, 9, 26, 4), 0.008, 0.01), mat.button);

  add('switch-bank', right.slab(roundRect(926, 472, 92, 54, 6), 0.008), mat.panel);
  add('switch', right.slab(roundRect(936, 484, 14, 24, 3), 0.006, 0.008), mat.button);
  add('switch', right.slab(roundRect(956, 484, 14, 24, 3), 0.006, 0.008), mat.button);
  add('switch-knob', right.slab(circle(992, 497, 12), 0.01, 0.008), mat.button);

  // Phone: 72 × 147 mm, standing about 5 cm proud of the vent, turned a little toward the driver.
  const phoneFace = new Face(
    right.pointAt(971, 410, 0.055),
    right.normal.clone().applyAxisAngle(new Vector3(0, 1, 0), 0.12),
  );
  add('phone-body', phoneFace.slab(roundRect(930, 336, 82, 149, 13), -0.009), mat.recess);
  add('phone-screen', phoneFace.slab(roundRect(934, 341, 74, 139, 10), 0.0005, 0.0003), mat.phoneScreen);
  // Clip mount: a short arm from the phone's back into the vent slats.
  const arm = new BoxGeometry(0.02, 0.016, 0.05);
  const from = phoneFace.pointAt(971, 410, -0.009);
  const to = right.pointAt(971, 410, 0.01);
  arm.applyMatrix4(
    new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)).setPosition(from.clone().add(to).multiplyScalar(0.5)),
  );
  add('phone-mount', arm, mat.panel);

  return out;
}

export function RightVent() {
  return <Meshes build={build} />;
}
