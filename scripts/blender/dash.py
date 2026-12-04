"""
The upper dash and the centre stack, traced on T_12831.

Surfaces. The dash top is the blockout's sloping plane; the front face is the
passenger-side plane, turning toward the driver across the centre stack (the stack
plane meets it without a step where the vent strip begins and reaches the POWER
button at 0.86 m). The visible dash is the farther of the two along each eye ray,
blended over a few centimetres, which rounds the brow over the vents.

- Upper dash, with the screen's tray cut into its top.
- The 10.3-inch screen standing in the tray (its face is a live display).
- Cluster hood: a lip swept along the traced arch, running forward into the dash.
- Vent strip: two vents with louvres, satin tab knobs and thumbwheels, the hazard
  button between them.
- POWER button: chrome ring, blue ring light, black button.
- Climate panel: display, red and blue temperature rockers at both ends, the button
  row, and the Naguri trim running under it from the passenger side.
- Lower passenger-side face.
"""

import bmesh
from mathutils import Vector

from lib import at, clear_collection, collection, eye, make, replace_blockout
from shapes import (
    Frame,
    circle,
    draped,
    outline,
    plane_depth,
    plane_through,
    ring_slab,
    round_rect,
    slab,
    slab_holes,
    smax,
    smin,
    sweep_profile,
    path,
    uv_quad,
)

# Planes in Blender coordinates (from src/drive/cabin/faces.ts, eye space).
TOP = (eye(0, -0.0145, -1.21), eye(0, 0.974, 0.226).normalized())
PASSENGER = (eye(-0.764, -0.079, -0.93), eye(0, 0.35, 0.94).normalized())
HOOD = (at(704, 312, 0.8), eye(0, 0.35, 0.94).normalized())
SCREEN = (at(386, 297, 1.0), eye(-0.3, 0.12, 0.95).normalized())

d_top = plane_depth(TOP)
d_pass = plane_depth(PASSENGER)
STACK = plane_through(at(150, 387, d_pass(150, 387)), at(150, 440, d_pass(150, 440)), at(489, 384, 0.86))
d_stack = plane_depth(STACK)


def front(px, py):
    return smin(d_pass(px, py), d_stack(px, py), 0.012)


def upper(px, py):
    return smax(d_top(px, py), front(px, py), 0.06)


REPLACES = (
    "dash-top",
    "dash-passenger-face",
    "dash-silver-trim",
    "stack-body",
    "screen-hood",
    "screen-bezel",
    "screen-face",
    "cluster-hood",
    "vent-bezel",
    "vent-throat",
    "vent-slat",
    "vent-knob",
    "vent-thumbwheel",
    "hazard-button",
    "hazard-symbol",
    "power-panel",
    "power-ring",
    "power-light",
    "power-button",
    "climate-panel",
    "climate-display",
    "climate-button",
    "temp-up",
    "temp-down",
    "climate-trim",
)

# The two centre vents' openings, left and right of the hazard button (photo x).
VENT_X = {"left": (175, 282), "right": (318.6, 432.5)}

TRAY = outline("M165 340 Q160 318 172 304 Q184 292 205 291 L500 289 Q514 290 517 305 Q520 330 508 340 Z", 8)


def tray_basin(depth=0.035, inset=0.006):
    """The screen's tray: walls down from the hole's lip to a floor, facing inward."""
    _, n_top = TOP
    lip = [at(px, py, d_top(px, py)) for px, py in TRAY]
    centre = sum(lip, Vector()) / len(lip)
    floor = [p - n_top * depth + (centre - p).normalized() * inset for p in lip]
    bm = bmesh.new()
    L = [bm.verts.new(p) for p in lip]
    Fv = [bm.verts.new(p) for p in floor]
    m = len(L)
    for i in range(m):
        j = (i + 1) % m
        f = bm.faces.new((L[i], L[j], Fv[j], Fv[i]))
        mid = (lip[i] + lip[j] + floor[i] + floor[j]) / 4
        if f.normal.dot((centre - n_top * depth * 0.5) - mid) < 0:
            f.normal_flip()
    f = bm.faces.new(Fv)
    if f.normal.dot(n_top) < 0:
        f.normal_flip()
    return bm


def hood_arch():
    d_hood = plane_depth(HOOD)
    arc = path("M518 366 Q556 298 704 294 Q866 298 908 366", 40)[0]
    curve = [at(px, py, d_hood(px, py)) for px, py in arc]
    profile = [
        (0.0, 0.0),
        (0.004, 0.02),
        (-0.004, 0.07),
        (-0.05, 0.15),
        (-0.075, 0.16),
        (-0.06, 0.10),
        (-0.03, 0.04),
        (-0.022, 0.012),
        (-0.019, 0.003),
    ]
    return sweep_profile(curve, profile)


