"""
Outlines and solids for the cabin parts.

Outlines are traced in T_12831's own pixels (1344x896), like src/drive/cabin/trace.ts,
then dropped onto the plane a part lies in: `Frame.traced` follows the eye's ray
through each pixel to the plane, so a part traced on the photo lands where the photo
has it and keeps its real size. Solids are built in the frame's local metres (x right,
y up in the plane, z out of it toward the eye) and placed with `Frame.matrix`.
"""

import math
import re

import bmesh
from mathutils import Matrix, Vector

from lib import eye, ray

# --- 2D outlines (photo pixels or metres) -------------------------------------


def path(d, steps=8):
    """Flatten an SVG path (absolute M L H V Q C Z) into polygons of (x, y)."""
    tokens = re.findall(r"[MLHVQCZ]|-?\d*\.?\d+(?:e-?\d+)?", d, re.I)
    polys, cur = [], []
    x = y = 0.0
    i, cmd = 0, None

    def num():
        nonlocal i
        v = float(tokens[i])
        i += 1
        return v

    while i < len(tokens):
        t = tokens[i]
        if re.match(r"[A-Za-z]", t):
            cmd = t.upper()
            i += 1
            if cmd == "Z":
                if cur:
                    polys.append(_dedupe(cur))
                cur = []
                continue
        if cmd == "M":
            if cur:
                polys.append(_dedupe(cur))
            x, y = num(), num()
            cur = [(x, y)]
            cmd = "L"
        elif cmd == "L":
            x, y = num(), num()
            cur.append((x, y))
        elif cmd == "H":
            x = num()
            cur.append((x, y))
        elif cmd == "V":
            y = num()
            cur.append((x, y))
        elif cmd == "Q":
            cx, cy, ex, ey = num(), num(), num(), num()
            for k in range(1, steps + 1):
                s = k / steps
                cur.append(((1 - s) ** 2 * x + 2 * (1 - s) * s * cx + s * s * ex, (1 - s) ** 2 * y + 2 * (1 - s) * s * cy + s * s * ey))
            x, y = ex, ey
        elif cmd == "C":
            c1x, c1y, c2x, c2y, ex, ey = (num() for _ in range(6))
            for k in range(1, steps + 1):
                s = k / steps
                a, b, c, e = (1 - s) ** 3, 3 * (1 - s) ** 2 * s, 3 * (1 - s) * s * s, s**3
                cur.append((a * x + b * c1x + c * c2x + e * ex, a * y + b * c1y + c * c2y + e * ey))
            x, y = ex, ey
        else:
            raise ValueError(f"unsupported path command {cmd!r}")
    if cur:
        polys.append(_dedupe(cur))
    return polys


def outline(d, steps=8):
    return path(d, steps)[0]


def _dedupe(poly):
    out = []
    for p in poly:
        if not out or math.dist(p, out[-1]) > 1e-6:
            out.append(p)
    if len(out) > 1 and math.dist(out[0], out[-1]) < 1e-6:
        out.pop()
    return out


def circle(cx, cy, r, n=32):
    return ellipse(cx, cy, r, r, n)


def ellipse(cx, cy, rx, ry, n=48, a0=0.0):
    return [(cx + rx * math.cos(a0 + 2 * math.pi * k / n), cy + ry * math.sin(a0 + 2 * math.pi * k / n)) for k in range(n)]


def round_rect(x, y, w, h, r, steps=4):
    pts = []
    for cx, cy, a0 in ((x + w - r, y + r, -math.pi / 2), (x + w - r, y + h - r, 0), (x + r, y + h - r, math.pi / 2), (x + r, y + r, math.pi)):
        for k in range(steps + 1):
            a = a0 + k / steps * math.pi / 2
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return _dedupe(pts)


def area(poly):
    return 0.5 * sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))


def ccw(poly):
    """The polygon wound counter-clockwise (in a y-up frame)."""
    return list(poly) if area(poly) > 0 else list(reversed(poly))


