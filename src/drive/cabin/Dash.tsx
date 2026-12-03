/**
 * Dash shell: the top surface under the windscreen, the passenger-side face with
 * its satin-silver trim, the lower dash behind the wheel and the column shroud.
 */
import { Vector3 } from 'three/webgpu';
import { faces } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { Face, outline, type Polygon } from './trace';

function build(): MeshSpec[] {
  const { top, passenger, knee } = faces;
  // Dash top (trace "c2dashTop"), widened past the frame edge so no sky shows at the left.
  const dashTop: Polygon = [
    [-80, 282],
    [918, 292],
    [992, 334],
    [700, 341],
    [-80, 347],
  ];
  // Passenger face: left of the centre stack down to the floor; under the climate
  // panel it runs on behind the console.
  const passengerFace: Polygon = [
    [-80, 344],
    [150, 344],
    [150, 520],
    [262, 520],
    [262, 900],
    [-80, 900],
  ];
  const trim = outline('M-80 446 Q80 451 160 456 L160 488 Q80 484 -80 478 Z');
  // Lower dash behind the wheel, between the stack and the door.
  const kneeFace: Polygon = [
    [470, 436],
    [1040, 436],
    [1040, 900],
    [470, 900],
  ];
  // Steering column shroud (trace), on its own plane a little nearer than the dash.
  const column = new Face(faces.knee.pointAt(700, 640).add(new Vector3(0, 0.04, 0.12)), new Vector3(0, 0.45, 0.89));
  const shroud = outline('M600 640 Q700 600 800 640 L830 900 L580 900 Z');

  return [
    { name: 'dash-top', geometry: top.slab(dashTop, -0.04), material: mat.shellLight },
    { name: 'dash-passenger-face', geometry: passenger.slab(passengerFace, -0.04), material: mat.shell },
    { name: 'dash-silver-trim', geometry: passenger.slab(trim, 0.008, 0.002), material: mat.silver },
    { name: 'dash-knee', geometry: knee.slab(kneeFace, -0.04), material: mat.shell },
    { name: 'column-shroud', geometry: column.slab(shroud, -0.12), material: mat.recess },
  ];
}

export function Dash() {
  return <Meshes build={build} />;
}
