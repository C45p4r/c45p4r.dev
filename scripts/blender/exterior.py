"""
The CT 200h F Sport's body, late-2017 facelift, white, at mid detail: for the car park
intro (the walk round the bonnet, the door, the low tracking shot out of the exit).

Car space, not eye space: origin on the ground midway between the axles, X right, Y
forward, Z up (Blender), metres. The glTF exporter turns that into three.js's +Y up,
-Z forward. The driver's eye sits at (0.37, -0.44, 1.10) here (EYE in the drive), so
the cabin model drops in at that offset; the A-pillar and belt line below follow the
cabin's traced ones.

Real dimensions (Lexus UK spec): 4,355 long, 1,765 wide, 1,440 high (F Sport), 2,600
wheelbase, 1,535 / 1,530 track, 215/45 R17 tyres.

Built from lofted sections:
- the lower body, nose to tail, closed over the bonnet and the hatch, open over the
  cabin so it never boxes in the driver's view;
- the greenhouse on top of it: windscreen, roof, side glass and rear window, with
  materials by region (glass, black pillar trim, white roof);
- separate parts for what moves or lights: the driver's door, the wheels, the lamps.
"""

import itertools
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

from lib import clear_collection, collection, material

# Wheel centres, the tyre's radius and where the wheels sit across the car.
AXLE_F, AXLE_R = 1.30, -1.30
TYRE_R = 0.3127
TRACK = 1.535 / 2
NOSE, TAIL = 2.17, -2.185
EYE = (0.37, -0.44, 1.10)

EXTERIOR_COLOURS = {
    "carPaint": (0.86, 0.87, 0.88),
    "carGlass": (0.012, 0.014, 0.018),
    "carTrim": (0.02, 0.02, 0.022),
    "carChrome": (0.75, 0.77, 0.8),
    "carGrille": (0.012, 0.012, 0.014),
    "carLamp": (0.6, 0.62, 0.66),
    "carDrl": (1.0, 1.0, 1.0),
    "carTail": (0.5, 0.0, 0.02),
    "carTailLit": (1.0, 0.05, 0.05),
    "carAmber": (1.0, 0.45, 0.05),
    "tyre": (0.02, 0.02, 0.02),
    "rim": (0.22, 0.23, 0.25),
    "brake": (0.15, 0.15, 0.16),
    "plateWhite": (0.9, 0.9, 0.88),
    "plateYellow": (0.95, 0.75, 0.05),
    "interior": (0.008, 0.008, 0.009),
    "leather": (0.155, 0.006, 0.009),
}


def mat(key):
    m = material(key)
    if key in EXTERIOR_COLOURS:
        c = EXTERIOR_COLOURS[key]
        m.diffuse_color = (*c, 1.0)
        bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.use_nodes else None
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (*c, 1.0)
    return m


def spline(table):
    """Catmull-Rom through (y, value) pairs, sorted by y; clamped at the ends."""
    pts = sorted(table)

    def f(y):
        if y <= pts[0][0]:
            return pts[0][1]
        if y >= pts[-1][0]:
            return pts[-1][1]
        i = max(k for k in range(len(pts) - 1) if pts[k][0] <= y)
        p0 = pts[max(i - 1, 0)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        t = (y - p1[0]) / (p2[0] - p1[0])
        # Tangents scaled to each segment's length, so uneven spacing doesn't overshoot.
        m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]) if p2[0] != p0[0] else 0
        m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]) if p3[0] != p1[0] else 0
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2

    return f


# --- Profiles (car space) ------------------------------------------------------------

# Half-width of the body.
WIDTH = spline(
    [
        (NOSE, 0.42),
        (2.16, 0.60),
        (2.13, 0.70),
        (2.08, 0.775),
        (1.98, 0.828),
        (1.8, 0.862),
        (1.3, 0.8825),
        (0.6, 0.872),
        (-0.5, 0.868),
        (-1.3, 0.8825),
        (-1.75, 0.872),
        (-1.98, 0.84),
        (-2.1, 0.79),
        (-2.16, 0.72),
        (TAIL, 0.58),
    ]
)
# Underside.
BOTTOM = spline([(NOSE, 0.40), (2.14, 0.28), (2.05, 0.22), (1.8, 0.19), (1.2, 0.165), (-1.2, 0.165), (-1.8, 0.19), (-2.05, 0.26), (-2.15, 0.33), (TAIL, 0.42)])
# The lower body's top: the bonnet in front, the belt line along the cabin, the hatch at the back.
TOP = spline(
    [
        (NOSE, 0.53),
        (2.15, 0.65),
        (2.10, 0.72),
        (2.0, 0.765),
        (1.6, 0.83),
        (1.1, 0.905),
        (0.62, 0.985),
        (0.0, 1.01),
        (-0.8, 1.045),
        (-1.4, 1.085),
        (-1.75, 1.10),
        (-1.95, 1.085),
        (-2.08, 1.03),
        (-2.15, 0.97),
        (TAIL, 0.87),
    ]
)
# Height of the widest line.
WAIST = spline([(NOSE, 0.48), (1.9, 0.58), (0.0, 0.62), (-1.9, 0.62), (TAIL, 0.62)])

