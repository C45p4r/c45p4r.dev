"""Build public/lite-poster.svg: the Lite-mode still of the cabin at night.

It reuses the approved cockpit trace (docs/refs/cockpit-2d-trace.py), drawn in the
1440x900 board space, and replaces the mockup's live components (cluster, visor,
phone UI) with static shapes. The windscreen shows an empty night sky with a dim
skyline. Nothing human is drawn.

Run:  python3 scripts/lite-poster.py
"""

import importlib.util
import json
import pathlib
import random
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("trace", ROOT / "docs/refs/cockpit-2d-trace.py")
trace = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trace)
bx, by = trace.bx, trace.by


def inner(svg: str) -> str:
    """Strip the outer <svg> wrapper from one of the trace's layers."""
    body = svg[svg.index(">") + 1 : svg.rindex("</svg>")]
    return body.strip()


def night() -> str:
    """Night sky, harbour-side haze and a low skyline behind the glass (seeded)."""
    rnd = random.Random(1997)
    parts = [
        '<defs><linearGradient id="lpSky" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#070A1C"/><stop offset="0.72" stop-color="#0d1430"/>'
        '<stop offset="1" stop-color="#1b1830"/></linearGradient></defs>',
        '<rect width="1440" height="900" fill="url(#lpSky)"/>',
    ]
    # Skyline: blocks standing on the horizon (screen Y ~ 320), lit windows in amber/cyan.
    x = -10
    while x < 1440:
        w = rnd.randint(26, 70)
        h = rnd.randint(30, 150) if x < 900 else rnd.randint(20, 80)
        top = 322 - h
        parts.append(f'<rect x="{x}" y="{top}" width="{w}" height="{h}" fill="#0a0d1e"/>')
        for _ in range(rnd.randint(2, 9)):
            wx = x + rnd.randint(3, max(4, w - 6))
            wy = top + rnd.randint(4, max(5, h - 6))
            col = rnd.choice(["#FFC21A", "#FFC21A", "#22B8FF", "#FF2E88", "#fff4d0"])
            parts.append(f'<rect x="{wx}" y="{wy}" width="3" height="2" fill="{col}" opacity="0.55"/>')
        x += w + rnd.randint(0, 8)
    # Sodium lamp glow along the road edge.
    for lx in (140, 330, 520, 1180, 1300):
        parts.append(f'<circle cx="{lx}" cy="{rnd.randint(250, 290)}" r="3" fill="#FFC21A" opacity="0.8"/>')
    return "\n".join(parts)


def statics() -> str:
    """Static stand-ins for the mockup's live pieces, in board pixels."""
    s = []
    # Rear-view mirror (the mockup draws it as an HTML box).
    s.append(f'<rect x="{bx(66)}" y="14" width="{bx(366)}" height="{by(80) - 14}" rx="18" fill="#141419" stroke="#26262e" stroke-width="3"/>')
    s.append(f'<rect x="{bx(66) + 7}" y="21" width="{bx(366) - 14}" height="{by(80) - 28}" rx="14" fill="#090b16"/>')
    # Centre screen: dark nav map with the route line.
    x0, y0, x1, y1 = bx(274), by(258), bx(498), by(336)
    s.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="4" fill="#0d1220" stroke="#1c1c22" stroke-width="3"/>')
    s.append(
        f'<path d="M{x0 + 4} {y1 - 16} C{x0 + 70} {y1 - 24} {x0 + 110} {y0 + 44} {x0 + 150} {y0 + 38} '
        f'S{x1 - 30} {y0 + 18} {x1 - 4} {y0 + 12}" stroke="#22b8ff" stroke-width="2.5" fill="none"/>'
    )
    # Instrument cluster: two small screens and the central speedometer.
    cx, cy = bx(700), by(405)
    s.append(f'<rect x="{cx - 160}" y="{cy - 50}" width="320" height="100" rx="14" fill="#05070c"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="52" fill="#060a14" stroke="#22b8ff" stroke-width="2.5"/>')
    s.append(f'<path d="M{cx} {cy} L{cx - 26} {cy - 30}" stroke="#ff3b3b" stroke-width="2.5"/>')
    s.append(f'<rect x="{cx - 150}" y="{cy - 20}" width="80" height="6" rx="3" fill="#22b8ff" opacity="0.7"/>')
    s.append(f'<text x="{cx + 110}" y="{cy - 14}" text-anchor="middle" font-family="Inter" font-size="11" fill="#9fd6ff">P R N D B</text>')
    # Drive-mode dial and shift lever.
    s.append(f'<circle cx="{bx(276) + 27}" cy="{by(648) + 25}" r="25" fill="#c9cdd3" stroke="#3aa0ff" stroke-width="3"/>')
    s.append(f'<rect x="{bx(382)}" y="{by(548)}" width="30" height="70" rx="14" fill="#c9cdd3" transform="rotate(9 {bx(382) + 15} {by(548) + 35})"/>')
    # Phone on the right vent, screen off.
    s.append(f'<rect x="{bx(930)}" y="{by(336)}" width="88" height="160" rx="15" fill="#050507" stroke="#2b2b33" stroke-width="3"/>')
    s.append(f'<rect x="{bx(930) + 8}" y="{by(336) + 8}" width="72" height="58" rx="8" fill="#1d1430"/>')
    s.append(visor())
    return "\n".join(s)


# Lit colours of the 3D visor parts at night, sampled from golden frame 3.
VISOR_FILLS = {
    "visor": "url(#lpVisor)",
    "visor-pouch": "#24272f",
    "visor-strap": "#33363f",
    "octopus-card": "#4a4d5c",
    "parking-ticket": "#9c9fa5",
}
PAPER_FILL = "#999ca5"


def visor() -> str:
    """The driver's sun visor, half down, with the papers in its pouch: drawn from the
    3D cabin's projection (src/data/visor-poster.json, made by scripts/visor-projection.mjs)
    so the poster matches the drive and the HTML paper links sit on the papers."""
    data = json.loads((ROOT / "src/data/visor-poster.json").read_text())
    parts = [
        '<defs><linearGradient id="lpVisor" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#4d505d"/><stop offset="0.45" stop-color="#1a1a23"/>'
        '<stop offset="1" stop-color="#17171f"/></linearGradient></defs>'
    ]
    for name, pts in data["parts"].items():
        fill = PAPER_FILL if name.startswith("paper-") else VISOR_FILLS.get(name, "#1a1a23")
        d = "M" + " L".join(f"{x:g} {y:g}" for x, y in pts) + " Z"
        parts.append(f'<path d="{d}" fill="{fill}"/>')
    return "\n".join(parts)


def build() -> str:
    back = inner(trace.back_svg())
    wheel = inner(trace.wheel_svg())
    body = "\n".join([night(), back, statics(), wheel])
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" width="1440" height="900">\n'
        "<title>Night drive, driver's seat of a Lexus CT200h</title>\n" + body + "\n</svg>\n"
    )
    # The trace names web fonts the poster can't load; give every label a sans fallback.
    svg = re.sub(r'font-family="([^"]+)"', r'font-family="\1, system-ui, sans-serif"', svg)
    # Light minification: collapse whitespace between tags and drop comments.
    svg = re.sub(r"<!--.*?-->", "", svg, flags=re.S)
    svg = re.sub(r">\s+<", "><", svg)
    return svg


if __name__ == "__main__":
    out = ROOT / "public/lite-poster.svg"
    out.write_text(build())
    print(f"wrote {out.relative_to(ROOT)} ({out.stat().st_size / 1024:.1f} KB)")
