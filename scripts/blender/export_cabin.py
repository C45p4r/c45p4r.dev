"""
Exports the cabin to a raw glTF binary for the web build (then scripts/optimize-cabin.mjs
compresses it into public/models/cabin.glb).

What goes in: every visible mesh in the "cabin" and "blockout" collections (or
CABIN_COLLECTIONS, comma-separated), except blockout parts the model has replaced
(`replaced` = True) and the parts the web code draws itself: the live cluster screen
and the visor papers (they slide and carry the HTML links).

How it's grouped. Each Blender object names the export mesh it joins:
- `part` = "name": a part the code finds by name (a control, a display). Objects with
  the same part join into one mesh, which may have several materials.
- `group` = "name": parts that move together (the steering wheel). Joined the same way.
- neither: the static cabin, all joined into one "static" mesh.
A joined mesh has one primitive (one draw call) per material, and its material slots
are named after the drive's cabin materials, which the web build swaps in by name.

Modifiers are applied (bevels, weighted normals) before joining, and +Y up turns
Blender's Z-up back into the drive's eye space. The intended names travel as the
extra `name`, because Blender object names must be unique.
"""

import contextlib
import io
import logging
import os
from collections import defaultdict

import bpy

ROOT = os.environ.get("C45P4R_ROOT", "/Users/c45p4r/Documents/WebProjects/c45p4r.dev")
LIVE = ("cluster-screen", "paper-work", "paper-notes", "paper-cv", "paper-about", "paper-contact")
TEMP = "_export"


def key_of(o):
    if o.get("part"):
        return o["part"]
    if o.get("group"):
        return o["group"]
    if o.get("keep"):  # blockout parts the code may look up, until they're remodelled
        return o.name.split(".")[0]
    return "static"


def chosen_objects():
    names = os.environ.get("CABIN_COLLECTIONS", "cabin,blockout").split(",")
    out = []
    for name in names:
        coll = bpy.data.collections.get(name.strip())
        if coll is None:
            continue
        for o in coll.all_objects:
            if o.type != "MESH" or not o.visible_get() or o.get("replaced"):
                continue
            if o.name.split(".")[0] in LIVE:
                continue
            out.append(o)
    return out


def joined(key, members, coll, dg):
    parts = []
    for o in members:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        t = bpy.data.objects.new(f"{TEMP}-{key}", me)
        t.matrix_world = o.matrix_world
        coll.objects.link(t)
        parts.append(t)
    if len(parts) > 1:
        with bpy.context.temp_override(active_object=parts[0], object=parts[0], selected_objects=parts, selected_editable_objects=parts):
            bpy.ops.object.join()
    t = parts[0]
    t["name"] = key
    return t


def main():
    out = os.environ.get("CABIN_RAW", os.path.join(ROOT, "test-results/blender/cabin-raw.glb"))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    objs = chosen_objects()
    groups = defaultdict(list)
    for o in objs:
        groups[key_of(o)].append(o)

    old = bpy.data.collections.get(TEMP)
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(old)
    coll = bpy.data.collections.new(TEMP)
    bpy.context.scene.collection.children.link(coll)
    dg = bpy.context.evaluated_depsgraph_get()
    temps = [joined(k, m, coll, dg) for k, m in groups.items()]

    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for t in temps:
        t.select_set(True)
    # The exporter logs a line per mesh; keep the MCP output short.
    logging.disable(logging.INFO)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            _export(out)
    finally:
        logging.disable(logging.NOTSET)
        for t in temps:
            me = t.data
            bpy.data.objects.remove(t, do_unlink=True)
            bpy.data.meshes.remove(me)
        bpy.data.collections.remove(coll)

    print(f"exported {len(objs)} objects as {len(temps)} meshes to {out}, {os.path.getsize(out)} bytes")
    for k in sorted(groups):
        print(f"  {k}: {len(groups[k])}")


def _export(out):
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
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
