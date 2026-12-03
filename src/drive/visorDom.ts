/**
 * Puts the visor's HTML links exactly over the paper corners sticking out of the sun
 * visor pouch: each link is a fixed-size box mapped onto its paper's on-screen
 * quadrilateral with a CSS matrix3d, so its hit area and focus ring follow the paper's
 * tilt and perspective. Its label sits just under the paper.
 *
 * Two sources call this: the Lite poster (fixed positions, mapped to the window) and,
 * while the 3D drive runs, the live camera every frame. No three.js here: this module
 * is part of the first-paint script.
 */

/** Screen corners in CSS pixels: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [number, number][];

/** The link box's size in CSS pixels before it's mapped onto the paper. */
export const LINK_BOX = 100;

/** CSS matrix3d taking a LINK_BOX square (origin top-left) onto `q`. */
export function boxToQuad(q: Quad): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  let g = 0;
  let h = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  // Unit square → quad, as a projective map.
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const s = 1 / LINK_BOX;
  const m = [a * s, d * s, 0, g * s, b * s, e * s, 0, h * s, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(6)).join(',')})`;
}

const last = new Map<string, string>();

/** Place the links (and labels) for the papers given. Skips unchanged ones. */
export function placeVisor(quads: Record<string, Quad>) {
  const nav = document.querySelector<HTMLElement>('[data-visor]');
  if (!nav) return;
  for (const [id, q] of Object.entries(quads)) {
    const link = nav.querySelector<HTMLElement>(`[data-visor-link="${id}"]`);
    const label = nav.querySelector<HTMLElement>(`[data-visor-label="${id}"]`);
    if (!link || !label) continue;
    const transform = boxToQuad(q);
    const bottom = Math.max(q[2][1], q[3][1]);
    const labelAt = `translate(${((q[2][0] + q[3][0]) / 2).toFixed(1)}px, ${(bottom + 8).toFixed(1)}px)`;
    const key = transform + labelAt;
    if (last.get(id) === key) continue;
    last.set(id, key);
    link.style.transform = transform;
    label.style.transform = labelAt;
  }
  nav.dataset.placed = '';
}

/**
 * The poster's quads (drawn in a 1440×900 frame) mapped to the window the way the
 * poster image is: `object-fit: cover`, `object-position: 50% 45%`.
 */
export function posterToWindow(quads: Record<string, Quad>, width: number, height: number): Record<string, Quad> {
  const scale = Math.max(width / 1440, height / 900);
  const ox = (width - 1440 * scale) * 0.5;
  const oy = (height - 900 * scale) * 0.45;
  const out: Record<string, Quad> = {};
  for (const [id, q] of Object.entries(quads)) out[id] = q.map(([x, y]) => [ox + x * scale, oy + y * scale]);
  return out;
}
