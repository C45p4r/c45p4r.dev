/**
 * Gantry panels as canvas textures, following the TD rules in the skill:
 * expressway green with a white border, English above Traditional Chinese, the exit
 * number white on a black plate, the route number black on a yellow shield, and a
 * down arrow over the lane.
 *
 * Fonts: the Transport typeface isn't licensed yet, so these use the platform's
 * Helvetica/Arial and PingFang HK/Microsoft JhengHei as stand-ins (nothing is shipped).
 * Swap in an open font with a CREDITS.md entry once it's chosen.
 */
import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';

export const PANEL = { width: 3.3, height: 2.4 } as const;
const PX = 160;
const W = Math.round(PANEL.width * PX);
const H = Math.round(PANEL.height * PX);

export const EXPRESSWAY_GREEN = '#00703C';
const LATIN = '"Transport", "Helvetica Neue", Helvetica, Arial, sans-serif';
const CJK = '"PingFang HK", "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif';

export type PanelSpec = {
  english: string;
  chinese: string;
  /** Exit number on a black plate, or the route number on a yellow shield. */
  exit?: string;
  route?: string;
};

/** Left to right over lanes 1–5 (traffic keeps left; lane 5 is the through lane). */
export const GANTRY_PANELS: PanelSpec[] = [
  { exit: '1', english: 'Work', chinese: '作品' },
  { exit: '2', english: 'Notes', chinese: '筆記' },
  { exit: '3', english: 'CV', chinese: '履歷' },
  { exit: '4', english: 'About', chinese: '關於' },
  { route: '4', english: 'Central', chinese: '中環' },
];

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function fitText(c: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, maxWidth: number) {
  let s = size;
  c.font = font(s);
  while (c.measureText(text).width > maxWidth && s > 20) {
    s -= 2;
    c.font = font(s);
  }
  return s;
}

function downArrow(c: CanvasRenderingContext2D, cx: number, top: number, bottom: number) {
  const shaft = 26;
  const headW = 96;
  const headL = 84;
  c.beginPath();
  c.moveTo(cx - shaft / 2, top);
  c.lineTo(cx + shaft / 2, top);
  c.lineTo(cx + shaft / 2, bottom - headL);
  c.lineTo(cx + headW / 2, bottom - headL);
  c.lineTo(cx, bottom);
  c.lineTo(cx - headW / 2, bottom - headL);
  c.lineTo(cx - shaft / 2, bottom - headL);
  c.closePath();
  c.fill();
}

export function drawPanel(spec: PanelSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;

  c.fillStyle = EXPRESSWAY_GREEN;
  roundRect(c, 0, 0, W, H, 20);
  c.fill();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 9;
  roundRect(c, 12, 12, W - 24, H - 24, 14);
  c.stroke();

  const left = 34;
  if (spec.exit) {
    c.fillStyle = '#000000';
    c.fillRect(left, 30, 70, 70);
    c.fillStyle = '#ffffff';
    c.font = `700 56px ${LATIN}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(spec.exit, left + 35, 67);
  }
  if (spec.route) {
    c.fillStyle = '#ffd200';
    roundRect(c, left, 30, 76, 70, 10);
    c.fill();
    c.strokeStyle = '#000000';
    c.lineWidth = 4;
    roundRect(c, left + 5, 35, 66, 60, 7);
    c.stroke();
    c.fillStyle = '#000000';
    c.font = `700 54px ${LATIN}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(spec.route, left + 38, 67);
  }

  c.fillStyle = '#ffffff';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const textWidth = W - left - 150;
  fitText(c, spec.english, (s) => `700 ${s}px ${LATIN}`, 100, textWidth);
  c.fillText(spec.english, left, 210);
  fitText(c, spec.chinese, (s) => `600 ${s}px ${CJK}`, 92, textWidth);
  c.fillText(spec.chinese, left, 328);

  downArrow(c, W - 82, 44, H - 40);
  return canvas;
}

export function panelTexture(spec: PanelSpec): CanvasTexture {
  const t = new CanvasTexture(drawPanel(spec));
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
