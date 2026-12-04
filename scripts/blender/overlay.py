"""Blends a Blender render over T_12831 (local only; the photo is editorial-only).

usage: python3 scripts/blender/overlay.py test-results/blender/x.png [alpha]
Writes x-overlay.png next to it. Photo camera renders only (1344x896)."""

import sys

from PIL import Image

src = sys.argv[1]
alpha = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5
render = Image.open(src).convert("RGB")
photo = Image.open("public/_ref/T_12831.jpg").convert("RGB").resize(render.size, Image.LANCZOS)
Image.blend(photo, render, alpha).save(src.replace(".png", "-overlay.png"))
print("ok", render.size)