# The greenhouse spans the windscreen base to the rear window base.
WS_BASE, RW_BASE = 0.62, -2.04
ROOF = spline(
    [
        (WS_BASE, 0.985),
        (0.45, 1.14),
        (0.28, 1.29),
        (0.12, 1.38),
        (-0.15, 1.432),
        (-0.6, 1.44),
        (-1.1, 1.42),
        (-1.45, 1.385),
        (-1.65, 1.345),
        (-1.82, 1.26),
        (-1.96, 1.15),
        (RW_BASE, 1.055),
    ]
)
# How far out the roof edge (top of the side glass) sits; narrower toward the windscreen base.
ROOF_EDGE = spline([(WS_BASE, 0.78), (0.3, 0.66), (0.0, 0.635), (-1.2, 0.63), (-1.7, 0.62), (RW_BASE, 0.70)])


def lower_section(y):
    """Half-profile from the bottom centre round the side to the top centre."""
    w, zb, zt, zw = WIDTH(y), BOTTOM(y), TOP(y), WAIST(y)
    crown = 0.025 if y > WS_BASE else 0.012
    return [
        (0.0, zb),
        (0.55 * w, zb),
        (0.90 * w, zb + 0.035),
        (0.975 * w, zb + 0.13),
        (w, zw),
        (0.985 * w, zt - 0.10),
        (0.95 * w, zt - 0.025),
        (0.88 * w, zt),
        (0.55 * w, zt + crown * 0.8),
        (0.0, zt + crown),
    ]


def greenhouse_section(y):
    zt = ROOF(y)
    zb = TOP(y)
    xb = 0.88 * WIDTH(y) - 0.005
    xe = ROOF_EDGE(y)
    rise = max(0.0, zt - zb)
    ze = zb + rise * 0.88
    return [
        (xb, zb),
        (xb + (xe - xb) * 0.45 + 0.012, zb + (ze - zb) * 0.45),
        (xe, ze),
        (xe * 0.9, zb + rise * 0.975),
        (xe * 0.5, zb + rise * 0.998),
        (0.0, zt),
    ]


def stations(y0, y1, n, ends=0):
    """Stations from y0 to y1, `n` evenly, plus `ends` extra close to each end."""
    ys = [y0 + (y1 - y0) * i / (n - 1) for i in range(n)]
    extra = []
    for k in range(1, ends + 1):
        f = (k / (ends + 1)) ** 2 / (n - 1)
        extra += [y0 + (y1 - y0) * f, y1 - (y1 - y0) * f]
    return sorted(set(round(y, 5) for y in ys + extra))


def loft(name, ys, section, closed_ring, cap_ends, mat_key, coll, materials=None, classify=None):
    """
    A surface through the half-sections at `ys`, mirrored across X = 0. `classify(i, y)`
    picks a material slot (from `materials`) for the face in ring column `i` between
    stations, `y` being the middle of the two.
    """
    bm = bmesh.new()
    rows = []
    for y in ys:
        half = section(y)
        if closed_ring:
            # Bottom centre … right side … top centre … left side, back to the start.
            ring = half + [(-x, z) for x, z in reversed(half[1:-1])]
        else:
            # Left belt, up and over the top, down to the right belt.
            ring = [(-x, z) for x, z in half[:-1]] + list(reversed(half))
        rows.append([bm.verts.new((x, y, z)) for x, z in ring])
    n = len(rows[0])
    for (ya, a), (yb, b) in zip(zip(ys, rows), zip(ys[1:], rows[1:])):
        for i in range(n if closed_ring else n - 1):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            if classify:
                f.material_index = classify(i, (ya + yb) / 2)
    if cap_ends:
        bm.faces.new(list(reversed(rows[-1])) if ys[-1] > ys[0] else rows[-1])
        bm.faces.new(rows[0] if ys[-1] > ys[0] else list(reversed(rows[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    for key in materials or [mat_key]:
        o.data.materials.append(mat(key))
    return o


# The greenhouse's glass, by region: where each window starts and stops along the car.
SIDE_GLASS = (-1.40, 0.52)
B_PILLAR = (-0.56, -0.45)
QUARTER_GAP = (-1.13, -1.08)
ROOF_FRONT, ROOF_REAR = 0.15, -1.66
MIRROR_SAIL = (0.40, 0.56)
GREENHOUSE_BREAKS = [SIDE_GLASS[0], SIDE_GLASS[1], *B_PILLAR, *QUARTER_GAP, ROOF_FRONT, ROOF_REAR, *MIRROR_SAIL]


def greenhouse_material(i, y):
    """Slots: 0 paint, 1 glass, 2 black trim. Columns run left belt → top → right belt."""
    side = i in (0, 1, 8, 9)
    top = i in (3, 4, 5, 6)
    if top:
        return 1 if y > ROOF_FRONT or y < ROOF_REAR else 0
    if not side:
        return 0
    if MIRROR_SAIL[0] < y < MIRROR_SAIL[1] and i in (0, 9):
        return 2
    if B_PILLAR[0] < y < B_PILLAR[1] or QUARTER_GAP[0] < y < QUARTER_GAP[1]:
        return 2
    return 1 if SIDE_GLASS[0] < y < SIDE_GLASS[1] else 0


def wheel_centres():
    return [(sx * TRACK, y, TYRE_R) for y in (AXLE_F, AXLE_R) for sx in (1, -1)]


def cut_arches(body, coll):
    """Wheel arches: a cylinder through each side of each axle, its inside left as the well."""
    for x, y, z in wheel_centres():
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.358, depth=0.5, location=(math.copysign(0.82, x), y, z + 0.015), rotation=(0, math.pi / 2, 0))
        cutter = bpy.context.active_object
        cutter.data.materials.append(mat("carTrim"))
        b = body.modifiers.new("arch", "BOOLEAN")
        b.operation = "DIFFERENCE"
        b.solver = "EXACT"
        b.object = cutter
        with bpy.context.temp_override(object=body, active_object=body):
            bpy.ops.object.modifier_apply(modifier=b.name)
        bpy.data.objects.remove(cutter, do_unlink=True)


def lathe(bm, profile, segments, axis_x=0.0):
    """Spin a closed (r, w) profile round the X axis; w runs along X. Returns the new faces."""
    rings = []
    for k in range(segments):
        a = 2 * math.pi * k / segments
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((axis_x + w, r * ca, r * sa)) for r, w in profile])
    faces = []
    n = len(profile)
    for k in range(segments):
        a, b = rings[k], rings[(k + 1) % segments]
        for i in range(n - 1):
            faces.append(bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])))
    return faces


