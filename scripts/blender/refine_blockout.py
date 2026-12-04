"""
First pass over the imported blockout: merge each part's triangles into clean faces
and round its edges (a bevel by angle, sized to the part), with weighted normals, so
every slab reads as a moulded part. Detailed parts replace these one group at a time.
"""

import math

import bmesh
import bpy

from lib import finish


def main():
    coll = bpy.data.collections["blockout"]
    for o in coll.objects:
        if o.type != "MESH":
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
        bm.to_mesh(o.data)
        bm.free()
        for m in list(o.modifiers):
            o.modifiers.remove(m)
        dims = sorted(o.dimensions)
        thin = max(dims[0], 1e-4)
        width = min(0.004, thin * 0.3)
        if width > 2e-4:
            finish(o, bevel=width, segments=2, angle=40)
        else:
            finish(o)
    print("refined", len(coll.objects))


main()
