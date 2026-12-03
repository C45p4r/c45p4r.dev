/**
 * Centre console, sloping down toward the driver:
 * - audio unit (CD slot, RADIO / MEDIA, two knobs);
 * - the short silver shift lever at the upper right with the R/N/D/B gate below it,
 *   and the P switch under the gate;
 * - the drive-mode row: POSITION seat buttons, ECO, the drive-mode dial
 *   (PUSH NORMAL), SPORT, EV;
 * - the Remote Touch controller (a mouse-like joystick) at the front of the armrest;
 * - leather knee pads on both sides (red in Caspar's Black/Red F Sport).
 */
import { CapsuleGeometry, CylinderGeometry, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { faces } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { at, circle, Face, metres, outline, rect, roundRect } from './trace';

/**
 * A knob or dial whose top face sits on the traced pixel, `lift` off the face, with
 * its body sunk into the panel below (the photo shows the top, not the base).
 */
function knob(face: Face, px: number, py: number, rPx: number, height: number, lift = 0) {
  const depth = face.project(px, py).length();
  const r = metres(rPx, depth);
  const g = new CylinderGeometry(r, r * 1.04, height, 32);
  const centre = face.rayAt(px, py, lift).addScaledVector(face.normal, -height / 2);
  g.applyMatrix4(new Matrix4().copy(face.uprightMatrix).setPosition(centre));
  return g;
}

function build(): MeshSpec[] {
  const { consoleUpper, consoleMode, armrest } = faces;
  const out: MeshSpec[] = [];
  const add = (name: string, geometry: MeshSpec['geometry'], material: MeshSpec['material']) =>
    out.push({ name, geometry, material });

  // Console body and knee pads, on a plane a little behind the control faces.
  const body = new Face(consoleUpper.pointAt(360, 640).addScaledVector(consoleUpper.normal, -0.03), new Vector3(-0.1, 0.55, 0.83));
  add('console-body', body.slab(outline('M250 520 L482 516 Q472 640 426 760 Q398 830 380 900 L128 900 Q158 820 198 750 Q242 650 250 520 Z'), -0.25), mat.shell);
  add('knee-pad-left', body.slab(outline('M228 522 Q205 640 150 760 Q112 840 92 900 L130 900 Q154 830 194 760 Q240 650 252 528 Z'), 0.03), mat.leather);
  add('knee-pad-right', body.slab(outline('M480 520 Q472 640 422 760 Q384 840 356 900 L400 900 Q426 840 458 770 Q498 650 502 524 Z'), 0.03), mat.leather);

  // Audio unit.
  add('audio-unit', consoleUpper.slab(outline('M252 540 L462 537 L460 626 L246 630 Z'), 0.012), mat.panel);
  add('cd-slot', consoleUpper.slab(rect(262, 551, 384, 556), 0.001, 0.012), mat.recess);
  for (const [x0, x1] of [
    [256, 296],
    [300, 316],
    [326, 342],
    [352, 392],
  ]) {
    add('audio-button', consoleUpper.slab(roundRect(x0, 580, x1 - x0, 10, 2), 0.004, 0.012), mat.button);
  }
  add('audio-display', consoleUpper.slab(roundRect(282, 603, 52, 14, 3), 0.002, 0.012), mat.readout);
  add('audio-knob', knob(consoleUpper, 258, 610, 10, 0.03, 0.022), mat.button);
  add('audio-knob', knob(consoleUpper, 356, 610, 10, 0.03, 0.022), mat.button);

  // Shift gate, lever and P switch.
  add('shift-gate', consoleUpper.slab(roundRect(394, 618, 40, 34, 4), 0.008), mat.panel);
  const base = consoleUpper.pointAt(402, 612, 0.01);
  const tip = at(396, 552, consoleUpper.project(396, 552).length() - 0.07);
  const axis = tip.clone().sub(base);
  const lever = new CapsuleGeometry(0.014, Math.max(0.01, axis.length() - 0.028), 6, 16);
  lever.applyMatrix4(
    new Matrix4().compose(
      base.clone().add(tip).multiplyScalar(0.5),
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.clone().normalize()),
      new Vector3(1, 1, 1),
    ),
  );
  add('shift-lever', lever, mat.silver);
  add('p-switch', consoleMode.slab(roundRect(372, 668, 34, 30, 4), 0.012), mat.button);
  add('p-lamp', consoleMode.slab(rect(384, 674, 394, 676), 0.001, 0.0122), mat.readout);

  // Drive-mode row.
  add('mode-panel', consoleMode.slab(outline('M244 636 L460 632 L452 706 L228 712 Z'), 0.01), mat.panel);
  add('drive-mode-dial', knob(consoleMode, 301, 671, 25, 0.04, 0.022), mat.silver);
  add('eco-button', consoleMode.slab(roundRect(250, 666, 20, 18, 3), 0.006, 0.01), mat.button);
  add('ev-button', consoleMode.slab(roundRect(332, 668, 24, 20, 3), 0.006, 0.01), mat.button);
  add('sport-button', consoleMode.slab(roundRect(332, 646, 24, 14, 3), 0.005, 0.01), mat.button);
  add('seat-button', consoleMode.slab(circle(238, 690, 6), 0.005, 0.01), mat.button);
  add('seat-button', consoleMode.slab(circle(252, 694, 6), 0.005, 0.01), mat.button);

  // Armrest, cupholder lid and the Remote Touch controller.
  add('armrest', armrest.slab(outline('M188 738 L372 728 Q360 820 330 900 L118 900 Q150 820 188 738 Z'), -0.05), mat.leather);
  add('console-lid', armrest.slab(outline('M150 720 L200 716 L196 760 L138 764 Z'), -0.02), mat.recess);
  add('remote-touch-base', armrest.slab(outline('M262 716 Q296 706 330 712 L336 728 Q298 736 260 732 Z'), 0.008), mat.silver);
  const mouse = new CapsuleGeometry(0.022, 0.03, 6, 16);
  mouse.scale(1, 1, 0.55);
  mouse.rotateZ(Math.PI / 2);
  // Seated so its top (not its middle) lands on the traced spot.
  const mouseTop = armrest.rayAt(298, 722, 0.024).addScaledVector(armrest.normal, -0.022);
  mouse.applyMatrix4(new Matrix4().copy(armrest.uprightMatrix).setPosition(mouseTop));
  add('remote-touch', mouse, mat.button);

  return out;
}

export function Console() {
  return <Meshes build={build} />;
}
