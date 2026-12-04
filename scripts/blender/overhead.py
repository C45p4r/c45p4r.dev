"""
Overhead: the headliner along the windscreen header, the rear-view mirror on its
stalk and base cover (traced on T_12831: dark glass, thin satin edge, auto-dim button
with its lamp under the bottom edge), the passenger visor stowed, and the driver's
visor half down with its pouch, strap, Octopus card and parking ticket.

The driver's visor keeps the blockout's hinge, angle and size exactly (Overhead.tsx):
the paper links stay code-built and sit on its face at z = 0, between it and the pouch.
Neither visor is in the press photo, so both are built in metres on their own planes.
"""

import math

import bmesh
from mathutils import Matrix, Vector

from lib import at, clear_collection, collection, eye, make, replace_blockout, to_eye
from shapes import Frame, outline, ring_slab, round_rect, slab, tube

VISOR_DEG = 30
VISOR_DEPTH = 0.17
H = 0.2  # half the visor's width


def face(point, normal, u=(1, 0, 0)):
    """A frame like trace.ts's Face: x along `u` projected onto the plane, y = normal × x."""
    n = Vector(normal).normalized()
    return Frame(point, n, up=n.cross(eye(*u)))


a = math.radians(VISOR_DEG)
VISOR = face(eye(0.08, 0.226, -0.73), eye(0, math.cos(a), math.sin(a)))
HEADLINER = face(eye(-0.37, 0.235, -0.7), eye(0, -1, 0.15))
MIRROR = Frame(at(249, 34, 0.6), eye(0.43, -0.05, 0.9).normalized())


def round_box(x0, y0, x1, y1, r_top, r_bottom, steps=5):
    """Overhead.tsx's roundBox: corners at y1 rounded by r_top, at y0 by r_bottom."""
    pts = []

    def arc(cx, cy, r, a0):
        for i in range(steps + 1):
            t = a0 + i / steps * math.pi / 2
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))

    arc(x1 - r_top, y1 - r_top, r_top, 0)
    arc(x0 + r_top, y1 - r_top, r_top, math.pi / 2)
    arc(x0 + r_bottom, y0 + r_bottom, r_bottom, math.pi)
    arc(x1 - r_bottom, y0 + r_bottom, r_bottom, -math.pi / 2)
    return pts


def hanging(cx, top, w, h, deg):
    """A w × h rectangle hanging from (cx, top), turned `deg` about that point."""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [(cx + x * c - y * s, top + x * s + y * c) for x, y in ((-w / 2, 0), (w / 2, 0), (w / 2, -h), (-w / 2, -h))]


def box(w, h, d):
    """An eye-space box (width, height, depth), centred on the origin, in Blender axes."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    return bm


def headliner_shell():
    """The headliner as a grid, curving down toward the driver's roof rail."""
    bm = bmesh.new()
    xs = [-0.7 + 0.05 * i for i in range(29)]
    ys = [-0.05 + 0.115 * j for j in range(11)]

    def z(x, y):
        rail = 0.05 * max(0.0, (x - 0.3) / 0.4) ** 2
        header = 0.012 * max(0.0, (0.05 - y) / 0.1) ** 2  # the front edge rolls down onto the header
        return rail + header

    grid = [[bm.verts.new((x, y, z(x, y))) for x in xs] for y in ys]
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    return bm


REPLACES = (
    "headliner",
    "passenger-visor",
    "rear-mirror-housing",
    "rear-mirror-glass",
    "rear-mirror-stalk",
    "rear-mirror-mount",
    "visor",
    "visor-rod",
    "visor-pivot",
    "visor-clip",
    "visor-pouch",
    "visor-strap",
    "octopus-card",
    "parking-ticket",
)