# --- Frames --------------------------------------------------------------------


class Frame:
    """A local frame: origin, x right, y up in its plane, z out of the plane (toward the eye).

    `up` is the world direction that should read as "up" in the plane (Blender +Z).
    """

    def __init__(self, origin, normal, up=(0, 0, 1)):
        z = Vector(normal).normalized()
        x = Vector(up).cross(z).normalized()
        y = z.cross(x)
        o = Vector(origin)
        self.origin, self.x, self.y, self.z = o, x, y, z
        self.matrix = Matrix(((x.x, y.x, z.x, o.x), (x.y, y.y, z.y, o.y), (x.z, y.z, z.z, o.z), (0, 0, 0, 1)))
        self.inv = self.matrix.inverted()

    def trace(self, px, py, z=0.0):
        """Local (x, y) where the eye's ray through photo pixel (px, py) meets the plane at height z."""
        d = eye(*ray(px, py))
        o = self.origin + self.z * z
        t = o.dot(self.z) / d.dot(self.z)
        p = self.inv @ (d * t)
        return (p.x, p.y)

    def traced(self, poly, z=0.0):
        """A photo-pixel polygon dropped onto the plane at height z, in local metres (y up)."""
        return [self.trace(px, py, z) for px, py in poly]

    def world(self, x, y, z=0.0):
        return self.matrix @ Vector((x, y, z))


def tilted(normal, degrees):
    """`normal` turned in its vertical plane so it points `degrees` further up (Blender +Z)."""
    n = Vector(normal).normalized()
    up = Vector((0, 0, 1))
    up = (up - n * up.dot(n)).normalized()
    a = math.radians(degrees)
    return (n * math.cos(a) + up * math.sin(a)).normalized()


# --- Solids (local metres) -----------------------------------------------------


def slab(poly, z0, z1, bm=None, holes=()):
    """Extrude a local polygon from z0 to z1 (z1 > z0). Returns the bmesh and its top face."""
    bm = bm or bmesh.new()
    poly = ccw(poly)
    lo = [bm.verts.new((x, y, z0)) for x, y in poly]
    hi = [bm.verts.new((x, y, z1)) for x, y in poly]
    top = bm.faces.new(hi)
    bm.faces.new(list(reversed(lo)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return bm, top


def ring_slab(outer, inner, z0, z1, bm=None):
    """A flat ring (outer and inner outlines with the same point count) extruded from z0 to z1."""
    bm = bm or bmesh.new()
    outer, inner = ccw(outer), ccw(inner)
    assert len(outer) == len(inner)
    n = len(outer)
    ol = [bm.verts.new((x, y, z0)) for x, y in outer]
    oh = [bm.verts.new((x, y, z1)) for x, y in outer]
    il = [bm.verts.new((x, y, z0)) for x, y in inner]
    ih = [bm.verts.new((x, y, z1)) for x, y in inner]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ol[i], ol[j], oh[j], oh[i]))  # outer wall
        bm.faces.new((il[j], il[i], ih[i], ih[j]))  # inner wall
        bm.faces.new((oh[i], oh[j], ih[j], ih[i]))  # top
        bm.faces.new((ol[j], ol[i], il[i], il[j]))  # bottom
    return bm


def pillow(poly, z0, z1, inset, dome, bm=None):
    """A slab whose top is inset and raised by `dome`: a soft, cushion-like cover."""
    bm, top = slab(poly, z0, z1, bm)
    bmesh.ops.inset_region(bm, faces=[top], thickness=inset, depth=dome, use_even_offset=True)
    return bm


