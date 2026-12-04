/**
 * The city: blocks beside the road, built per road tile like the road itself
 * (one tile behind, ten ahead, so towers stand a kilometre out), and the far
 * skyline, harbour and sky in the far frame that rides with the car (far.ts).
 * All of it shows in the wet road (the REFLECT layer) except the sky.
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, Matrix4, Mesh } from 'three/webgpu';
import { REFLECT } from '../look/wet';
import { matrixAt, TILE } from '../road/centreline';
import { drive } from '../sim';
import { tune } from '../tunables';
import { buildCityTile } from './blocks';
import { facadeMaterial, warningLightMaterial } from './facade';
import { farFrame } from './far';
import { buildSignAtlas, signMaterial } from './signs';
import type { SignLight } from './kit';
import { buildSkyline, type CityMaterials } from './skyline';
import { city, farFromEye } from './sky';

const BEHIND = 1;
const AHEAD = 10;

type Tile = { k: number; group: Group; world: Matrix4; signs: SignLight[] };

const live = new Map<number, Tile>();

/** The signs beside the road right now, in world space, as light sources (for the cabin's spill). */
export function* liveSigns(): Generator<SignLight> {
  for (const t of live.values()) yield* t.signs;
}

function makeTile(k: number, atlas: ReturnType<typeof buildSignAtlas>, materials: CityMaterials): Tile {
  const world = matrixAt(k * TILE, 0, 0);
  const group = new Group();
  group.name = `city-tile-${k}`;
  group.matrixAutoUpdate = false;
  const built = buildCityTile(k, world.clone().invert(), atlas);
  for (const [geometry, material] of [
    [built.facades, materials.facade],
    [built.signs, materials.signs],
    [built.lights, materials.lights],
  ] as const) {
    if (!geometry) continue;
    const mesh = new Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.layers.enable(REFLECT);
    group.add(mesh);
  }
  const signs = built.signLights.map((l) => ({ ...l, p: l.p.applyMatrix4(world) }));
  return { k, group, world, signs };
}

function freeTile(t: Tile) {
  for (const o of t.group.children) if (o instanceof Mesh) o.geometry.dispose();
  t.group.removeFromParent();
  live.delete(t.k);
}

const farWorld = new Matrix4();

export function City() {
  const root = useRef<Group>(null);
  const tiles = useRef(live);
  const scene = useMemo(() => {
    const atlas = buildSignAtlas();
    const materials: CityMaterials = { facade: facadeMaterial(), signs: signMaterial(atlas), lights: warningLightMaterial() };
    return { atlas, materials, far: buildSkyline(atlas, materials) };
  }, []);

  useEffect(
    () => () => {
      for (const t of tiles.current.values()) freeTile(t);
      tiles.current.clear();
      scene.far.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        if (o.name === 'sky' || o.name === 'harbour') o.material.dispose();
      });
      for (const m of Object.values(scene.materials)) m.dispose();
      scene.atlas.texture.dispose();
    },
    [scene],
  );

  useFrame(() => {
    const group = root.current;
    if (!group) return;
    const t = tune.city;
    city.windows.value = t.windows;
    city.litFraction.value = t.litFraction;
    city.signs.value = t.signs;
    city.haze.value = t.haze;
    city.skyGlow.value = t.skyGlow;
    city.clouds.value = t.clouds;

    farFrame(drive.s, farWorld);
    scene.far.matrix.multiplyMatrices(drive.worldToEye, farWorld);
    scene.far.matrixWorldNeedsUpdate = true;
    // The far frame's rotation is rigid, so its inverse is its transpose.
    farFromEye.value.setFromMatrix4(scene.far.matrix).transpose();

    const here = Math.floor(drive.s / TILE);
    const first = Math.max(0, here - BEHIND);
    const last = here + AHEAD;
    for (const [k, tile] of tiles.current) {
      if (k < first || k > last) {
        freeTile(tile);
        tiles.current.delete(k);
      }
    }
    // All at once at the start or after a jump, otherwise one tile a frame.
    let budget = tiles.current.has(here) ? 1 : Infinity;
    for (let k = first; k <= last && budget > 0; k++) {
      if (tiles.current.has(k)) continue;
      const tile = makeTile(k, scene.atlas, scene.materials);
      tiles.current.set(k, tile);
      group.add(tile.group);
      budget--;
    }
    for (const tile of tiles.current.values()) {
      tile.group.matrix.multiplyMatrices(drive.worldToEye, tile.world);
      tile.group.matrixWorldNeedsUpdate = true;
    }
  }, -140);

  return (
    <group ref={root} name="city">
      <primitive object={scene.far} />
    </group>
  );
}
