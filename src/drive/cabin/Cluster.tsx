/**
 * Instrument cluster: recessed in its binnacle under an arched hood, behind the
 * wheel (whose rim hides the lower edge, as from the real seat). The dials are a
 * live canvas texture fed from the drive snapshot.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial } from 'three/webgpu';
import { $drive } from '../state';
import { CLUSTER_RECT, ClusterTexture, type ClusterState } from './clusterTexture';
import { faces } from './faces';
import { mat } from './materials';
import { Meshes, type MeshSpec } from './parts';
import { outline } from './trace';

function buildShell(): MeshSpec[] {
  const { cluster, clusterHood } = faces;
  const hood = outline(
    'M518 366 Q556 298 704 294 Q866 298 908 366 L890 370 Q850 316 704 313 Q576 316 536 370 Z',
  );
  return [
    {
      name: 'cluster-binnacle',
      geometry: cluster.slab(outline('M520 472 L524 362 Q560 302 704 298 Q862 302 904 362 L902 472 Z'), -0.03),
      material: mat.recess,
    },
    { name: 'cluster-hood', geometry: clusterHood.slab(hood, -0.12), material: mat.shellLight },
  ];
}

/** What the cluster shows, derived from the drive snapshot. */
export const clusterExtras = { hybrid: 0, signal: 'none' as ClusterState['signal'], midLine: '' };

export function Cluster() {
  const display = useMemo(() => new ClusterTexture(), []);
  const screen = useMemo(() => {
    const { x0, y0, x1, y1 } = CLUSTER_RECT;
    return {
      geometry: faces.cluster.quad(x0, y0, x1, y1, 0.002),
      material: new MeshBasicMaterial({ map: display.texture }),
    };
  }, [display]);
  useEffect(
    () => () => {
      screen.geometry.dispose();
      screen.material.dispose();
      display.texture.dispose();
    },
    [screen, display],
  );

  let lastDraw = 0;
  useFrame((state) => {
    const now = state.clock.elapsedTime;
    if (now - lastDraw < 1 / 20) return;
    lastDraw = now;
    const d = $drive.get();
    const lane = d.lane === 5 ? 'THROUGH LANE' : `LANE ${d.lane}`;
    display.draw({
      speedKmh: d.speedKmh,
      gear: d.gear,
      mode: d.mode,
      hybrid: clusterExtras.hybrid,
      fuel: 0.68,
      midLine:
        clusterExtras.midLine ||
        (d.gantryMetres >= 0 ? `GANTRY ${Math.round(d.gantryMetres / 10) * 10} m · ${lane}` : lane),
      ready: true,
      ev: false,
      signal: clusterExtras.signal,
    });
  });

  return (
    <group name="cluster">
      <Meshes build={buildShell} />
      <mesh name="cluster-screen" geometry={screen.geometry} material={screen.material} />
    </group>
  );
}