def wheel(name, centre, coll):
    """A 215/45 R17 on a dark five split-spoke rim, the spokes on the outboard face."""
    x, y, z = centre
    side = 1 if x > 0 else -1
    bm = bmesh.new()
    slots = {"tyre": 0, "rim": 1, "brake": 2}
    tread = [
        (0.216, -0.092),
        (0.245, -0.104),
        (0.292, -0.107),
        (0.306, -0.1),
        (0.3127, -0.082),
        (0.3127, 0.082),
        (0.306, 0.1),
        (0.292, 0.107),
        (0.245, 0.104),
        (0.216, 0.092),
    ]
    for f in lathe(bm, tread, 64):
        f.material_index = slots["tyre"]
    # Rim: barrel and outer lip; the face sits 40 mm outboard of the tyre's centre line.
    barrel = [(0.212, 0.085), (0.205, 0.07), (0.2, -0.08), (0.212, -0.09)]
    for f in lathe(bm, [(r, w * side) for r, w in barrel], 64):
        f.material_index = slots["rim"]
    lip = [(0.2165, 0.088), (0.2165, 0.072), (0.19, 0.066), (0.19, 0.08)]
    for f in lathe(bm, [(r, w * side) for r, w in lip], 64):
        f.material_index = slots["rim"]
    hub = [(0.0, 0.07), (0.07, 0.07), (0.075, 0.05), (0.07, 0.03), (0.0, 0.03)]
    for f in lathe(bm, [(r, w * side) for r, w in hub], 32):
        f.material_index = slots["rim"]
    # Five pairs of spokes, dished: deeper at the hub, flush at the lip.
    for k in range(5):
        for off in (-0.13, 0.13):
            a = 2 * math.pi * k / 5 + off
            r0, r1 = 0.065, 0.195
            tang = Vector((0, -math.sin(a), math.cos(a)))
            rad = Vector((0, math.cos(a), math.sin(a)))
            pts = []
            for r, half, w in ((r0, 0.020, 0.062), (r1, 0.011, 0.074)):
                for s in (-1, 1):
                    for d in (0.0, -0.022):
                        p = rad * r + tang * (half * s)
                        pts.append(bm.verts.new((side * (w + d), p.y, p.z)))
            # pts: [r0 s- front, r0 s- back, r0 s+ front, r0 s+ back, r1 ...]
            q = pts
            for ids in ((0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6), (0, 1, 3, 2), (4, 6, 7, 5)):
                f = bm.faces.new([q[i] for i in ids])
                f.material_index = slots["rim"]
    # Brake disc and caliper (behind the spokes, toward the car's rear at the top).
    disc = [(0.075, 0.012 * side), (0.165, 0.012 * side), (0.165, -0.012 * side), (0.075, -0.012 * side)]
    for f in lathe(bm, [(r, w) for r, w in disc], 48):
        f.material_index = slots["brake"]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    for key in ("tyre", "rim", "brake"):
        o.data.materials.append(mat(key))
    for p in o.data.polygons:
        p.use_smooth = True
    o.location = (x, y, z)
    coll.objects.link(o)
    return o


