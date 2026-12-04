"""
Exports the cabin to a raw glTF binary for the web build (then scripts/optimize-cabin.mjs
compresses it into public/models/cabin.glb).

Exports every mesh in the source collection (CABIN_COLLECTION, default "cabin") except
the parts the web code draws itself: the live cluster screen and the visor papers
(they slide and carry the HTML links). Modifiers are applied; +Y up turns Blender's
Z-up back into the drive's eye space; material slots are exported so the web build
can swap in its own materials by name.

Parts the web code finds by name (controls, displays, anything that moves) carry the
custom property `keep` = True and stay separate meshes. optimize-cabin.mjs merges the
rest by material, so the static cabin draws in a handful of calls.
"""

import contextlib
import io
import logging
import os

import bpy

ROOT = os.environ.get("C45P4R_ROOT", "/Users/c45p4r/Documents/WebProjects/c45p4r.dev")
LIVE = ("cluster-screen", "paper-work", "paper-notes", "paper-cv", "paper-about", "paper-contact")


def main():
    coll = bpy.data.collections[os.environ.get("CABIN_COLLECTION", "cabin")]
    out = os.environ.get("CABIN_RAW", os.path.join(ROOT, "test-results/blender/cabin-raw.glb"))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    chosen = [o for o in coll.all_objects if o.type == "MESH" and not o.name.split(".")[0] in LIVE and o.visible_get()]
    for o in chosen:
        o.select_set(True)
    # The exporter logs a line per mesh; keep the MCP output short.
    logging.disable(logging.INFO)
    with contextlib.redirect_stdout(io.StringIO()):
        _export(out)
    logging.disable(logging.NOTSET)
    print("exported", len(chosen), "meshes to", out, os.path.getsize(out), "bytes")


def _export(out):
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_extras=True,
        export_animations=False,
    )


main()
