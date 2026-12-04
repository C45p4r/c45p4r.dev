/**
 * Compresses the cabin exported from Blender (scripts/blender/export_cabin.py) into
 * public/models/cabin.glb for the drive (src/drive/cabin/CabinModel.tsx).
 *
 * - The export has already joined the parts (named controls, the wheel group, one
 *   static mesh); each mesh takes the name Blender sent as the extra `name`.
 * - Welds, de-duplicates and drops what the drive doesn't use (materials only carry
 *   names: the drive swaps in its own).
 * - Quantises vertex data and applies meshopt compression with filters, decoded in
 *   the browser by three's MeshoptDecoder.
 *
 *   node scripts/optimize-cabin.mjs [raw.glb] [out.glb]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const input = process.argv[2] ?? 'test-results/blender/cabin-raw.glb';
const output = process.argv[3] ?? 'public/models/cabin.glb';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

for (const node of root.listNodes()) {
  const name = node.getExtras().name;
  if (typeof name === 'string') {
    node.setName(name);
    node.getMesh()?.setName(name);
  }
}
for (const p of [...root.listNodes(), ...root.listMeshes(), ...root.listMaterials()]) p.setExtras({});

// UVs only on the screens the cockpit draws into (canvas textures); prune would drop
// them, since the model's materials carry no textures.
const DISPLAYS = new Set(['screen-face', 'climate-display', 'audio-display', 'phone-screen']);
for (const mesh of root.listMeshes()) {
  if (DISPLAYS.has(mesh.getName())) continue;
  for (const prim of mesh.listPrimitives()) for (const uv of prim.listSemantics().filter((s) => s.startsWith('TEXCOORD_'))) prim.setAttribute(uv, null);
}

await doc.transform(
  dedup(),
  weld(),
  prune({ keepAttributes: true }),
  meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }),
);
await io.write(output, doc);

const kb = (p) => (statSync(p).size / 1024).toFixed(0);
const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
const tris = prims.reduce((t, p) => t + (p.getIndices()?.getCount() ?? 0) / 3, 0);
console.log(`${input} ${kb(input)} KB -> ${output} ${kb(output)} KB: ${root.listMeshes().length} meshes, ${prims.length} draw calls, ${tris} triangles`);
