"""
Behind and below the wheel, traced on T_12831:

- the cluster binnacle: the dark back plate the live cluster screen sits on, and the
  wall up to the hood's lower edge (hidden from the photo's eye, seen when eyeLift
  raises it);
- the knee bolster across the lower dash, tucking under at its bottom edge;
- the steering column shroud, from behind the hub into the dash, on the wheel's axis;
- the footwell: toe board, the footrest by the tunnel, the brake pedal and the
  floor-hinged accelerator.
"""

import bmesh
from mathutils import Vector

from lib import at, clear_collection, collection, eye, make, replace_blockout
from shapes import Frame, draped, outline, path, plane_depth, round_rect, slab, tilted, tube

# The wheel's rim in the photo (wheel.py): its centre sits at depth outer * FOCAL / outer_px.
RIM = dict(px=700, py=508, outer_px=232, outer=0.185)
FOCAL = 815
CLUSTER = (at(700, 405, 0.9), eye(-0.03, 0.18, 0.98).normalized())
HOOD = (at(704, 312, 0.8), eye(0, 0.35, 0.94).normalized())
KNEE = (at(700, 640, 0.82), eye(0, 0.25, 0.97).normalized())
TOE = (at(760, 780, 1.2), eye(0, 0.55, 0.83).normalized())
d_cluster, d_hood, d_knee, d_toe = (plane_depth(p) for p in (CLUSTER, HOOD, KNEE, TOE))


def _step(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def knee(px, py):
    """The bolster stands about 3 cm proud across the middle and tucks under at the bottom."""
    u = (px - 760) / 330
    across = max(0.0, 1 - u * u)
    return d_knee(px, py) - 0.03 * across * _step(470, 600, py) + 0.09 * _step(668, 712, py)


REPLACES = ("cluster-binnacle", "dash-knee", "column-shroud")


def main():
    clear_collection("column")
    coll = collection("column", collection("cabin"))
    made = []

    def add(*args, **k):
        o = make(*args, coll=coll, **k)
        made.append(o)
        return o

    # Binnacle: back plate (the cluster screen sits 2 mm in front of it) and the arch wall.
    C = Frame(*CLUSTER)
    back = outline("M520 472 L524 362 Q560 302 704 298 Q862 302 904 362 L902 472 Z", 12)
    add("cluster-binnacle", slab(C.traced(back), -0.03, 0.0)[0], "recess", matrix=C.matrix, weighted=False)
    inner = path("M524 362 Q560 302 704 298 Q862 302 904 362", 16)[0]
    hood_edge = path("M536 370 Q576 316 704 313 Q850 316 890 370", 16)[0]
    bm = bmesh.new()
    far = [bm.verts.new(C.matrix @ Vector((*C.trace(px, py), 0.0))) for px, py in inner]
    Hf = Frame(*HOOD)
    near = [bm.verts.new(Hf.matrix @ Vector((*Hf.trace(px, py, -0.012), -0.012))) for px, py in hood_edge]
    for i in range(min(len(far), len(near)) - 1):
        bm.faces.new((far[i], far[i + 1], near[i + 1], near[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add("binnacle-wall", bm, "recess", weighted=False)

    # Knee bolster across the lower dash, between the stack and the door.
    add("dash-knee", draped([(470, 436), (1040, 436), (1040, 712), (470, 712)], knee, step=12), "shell", solidify=0.03, bevel=0.002, smooth=True)

    # Column shroud on the wheel's axis, from behind the hub into the dash.
    depth = RIM["outer"] * FOCAL / RIM["outer_px"]
    centre = at(RIM["px"], RIM["py"], depth)
    axis = -tilted(-centre, 12)
    pts = [centre + axis * (0.07 + 0.3 * k / 12) for k in range(13)]
    add("column-shroud", tube(pts, lambda s: 0.068 + 0.02 * s, n=28), "panel", smooth=True, weighted=False)

    # Footwell: toe board and floor, then the pedals.
    add("footwell", draped([(470, 690), (1040, 690), (1040, 900), (470, 900)], d_toe, step=40), "recess", weighted=False)
    T = Frame(*TOE)
    add("footrest", slab(T.traced(round_rect(550, 708, 80, 120, 10), 0.03), 0.015, 0.03)[0], "panel", matrix=T.matrix, bevel=0.004, segments=2)
    for i in range(5):
        y = 722 + 20 * i
        add("footrest-rib", slab(T.traced(round_rect(560, y, 60, 5, 2), 0.034), 0.03, 0.034)[0], "button", matrix=T.matrix, bevel=0.001)
    add(
        "accelerator",
        slab(T.traced(round_rect(903, 640, 54, 153, 12), 0.06), 0.045, 0.06)[0],
        "button",
        matrix=T.matrix,
        bevel=0.005,
        segments=3,
        part="accelerator",
    )
    B = Frame(at(787, 765, 1.0), eye(0, 0.3, 0.95).normalized())
    add("brake-pedal", slab(B.traced(round_rect(752, 733, 70, 62, 12)), -0.012, 0.0)[0], "button", matrix=B.matrix, bevel=0.004, segments=3, part="brake-pedal")
    top = B.matrix @ Vector((*B.trace(787, 735, -0.012), -0.012))
    arm_end = top + eye(0, 0.16, -0.12)
    add("brake-arm", tube([top, top.lerp(arm_end, 0.5), arm_end], 0.009, n=12), "panel", smooth=True, weighted=False, part="brake-pedal")

    hidden = replace_blockout(REPLACES)
    print(f"column: {len(made)} objects; hid {hidden} blockout parts")


main()