def main():
    clear_collection("dash")
    coll = collection("dash", collection("cabin"))
    made = []

    def add(*a, **k):
        o = make(*a, coll=coll, **k)
        made.append(o)
        return o

    # Upper dash: top and front face in one surface, the brow rounded between them.
    outer = [(-80, 282), (545, 288), (545, 525), (136, 525), (136, 446), (-80, 446)]
    top_or_face = lambda px, py: 0 if d_top(px, py) >= front(px, py) else 1  # noqa: E731
    vent_holes = [round_rect(x0 - 3, 363.7, x1 - x0 + 6, 47, 7) for x0, x1 in VENT_X.values()]
    bm = draped(outer, upper, step=6, holes=[TRAY, *vent_holes], material_of=top_or_face)
    add("dash-upper", bm, ["shellLight", "shell"], solidify=0.025, bevel=0.002, smooth=True)
    add("screen-tray", tray_basin(), "recess", weighted=False)

    # Screen in the tray, tilted back toward the driver.
    S = Frame(*SCREEN)
    housing = round_rect(272, 258, 227, 96, 5)
    add("screen-housing", slab(S.traced(housing), -0.02, 0.0)[0], "panel", matrix=S.matrix, bevel=0.0025, segments=3)
    add("screen-face", uv_quad(S, (278, 263.5, 493, 331), 0.0006), "screen", matrix=S.matrix, weighted=False, part="screen-face")

    # Cluster hood.
    add("cluster-hood", hood_arch(), "shellLight", bevel=0.003, segments=3, angle=30)

    # Everything on the centre stack plane.
    C = Frame(at(300, 387, d_stack(300, 387)), STACK[1])

    def on_stack(name, poly, z0, z1, mat, bevel=0.0, part=None, **k):
        return add(name, slab(C.traced(poly, z1), z0, z1)[0], mat, matrix=C.matrix, bevel=bevel, part=part, **k)

    def ring_on_stack(name, outer_poly, inner_poly, z0, z1, mat, bevel=0.0, part=None):
        bm = ring_slab(C.traced(outer_poly, z1), C.traced(inner_poly, z1), z0, z1)
        return add(name, bm, mat, matrix=C.matrix, bevel=bevel, part=part)

    # Vent strip: a glossy panel with the two vents and the hazard button.
    VENTS = tuple(VENT_X.items())
    openings = vent_holes
    panel = slab_holes(C.traced(round_rect(159, 360, 301, 59, 10), 0.003), [C.traced(o, 0.003) for o in openings], -0.004, 0.003)
    add("vent-panel", panel, "panel", matrix=C.matrix, bevel=0.0015)
    for side, (x0, x1) in VENTS:
        y0, y1 = 366.7, 407.7
        opening = round_rect(x0, y0, x1 - x0, y1 - y0, 5)
        rim = round_rect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6, 7)
        ring_on_stack(f"vent-bezel-{side}", rim, opening, -0.022, 0.007, "panel", bevel=0.0012)
        on_stack(f"vent-throat-{side}", round_rect(x0, y0, x1 - x0, y1 - y0, 5), -0.03, -0.022, "recess")
        for y in (372, 380.3, 388.5, 396.7, 404):
            on_stack(f"vent-louvre-{side}", round_rect(x0 + 2, y - 1.4, x1 - x0 - 4, 2.8, 1.2), -0.014, -0.005, "button", bevel=0.0005)
        kx0 = 217.4 if side == "left" else 364
        on_stack(f"vent-knob-{side}", round_rect(kx0, 380.3, 38.5, 13.7, 4), -0.008, 0.007, "silver", bevel=0.0018, part=f"vent-knob-{side}")
    for side, x0 in (("left", 156.8), ("right", 438)):
        on_stack(f"vent-thumbwheel-{side}", round_rect(x0, 375.8, 11.4, 22.8, 4), -0.004, 0.006, "button", bevel=0.0015, part=f"vent-thumbwheel-{side}")
    on_stack("hazard-button", round_rect(286.7, 369, 25, 36.4, 4), 0.0, 0.012, "button", bevel=0.0015, part="hazard-button")
    on_stack("hazard-symbol", outline("M299.2 379.5 L306.5 393.5 L291.9 393.5 Z"), 0.012, 0.0128, "hazard", part="hazard-button", weighted=False)

    # POWER: chrome ring, blue ring light, black button, in a bezel at the strip's end.
    px, py = 490.6, 386
    on_stack("power-bezel", circle(px, py, 24, 56), -0.003, 0.004, "panel", bevel=0.0015)
    ring_on_stack("power-ring", circle(px, py, 19.4, 56), circle(px, py, 15.6, 56), 0.003, 0.012, "chrome", bevel=0.001, part="power-button")
    ring_on_stack("power-light", circle(px, py, 15.6, 56), circle(px, py, 13.2, 56), 0.003, 0.0105, "powerRing", part="power-button")
    on_stack("power-button", circle(px, py, 13.2, 48), 0.0, 0.009, "recess", bevel=0.0012, part="power-button")

    # Climate panel.
    on_stack("climate-panel", round_rect(161.4, 441.8, 303, 57.9, 12), -0.002, 0.012, "panel", bevel=0.002, segments=3)
    add("climate-display", uv_quad(C, (211.5, 448.7, 402.8, 476), 0.0125), "readout", matrix=C.matrix, weighted=False, part="climate-display")
    buttons = {
        "temp-up-left": (163.7, 451, 185.5, 469.2),
        "temp-down-left": (163.7, 471.5, 181, 489.7),
        "climate-airflow": (188.7, 451, 210, 467.8),
        "climate-dual": (182.5, 473.7, 205.6, 489.7),
        "climate-ac": (207, 480, 229.7, 498),
        "climate-recirc": (232, 480, 269.4, 498),
        "climate-mode": (270.7, 480, 296.7, 498),
        "climate-fan-down": (299.4, 480, 323.1, 498),
        "climate-fan-up": (325.4, 480, 349.5, 498),
        "climate-off": (350.5, 480, 374.1, 498),
        "climate-auto": (375.5, 480, 401.5, 498),
        "climate-front": (407.9, 453.2, 433.4, 470.5),
        "climate-rear": (407.9, 473.7, 433.4, 490.6),
        "temp-up-right": (437, 451, 463.4, 469.2),
        "temp-down-right": (437, 471.5, 463.4, 489.7),
    }
    for name, (x0, y0, x1, y1) in buttons.items():
        on_stack(name, round_rect(x0 + 0.6, y0 + 0.6, x1 - x0 - 1.2, y1 - y0 - 1.2, 2.5), 0.012, 0.0158, "button", bevel=0.0007, part=name)
        if name.startswith("temp-"):
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            tri = f"M{cx - 5} {cy + 2.5} L{cx} {cy - 3} L{cx + 5} {cy + 2.5} Z" if "up" in name else f"M{cx - 5} {cy - 2.5} L{cx} {cy + 3} L{cx + 5} {cy - 2.5} Z"
            on_stack(f"{name}-arrow", outline(tri), 0.0158, 0.0163, "hazard" if "up" in name else "powerRing", part=name, weighted=False)
    # Indicator LEDs at the buttons' right ends (the cockpit lights them).
    leds = {
        "climate-airflow": (203.8, 460.4),
        "climate-dual": (200.5, 481.7),
        "climate-ac": (224.5, 489),
        "climate-recirc": (264.5, 489),
        "climate-auto": (396.5, 489),
        "climate-front": (428.5, 461.8),
        "climate-rear": (428.5, 482.1),
    }
    for name, (lx, ly) in leds.items():
        on_stack(f"{name}-led", round_rect(lx - 1.6, ly - 1.2, 3.2, 2.4, 0.8), 0.0158, 0.0162, "led", part=name, weighted=False)
    on_stack("climate-trim", outline("M160 500 L472 496 L470 510 L162 514 Z"), 0.0, 0.008, "naguri", bevel=0.0015)

    # Naguri trim along the passenger side, standing a little proud of the face.
    trim = outline("M-80 446 Q80 451 165 456 L165 490 Q80 486 -80 480 Z", 10)
    add("dash-trim", draped(trim, lambda x, y: front(x, y) - 0.006, step=8), "naguri", solidify=0.008, bevel=0.0015, smooth=True)

    # Lower passenger-side face, down to the floor (the console stands in front of it).
    lower = [(-80, 446), (136, 446), (136, 525), (262, 525), (262, 900), (-80, 900)]
    add("dash-lower", draped(lower, lambda x, y: d_pass(x, y) + 0.002, step=14), "shell", solidify=0.02, bevel=0.002, smooth=True)

    hidden = replace_blockout(REPLACES)
    print(f"dash: {len(made)} objects; hid {hidden} blockout parts")


main()
