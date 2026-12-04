"""
Exports the car's body (the "exterior" collection, built by exterior.py) as glTF, in car
space: origin on the ground between the axles, three.js +Y up and -Z forward.

The nodes the intro moves keep their names: "door-driver" (hinged at its leading edge),
"wheel-fl", "wheel-fr", "wheel-rl", "wheel-rr" (each at its hub), "body" and "interior".
Then compress it like the cabin:

    node scripts/optimize-cabin.mjs test-results/blender/exterior-raw.glb public/models/exterior.glb
"""

import contextlib
import io
import logging
import os

import bpy

ROOT = os.environ.get("C45P4R_ROOT", "/Users/c45p4r/Documents/WebProjects/c45p4r.dev")


def main():
    out = os.environ.get("EXTERIOR_RAW", os.path.join(ROOT, "test-results/blender/exterior-raw.glb"))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    coll = bpy.data.collections["exterior"]
    objs = [o for o in coll.objects if o.type == "MESH"]
    door = bpy.data.objects.get("door-driver")
    if door:
        door.rotation_euler = (0, 0, 0)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    logging.disable(logging.INFO)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            bpy.ops.export_scene.gltf(
                filepath=out,
                export_format="GLB",
                use_selection=True,
                export_apply=True,
                export_yup=True,
                export_normals=True,
                export_texcoords=False,
                export_materials="EXPORT",
                export_cameras=False,
                export_lights=False,
                export_extras=False,
                export_animations=False,
            )
    finally:
        logging.disable(logging.NOTSET)
    faces = sum(len(o.data.polygons) for o in objs)
    print(f"exported {len(objs)} objects, {faces} faces, to {out}: {os.path.getsize(out)} bytes")


main()
