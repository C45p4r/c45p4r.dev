import { useEffect, useMemo } from 'react';
import type { BufferGeometry, Material, Matrix4 } from 'three/webgpu';

export type MeshSpec = { geometry: BufferGeometry; material: Material; name?: string; matrix?: Matrix4 };

/** Renders a static list of blockout meshes built once, and frees them on unmount. */
export function Meshes({ build }: { build: () => MeshSpec[] }) {
  const items = useMemo(build, [build]);
  useEffect(() => () => items.forEach((m) => m.geometry.dispose()), [items]);
  return (
    <>
      {items.map((m, i) => (
        <mesh
          key={i}
          name={m.name}
          geometry={m.geometry}
          material={m.material}
          matrixAutoUpdate={!m.matrix}
          matrix={m.matrix}
        />
      ))}
    </>
  );
}
