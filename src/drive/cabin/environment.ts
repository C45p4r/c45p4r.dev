/**
 * What the cabin's glossy parts reflect: a small painted panorama of the night
 * outside, as the windows frame it (a navy sky, the city's glow low ahead, neon
 * on the city side to the left, the dark harbour and the far shore's lights to the
 * right, the dim cabin below). Drawn once on a canvas; no photo, nothing human.
 *
 * Equirectangular in eye space: u 0.25 straight ahead, 0.5 right, 0.75 behind,
 * 0 and 1 left; the top row is straight up.
 */
import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three/webgpu';
import { rng } from '../rng';

const W = 512;
const H = 256;

export function cabinEnvironment(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const horizon = H / 2;

  // Sky and cabin.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#05060e');
  sky.addColorStop(0.75, '#0d0f22');
  sky.addColorStop(1, '#2c2236');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);
  const below = ctx.createLinearGradient(0, horizon, 0, H);
  below.addColorStop(0, '#120f16');
  below.addColorStop(0.3, '#060608');
  below.addColorStop(1, '#030304');
  ctx.fillStyle = below;
  ctx.fillRect(0, horizon, W, H - horizon);

  const glow = (u: number, width: number, height: number, color: string, alpha: number) => {
    const x = u * W;
    const g = ctx.createRadialGradient(x, horizon, 0, x, horizon, width);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, horizon);
    ctx.scale(1, height / width);
    ctx.translate(-x, -horizon);
    ctx.fillStyle = g;
    ctx.fillRect(x - width, horizon - width, width * 2, width * 2);
    ctx.restore();
  };
  // The city's glow ahead and over Kowloon, warm.
  glow(0.25, 120, 30, '#a0603c', 0.7);
  glow(0.4, 90, 20, '#8a4a5a', 0.5);
  glow(0.97, 140, 40, '#5e4a52', 0.45);

  // Neon and lit windows on the city side (left and ahead left), a scatter of small boxes.
  const r = rng('cabin-environment');
  const hues = ['#ff2d3c', '#ffc21a', '#ff2e88', '#22b8ff', '#2ee07a', '#ffd9a8'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 140; i++) {
    const u = (0.8 + r.float() * 0.42) % 1;
    const y = horizon - 4 - r.float() ** 1.5 * 70;
    ctx.globalAlpha = r.range(0.25, 0.8);
    ctx.fillStyle = r.pick(hues);
    ctx.fillRect(u * W, y, r.range(2, 7), r.range(2, 9));
  }
  // The far shore's lights on the right, small and dim.
  for (let i = 0; i < 70; i++) {
    const u = 0.3 + r.float() * 0.25;
    ctx.globalAlpha = r.range(0.15, 0.5);
    ctx.fillStyle = r.pick(hues);
    ctx.fillRect(u * W, horizon - 2 - r.float() * 10, 2, 2);
  }
  ctx.restore();

  const t = new CanvasTexture(canvas);
  t.mapping = EquirectangularReflectionMapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}
