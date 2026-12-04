/**
 * The windscreen glass, carrying the drizzle and the wipers (look/rain.ts). It's
 * a plane from below the dash line to above the roof header and wider than both
 * pillars, so the cabin hides its edges; it draws after everything else, over what's
 * behind it.
 *
 * It also starts the wiper strokes: every `rain.wipeEvery` seconds, scaled by the fan
 * speed (car.ts), and none while parked or with the car off. Golden frames and a
 * held look clock place the strokes on the plain interval, so captures repeat. The
 * wiper stalk asks for a single mist wipe.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { car, rainScale, wipeScale } from '../car';
import { drive } from '../sim';
import { introHidesRoad } from '../intro/state';
import { tune } from '../tunables';
import { lookHold, lookTime } from './clock';
import { GLASS, glassNodes, rain, STROKE } from './rain';

function buildGlass() {
  const base = new Vector3(...GLASS.base);
  const up = new Vector3(...GLASS.header).sub(base);
  const rise = up.length();
  up.normalize();
  const across = new Vector3(1, 0, 0);
  const normal = new Vector3().crossVectors(across, up);
  const height = rise + GLASS.below + GLASS.above;
  const width = GLASS.right - GLASS.left;
  const geometry = new PlaneGeometry(width, height);
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const nodes = glassNodes();
  material.colorNode = nodes.colour;
  material.opacityNode = nodes.opacity;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'windscreen';
  // Centre of the plane: halfway along it, from the hidden strip below the dash line.
  const centre = base
    .clone()
    .addScaledVector(up, height / 2 - GLASS.below)
    .addScaledVector(across, (GLASS.left + GLASS.right) / 2);
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(new Matrix4().makeBasis(across, up, normal).setPosition(centre));
  // After the opaque cabin and road, so the drops can read what's behind them.
  mesh.renderOrder = 10;
  return mesh;
}

export function Drizzle() {
  const glass = useMemo(buildGlass, []);
  useEffect(
    () => () => {
      glass.geometry.dispose();
      (glass.material as MeshBasicNodeMaterial).dispose();
    },
    [glass],
  );
  const strokes = useMemo(() => ({ start: 0, prev: -1, ready: false }), []);
  useFrame(() => {
    const r = tune.rain;
    rain.density.value = r.drops * rainScale();
    rain.size.value = r.dropSize;
    rain.refraction.value = r.refraction;

    const t = lookTime.value;
    // Resting while parked, switched off, or still in the car park (out of the rain).
    const resting = drive.phase === 'parked' || car.power !== 'on' || introHidesRoad();
    const every = resting ? Infinity : r.wipeEvery * wipeScale();
    if (!strokes.ready || drive.frozen || lookHold.at !== null || t < strokes.start) {
      // On the plain interval: the same strokes every time for a given clock.
      strokes.start = Math.floor(t / r.wipeEvery) * r.wipeEvery;
      strokes.prev = strokes.start - r.wipeEvery;
      strokes.ready = true;
    } else if (car.wipeNow && t - strokes.start >= STROKE) {
      // The wiper stalk's mist wipe: one stroke now, once the last one is done.
      strokes.prev = strokes.start;
      strokes.start = t;
      car.wipeNow = false;
    } else if (t - strokes.start >= every) {
      strokes.prev = strokes.start;
      // Keep the rhythm unless the wipers were resting.
      strokes.start = t - strokes.start < 2 * every ? strokes.start + every : t;
    }
    rain.strokeStart.value = strokes.start;
    rain.prevStrokeStart.value = strokes.prev;
  }, -40);
  return <primitive object={glass} />;
}
