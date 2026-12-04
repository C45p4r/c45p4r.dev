"""
The CT 200h F Sport steering wheel and its stalks, traced on T_12831.

The wheel is built in its own plane (Frame): centred where the photo has the rim,
sized to the real 0.37 m rim, and tilted up from the eye's ray by the column rake,
so the rim reads slightly oval and its top sits further away than its bottom.

- Rim: a 36 x 30 mm rounded section, with thumb rests just above the side spokes.
- Airbag cover: a soft cushion with the chrome Lexus badge (ellipse ring and L).
- Side spokes, satin black, with their switches: on the left the audio pad (MODE
  in the middle) and two rows below; on the right the DISP pad and the phone and
  voice buttons.
- Satin-silver lower spoke with the F SPORT plate, and the small silver trims at
  the hub's upper corners.
- Stalks behind the rim, on the column: wipers left, indicators right, cruise
  control lower right. Each is its own part, so the drive can move it.

Every wheel object joins the export group "wheel", so the drive can turn the wheel,
except the left audio pad and its MODE button, which are parts the drive presses.
"""

import math

import bpy
from mathutils import Vector

from lib import at, clear_collection, collection, finish, mesh_object
from shapes import Frame, circle, ellipse, outline, pillow, ring_slab, round_rect, slab, sweep_ring, tilted, tube

FOCAL = 815
# Rim centre and outer radius in the photo; the real rim is 0.37 m across.
RIM = dict(px=700, py=508, outer_px=232, outer=0.185, radial=0.036, depth=0.030)
# The wheel's plane faces this much further up than the eye's ray to its centre.
TILT = 12

# Blockout parts this replaces.
REPLACES = (
    "wheel-rim",
    "wheel-hub",
    "spoke-left",
    "spoke-right",
    "spoke-lower",
    "fsport-plate",
    "badge-ring",
    "badge-l",
    "wheel-button",
    "stalk-wipers",
    "stalk-indicators",
    "stalk-cruise",
)


def frame():
    depth = RIM["outer"] * FOCAL / RIM["outer_px"]
    centre = at(RIM["px"], RIM["py"], depth)
    return Frame(centre, tilted(-centre, TILT))


def ang(t, t0):
    return (t - t0 + math.pi) % (2 * math.pi) - math.pi


def build_rim():
    a, b = RIM["radial"] / 2, RIM["depth"] / 2
    centreline = RIM["outer"] - a
    p = 2.4  # a little squarer than an ellipse

    def section(t, u):
        c, s = math.cos(u), math.sin(u)
        dr = a * math.copysign(abs(c) ** (2 / p), c)
        dz = b * math.copysign(abs(s) ** (2 / p), s)
        # Thumb rests: the inner side swells just above the side spokes.
        bump = sum(math.exp(-((ang(t, t0) / 0.17) ** 2)) for t0 in (0.3, math.pi - 0.3))
        if c < 0:
            dr += 0.005 * bump * c
            dz *= 1 + 0.15 * bump
        return dr, dz

    return sweep_ring(lambda t: centreline, section, n_around=160, n_section=24)


