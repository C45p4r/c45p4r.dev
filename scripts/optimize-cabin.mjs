/**
 * Compresses the cabin exported from Blender (scripts/blender/export_cabin.py) into
 * public/models/cabin.glb for the drive (src/drive/cabin/CabinModel.tsx).
 *
 * - Parts marked `keep` in Blender (controls, displays, anything the code finds by
 *   name) stay separate meshes under their names. Everything else is merged by
 *   material, so the static cabin draws in a handful of calls.
 * - Welds, de-duplicates and drops what the drive doesn't use (materials only carry
 *   names: the drive swaps in its own).
 * - Quantises vertex data and applies meshopt compression with filters, decoded in
 *   the browser by three's MeshoptDecoder.
 *
 *   node scripts/optimize-cabin.mjs [raw.glb] [out.glb]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const input = process.argv[2] ?? 'test-results/blender/cabin-raw.glb';
const output = process.argv[3] ?? 'public/models/cabin.glb';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

// Unnamed nodes and meshes are free to merge; kept ones keep their names.
let kept = 0;
for (const node of root.listNodes()) {
  if (node.getExtras().keep) kept++;
  else {
    node.setName('');
    node.getMesh()?.setName('');
  }
}
for (const p of [...root.listNodes(), ...root.listMeshes(), ...root.listMaterials()]) p.setExtras({});

await doc.transform(
  dedup(),
  weld(),
  flatten(),
  join({ keepNamed: true }),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }),
);
await io.write(output, doc);

const kb = (p) => (statSync(p).size / 1024).toFixed(0);
const tris = root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((t, p) => t + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
console.log(`${input} ${kb(input)} KB -> ${output} ${kb(output)} KB: ${root.listMeshes().length} meshes (${kept} kept by name), ${tris} triangles`);