def main():
    clear_collection("overhead")
    coll = collection("overhead", collection("cabin"))
    made = []

    def add(*args, **k):
        o = make(*args, coll=coll, **k)
        made.append(o)
        return o

    # Headliner (its face toward the eye is z = 0; thickness goes up into the roof).
    add("headliner", headliner_shell(), "headliner", matrix=HEADLINER.matrix, solidify=0.02, smooth=True, weighted=False)
    pv = slab(round_box(-0.64, -0.03, -0.24, 0.15, 0.03, 0.01), 0.0, 0.022)[0]
    add("passenger-visor", pv, "headliner", matrix=HEADLINER.matrix, bevel=0.008, segments=3, smooth=True)

    # Rear-view mirror.
    housing = outline("M76 -11 L422 -11 Q432 -11 432 -1 L432 52 Q432 80 404 80 L94 80 Q66 80 66 52 L66 -1 Q66 -11 76 -11 Z", 8)
    glass = outline("M80 -4 L418 -4 Q425 -4 425 3 L425 52 Q425 73 404 73 L94 73 Q73 73 73 52 L73 3 Q73 -4 80 -4 Z", 8)
    m = MIRROR.matrix
    add("rear-mirror-housing", slab(MIRROR.traced(housing), -0.045, 0.0)[0], "panel", matrix=m, bevel=0.012, segments=4, smooth=True, group="rear-mirror")
    add(
        "rear-mirror-rim",
        ring_slab(MIRROR.traced(housing, 0.002), MIRROR.traced(glass, 0.002), -0.004, 0.002),
        "silver",
        matrix=m,
        bevel=0.001,
        group="rear-mirror",
    )
    add("rear-mirror-glass", slab(MIRROR.traced(glass, 0.0015), 0.0, 0.0015)[0], "glass", matrix=m, weighted=False, group="rear-mirror")
    add(
        "rear-mirror-dim",
        slab(MIRROR.traced(round_rect(254, 78, 18, 5, 2.5), 0.002), -0.012, 0.002)[0],
        "button",
        matrix=m,
        bevel=0.0012,
        part="rear-mirror-dim",
    )
    add(
        "rear-mirror-lamp",
        slab(MIRROR.traced(round_rect(260, 79.5, 6, 2.5, 1.2), 0.0024), 0.002, 0.0024)[0],
        "readout",
        matrix=m,
        weighted=False,
        part="rear-mirror-dim",
    )
    # Stalk up to the base cover on the glass.
    bx, by = MIRROR.trace(249, 22, -0.045)
    back = MIRROR.world(bx, by, -0.045)
    be = Vector(to_eye(back))
    mount = eye(be.x + 0.01, 0.222, -0.745)
    add("rear-mirror-stalk", tube([back, back.lerp(mount, 0.5), mount], 0.009, n=16), "recess", smooth=True, weighted=False, group="rear-mirror")
    cover = Matrix.Translation(eye(be.x + 0.01, 0.232, -0.757))
    add("rear-mirror-mount", box(0.08, 0.034, 0.06), "recess", matrix=cover, bevel=0.012, segments=3, smooth=True, group="rear-mirror")

    # Driver's visor: body, hinge rod, pivot and clip.
    vm = VISOR.matrix
    add(
        "visor",
        slab(round_box(-H, -VISOR_DEPTH, H, -0.004, 0.012, 0.035), -0.024, 0.0)[0],
        "headliner",
        matrix=vm,
        bevel=0.007,
        segments=3,
        smooth=True,
        group="visor",
    )
    rod = tube([VISOR.world(-H + 0.01, -0.006, -0.012), VISOR.world(H + 0.02, -0.006, -0.012)], 0.006, n=12)
    add("visor-rod", rod, "headliner", smooth=True, weighted=False, group="visor")
    add("visor-pivot", box(0.03, 0.014, 0.04), "headliner", matrix=Matrix.Translation(eye(0.08 + H + 0.03, 0.226, -0.73)), bevel=0.004, segments=2)
    add("visor-clip", box(0.026, 0.012, 0.03), "headliner", matrix=Matrix.Translation(eye(0.08 - H - 0.012, 0.226, -0.73)), bevel=0.004, segments=2)

    # Pouch over the papers, the strap, and what's tucked under it.
    add("visor-pouch", slab(round_box(-0.04, -0.165, 0.205, -0.085, 0.006, 0.006), 0.004, 0.010)[0], "panel", matrix=vm, bevel=0.002, segments=2, group="visor")
    add("visor-strap", slab(round_box(-0.19, -0.152, -0.04, -0.132, 0.002, 0.002), 0.004, 0.008)[0], "panel", matrix=vm, bevel=0.0012, group="visor")
    add("octopus-card", slab(hanging(-0.08, -0.118, 0.0856, 0.054, 7), 0.0022, 0.003)[0], "button", matrix=vm, bevel=0.0003, group="visor")
    add("parking-ticket", slab(hanging(-0.155, -0.1, 0.055, 0.092, -9), 0.0018, 0.0022)[0], "paper", matrix=vm, group="visor")

    hidden = replace_blockout(REPLACES)
    print(f"overhead: {len(made)} objects; hid {hidden} blockout parts")


main()