def subdivide(o, levels=2):
    m = o.modifiers.new("subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier=m.name)
    for p in o.data.polygons:
        p.use_smooth = True


# --- Details projected onto the body -------------------------------------------------


def open_cabin_top(body):
    """Delete the lower body's lid over the cabin, so it never boxes in the driver's view."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    doomed = []
    for f in bm.faces:
        c = f.calc_center_median()
        if RW_BASE + 0.04 < c.y < WS_BASE - 0.04 and abs(c.x) < 0.86 * WIDTH(c.y) and c.z > TOP(c.y) - 0.01:
            doomed.append(f)
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(body.data)
    bm.free()


class Projector:
    """Rays onto the body, to lay lamps, badges and trim on its curved skin."""

    def __init__(self, *objects):
        bm = bmesh.new()
        for o in objects:
            part = bmesh.new()
            part.from_mesh(o.data)
            part.transform(o.matrix_world)
            tmp = bpy.data.meshes.new("_proj")
            part.to_mesh(tmp)
            bm.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
            part.free()
        self.tree = BVHTree.FromBMesh(bm)
        bm.free()

    def hit(self, origin, direction):
        loc, normal, _, _ = self.tree.ray_cast(origin, direction, 10.0)
        return (loc, normal) if loc else (None, None)


def view_frame(direction):
    """Right and up vectors for a plane facing `direction` (up stays world Z)."""
    d = Vector(direction).normalized()
    up = Vector((0, 0, 1))
    right = d.cross(up).normalized()
    if right.length < 1e-6:
        right = Vector((1, 0, 0))
    return d, right, right.cross(d).normalized()


def decal(name, outline, centre, direction, proj, mat_key, coll, offset=0.003, depth=0.0, grid=0.02, holes=()):
    """
    A patch of `outline` (2D, metres, in the plane facing `direction` through `centre`)
    laid on the body: every vertex cast along `direction` onto the skin and lifted
    `offset` off it. `depth` > 0 gives it a lip, for lamps that stand proud.
    """
    d, right, up = view_frame(direction)
    # Split long edges, so the boundary follows the skin's curve instead of cutting a chord through it.
    pts = densify([Vector(p) for p in outline], grid / 2)
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    inner = []
    gx = min(xs) + grid / 2
    while gx < max(xs):
        gy = min(ys) + grid / 2
        while gy < max(ys):
            inner.append(Vector((gx, gy)))
            gy += grid
        gx += grid
    hole_pts = [densify([Vector(p) for p in h], grid / 2) for h in holes]

    def inside(q):
        return point_in(q, pts) and not any(point_in(q, h) for h in hole_pts)

    n = len(pts)
    edges = [(i, (i + 1) % n) for i in range(n)]
    verts = list(pts)
    for h in hole_pts:
        k = len(verts)
        verts += h
        edges += [(k + i, k + (i + 1) % len(h)) for i in range(len(h))]
    verts += [q for q in inner if inside(q) and all((q - p).length > grid * 0.3 for p in pts)]
    out = delaunay_2d_cdt([v.to_2d() for v in verts], edges, [], 0, 1e-7)
    coords = out[0]
    faces = [f for f in out[2] if inside(sum((Vector(coords[i]) for i in f), Vector((0, 0))) / len(f))]
    bm = bmesh.new()
    bverts = []
    c = Vector(centre)
    for co in coords:
        p = c + right * co[0] + up * co[1]
        loc, normal = proj.hit(p - d * 1.5, d)
        # A ray that misses the body leaves its vertex out, and the faces that use it.
        bverts.append(bm.verts.new(loc + normal * offset) if loc is not None else None)
    for f in faces:
        if any(bverts[i] is None for i in f):
            continue
        try:
            bm.faces.new([bverts[i] for i in f])
        except ValueError:
            pass
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Face away from the body.
    for f in bm.faces:
        if f.normal.dot(d) > 0:
            f.normal_flip()
    if depth > 0:
        rim = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary])
        for v in [g for g in rim["geom"] if isinstance(g, bmesh.types.BMVert)]:
            v.co += d * depth
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat(mat_key))
    for p in o.data.polygons:
        p.use_smooth = True
    coll.objects.link(o)
    return o


def densify(poly, step):
    """`poly` with points added along each edge, none more than `step` apart."""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        k = max(1, math.ceil((b - a).length / step))
        out += [a.lerp(b, j / k) for j in range(k)]
    return out


def point_in(q, poly):
    """Even-odd test: is 2D point `q` inside polygon `poly`?"""
    hit = False
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        if (a.y > q.y) != (b.y > q.y) and q.x < a.x + (q.y - a.y) * (b.x - a.x) / (b.y - a.y):
            hit = not hit
    return hit


def mirrored(outline):
    """A right-half outline (x ≥ 0, listed top centre → bottom centre) closed across X = 0."""
    return outline + [(-x, z) for x, z in reversed(outline) if x > 0]


def ellipse_pts(cx, cy, rx, ry, n=24):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]


def front_details(proj, coll):
    ahead = (0, -1, 0)
    centre = (0, 3.0, 0)
    # The spindle grille: an upper trapezoid pinched at the bumper line, a wide lower mouth.
    grille = mirrored([(0.0, 0.70), (0.27, 0.695), (0.30, 0.675), (0.235, 0.585), (0.235, 0.565), (0.43, 0.365), (0.445, 0.335), (0.41, 0.31), (0.0, 0.305)])
    decal("grille", grille, centre, ahead, proj, "carGrille", coll, offset=0.005, grid=0.014)
    frame = mirrored([(0.0, 0.712), (0.28, 0.707), (0.318, 0.68), (0.25, 0.585), (0.25, 0.567), (0.445, 0.37), (0.462, 0.333), (0.42, 0.296), (0.0, 0.291)])
    decal("grille-frame", frame, centre, ahead, proj, "carTrim", coll, offset=0.003, grid=0.014)
    # The badge: an ellipse ring with the L, on the grille's upper part.
    ring = ellipse_pts(0, 0.635, 0.062, 0.045)
    decal("badge-front", ring, centre, ahead, proj, "carChrome", coll, offset=0.008, grid=0.012, holes=[ellipse_pts(0, 0.635, 0.052, 0.037)])
    # The F Sport bumper's corner intakes, black, with the fog lamps in them.
    for sx in (1, -1):
        intake = [(sx * x, z) for x, z in ((0.5, 0.47), (0.7, 0.5), (0.79, 0.44), (0.78, 0.3), (0.62, 0.27), (0.48, 0.3), (0.53, 0.36))]
        if sx < 0:
            intake.reverse()
        decal(f"intake-{'r' if sx > 0 else 'l'}", intake, centre, ahead, proj, "carGrille", coll, offset=0.004, grid=0.012)
    # Fog lamps in the lower corners, each in a chrome L.
    for sx in (1, -1):
        decal(f"fog-{'r' if sx > 0 else 'l'}", ellipse_pts(sx * 0.6, 0.39, 0.035, 0.03), centre, ahead, proj, "carLamp", coll, offset=0.007, grid=0.012)
    # The front plate (Hong Kong: white), on the lower grille.
    decal("plate-front", [(-0.26, 0.37), (0.26, 0.37), (0.26, 0.26), (-0.26, 0.26)], centre, ahead, proj, "plateWhite", coll, offset=0.012, grid=0.05)


def corner(sx, front, theta):
    """Direction and plane centre for a lamp wrapping round one of the car's corners."""
    t = math.radians(theta)
    if front:
        d = (-sx * math.sin(t), -math.cos(t), 0)
        c = Vector((sx * 0.58, 2.0, 0)) - Vector(d) * 1.2
    else:
        d = (-sx * math.sin(t), math.cos(t), 0)
        c = Vector((sx * 0.60, -2.0, 0)) - Vector(d) * 1.2
    return d, c


def lamps(proj, coll):
    for sx in (1, -1):
        tag = "r" if sx > 0 else "l"
        d, c = corner(sx, True, 32)
        # The plane's right vector points to the car's right; flip outlines on the left.
        k = 1 if sx > 0 else -1
        head = [(k * u, z) for u, z in [(-0.30, 0.722), (0.03, 0.748), (0.2, 0.775), (0.25, 0.77), (0.24, 0.738), (0.02, 0.70), (-0.17, 0.668), (-0.3, 0.685)]]
        decal(f"headlight-{tag}", head, c, d, proj, "carLamp", coll, offset=0.004, depth=0.006, grid=0.02)
        drl = [
            (k * u, z) for u, z in [(-0.27, 0.688), (-0.16, 0.675), (0.02, 0.706), (0.2, 0.738), (0.2, 0.746), (0.02, 0.716), (-0.16, 0.684), (-0.27, 0.697)]
        ]
        decal(f"drl-{tag}", drl, c, d, proj, "carDrl", coll, offset=0.007, grid=0.01)
        for i, u in enumerate((-0.06, -0.15)):
            decal(f"projector-{tag}{i}", ellipse_pts(k * u, 0.722, 0.022, 0.02, 16), c, d, proj, "carChrome", coll, offset=0.006, grid=0.01)
        d, c = corner(sx, False, 38)
        tail = [(k * u, z) for u, z in [(-0.27, 0.985), (0.2, 0.995), (0.2, 0.82), (0.1, 0.815), (0.1, 0.925), (-0.27, 0.935)]]
        decal(f"tail-{tag}", tail, c, d, proj, "carTail", coll, offset=0.004, depth=0.008, grid=0.02)
        lit = [(k * u, z) for u, z in [(-0.24, 0.968), (0.17, 0.977), (0.17, 0.835), (0.13, 0.833), (0.13, 0.952), (-0.24, 0.952)]]
        decal(f"tail-lit-{tag}", lit, c, d, proj, "carTailLit", coll, offset=0.008, grid=0.01)


def rear_details(proj, coll):
    behind = (0, 1, 0)
    centre = (0, -3.0, 0)
    decal("plate-rear", [(-0.186, 0.735), (0.186, 0.735), (0.186, 0.625), (-0.186, 0.625)], centre, behind, proj, "plateYellow", coll, offset=0.006, grid=0.04)
    ring = ellipse_pts(0, 0.86, 0.06, 0.044)
    decal("badge-rear", ring, centre, behind, proj, "carChrome", coll, offset=0.005, grid=0.012, holes=[ellipse_pts(0, 0.86, 0.05, 0.036)])
    decal(
        "diffuser", mirrored([(0.0, 0.43), (0.62, 0.43), (0.66, 0.36), (0.6, 0.3), (0.0, 0.3)]), centre, behind, proj, "carTrim", coll, offset=0.003, grid=0.04
    )


def side_details(proj, coll):
    for sx in (1, -1):
        tag = "r" if sx > 0 else "l"
        d = (-sx, 0, 0)
        c = (sx * 2.0, 0, 0)
        k = sx  # the plane's right vector runs forward on the right side, back on the left
        for name, y, z in (("handle-front", -0.02, 0.93), ("handle-rear", -0.98, 0.965)):
            pts = [(k * (y + dy), z + dz) for dy, dz in ((-0.065, -0.014), (0.065, -0.014), (0.07, 0.0), (0.065, 0.014), (-0.065, 0.014), (-0.07, 0.0))]
            decal(f"{name}-{tag}", pts, c, d, proj, "carPaint", coll, offset=0.01, depth=0.008, grid=0.02)
        sill = [(k * y, z) for y, z in ((0.92, 0.29), (-0.92, 0.29), (-0.92, 0.2), (0.92, 0.2))]
        decal(f"sill-{tag}", sill, c, d, proj, "carTrim", coll, offset=0.002, grid=0.05)


def mirror(sx, coll):
    """The door mirror: a white shell on a black arm, its glass facing back."""
    bm = bmesh.new()
    shell = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1.0)
    for v in shell["verts"]:
        v.co = Vector((v.co.x * 0.115, v.co.y * 0.075, v.co.z * 0.068))
        if v.co.y < 0:
            v.co.y *= 0.25  # flat at the back, where the glass is
    bmesh.ops.translate(bm, verts=bm.verts, vec=(sx * 0.98, 0.47, 1.075))
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(f"mirror-{'r' if sx > 0 else 'l'}", me)
    o.data.materials.append(mat("carPaint"))
    for p in o.data.polygons:
        p.use_smooth = True
    coll.objects.link(o)
    # Glass and arm.
    bm = bmesh.new()
    g = bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
    for v in g["verts"]:
        v.co = Vector((sx * 0.98 + v.co.x * 0.1, 0.45, 1.075 + v.co.y * 0.055))
    bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.y > 0:
        bm.faces[0].normal_flip()
    arm = bmesh.ops.create_cube(bm, size=1.0)
    for v in arm["verts"]:
        v.co = Vector((sx * (0.89 + v.co.x * 0.08), 0.48 + v.co.y * 0.06, 1.035 + v.co.z * 0.03))
    me = bpy.data.meshes.new("g")
    bm.to_mesh(me)
    bm.free()
    a = bpy.data.objects.new(f"mirror-glass-{'r' if sx > 0 else 'l'}", me)
    a.data.materials.append(mat("carChrome"))
    a.data.materials.append(mat("carTrim"))
    for p in a.data.polygons:
        p.material_index = 0 if len(p.vertices) == 4 and abs(p.normal.y) > 0.9 and p.center.y < 0.452 else 1
    coll.objects.link(a)


