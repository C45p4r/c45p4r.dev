"""
The driver's door, A-pillar and door mirror, traced on T_12831.

- A-pillar: rounded trim, wide at the roof and narrowing to the dash corner, with
  the black door seal along its door side.
- Door mirror (outside, white body paint) on its black sail in the window corner.
  It exports as the "door-mirror" group so the start-up can unfold it.
- The trim, armrest, pod and sail export as the "door-inner" group, so the car park
  intro can hide them while the outside door (exterior.py) swings open.
- Door trim: beltline, the memory-seat pod (SET, 1, 2, 3), the satin-silver handle
  scoop with its chrome lever, the red leather insert band, the armrest with the
  window and lock switches.
"""

from lib import at, clear_collection, collection, eye, make, replace_blockout
from shapes import Frame, draped, outline, plane_depth, round_rect, slab

DOOR = (eye(0.34, 0, -0.6), eye(-1, 0, 0))
# The armrest top sits 30 cm below the eye, inside the door trim (at 36 cm it would be
# outside the door); the elbow pad behind it stands a little higher.
ARMREST = (eye(0.3, -0.30, -0.6), eye(0, 1, 0))
ELBOW = (eye(0.3, -0.27, -0.45), eye(0, 1, 0))
MIRROR = (at(1255, 305, 1.05), eye(-0.304, 0.016, 0.953).normalized())
SAIL = (at(1075, 350, 0.98), eye(-0.85, 0.05, 0.5).normalized())
d_door, d_arm, d_elbow, d_mirror, d_sail = (plane_depth(p) for p in (DOOR, ARMREST, ELBOW, MIRROR, SAIL))


def pillar_depth(py):
    """The A-pillar meets the dash top at about 1.04 m and the header at 0.68 m (faces.ts)."""
    t = min(1.2, max(-0.2, (315 - py) / 315))
    return 1.04 + (0.68 - 1.04) * t


def pillar_surface(px, py):
    # Rounded across its width: the middle stands about 1.4 cm proud of the edges.
    t = min(1.0, max(0.0, (py + 40) / 374))
    left = 1000 + (918 - 1000) * t
    right = 1095 + (990 - 1095) * t
    u = 2 * (px - left) / max(1.0, right - left) - 1
    return pillar_depth(py) - 0.014 * max(0.0, 1 - u * u)


REPLACES = (
    "a-pillar",
    "door-seal",
    "mirror-housing",
    "mirror-glass",
    "mirror-sail",
    "door-trim",
    "window-sill",
    "mirror-switch-pod",
    "mirror-switch",
    "door-insert",
    "handle-housing",
    "handle-recess",
    "door-handle",
    "door-armrest",
    "window-switch",
)


