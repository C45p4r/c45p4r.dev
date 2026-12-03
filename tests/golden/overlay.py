"""Blend a 1440x900 frame with press photo T_12831 placed by the trace mapping.

The photo (local only, editorial use) is scaled to the frame width and its optical
centre put at the camera's optical centre: X = 1.0714 x, Y = 26 + 1.0714 y at the
default lens. Usage: python3 tests/golden/overlay.py frame.png out.png [opacity]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / "public/_ref/T_12831.jpg"


def overlay(frame_path, out_path, opacity=0.4, shift_y=0.0622):
    frame = Image.open(frame_path).convert("RGB")
    w, h = frame.size
    photo = Image.open(PHOTO).convert("RGB")
    ph = round(w * photo.height / photo.width)
    photo = photo.resize((w, ph), Image.LANCZOS)
    cy = h / 2 + shift_y * h
    top = round(cy - ph / 2)
    layer = frame.copy()
    layer.paste(photo, (0, top))
    Image.blend(frame, layer, opacity).save(out_path)


if __name__ == "__main__":
    overlay(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0.4)