def spoiler(coll):
    """The roof spoiler over the hatch glass, and the shark-fin aerial."""
    ys = [-1.6 - 0.02 * i for i in range(7)]
    bm = bmesh.new()
    rows = []
    for i, y in enumerate(ys):
        t = i / (len(ys) - 1)
        z = ROOF(-1.6) + 0.004 - 0.05 * t * t
        w = ROOF_EDGE(-1.6) + 0.03 - 0.02 * t
        rows.append([bm.verts.new((x, y, z + (0.012 if abs(x) < w * 0.9 else 0))) for x in (-w, -w * 0.9, 0, w * 0.9, w)])
        rows.append([bm.verts.new((x, y, z - 0.012)) for x in (-w, -w * 0.9, 0, w * 0.9, w)])
    for a, b in zip(rows[0::2], rows[2::2]):
        for i in range(4):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    for a, b in zip(rows[1::2], rows[3::2]):
        for i in range(4):
            bm.faces.new((b[i], b[i + 1], a[i + 1], a[i]))
    me = bpy.data.meshes.new("spoiler")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("spoiler", me)
    o.data.materials.append(mat("carPaint"))
    coll.objects.link(o)
    bm = bmesh.new()
    fin = [(0.0, 0.0), (0.16, 0.0), (0.03, 0.055), (0.0, 0.05)]
    top = [bm.verts.new((dx, -1.28 - y, ROOF(-1.28) + z)) for dx in (-0.018, 0.018) for (y, z) in fin]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((top[i], top[j], top[4 + j], top[4 + i]))
    bm.faces.new(top[:4])
    bm.faces.new(list(reversed(top[4:])))
    me = bpy.data.meshes.new("fin")
    bm.to_mesh(me)
    bm.free()
    f = bpy.data.objects.new("aerial", me)
    f.data.materials.append(mat("carTrim"))
    coll.objects.link(f)


