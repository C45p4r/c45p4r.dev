"""
The centre console, traced on T_12831. It falls away from the dash in three faces
(the audio unit leaning back about 45 degrees, the flatter drive-mode row, the nearly
level front of the armrest), blended into one surface.

- Red leather knee pads along both edges (the photo's car has cream).
- Audio unit: CD slot, RADIO / < / > / MEDIA, eject and play, the two knobs and the
  small display.
- Shift lever (satin silver, dark cap) over its R N D B gate, the P switch.
- Drive-mode row: seat heaters, TRC OFF, the drive-mode dial in its chrome ring
  (left ECO, right SPORT, press NORMAL), EV.
- Cubby, the Remote Touch controller and MENU button, the armrest with its satin
  surround, the storage lid beside it.

Every control is a named part for checkpoint 2.
"""

import math

from mathutils import Vector

from lib import at, clear_collection, collection, eye, make, replace_blockout
from shapes import Frame, circle, draped, outline, plane_depth, ring_slab, round_rect, slab, tube

UPPER = (at(357, 585, 0.8), eye(-0.22, 0.66, 0.72).normalized())
MODE = (at(300, 672, 0.7), eye(-0.18, 0.84, 0.51).normalized())
ARM = (at(296, 722, 0.62), eye(-0.08, 0.97, 0.22).normalized())
d_upper, d_mode, d_arm = (plane_depth(p) for p in (UPPER, MODE, ARM))


