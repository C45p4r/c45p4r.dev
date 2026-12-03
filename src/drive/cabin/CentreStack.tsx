/**
 * Centre stack, top to bottom as T_12831 shows it (right-hand drive):
 * - the 10.3-inch screen standing in a shallow hood on top of the dash;
 * - two centre vents with the red hazard button between them, thumbwheels at the outer ends;
 * - the POWER button (chrome ring, blue ring light) at the right end, left of the cluster hood;
 * - the climate panel: display, red ▲ / blue ▼ temperature buttons at both ends,
 *   a button row underneath, and the satin-silver trim strip below it.
 */
import { CylinderGeometry, Matrix4 } from 'three/webgpu';
import { faces } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { circle, metres, outline, rect, roundRect, type Polygon } from './trace';

function build(): MeshSpec[] {
  const { stack, screen, screenHood } = faces;
  const out: MeshSpec[] = [];
  const add = (name: string, geometry: MeshSpec['geometry'], material: MeshSpec['material']) =>
    out.push({ name, geometry, material });

  // Screen hood and the screen standing in it.
  add('screen-hood', screenHood.slab(outline('M160 344 Q168 304 226 300 L506 296 Q526 300 530 340 Z'), -0.1), mat.panel);
  add('screen-bezel', screen.slab(roundRect(274, 258, 224, 78, 4), -0.014), mat.recess);
  add('screen-face', screen.slab(rect(279, 263, 493, 331), 0.001, 0.0005), mat.screen);

  // Stack body behind the faces, so nothing behind shows through.
  add('stack-body', stack.slab(rect(136, 338, 526, 522), -0.12), mat.shell);

  // Vents and hazard.
  add('vent-bezel', stack.slab(roundRect(138, 352, 320, 68, 12), 0.01), mat.panel);
  for (const x0 of [166, 316]) {
    add('vent-throat', stack.slab(rect(x0, 364, x0 + 116, 410), 0.0006, 0.0101), mat.recess);
    for (const y of [374, 385, 396]) add('vent-slat', stack.slab(rect(x0 + 4, y - 1.8, x0 + 112, y + 1.8), 0.004, 0.0106), mat.button);
    add('vent-knob', stack.slab(roundRect(x0 + 42, 380, 44, 11, 3), 0.006, 0.0146), mat.button);
  }
  for (const x0 of [148, 438]) add('vent-thumbwheel', stack.slab(roundRect(x0, 372, 11, 28, 4), 0.008, 0.01), mat.button);
  add('hazard-button', stack.slab(roundRect(288, 366, 24, 40, 4), 0.014, 0.01), mat.button);
  add('hazard-symbol', stack.slab(outline('M300 377 L308 393 L292 393 Z'), 0.001, 0.024), mat.hazard);

  // POWER button on its own panel beside the cluster hood.
  add('power-panel', stack.slab(outline('M458 350 Q470 340 500 342 L524 362 L520 440 L462 436 Z'), 0.01), mat.panel);
  add('power-ring', stack.slab(circle(489, 384, 19), 0.014, 0.01, [circle(489, 384, 15)]), mat.chrome);
  add('power-light', stack.slab(circle(489, 384, 15), 0.001, 0.0225, [circle(489, 384, 13)]), mat.powerRing);
  const depth = stack.project(489, 384).length();
  const button = new CylinderGeometry(metres(13, depth), metres(13, depth), 0.012, 28);
  button.applyMatrix4(
    new Matrix4().copy(stack.uprightMatrix).setPosition(stack.pointAt(489, 384, 0.016)),
  );
  add('power-button', button, mat.recess);

  // Climate panel.
  add('climate-panel', stack.slab(roundRect(160, 440, 308, 62, 8), 0.012), mat.panel);
  add('climate-display', stack.slab(rect(212, 447, 402, 474), 0.001, 0.012), mat.readout);
  const buttons: Polygon[] = [
    roundRect(170, 448, 34, 20, 3),
    roundRect(408, 448, 34, 20, 3),
    roundRect(170, 474, 34, 20, 3),
    roundRect(408, 474, 34, 20, 3),
    ...[210, 244, 278, 312, 346].map((x) => roundRect(x, 479, 30, 16, 3)),
    roundRect(380, 479, 24, 16, 3),
  ];
  for (const b of buttons) add('climate-button', stack.slab(b, 0.005, 0.012), mat.button);
  for (const x of [181, 425]) {
    add('temp-up', stack.slab(outline(`M${x} 461 L${x + 6} 453 L${x + 12} 461 Z`), 0.001, 0.0172), mat.hazard);
    add('temp-down', stack.slab(outline(`M${x} 481 L${x + 6} 489 L${x + 12} 481 Z`), 0.001, 0.0172), mat.powerRing);
  }
  add('climate-trim', stack.slab(outline('M160 503 L470 500 L468 511 L162 515 Z'), 0.008), mat.silver);

  return out;
}

export function CentreStack() {
  return <Meshes build={build} />;
}