def sweep_ring(radius, section, n_around=96, n_section=20, bm=None):
    """A closed tube around the local z axis.

    radius(t) gives the centreline radius at angle t (radians, 0 = +x, counter-clockwise);
    section(t, u) gives the (radial, z) offset of the cross-section point at angle u.
    """
    bm = bm or bmesh.new()
    rings = []
    for i in range(n_around):
        t = 2 * math.pi * i / n_around
        c, s = math.cos(t), math.sin(t)
        ring = []
        for j in range(n_section):
            u = 2 * math.pi * j / n_section
            dr, dz = section(t, u)
            r = radius(t) + dr
            ring.append(bm.verts.new((r * c, r * s, dz)))
        rings.append(ring)
    for i in range(n_around):
        a, b = rings[i], rings[(i + 1) % n_around]
        for j in range(n_section):
            k = (j + 1) % n_section
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tube(points, radius, n=16, caps=True, bm=None):
    """A round tube along a polyline of local points (Vectors), capped at both ends."""
    bm = bm or bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
        u = d.cross(a).normalized()
        v = d.cross(u)
        r = radius(i / (len(pts) - 1)) if callable(radius) else radius
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * r) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            m = (k + 1) % n
            bm.faces.new((a[k], a[m], b[m], b[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# --- Surfaces traced on the photo with a depth per pixel ------------------------


def plane_through(a, b, c):
    """A plane (point, unit normal) through three Blender points, normal toward the eye."""
    a, b, c = Vector(a), Vector(b), Vector(c)
    n = (b - a).cross(c - a).normalized()
    if n.dot(a) > 0:
        n = -n
    return a, n


def plane_depth(plane):
    """Camera depth (as `at` takes it) where each photo pixel's ray meets the plane."""
    o, n = plane

    def depth(px, py):
        d = eye(*ray(px, py))
        return o.dot(n) / d.dot(n)

    return depth


def smin(a, b, k):
    """Smooth minimum: like min(a, b), rounded over a band k wide."""
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def densify(poly, step):
    """Insert points so no edge of the closed polygon is longer than `step`."""
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        n = max(1, int(math.ceil(math.dist(p, q) / step)))
        out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
    return out


def inside(poly, x, y):
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def _seg_dist(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def draped(poly, depth, step=10.0, holes=(), material_of=None):
    """A surface traced on the photo: the polygon (photo pixels) filled with triangles,
    every vertex pushed along its eye ray to depth(px, py). Faces point at the eye, so a
    Solidify modifier (offset -1) adds thickness behind. `material_of(px, py)` picks a
    material slot per face (from its centroid). Returns a bmesh in Blender coordinates.
    """
    from mathutils.geometry import delaunay_2d_cdt

    from lib import at

    loops = [densify(poly, step)] + [densify(h, step * 0.6) for h in holes]
    pts, edges, faces = [], [], []
    for loop in loops:
        base = len(pts)
        pts += loop
        edges += [(base + i, base + (i + 1) % len(loop)) for i in range(len(loop))]
        faces.append(list(range(base, base + len(loop))))
    xs = [p[0] for p in loops[0]]
    ys = [p[1] for p in loops[0]]
    all_edges = [(loop[i], loop[(i + 1) % len(loop)]) for loop in loops for i in range(len(loop))]
    row = 0
    y = min(ys) + step / 2
    while y < max(ys):
        x = min(xs) + (step / 2 if row % 2 else 0.0)
        while x < max(xs):
            if inside(loops[0], x, y) and not any(inside(h, x, y) for h in loops[1:]):
                if min(_seg_dist(x, y, a, b) for a, b in all_edges) > step * 0.4:
                    pts.append((x, y))
            x += step
        y += step * 0.866
        row += 1
    out = delaunay_2d_cdt([Vector(p) for p in pts], edges, faces, 1, 1e-5)
    coords, tris = out[0], out[2]
    bm = bmesh.new()
    verts = [bm.verts.new(at(c.x, c.y, depth(c.x, c.y))) for c in coords]
    for tri in tris:
        cx = sum(coords[i].x for i in tri) / 3
        cy = sum(coords[i].y for i in tri) / 3
        if not inside(loops[0], cx, cy) or any(inside(h, cx, cy) for h in loops[1:]):
            continue
        vs = [verts[i] for i in tri]
        a, b, c = (v.co for v in vs)
        if (b - a).cross(c - a).dot((a + b + c) / 3) > 0:  # facing away from the eye
            vs.reverse()
        try:
            f = bm.faces.new(vs)
        except ValueError:
            continue
        if material_of:
            f.material_index = material_of(cx, cy)
    return bm


def sweep_profile(curve, profile, forward=(0, 1, 0), caps=True, bm=None):
    """Sweep a closed 2D profile along a 3D polyline (Blender points).

    Profile points are (u, v): u along the outward normal (tangent x forward), v along
    `forward` (made perpendicular to the curve). For an arch drawn left to right with
    forward = car forward, u points up and out of the arch.
    """
    bm = bm or bmesh.new()
    curve = [Vector(p) for p in curve]
    fwd = Vector(forward).normalized()
    rings = []
    for i, c in enumerate(curve):
        t = (curve[min(i + 1, len(curve) - 1)] - curve[max(i - 1, 0)]).normalized()
        f = (fwd - t * fwd.dot(t)).normalized()
        n = t.cross(f)
        rings.append([bm.verts.new(c + n * u + f * v) for u, v in profile])
    m = len(profile)
    for a, b in zip(rings, rings[1:]):
        for k in range(m):
            j = (k + 1) % m
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def uv_quad(frame, rect, z=0.0):
    """A single quad over a photo-pixel rectangle (x0, y0, x1, y1) on a frame's plane, with
    UVs 0..1 (u right, v up), for a live display texture."""
    x0, y0, x1, y1 = rect
    bm = bmesh.new()
    corners = [(x0, y1, (0, 0)), (x1, y1, (1, 0)), (x1, y0, (1, 1)), (x0, y0, (0, 1))]
    verts = [bm.verts.new((*frame.trace(px, py, z), z)) for px, py, _ in corners]
    f = bm.faces.new(verts)
    if f.normal.z < 0:
        f.normal_flip()
    uv = bm.loops.layers.uv.new("UVMap")
    for loop in f.loops:
        i = verts.index(loop.vert)
        loop[uv].uv = corners[i][2]
    return bm


def slab_holes(poly, holes, z0, z1, bm=None):
    """A slab (local metres) from z0 to z1 with openings through it."""
    from mathutils.geometry import delaunay_2d_cdt

    bm = bm or bmesh.new()
    loops = [ccw(poly)] + [list(reversed(ccw(h))) for h in holes]
    pts, edges, faces = [], [], []
    for loop in loops:
        base = len(pts)
        pts += loop
        edges += [(base + i, base + (i + 1) % len(loop)) for i in range(len(loop))]
        faces.append(list(range(base, base + len(loop))))
    out = delaunay_2d_cdt([Vector(p) for p in pts], edges, faces, 1, 1e-7)
    coords, tris = out[0], out[2]
    lo = [bm.verts.new((c.x, c.y, z0)) for c in coords]
    hi = [bm.verts.new((c.x, c.y, z1)) for c in coords]
    for tri in tris:
        cx = sum(coords[i].x for i in tri) / 3
        cy = sum(coords[i].y for i in tri) / 3
        if not inside(loops[0], cx, cy) or any(inside(h, cx, cy) for h in loops[1:]):
            continue
        a, b, c = (coords[i] for i in tri)
        t = list(tri) if (b - a).cross(c - a) > 0 else list(reversed(tri))
        bm.faces.new([hi[i] for i in t])
        bm.faces.new([lo[i] for i in reversed(t)])
    # Walls: outer loop faces out, hole loops face into the opening. The output keeps the
    # input points first, in order, so loop indices still address them.
    base = 0
    for loop in loops:
        n = len(loop)
        for i in range(n):
            a, b = base + i, base + (i + 1) % n
            bm.faces.new((lo[a], lo[b], hi[b], hi[a]))
        base += n
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    return bm
