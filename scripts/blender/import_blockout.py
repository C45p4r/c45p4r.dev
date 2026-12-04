"""
Loads the web blockout (exported from the running drive as JSON: eye-space triangles
per part, with the material key) into the "blockout" collection, as the starting
point and positioning guide for the detailed cabin.

Set BLOCKOUT_JSON to the export's path before running.
"""

import json
import os

import bmesh
import bpy

from lib import clear_collection, collection, eye, material


def main():
    path = os.environ["BLOCKOUT_JSON"]
    data = json.load(open(path))
    if isinstance(data, str):
        data = json.loads(data)
    clear_collection("blockout")
    coll = collection("blockout")
    names = {}
    for m in data["meshes"]:
        p = m["positions"]
        verts = [eye(p[i], p[i + 1], p[i + 2]) for i in range(0, len(p), 3)]
        idx = m["indices"] or list(range(len(verts)))
        bm = bmesh.new()
        bv = [bm.verts.new(v) for v in verts]
        for i in range(0, len(idx), 3):
            try:
                bm.faces.new((bv[idx[i]], bv[idx[i + 1]], bv[idx[i + 2]]))
            except ValueError:
                pass  # duplicate face
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        key = m["material"] or ("clusterFace" if m["hasMap"] else "button")
        n = m["name"] or "part"
        names[n] = names.get(n, 0) + 1
        name = n if names[n] == 1 else f"{n}.{names[n]:02d}"
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(material(key))
        o = bpy.data.objects.new(name, me)
        o["material_key"] = key
        if m["uvs"]:
            o["has_uv"] = True
        coll.objects.link(o)
    print("imported", len(data["meshes"]), "parts")


main()