def main():
    clear_collection("wheel")
    coll = collection("wheel", collection("cabin"))
    F = frame()
    made = []

    def add(name, bm, mat, bevel=0.0, segments=2, smooth=False, weighted=True, part=None):
        o = mesh_object(name, bm, mat, coll, smooth=smooth)
        o.matrix_world = F.matrix
        if part:
            o["part"] = part
        else:
            o["group"] = "wheel"
        if bevel or weighted:
            finish(o, bevel=bevel, segments=segments, weighted=weighted)
        made.append(o)
        return o

    # Rim.
    add("wheel-rim", build_rim(), "wheelLeather", smooth=True, weighted=False)

    # Airbag cover: a cushion standing out of the rim plane toward the driver.
    hub = outline(
        "M592 460 Q706 436 806 457 Q811 462 810 472 L810 556 C810 604 768 634 703 634 C638 634 593 604 593 556 L592 472 Q591 463 592 460 Z",
        10,
    )
    add("wheel-hub", pillow(F.traced(hub, 0.05), 0.0, 0.048, inset=0.014, dome=0.009), "shell", bevel=0.006, segments=3)

    # The badge: a chrome ellipse ring and the L, on the cushion's crown.
    cx, cy = 701.7, 503.3
    outer = F.traced(ellipse(cx, cy, 50, 34.5, 72), 0.06)
    inner = F.traced(ellipse(cx, cy, 44.5, 29.5, 72), 0.06)
    add("badge-ring", ring_slab(outer, inner, 0.054, 0.0615), "chrome", bevel=0.0012)
    el = [(706.7, 473.3), (718.3, 473.3), (695, 513.3), (740, 513), (746, 508.5), (744.5, 517.5), (741, 520.5), (682, 520.5), (679, 517.5)]
    add("badge-l", slab(F.traced(el, 0.06), 0.054, 0.0615)[0], "chrome", bevel=0.001)

    # Satin-silver lower spoke: its arms run from under the side spokes down to the
    # block that meets the rim; the top of it hides behind the cushion.
    lower = outline("M578 560 L600 560 L600 480 L806 480 L806 560 L822 560 L767 634 Q756 648 754 662 L753 692 L651 692 L650 662 Q648 648 638 634 Z", 6)
    add("spoke-lower", slab(F.traced(lower, 0.02), -0.006, 0.022)[0], "silver", bevel=0.003, segments=3)
    plate = round_rect(678, 671, 46, 11, 3)
    add("fsport-plate", slab(F.traced(plate, 0.023), 0.019, 0.0235)[0], "recess", bevel=0.0008)

    # Side spokes, from under the cushion out into the rim.
    left = outline("M596 456 Q560 461 530 465 Q514 467 505 470 L503 562 Q520 565 545 568 L596 574 Z", 6)
    right = outline("M804 456 Q840 461 870 465 Q886 467 895 470 L897 562 Q880 565 855 568 L804 574 Z", 6)
    add("spoke-left", slab(F.traced(left, 0.016), -0.008, 0.016)[0], "panel", bevel=0.003, segments=3)
    add("spoke-right", slab(F.traced(right, 0.016), -0.008, 0.016)[0], "panel", bevel=0.003, segments=3)
    # Silver trims at the cushion's upper corners.
    for name, d in (("trim-left", "M578 451 L606 451 L606 461 L582 465 Z"), ("trim-right", "M794 451 L820 451 L818 465 L794 461 Z")):
        add(f"spoke-{name}", slab(F.traced(outline(d), 0.024), 0.010, 0.024)[0], "silver", bevel=0.0015)

    # Switches: a four-way pad in a bezel on each side spoke, rows of buttons below.
    for side, (px, py) in (("left", (559.6, 496.7)), ("right", (841.5, 498.0))):
        ring = ring_slab(F.traced(circle(px, py, 21, 48), 0.019), F.traced(circle(px, py, 16.5, 48), 0.019), 0.014, 0.0195)
        add(f"pad-bezel-{side}", ring, "panel", bevel=0.0008)
        # The left pad works the phone's player: its own parts, so the drive can press them.
        pad, mode = ("wheel-audio-pad", "wheel-mode") if side == "left" else (None, None)
        add(f"pad-{side}", slab(F.traced(circle(px, py, 16.2, 40), 0.02), 0.014, 0.0205)[0], "button", bevel=0.001, part=pad)
        add(f"pad-centre-{side}", slab(F.traced(circle(px, py, 8, 28), 0.022), 0.0205, 0.0225)[0], "button", bevel=0.0007, part=mode)
    buttons = (
        (531, 526, 29, 14),
        (563.5, 526, 22, 14),
        (531, 544, 54, 14),
        (816, 527, 22, 13.5),
        (840, 527, 26, 13.5),
        (815, 543.5, 24, 14.5),
        (841, 543.5, 25, 14.5),
    )
    for i, (x, y, w, h) in enumerate(buttons):
        add(f"wheel-button-{i + 1}", slab(F.traced(round_rect(x, y, w, h, 4), 0.019), 0.014, 0.019)[0], "button", bevel=0.0012)

    # Stalks on the column behind the rim.
    def stalk(name, base, tip_px, tip_z, r0, r1, knob=0.0):
        tx, ty = F.trace(*tip_px, tip_z)
        b, e = Vector(base), Vector((tx, ty, tip_z))
        pts = [b.lerp(e, k / 12) + Vector((0, 0.004 * math.sin(math.pi * k / 12), 0)) for k in range(13)]
        r = lambda s: r0 + (r1 - r0) * s + (knob if s > 0.8 else 0.0)  # noqa: E731
        add(name, tube(pts, r, n=18), "button", bevel=0.0, smooth=True, weighted=False, part=name)

    stalk("stalk-wipers", (-0.035, 0.03, -0.085), (513, 456), -0.075, 0.0065, 0.0085, knob=0.002)
    stalk("stalk-indicators", (0.035, 0.03, -0.085), (886, 456), -0.075, 0.0065, 0.0085, knob=0.002)
    stalk("stalk-cruise", (0.03, -0.05, -0.075), (826, 604), -0.035, 0.0045, 0.0065, knob=0.003)

    # Hide the blockout parts this replaces.
    blockout = bpy.data.collections.get("blockout")
    hidden = 0
    if blockout:
        # A list first: hiding objects while iterating all_objects cuts the loop short.
        for o in list(blockout.all_objects):
            if o.name.split(".")[0] in REPLACES:
                o["replaced"] = True
                o.hide_set(True)
                o.hide_render = True
                hidden += 1
    tris = sum(len(o.data.polygons) for o in made)
    print(f"wheel: {len(made)} objects, {tris} faces before modifiers; hid {hidden} blockout parts")


main()