def main():
    clear_collection("door")
    coll = collection("door", collection("cabin"))
    made = []

    def add(*a, **k):
        o = make(*a, coll=coll, **k)
        made.append(o)
        return o

    def trim(*a, **k):
        """The inside of the door, which hides while the car park's outside door is open."""
        return add(*a, group="door-inner", **k)

    # A-pillar and its seal.
    pillar = outline("M1000 -40 Q955 160 918 300 L990 334 Q1035 170 1095 -40 Z", 12)
    add("a-pillar", draped(pillar, pillar_surface, step=8), "headliner", solidify=0.02, bevel=0.003, smooth=True)
    # Its inner edge follows the pillar trim's, tucked 6 px under it, so no gap opens between them.
    seal = outline("M1095 -40 L1128 -40 Q1064 190 1042 362 L984 334 Q1029 170 1089 -40 Z", 12)
    add("door-seal", draped(seal, lambda x, y: pillar_depth(y) + 0.012, step=7), "recess", solidify=0.015, bevel=0.003, smooth=True)

    # Door mirror outside: the white housing around the glass, on its black sail.
    housing = outline("M1095 382 Q1098 300 1150 248 Q1172 228 1212 226 L1440 226 L1440 392 Q1250 394 1176 380 Q1120 374 1095 382 Z", 10)
    glass = outline("M1166 250 Q1182 239 1216 239 L1440 241 L1440 376 Q1250 380 1186 368 Q1160 332 1166 250 Z", 10)
    add("mirror-housing", draped(housing, d_mirror, step=10, holes=[glass]), "paint", solidify=0.07, bevel=0.008, segments=3, smooth=True, group="door-mirror")
    add("mirror-glass", draped(glass, lambda x, y: d_mirror(x, y) + 0.01, step=12), "glass", weighted=False, group="door-mirror")
    # Indicator repeater along the housing's lower edge, lit by the cockpit when signalling.
    repeater = outline("M1290 385 Q1370 388 1440 388 L1440 392 Q1370 393 1290 389 Z", 8)
    add("mirror-repeater", draped(repeater, lambda x, y: d_mirror(x, y) - 0.004, step=10), "led", weighted=False, group="door-mirror")
    trim("mirror-sail", draped(outline("M1040 332 L1102 300 L1112 388 L1046 372 Z"), d_sail, step=8), "recess", solidify=0.03, bevel=0.003)

    # Door trim with the beltline along its top.
    trim("door-trim", draped([(1030, 364), (1440, 432), (1440, 900), (1030, 900)], d_door, step=16), "shell", solidify=0.03, bevel=0.003, smooth=True)
    sill = outline("M1030 358 L1440 424 L1440 446 L1030 380 Z")
    trim("window-sill", draped(sill, lambda x, y: d_door(x, y) - 0.02, step=10), "recess", solidify=0.03, bevel=0.004, smooth=True)

    # Memory-seat pod.
    pod = outline("M1056 395 Q1056 391 1062 391 L1118 392 Q1124 393 1123 400 L1120 440 Q1119 445 1113 445 L1060 444 Q1054 444 1054 438 Z")
    trim("memory-pod", draped(pod, lambda x, y: d_door(x, y) - 0.03, step=6), "panel", solidify=0.03, bevel=0.004, segments=3, smooth=True)
    for i, name in enumerate(("memory-set", "memory-1", "memory-2", "memory-3")):
        x = 1063 + 9.6 * i
        add(name, draped(round_rect(x, 402.5, 8, 8, 2), lambda px, py: d_door(px, py) - 0.0335, step=3), "button", solidify=0.004, bevel=0.0008, part=name)

    # Handle scoop: satin silver around a dark recess, with the chrome lever.
    scoop = outline(
        "M1042 452 Q1046 444 1068 446 L1150 470 Q1168 478 1172 492 L1188 522 Q1192 540 1180 560 L1168 576 Q1160 580 1150 576 L1074 548 Q1060 542 1052 520 L1042 470 Q1040 458 1042 452 Z",
        8,
    )
    recess = outline("M1060 472 Q1062 464 1078 466 L1140 486 Q1152 492 1154 504 L1160 528 Q1160 540 1150 546 L1080 528 Q1068 522 1064 508 Z", 8)
    trim("handle-scoop", draped(scoop, lambda x, y: d_door(x, y) - 0.005, step=6, holes=[recess]), "silver", solidify=0.008, bevel=0.002, smooth=True)
    trim("handle-recess", draped(recess, lambda x, y: d_door(x, y) + 0.012, step=6), "recess", weighted=False)
    lever = outline("M1061 520 Q1064 500 1086 494 L1124 488 L1126 500 L1092 506 Q1074 512 1072 532 L1080 547 L1070 546 Q1060 536 1061 520 Z", 8)
    add("door-handle", draped(lever, lambda x, y: d_door(x, y) - 0.008, step=4), "chrome", solidify=0.008, bevel=0.0015, smooth=True, part="door-handle")

    # Red leather insert band, padded.
    band = outline("M1068 543 Q1200 560 1344 598 L1440 625 L1440 770 Q1300 720 1200 650 Q1120 600 1082 566 Z", 10)
    trim("door-insert", draped(band, lambda x, y: d_door(x, y) - 0.006, step=8), "leather", solidify=0.012, bevel=0.004, segments=3, smooth=True)

    # Armrest: the switch panel at the front, the grip running back from it, the
    # padded elbow rest behind.
    arm = outline(
        "M990 604 Q992 598 1002 598 L1088 598 Q1100 600 1108 616 L1140 690 L1185 765 L1222 830 L1205 896 L1150 896 L1085 800 L1032 720 Q998 670 990 604 Z", 10
    )
    trim("door-armrest", draped(arm, d_arm, step=8), "wheelLeather", solidify=0.05, bevel=0.008, segments=3, smooth=True)
    elbow = outline("M1146 846 Q1150 820 1185 812 Q1240 804 1300 808 L1440 820 L1440 900 L1140 900 Z", 10)
    trim("elbow-pad", draped(elbow, d_elbow, step=10), "wheelLeather", solidify=0.05, bevel=0.012, segments=3, smooth=True)
    A = Frame(*ARMREST, up=(0, 1, 0))

    def on_arm(name, poly, z0, z1, mat, part=None, bevel=0.0008, group=None):
        return add(name, slab(A.traced(poly, z1), z0, z1)[0], mat, matrix=A.matrix, bevel=bevel, part=part, group=group)

    panel = outline("M998 606 L1084 604 Q1092 604 1096 612 L1132 684 Q1134 694 1124 696 L1046 702 Q1036 702 1032 694 L998 616 Q996 608 998 606 Z", 6)
    on_arm("window-switch-panel", panel, -0.002, 0.004, "panel", bevel=0.0015, group="door-inner")
    for name, (x0, y0, x1, y1) in {
        "door-lock": (1004, 612, 1025, 624),
        "window-lock": (1009, 628, 1031, 641),
        "window-front-left": (1017, 644, 1040, 662),
        "window-front-right": (1040, 642, 1063, 658),
        "window-rear-left": (1036, 671.6, 1059, 690),
        "window-rear-right": (1059, 667, 1086, 685),
    }.items():
        on_arm(name, round_rect(x0, y0, x1 - x0, y1 - y0, 2.5), 0.004, 0.012, "button", part=name)

    hidden = replace_blockout(REPLACES)
    print(f"door: {len(made)} objects; hid {hidden} blockout parts")


main()
