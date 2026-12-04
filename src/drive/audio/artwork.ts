/**
 * Cover art for the phone, drawn here rather than taken from the albums: long-exposure
 * light trails on a night ground, each track its own pair of hues and its own sweep,
 * seeded by its title so it never changes. Abstract only; nothing figurative.
 */
import { hash, Rng } from '../rng';
import type { Track } from './playlist';

const SIZE = 256;
const cache = new Map<string, HTMLCanvasElement>();
const urls = new Map<string, string>();

export type Palette = { hue: number; hue2: number };

export function palette(track: Track): Palette {
  const r = new Rng(hash(`art:${track.title}`));
  const hue = r.range(0, 360);
  return { hue, hue2: (hue + r.range(70, 170)) % 360 };
}

function paint(track: Track): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  const s = SIZE;
  const r = new Rng(hash(`art:${track.title}`));
  const { hue, hue2 } = palette(track);
  r.float();
  r.float();

  const ground = c.createLinearGradient(0, 0, s * 0.3, s);
  ground.addColorStop(0, `hsl(${hue} 48% 13%)`);
  ground.addColorStop(1, `hsl(${hue2} 55% 5%)`);
  c.fillStyle = ground;
  c.fillRect(0, 0, s, s);

  // Distant lights, out of focus.
  for (let i = r.int(7, 14); i > 0; i--) {
    const x = r.range(0, s);
    const y = r.range(0, s * 0.7);
    const rad = r.range(s * 0.02, s * 0.07);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `hsl(${r.chance(0.5) ? hue : hue2} 90% 70% / ${r.range(0.25, 0.6)})`);
    g.addColorStop(1, 'hsl(0 0% 0% / 0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // The trails: a bundle of curves that sweep across, brighter where they bunch.
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  const y0 = r.range(0.45, 0.85) * s;
  const y1 = r.range(0.2, 0.75) * s;
  const bend = r.range(-0.35, 0.35) * s;
  for (let i = r.int(6, 11); i > 0; i--) {
    const spread = r.range(-0.12, 0.12) * s;
    const h = r.chance(0.6) ? hue : hue2;
    c.strokeStyle = `hsl(${h} 95% ${r.range(55, 72)}% / ${r.range(0.35, 0.85)})`;
    c.shadowColor = `hsl(${h} 100% 60%)`;
    c.shadowBlur = s * 0.035;
    c.lineWidth = r.range(0.004, 0.022) * s;
    c.beginPath();
    c.moveTo(-0.1 * s, y0 + spread);
    c.bezierCurveTo(0.35 * s, y0 + spread + bend, 0.65 * s, y1 + spread * 1.6 - bend, 1.1 * s, y1 + spread * 2);
    c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  c.shadowBlur = 0;

  // A faint vignette.
  const v = c.createRadialGradient(s / 2, s / 2, s * 0.35, s / 2, s / 2, s * 0.75);
  v.addColorStop(0, 'hsl(0 0% 0% / 0)');
  v.addColorStop(1, 'hsl(0 0% 0% / 0.45)');
  c.fillStyle = v;
  c.fillRect(0, 0, s, s);
  return canvas;
}

export function artwork(track: Track): HTMLCanvasElement {
  let canvas = cache.get(track.title);
  if (!canvas) {
    canvas = paint(track);
    cache.set(track.title, canvas);
  }
  return canvas;
}

/** The art as a PNG data URL, for the Media Session (the OS's own now-playing panel). */
export function artworkUrl(track: Track): string {
  let url = urls.get(track.title);
  if (!url) {
    url = artwork(track).toDataURL('image/png');
    urls.set(track.title, url);
  }
  return url;
}
