"""
Right of the cluster, traced on T_12831: the dash top and its demister slot, the
rounded vent pod with the right vent (louvres, tab knob, thumbwheel), the satin trim
wrapping under it, the switch bank below (rockers and the mirror knob), and the phone
on a vent clip mount, turned a little toward the driver. The phone's screen is a quad
with UVs for the music player (checkpoint 3).
"""

import math

from mathutils import Matrix, Vector

from lib import at, clear_collection, collection, eye, make, replace_blockout
from shapes import Frame, circle, draped, outline, plane_depth, plane_through, ring_slab, round_rect, slab, smax, tube, uv_quad

TOP = (eye(0, -0.0145, -1.21), eye(0, 0.974, 0.226).normalized())
RIGHT = (at(972, 400, 0.8), eye(-0.25, 0.15, 0.96).normalized())
d_top, d_right = plane_depth(TOP), plane_depth(RIGHT)
# The dash top on this side rises to meet the vent pod's brow (photo y ~346-350).
TOP_RIGHT = plane_through(at(920, 300, d_top(920, 300)), at(940, 346, d_right(940, 346)), at(1020, 350, d_right(1020, 350)))
d_top_right = plane_depth(TOP_RIGHT)


def surface(px, py):
    return smax(d_top_right(px, py), d_right(px, py), 0.04)


REPLACES = (
    "right-dash-face",
    "right-vent-bezel",
    "right-vent-throat",
    "right-vent-slat",
    "right-vent-knob",
    "right-vent-thumbwheel",
    "switch-bank",
    "switch",
    "switch-knob",
    "phone-body",
    "phone-screen",
    "phone-mount",
)

OPENING = round_rect(930, 367.3, 85, 72.7, 6)


