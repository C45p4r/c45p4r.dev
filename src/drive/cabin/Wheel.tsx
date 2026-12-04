/**
 * The F Sport steering wheel: three spokes, the airbag hub with the Lexus badge,
 * button pads on both side spokes (audio, MODE and volume on the left; DISP and
 * phone on the right), the silver lower spoke with its F SPORT plate, and the
 * three stalks behind the rim (wipers left, indicators right, cruise lower right).
 *
 * The rim reads as a circle in T_12831, so the wheel's plane faces the eye along
 * the ray to its centre. Outer diameter 0.37 m at about 0.66 m.
 */
import { Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three/webgpu';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { at, circle, Face, outline, PHOTO, roundRect, type Polygon } from './trace';

/** Rim centre in the photo and its outer radius (trace: circle r 207 + half its 44 px stroke). */
const RIM = { px: 704, py: 508, outerPx: 229, outerM: 0.185 } as const;

function build(): MeshSpec[] {
  const depth = (RIM.outerM * PHOTO.focal) / RIM.outerPx;
  const centre = at(RIM.px, RIM.py, depth);
  const toEye = centre.clone().negate().normalize();
  // Planes parallel to the wheel, facing the eye; "up" on the wheel is world up.
  const hubPlane = new Face(centre.clone().addScaledVector(toEye, 0.05), toEye);
  const spokePlane = new Face(centre.clone().addScaledVector(toEye, 0.012), toEye);
  const out: MeshSpec[] = [];
  const add = (name: string, geometry: MeshSpec['geometry'], material: MeshSpec['material']) =>
    out.push({ name, geometry, material });

  // Rim: torus in the wheel plane.
  const tube = 0.0175;
  const rim = new TorusGeometry(RIM.outerM - tube, tube, 14, 72);
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), toEye);
  rim.applyMatrix4(new Matrix4().compose(centre, q, new Vector3(1, 1, 1)));
  add('wheel-rim', rim, mat.wheelLeather);

  // Side spokes and their button pads.
  add('spoke-left', spokePlane.slab(outline('M492 470 L592 466 L594 566 L500 560 Z'), -0.03), mat.panel);
  add('spoke-right', spokePlane.slab(outline('M908 470 L808 466 L806 566 L900 560 Z'), -0.03), mat.panel);
  const pads: Polygon[] = [
    circle(560, 496, 18),
    circle(840, 496, 18),
    ...[530, 562, 812, 844].flatMap((x) => [roundRect(x, 524, 26, 14, 3), roundRect(x, 544, 26, 14, 3)]),
  ];
  for (const p of pads) add('wheel-button', spokePlane.slab(p, 0.008), mat.button);

  // Silver lower spoke with the F SPORT plate.
  add('spoke-lower', spokePlane.slab(outline('M592 578 Q646 596 700 596 Q754 596 808 578 L762 692 L638 692 Z'), -0.025), mat.silver);
  add('fsport-plate', spokePlane.slab(roundRect(676, 660, 48, 12, 2), 0.002, 0.0005), mat.recess);

  // Airbag hub and the badge (ellipse ring with the L).
  add('wheel-hub', hubPlane.slab(outline('M592 456 Q700 430 808 456 Q830 520 802 590 Q700 616 598 590 Q570 520 592 456 Z'), -0.05), mat.shell);
  const ring = (rx: number, ry: number) =>
    Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      return [700 + rx * Math.cos(a), 500 + ry * Math.sin(a)] as const;
    });
  add('badge-ring', hubPlane.slab(ring(48.5, 32.5), 0.004, 0, [ring(43.5, 27.5)]), mat.chrome);
  add('badge-l', hubPlane.slab(outline('M681 481 L687 479 L696 512 L727 505 L729 511 L692 520 Z'), 0.004), mat.chrome);

  // Stalks behind the rim, on the column just behind the wheel plane.
  const stalkPlane = new Face(centre.clone().addScaledVector(toEye, -0.07), toEye);
  add('stalk-wipers', stalkPlane.slab(outline('M548 452 L500 446 Q492 446 492 454 L494 464 Q496 470 504 470 L546 472 Z'), 0.02), mat.button);
  add('stalk-indicators', stalkPlane.slab(outline('M852 452 L900 446 Q908 446 908 454 L906 464 Q904 470 896 470 L854 472 Z'), 0.02), mat.button);
  add('stalk-cruise', stalkPlane.slab(outline('M796 584 L846 596 Q852 598 850 606 L846 612 L792 600 Z'), 0.02), mat.button);

  return out;
}

export function Wheel() {
  return <Meshes build={build} />;
}
