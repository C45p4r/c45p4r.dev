/**
 * The driver's side (right-hand drive): the A-pillar, wide at the roof and narrowing
 * to the dash corner with a black seal on its door side; the side window; the door
 * mirror on the beltline at the window's front-lower corner (white housing); and the
 * door trim with the mirror switch pod, the chrome inner handle in its silver housing,
 * the insert band and the armrest with the window switch bank.
 */
import { Vector3 } from 'three/webgpu';
import { faces, pillarDepth, ruledSlab } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { Face, outline, roundRect } from './trace';

function build(): MeshSpec[] {
  const { door, doorArmrest, mirror } = faces;
  const out: MeshSpec[] = [];
  const add = (name: string, geometry: MeshSpec['geometry'], material: MeshSpec['material']) =>
    out.push({ name, geometry, material });

  // A-pillar trim and the door-frame seal beside it, following the pillar's rake.
  const outward = new Vector3(0.05, 0, -0.03);
  add(
    'a-pillar',
    ruledSlab(outline('M1000 -40 Q955 160 918 300 L990 334 Q1035 170 1095 -40 Z'), (_, y) => pillarDepth(y), outward),
    mat.shellLight,
  );
  add(
    'door-seal',
    ruledSlab(outline('M1095 -40 L1128 -40 Q1064 190 1042 362 L1016 354 Q1038 180 1095 -40 Z'), (_, y) => pillarDepth(y) + 0.02, outward),
    mat.recess,
  );

  // Door mirror: white housing (running off the frame to the right), dark glass, and
  // the black sail at the window corner.
  const housing = outline('M1095 382 Q1098 300 1150 248 Q1172 228 1212 226 L1440 226 L1440 392 Q1250 394 1176 380 Q1120 374 1095 382 Z');
  add('mirror-housing', mirror.slab(housing, -0.09), mat.paint);
  add('mirror-glass', mirror.slab(outline('M1166 250 Q1182 239 1216 239 L1440 241 L1440 376 Q1250 380 1186 368 Q1160 332 1166 250 Z'), 0.004, 0.001), mat.glass);
  const sail = Face.at(1075, 350, 0.98, new Vector3(-0.85, 0.05, 0.5));
  add('mirror-sail', sail.slab(outline('M1040 332 L1102 300 L1112 388 L1046 372 Z'), -0.03), mat.recess);

  // Door trim (runs off the frame to the right) and the window sill.
  add('door-trim', door.slab(outline('M1030 364 L1440 432 L1440 900 L1030 900 Z'), -0.05), mat.shell);
  add('window-sill', door.slab(outline('M1030 360 L1440 426 L1440 444 L1030 378 Z'), 0.02), mat.recess);
  add('mirror-switch-pod', door.slab(outline('M1056 400 L1112 398 L1116 438 L1058 442 Z'), 0.02), mat.panel);
  for (const x of [1064, 1076, 1088, 1100]) add('mirror-switch', door.slab(roundRect(x, 410, 8, 8, 2), 0.006, 0.02), mat.button);
  add('door-insert', door.slab(outline('M1064 540 Q1200 560 1440 616 L1440 760 Q1200 652 1100 604 Z'), 0.01), mat.leather);
  add(
    'handle-housing',
    door.slab(outline('M1046 456 Q1120 446 1184 476 Q1196 500 1186 522 Q1160 556 1112 566 Q1072 566 1056 544 Q1044 500 1046 456 Z'), 0.012),
    mat.silver,
  );
  add(
    'handle-recess',
    door.slab(outline('M1062 474 Q1120 466 1168 490 Q1176 506 1168 520 Q1144 544 1110 548 Q1082 548 1072 532 Q1062 504 1062 474 Z'), 0.001, 0.012),
    mat.recess,
  );
  add('door-handle', door.slab(outline('M1080 512 Q1124 500 1166 496 L1166 506 Q1126 512 1086 524 Z'), 0.014, 0.012), mat.chrome);

  // Armrest with the window switch bank, protruding from the door.
  add('door-armrest', doorArmrest.slab(outline('M986 600 L1096 598 L1150 704 L1002 722 Z'), -0.05), mat.leather);
  for (const [x, y, w] of [
    [1010, 618, 20],
    [1036, 616, 20],
    [1020, 642, 22],
    [1048, 640, 22],
    [1032, 668, 22],
    [1060, 666, 22],
  ]) {
    add('window-switch', doorArmrest.slab(roundRect(x, y, w, 12, 2), 0.008), mat.button);
  }

  return out;
}

export function Door() {
  return <Meshes build={build} />;
}
