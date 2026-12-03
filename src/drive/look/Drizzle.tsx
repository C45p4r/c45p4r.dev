/**
 * The windscreen glass, carrying the drizzle and the wipers (look/rain.ts). It's
 * a plane from below the dash line to above the roof header and wider than both
 * pillars, so the cabin hides its edges; it draws after everything else, over what's
 * behind it.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { tune } from '../tunables';
import { GLASS, glassNodes, rain } from './rain';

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
  useFrame(() => {
    const r = tune.rain;
    rain.density.value = r.drops;
    rain.size.value = r.dropSize;
    rain.refraction.value = r.refraction;
    rain.interval.value = r.wipeEvery;
  }, -40);
  return <primitive object={glass} />;
}