def _step(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def console(px, py):
    """Each band of the console on its own plane, blended across the folds between them."""
    to_mode = _step(628, 646, py)
    to_arm = _step(706, 724, py)
    d = d_upper(px, py) * (1 - to_mode) + d_mode(px, py) * to_mode
    return d * (1 - to_arm) + d_arm(px, py) * to_arm


REPLACES = (
    "console-body",
    "knee-pad-left",
    "knee-pad-right",
    "audio-unit",
    "cd-slot",
    "audio-button",
    "audio-display",
    "audio-knob",
    "shift-gate",
    "shift-lever",
    "p-switch",
    "p-lamp",
    "mode-panel",
    "drive-mode-dial",
    "eco-button",
    "ev-button",
    "sport-button",
    "seat-button",
    "armrest",
    "console-lid",
    "remote-touch-base",
    "remote-touch",
)


def main():
    clear_collection("console")
    coll = collection("console", collection("cabin"))
    made = []

    def add(*a, **k):
        o = make(*a, coll=coll, **k)
        made.append(o)
        return o

    # Console face between the pads, and its sides falling away beyond them.
    face = outline("M226 518 L460 516 Q454 660 397 770 Q364 840 347 900 L82 900 Q112 840 142 770 Q207 660 224 518 Z", 10)
    add("console-face", draped(face, console, step=8), "shell", solidify=0.03, bevel=0.002, smooth=True)
    for side, d in (
        ("left", "M212 530 Q200 650 128 770 Q83 850 55 900 L0 900 Q40 840 80 770 Q160 650 190 530 Z"),
        ("right", "M470 530 Q462 660 408 765 Q376 835 354 900 L410 900 Q430 840 450 770 Q495 660 500 530 Z"),
    ):
        sign = 1 if side == "right" else -1
        x_edge = 470 if side == "right" else 212
        drop = lambda x, y, s=sign, e=x_edge: console(x, y) + 0.0012 * max(0.0, s * (x - e) + 0.004 * (y - 530))  # noqa: E731
        add(f"console-side-{side}", draped(outline(d, 10), drop, step=10), "shell", solidify=0.02, smooth=True)

    # Knee pads: padded red leather bands along both edges.
    pads = {
        "left": "M210 538 Q200 650 130 770 Q85 850 58 900 L92 900 Q118 850 152 770 Q220 650 233 538 Z",
        "right": "M472 540 Q462 660 410 765 Q378 835 356 900 L332 900 Q352 835 382 765 Q432 660 455 540 Z",
    }
    for side, d in pads.items():
        add(
            f"knee-pad-{side}",
            draped(outline(d, 12), lambda x, y: console(x, y) - 0.008, step=6),
            "leather",
            solidify=0.03,
            bevel=0.006,
            segments=3,
            smooth=True,
        )

    U = Frame(*UPPER)
    M = Frame(*MODE)
    A = Frame(*ARM)

    def on(frame, name, poly, z0, z1, mat, bevel=0.0, part=None, **k):
        return add(name, slab(frame.traced(poly, z1), z0, z1)[0], mat, matrix=frame.matrix, bevel=bevel, part=part, **k)

    def knob(frame, name, px, py, r_px, height, mat, part, ring=None):
        c = Vector((*frame.trace(px, py, height), 0.0))
        edge = Vector((*frame.trace(px + r_px, py, height), 0.0))
        r = (edge - c).length
        pts = [Vector((c.x, c.y, height * k / 8)) for k in range(9)]
        bm = tube(pts, lambda s: r * (1.0 if s < 0.85 else 1.0 - 2.2 * (s - 0.85)), n=32)
        add(name, bm, mat, matrix=frame.matrix, smooth=True, weighted=False, part=part)
        if ring:
            ring_mat, ring_px = ring
            outer = frame.traced(circle(px, py, ring_px, 48), 0.004)
            inner = frame.traced(circle(px, py, r_px + 0.5, 48), 0.004)
            add(f"{name}-ring", ring_slab(outer, inner, -0.002, 0.004), ring_mat, matrix=frame.matrix, bevel=0.0008, part=part)

    # Audio unit.
    on(U, "audio-unit", outline("M234 541 L381 539 L380 634 L232 636 Z"), -0.004, 0.005, "panel", bevel=0.0015)
    on(U, "cd-slot", round_rect(240, 548, 120, 5, 2), 0.005, 0.0055, "recess", weighted=False)
    for name, (x0, x1, y0, y1) in {
        "audio-eject": (363, 378, 546, 555),
        "audio-play": (363, 378, 559, 568),
        "audio-radio": (237.5, 282, 580, 590),
        "audio-prev": (284, 311, 580, 590),
        "audio-next": (313, 340, 580, 590),
        "audio-media": (342, 372.5, 580, 590),
    }.items():
        on(U, name, round_rect(x0, y0, x1 - x0, y1 - y0, 2), 0.005, 0.009, "button", bevel=0.0008, part=name)
    add("audio-display", uv_quad_on(U, (262.5, 607.5, 330, 620), 0.0058), "readout", matrix=U.matrix, weighted=False, part="audio-display")
    knob(U, "audio-knob-tune", 240, 612.5, 11, 0.018, "button", "audio-knob-tune", ring=("chrome", 13))
    knob(U, "audio-knob-volume", 352.5, 612.5, 11, 0.018, "button", "audio-knob-volume", ring=("chrome", 13))

    # Shift lever over its gate, and the P switch.
    on(U, "shift-gate", round_rect(382.5, 625, 42.5, 35, 4), -0.004, 0.006, "panel", bevel=0.0012)
    base = U.matrix @ Vector((*U.trace(404, 622, 0.0), 0.0))
    tip = base + U.z * 0.075 + U.y * 0.035
    lever = tube([base.lerp(tip, k / 10) for k in range(11)], lambda s: 0.0105 + 0.004 * s * s, n=24)
    add("shift-lever", lever, "silver", smooth=True, weighted=False, part="shift-lever")
    cap = tube([tip - (tip - base).normalized() * 0.012, tip + (tip - base).normalized() * 0.004], lambda s: 0.0146 * (1.0 - 0.35 * s), n=24)
    add("shift-cap", cap, "button", smooth=True, weighted=False, part="shift-lever")
    on(M, "p-switch", round_rect(370, 670, 37.5, 35, 4), 0.0, 0.012, "button", bevel=0.0015, part="p-switch")
    on(M, "p-lamp", round_rect(384, 674, 10, 3, 1), 0.012, 0.0124, "readout", part="p-switch", weighted=False)

    # Drive-mode row.
    on(M, "mode-panel", outline("M196 640 L366 637 L363 707 L192 710 Z"), -0.004, 0.005, "panel", bevel=0.0015)
    knob(M, "drive-mode-dial", 300, 672.5, 20, 0.024, "silver", "drive-mode-dial", ring=("chrome", 25))
    on(M, "trc-off", round_rect(242.5, 670, 27.5, 30, 3), 0.005, 0.011, "button", bevel=0.001, part="trc-off")
    on(M, "ev-button", round_rect(332.5, 672.5, 25, 27.5, 3), 0.005, 0.011, "button", bevel=0.001, part="ev-button")
    for side, x in (("left", 202.5), ("right", 222.5)):
        on(M, f"seat-heat-{side}", circle(x, 692.5, 6.5, 28), 0.005, 0.011, "button", bevel=0.0008, part=f"seat-heat-{side}")
        ring = ring_slab(M.traced(circle(x, 692.5, 8.2, 32), 0.006), M.traced(circle(x, 692.5, 6.8, 32), 0.006), 0.005, 0.0062)
        add(f"seat-heat-{side}-ring", ring, "hazard", matrix=M.matrix, weighted=False, part=f"seat-heat-{side}")

    # Cubby, Remote Touch, MENU, armrest and the lid beside it.
    add("cubby", draped(round_rect(172.5, 720, 95, 27.5, 6), lambda x, y: console(x, y) - 0.0015, step=5), "recess", weighted=False)
    on(A, "remote-touch-base", outline("M262 716 Q296 706 330 712 L336 728 Q298 736 260 732 Z"), -0.004, 0.006, "silver", bevel=0.0015)
    rc = A.matrix @ Vector((*A.trace(300, 722, 0.02), 0.0))
    fwd = (A.matrix.to_3x3() @ Vector((0, 1, 0))).normalized()
    mouse = tube(
        [rc - fwd * 0.03 + A.z * 0.016 * math.sin(math.pi * k / 10) + fwd * 0.06 * k / 10 for k in range(11)],
        lambda s: 0.019 * math.sqrt(max(0.05, math.sin(math.pi * s))),
        n=24,
    )
    add("remote-touch", mouse, "button", smooth=True, weighted=False, part="remote-touch")
    on(A, "remote-menu", round_rect(336, 719, 24, 8.5, 2.5), 0.002, 0.008, "button", bevel=0.0008, part="remote-menu")
    arm = outline("M238 742 L332 746 Q337 750 333 758 L272 876 Q268 882 260 882 L186 880 Q178 878 181 870 L232 748 Q234 742 238 742 Z", 6)
    add("armrest", draped(arm, lambda x, y: d_arm(x, y) - 0.03, step=8), "wheelLeather", solidify=0.05, bevel=0.01, segments=4, smooth=True)
    trim = outline("M335 726 L348 728 Q360 760 340 812 L300 890 L284 888 L326 806 Q344 762 335 726 Z", 6)
    add("armrest-trim", draped(trim, lambda x, y: d_arm(x, y) - 0.012, step=5), "silver", solidify=0.012, bevel=0.002, smooth=True)
    lid = [(157.5, 765), (232.5, 762.5), (185, 852.5), (90, 857.5)]
    add("console-lid", draped(lid, lambda x, y: d_arm(x, y) - 0.004, step=8), "panel", solidify=0.01, bevel=0.002, smooth=True)

    hidden = replace_blockout(REPLACES)
    print(f"console: {len(made)} objects; hid {hidden} blockout parts")


def uv_quad_on(frame, rect, z):
    from shapes import uv_quad

    return uv_quad(frame, rect, z)


main()
