"""
Shared helpers for building the CT200h cabin in Blender (run through the Blender MCP).

Coordinates. The drive works in eye space: origin at the driver's eye (eyeLift 0),
+X right, +Y up, -Z forward, in metres (see .claude/skills/hk-night-drive). Blender is
Z-up, so an eye-space point (x, y, z) is the Blender point (x, -z, y): forward is +Y.
The glTF exporter's "+Y up" turns it back into eye space for three.js.

The photo fit is the same as src/drive/cabin/trace.ts: T_12831 at 1344x896, optical
centre (672, 448), focal length 815 px (79 degree horizontal FOV), pitched down 12 deg.
"""

import math

import bmesh
import bpy
from mathutils import Vector

PHOTO = dict(width=1344, height=896, cx=672, cy=448, focal=815, pitch_deg=-12)
_PITCH = math.radians(PHOTO["pitch_deg"])
_COS, _SIN = math.cos(_PITCH), math.sin(_PITCH)


def eye(x, y, z):
    """Eye-space (three.js) point to a Blender vector."""
    return Vector((x, -z, y))


def to_eye(v):
    """Blender vector to an eye-space tuple."""
    return (v.x, v.z, -v.y)


def ray(px, py):
    """Eye-space direction through photo pixel (px, py), scaled so camera depth is 1."""
    u = (px - PHOTO["cx"]) / PHOTO["focal"]
    v = -(py - PHOTO["cy"]) / PHOTO["focal"]
    return (u, v * _COS + _SIN, v * _SIN - _COS)


def at(px, py, depth):
    """Blender point on the ray through photo pixel (px, py) at a camera-space depth."""
    x, y, z = ray(px, py)
    return eye(x * depth, y * depth, z * depth)


def photo_of(p):
    """The photo pixel a Blender point lands on (the inverse of `at`)."""
    x, y, z = to_eye(p)
    depth = y * _SIN - z * _COS
    v = (y * _COS + z * _SIN) / depth
    return (PHOTO["cx"] + x / depth * PHOTO["focal"], PHOTO["cy"] - v * PHOTO["focal"])


# Viewport colours for each cabin material key (src/drive/cabin/materials.ts). The
# web build swaps these slots for its own materials by name, so only names matter in
# the export; the colours just make the Blender viewport readable.
MATERIAL_COLOURS = {
    "shell": (0.040, 0.040, 0.045),
    "shellLight": (0.046, 0.046, 0.052),
    "panel": (0.022, 0.022, 0.026),
    "recess": (0.006, 0.006, 0.007),
    "button": (0.048, 0.048, 0.056),
    "leather": (0.155, 0.006, 0.009),
    "wheelLeather": (0.035, 0.035, 0.038),
    "silver": (0.38, 0.40, 0.43),
    "naguri": (0.40, 0.41, 0.44),
    "chrome": (0.75, 0.77, 0.80),
    "paint": (0.85, 0.87, 0.89),
    "glass": (0.02, 0.025, 0.035),
    "headliner": (0.033, 0.033, 0.036),
    "paper": (0.75, 0.73, 0.68),
    "screen": (0.006, 0.012, 0.04),
    "powerRing": (0.05, 0.35, 1.0),
    "hazard": (0.58, 0.02, 0.03),
    "readout": (0.006, 0.025, 0.045),
    "phoneScreen": (0.018, 0.008, 0.045),
    "led": (0.03, 0.02, 0.01),
    "clusterFace": (0.0, 0.0, 0.0),
}
METALS = {"silver", "naguri", "chrome", "glass"}


def material(key):
    """The material slot named `key`, created with a viewport colour if missing."""
    m = bpy.data.materials.get(key)
    if m is None:
        m = bpy.data.materials.new(key)
        try:
            m.use_nodes = True  # always on (and deprecated) in newer Blender
        except (AttributeError, TypeError):
            pass
        c = MATERIAL_COLOURS.get(key, (0.5, 0.0, 0.5))
        m.diffuse_color = (*c, 1.0)
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*c, 1.0)
        bsdf.inputs["Metallic"].default_value = 1.0 if key in METALS else 0.0
        bsdf.inputs["Roughness"].default_value = 0.3 if key in METALS else 0.6
        m.metallic = 1.0 if key in METALS else 0.0
        m.roughness = 0.3 if key in METALS else 0.6
    return m


def collection(name, parent=None):
    """A collection by name, created (and linked under `parent` or the scene) if missing."""
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def clear_collection(name):
    """Delete every object in a collection (and their meshes)."""
    c = bpy.data.collections.get(name)
    if c is None:
        return
    for o in list(c.objects):
        data = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if isinstance(data, bpy.types.Mesh) and data.users == 0:
            bpy.data.meshes.remove(data)
        elif isinstance(data, bpy.types.Curve) and data.users == 0:
            bpy.data.curves.remove(data)


def mesh_object(name, bm_or_data, mat_key, coll, smooth=False):
    """Make an object from a bmesh (or (verts, faces)) with one material slot, or with
    one slot per key if `mat_key` is a list (faces carry their own material_index)."""
    me = bpy.data.meshes.new(name)
    if isinstance(bm_or_data, bmesh.types.BMesh):
        bm_or_data.to_mesh(me)
        bm_or_data.free()
    else:
        verts, faces = bm_or_data
        me.from_pydata(verts, [], faces)
    for key in [mat_key] if isinstance(mat_key, str) else mat_key:
        me.materials.append(material(key))
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    for p in me.polygons:
        p.use_smooth = smooth
    return o


def finish(o, bevel=0.0, segments=2, angle=35.0, weighted=True, subsurf=0):
    """Rounded edges and clean shading on a part: bevel by angle, weighted normals."""
    if bevel > 0:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segments
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(angle)
        b.harden_normals = False
        b.use_clamp_overlap = True
    if subsurf:
        s = o.modifiers.new("subsurf", "SUBSURF")
        s.levels = subsurf
        s.render_levels = subsurf
    if weighted:
        for p in o.data.polygons:
            p.use_smooth = True
        w = o.modifiers.new("normals", "WEIGHTED_NORMAL")
        w.keep_sharp = True
    return o


def make(name, bm, mat, coll, matrix=None, bevel=0.0, segments=2, angle=35.0, smooth=False, weighted=True, part=None, group=None, solidify=0.0):
    """One cabin part: the object, its placement, export grouping and finishing.

    `part` names a mesh the drive finds by name; `group` joins parts that move together;
    neither joins the static cabin. `solidify` gives a draped surface its thickness,
    behind the face the eye sees.
    """
    o = mesh_object(name, bm, mat, coll, smooth=smooth)
    if matrix is not None:
        o.matrix_world = matrix
    if part:
        o["part"] = part
    elif group:
        o["group"] = group
    if solidify:
        s = o.modifiers.new("solidify", "SOLIDIFY")
        s.thickness = solidify
        s.offset = -1
        s.use_even_offset = True
    if bevel or weighted:
        finish(o, bevel=bevel, segments=segments, angle=angle, weighted=weighted)
    return o


def replace_blockout(names):
    """Hide the blockout parts a model part replaces, and leave them out of the export."""
    coll = bpy.data.collections.get("blockout")
    hidden = 0
    if coll is None:
        return hidden
    # A list first: hiding objects while iterating all_objects cuts the loop short.
    for o in list(coll.all_objects):
        if o.name.split(".")[0] in names:
            o["replaced"] = True
            o.hide_set(True)
            o.hide_render = True
            hidden += 1
    return hidden