def main():
    clear_collection("right")
    coll = collection("right", collection("cabin"))
    made = []

    def add(*a, **k):
        o = make(*a, coll=coll, **k)
        made.append(o)
        return o

    rim = round_rect(927, 364.3, 91, 78.7, 8)
    side = lambda px, py: 0 if d_top_right(px, py) >= d_right(px, py) else 1  # noqa: E731
    bm = draped([(905, 292), (990, 300), (1046, 330), (1046, 562), (905, 562)], surface, step=6, holes=[rim], material_of=side)
    add("dash-right", bm, ["shellLight", "shell"], solidify=0.025, bevel=0.002, smooth=True)
    slot = [(915, 331.7), (975, 336.7), (981.7, 345), (923.3, 343.3)]
    add("demister-slot", draped(slot, lambda x, y: surface(x, y) - 0.0012, step=4), "recess", weighted=False)

    R = Frame(*RIGHT)

    def on_right(name, poly, z0, z1, mat, bevel=0.0, part=None, **k):
        return add(name, slab(R.traced(poly, z1), z0, z1)[0], mat, matrix=R.matrix, bevel=bevel, part=part, **k)

    add("right-vent-bezel", ring_slab(R.traced(rim, 0.006), R.traced(OPENING, 0.006), -0.022, 0.006), "panel", matrix=R.matrix, bevel=0.0012)
    on_right("right-vent-throat", OPENING, -0.03, -0.022, "recess")
    for y in (373.3, 385, 396.7, 408.3, 418.3, 428.3):
        on_right("right-vent-louvre", round_rect(932, y - 1.5, 81, 3, 1.2), -0.014, -0.005, "button", bevel=0.0005)
    on_right("right-vent-knob", round_rect(948.3, 397, 35, 14, 4), -0.008, 0.007, "silver", bevel=0.0018, part="right-vent-knob")
    on_right("right-vent-thumbwheel", round_rect(916.7, 390, 8.3, 25, 3.5), -0.004, 0.006, "button", bevel=0.0012, part="right-vent-thumbwheel")
    # Satin trim under the pod, wrapping up its right side.
    on_right("right-trim", outline("M923 441 L1020 441 Q1024 441 1024 436 L1024 404 L1031 404 L1031 446 Q1031 458 1019 458 L923 458 Z", 6), 0.0, 0.007, "silver", bevel=0.0015)

    # Switch bank: a recessed panel with the rockers and the mirror knob.
    on_right("switch-bank", round_rect(928, 470, 89, 57, 5), -0.004, 0.003, "panel", bevel=0.0012)
    on_right("switch-left", round_rect(930, 486.7, 8, 33, 2.5), 0.003, 0.009, "button", bevel=0.001, part="switch-left")
    on_right("switch-p-auto", round_rect(946.7, 485, 16.6, 31.7, 3), 0.003, 0.01, "button", bevel=0.001, part="switch-p-auto")
    add("mirror-knob-bezel", ring_slab(R.traced(circle(985, 501, 15.5, 40), 0.006), R.traced(circle(985, 501, 13, 40), 0.006), 0.002, 0.006), "panel", matrix=R.matrix, bevel=0.0006)
    on_right("mirror-knob", circle(985, 501, 12.6, 36), 0.003, 0.013, "button", bevel=0.0015, part="mirror-knob")

    # Phone on a vent clip mount, standing 5.5 cm proud of the vent, turned toward the driver.
    normal = Matrix.Rotation(0.12, 3, Vector((0, 0, 1))) @ RIGHT[1]
    centre = R.matrix @ Vector((*R.trace(971, 410, 0.055), 0.055))
    P = Frame(centre, normal)
    body = P.traced(round_rect(930, 336, 82, 149, 13))
    add("phone-body", slab(body, -0.0085, 0.0)[0], "panel", matrix=P.matrix, bevel=0.0018, segments=3, part="phone")
    add("phone-glass", slab(P.traced(round_rect(931.5, 337.5, 79, 146, 12)), 0.0, 0.0004)[0], "recess", matrix=P.matrix, weighted=False, part="phone")
    add("phone-screen", uv_quad(P, (934.5, 344, 1007.5, 477), 0.0006), "phoneScreen", matrix=P.matrix, weighted=False, part="phone-screen")
    # Cradle: side grips on the phone's long edges and a back plate, an arm to a ball
    # joint and the clip hooked into the louvres.
    xs = [p[0] for p in body]
    ys = [p[1] for p in body]
    x0, x1, ymid = min(xs), max(xs), (min(ys) + max(ys)) / 2
    for i, x in enumerate((x0 - 0.004, x1 + 0.004)):
        grip = [(x - 0.004, ymid - 0.03), (x + 0.004, ymid - 0.03), (x + 0.004, ymid + 0.03), (x - 0.004, ymid + 0.03)]
        add(f"mount-grip-{i}", slab(grip, -0.016, 0.002)[0], "panel", matrix=P.matrix, bevel=0.002, segments=3, part="phone")
    add("mount-plate", slab(round_rect(-0.03, -0.025, 0.06, 0.05, 0.01), -0.016, -0.0085)[0], "panel", matrix=P.matrix @ Matrix.Translation((0, ymid, 0)), bevel=0.002, part="phone")
    joint = P.matrix @ Vector((0, ymid, -0.026))
    clip = R.matrix @ Vector((*R.trace(966, 403, -0.004), -0.004))
    add("mount-arm", tube([joint, joint.lerp(clip, 0.5), clip], 0.006, n=14), "panel", smooth=True, weighted=False, part="phone")
    ball = tube([joint + normal * (0.009 * (k / 4 - 1)) for k in range(9)], lambda s: 0.009 * math.sqrt(max(0.03, 1 - (2 * s - 1) ** 2)), n=16)
    add("mount-ball", ball, "panel", smooth=True, weighted=False, part="phone")

    hidden = replace_blockout(REPLACES)
    print(f"right: {len(made)} objects; hid {hidden} blockout parts")


main()