# --- The driver's door, the interior behind it, joining up for export ----------------

DOOR_FRONT, DOOR_REAR = 0.66, -0.50
HINGE = (0.86, 0.64)


def split_faces(o, keep, name, coll):
    """Move the faces `keep(centre)` picks out of `o` into a new object."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    picked = [f for f in bm.faces if keep(f.calc_center_median())]
    other = bm.copy()
    # The new object: delete everything not picked.
    picked_idx = {f.index for f in picked}
    other.faces.ensure_lookup_table()
    bmesh.ops.delete(other, geom=[f for f in other.faces if f.index not in picked_idx], context="FACES")
    bmesh.ops.delete(bm, geom=picked, context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    me = bpy.data.meshes.new(name)
    other.to_mesh(me)
    other.free()
    n = bpy.data.objects.new(name, me)
    for m in o.data.materials:
        n.data.materials.append(m)
    coll.objects.link(n)
    return n


def solidify(o, thickness, inner_key, rim_key):
    """Give a skin an inside: the inner faces and the rim get their own materials."""
    base = len(o.data.materials)
    o.data.materials.append(mat(inner_key))
    o.data.materials.append(mat(rim_key))
    m = o.modifiers.new("solidify", "SOLIDIFY")
    m.thickness = thickness
    m.offset = -1
    m.use_rim = True
    m.material_offset = base
    m.material_offset_rim = base + 1
    # Only the outer skin's materials exist so far, so offsets land on the new slots per face.
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier=m.name)


def driver_door(lower, green, coll):
    """The front right door: its skin, glass and frame, hinged at its leading edge."""

    def in_door_lower(c):
        return c.x > 0.45 and DOOR_REAR < c.y < DOOR_FRONT and 0.27 < c.z <= TOP(c.y) + 0.005

    def in_door_glass(c):
        return c.x > 0.4 and DOOR_REAR < c.y < SIDE_GLASS[1] - 0.02 and c.z > TOP(c.y) - 0.005 and c.z < ROOF(c.y) - 0.04

    skin = split_faces(lower, in_door_lower, "door-skin", coll)
    glass = split_faces(green, in_door_glass, "door-glass", coll)
    solidify(skin, 0.07, "interior", "carTrim")
    solidify(glass, 0.006, "carGlass", "carTrim")
    return skin, glass


def interior(coll):
    """
    A dark shell where the cabin model doesn't reach, and the front seats. Seen from
    outside the intro draws this in place of the cabin model (which doesn't fit inside
    this body everywhere), so it also has a plain dash and wheel under the windscreen.
    """
    # Floor, headlining, the far door and the back: open in front (the cabin model is
    # there) and on the driver's side (the door opening).
    bm = bmesh.new()
    box = bmesh.ops.create_cube(bm, size=1.0)
    for v in box["verts"]:
        v.co = Vector((v.co.x * 1.4, -0.75 + v.co.y * 1.7, 0.78 + v.co.z * 0.92))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y > 0.05 or f.calc_center_median().x > 0.6], context="FACES")
    me = bpy.data.meshes.new("interior-shell")
    bm.to_mesh(me)
    bm.free()
    shell = bpy.data.objects.new("interior-shell", me)
    shell.data.materials.append(mat("interior"))
    coll.objects.link(shell)

    # The seat: cushion, backrest and headrest, each a rounded box; red centres, black bolsters.
    parts = []

    def block(name, centre, size, tilt, key):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(tilt), 3, "X"))
        bmesh.ops.translate(bm, verts=bm.verts, vec=centre)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        o.data.materials.append(mat(key))
        coll.objects.link(o)
        m = o.modifiers.new("bevel", "BEVEL")
        m.width = min(size) * 0.3
        m.segments = 3
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier=m.name)
        for p in o.data.polygons:
            p.use_smooth = True
        parts.append(o)

    for x in (EYE[0], -EYE[0]):
        block("seat-cushion", (x, -0.48, 0.42), (0.36, 0.5, 0.11), -6, "leather")
        for sx in (1, -1):
            block("seat-bolster", (x + sx * 0.22, -0.48, 0.45), (0.09, 0.5, 0.15), -6, "interior")
            block("seat-back-bolster", (x + sx * 0.22, -0.8, 0.8), (0.09, 0.14, 0.62), -18, "interior")
        block("seat-back", (x, -0.82, 0.78), (0.36, 0.1, 0.6), -18, "leather")
        block("headrest", (x, -0.95, 1.2), (0.26, 0.09, 0.18), -12, "interior")
    return [shell, dash(coll), steering_wheel(coll)] + parts


def dash(coll):
    """A plain dash from the steering wheel to the windscreen base, its top just under the glass."""
    bm = bmesh.new()
    ys = [0.3 + 0.05 * i for i in range(int((WS_BASE - 0.02 - 0.3) / 0.05) + 1)]
    half, low = 0.72, 0.58

    def top(y):
        return min(1.0, ROOF(y) - 0.035)

    rows = [[bm.verts.new((sx * half, y, z)) for sx, z in ((-1, low), (-1, top(y)), (1, top(y)), (1, low))] for y in ys]
    for a, b in itertools.pairwise(rows):
        for i in range(3):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("dash-plain")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("dash-plain", me)
    o.data.materials.append(mat("interior"))
    coll.objects.link(o)
    return o


def steering_wheel(coll, segments=28, sides=8):
    """A plain rim where the cabin model's wheel is (370 mm across, facing the driver)."""
    centre = Vector((0.392, 0.186, 0.918))
    facing = (Vector(EYE) - centre).normalized()
    turn = facing.to_track_quat("Z", "Y").to_matrix()
    bm = bmesh.new()
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        ring = []
        for j in range(sides):
            b = 2 * math.pi * j / sides
            r = 0.17 + 0.016 * math.cos(b)
            ring.append(bm.verts.new(centre + turn @ Vector((r * math.cos(a), r * math.sin(a), 0.016 * math.sin(b)))))
        rings.append(ring)
    for i in range(segments):
        a, b = rings[i], rings[(i + 1) % segments]
        for j in range(sides):
            bm.faces.new((a[j], a[(j + 1) % sides], b[(j + 1) % sides], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("wheel-plain")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("wheel-plain", me)
    o.data.materials.append(mat("interior"))
    for p in o.data.polygons:
        p.use_smooth = True
    coll.objects.link(o)
    return o


def join(objects, name):
    objects = [o for o in objects if o]
    with bpy.context.temp_override(active_object=objects[0], object=objects[0], selected_objects=objects, selected_editable_objects=objects):
        bpy.ops.object.join()
    objects[0].name = name
    objects[0].data.name = name
    return objects[0]


def main():
    clear_collection("exterior")
    coll = collection("exterior")

    lower = loft("body-lower", stations(TAIL, NOSE, 44, ends=3), lower_section, True, True, "carPaint", coll)
    subdivide(lower)
    cut_arches(lower, coll)
    ys = sorted(set(stations(RW_BASE, WS_BASE, 30, ends=2) + GREENHOUSE_BREAKS))
    green = loft("body-greenhouse", ys, greenhouse_section, False, False, "carPaint", coll, ["carPaint", "carGlass", "carTrim"], greenhouse_material)
    subdivide(green)
    open_cabin_top(lower)
    proj = Projector(lower, green)
    front_details(proj, coll)
    lamps(proj, coll)
    rear_details(proj, coll)
    side_details(proj, coll)
    for sx in (1, -1):
        mirror(sx, coll)
    spoiler(coll)
    skin, glass = driver_door(lower, green, coll)
    inside = interior(coll)

    # Join for export: the door (hinged at its leading edge), the interior, and the rest.
    named = {o.name: o for o in coll.objects}
    door = join([skin, glass, named.get("mirror-r"), named.get("mirror-glass-r"), named.get("handle-front-r")], "door-driver")
    hinge = Vector((HINGE[0], HINGE[1], 0.75))
    door.data.transform(Matrix.Translation(-hinge))
    door.location = hinge
    join(inside, "interior")
    wheels = {"wheel-fr", "wheel-fl", "wheel-rr", "wheel-rl"}
    rest = [o for o in coll.objects if o.name not in wheels | {"door-driver", "interior"}]
    rest.sort(key=lambda o: o.name != "body-lower")
    join(rest, "body")
    for (x, y, z), name in zip(wheel_centres(), ("wheel-fr", "wheel-fl", "wheel-rr", "wheel-rl")):
        wheel(name, (x, y, z), coll)
    for o in sorted(coll.objects, key=lambda o: o.name):
        print(f"{o.name}: {len(o.data.polygons)} faces, {len(o.data.materials)} materials")


if __name__ == "__main__":
    main()
