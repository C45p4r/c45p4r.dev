/**
 * The city's light boxes and neon: one canvas atlas drawn once per visit from the
 * seed, and the material that lights it.
 *
 * - Vertical signs (stacked characters, the classic projecting sign) and horizontal
 *   ones (Chinese with English under some), as light boxes (a coloured diffuser
 *   with bold characters), neon (coloured tubes on a dark backing) or white boxes
 *   with red characters, in the brief's five neon hues.
 * - Estate names in big painted characters, floodlit, for the housing blocks.
 * - Text comes only from words.ts (generic trades, made-up names), drawn in the
 *   scene's sign faces; no brands, no pictures, no people.
 *
 * A few signs flicker like a failing tube, on the look clock (so golden frames hold still).
 */
import { attribute, float, mix, mx_noise_float, step, texture, uv, vec3 } from 'three/tsl';
import { CanvasTexture, Color, DoubleSide, LinearMipmapLinearFilter, MeshBasicNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { SIGN_CJK, SIGN_LATIN } from '../fonts';
import { lookTime } from '../look/clock';
import { rng, type Rng } from '../rng';
import { city, haze } from './sky';
import { NAME_ENDINGS, NAME_PARTS, TRADES } from './words';

export type SignStyle = 'box' | 'neon' | 'white' | 'estate';

export type SignCell = {
  /** Atlas rectangle in texture coordinates (v up). */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  vertical: boolean;
  style: SignStyle;
  /** The sign's average colour, linear (for the light it throws). */
  color: Color;
};

const SIZE = 2048;
const V_W = 128;
const V_H = 512;
const H_W = 512;
const H_H = 128;
/** Inset so mipmaps don't bleed between cells (px). */
const INSET = 3;

const HUES = ['#FF2D3C', '#FFC21A', '#FF2E88', '#22B8FF', '#2EE07A'] as const;
const DARK_TEXT_ON = new Set<string>(['#FFC21A', '#2EE07A']);

function madeUpName(r: Rng, maxLength: number): string {
  const ending = r.pick(NAME_ENDINGS);
  const parts = Math.max(1, Math.min(2, maxLength - ending.length));
  let name = '';
  for (let i = 0; i < parts; i++) name += NAME_PARTS[r.int(0, NAME_PARTS.length - 1)];
  return name + ending;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(Math.min(255, v * k));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

type Box = { x: number; y: number; w: number; h: number };

function backing(ctx: CanvasRenderingContext2D, b: Box, style: SignStyle, hue: string) {
  if (style === 'neon' || style === 'estate') {
    ctx.fillStyle = style === 'neon' ? '#060609' : '#121116';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    if (style === 'neon') {
      ctx.save();
      ctx.strokeStyle = hue;
      ctx.lineWidth = 4;
      ctx.shadowColor = hue;
      ctx.shadowBlur = 10;
      ctx.strokeRect(b.x + 10, b.y + 10, b.w - 20, b.h - 20);
      ctx.restore();
    }
    return;
  }
  const fill = style === 'white' ? '#F4F1E8' : hue;
  // A light box glows brighter in the middle of its diffuser.
  const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 0, b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * 0.7);
  g.addColorStop(0, shade(fill.startsWith('#') ? fill : '#F4F1E8', 1.12));
  g.addColorStop(1, shade(fill.startsWith('#') ? fill : '#F4F1E8', 0.78));
  ctx.fillStyle = g;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = shade(fill, 0.45);
  ctx.lineWidth = 8;
  ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
}

function ink(style: SignStyle, hue: string): string {
  if (style === 'white') return '#E0222E';
  if (style === 'estate') return hue === '#FF2D3C' ? '#E8473F' : '#ECE8DE';
  if (style === 'neon') return '#FFF4F0';
  return DARK_TEXT_ON.has(hue) ? '#1A1210' : '#FFFFFF';
}

function letters(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: SignStyle, hue: string) {
  ctx.save();
  if (style === 'neon') {
    // A coloured tube with a hot white core.
    ctx.shadowColor = hue;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = hue;
    ctx.lineWidth = 7;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = ink(style, hue);
    ctx.fillText(text, x, y);
  } else {
    ctx.fillStyle = ink(style, hue);
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function drawVertical(ctx: CanvasRenderingContext2D, b: Box, r: Rng): SignStyle {
  const style: SignStyle = r.pick(['box', 'box', 'neon', 'white'] as const);
  const hue = r.pick(HUES);
  backing(ctx, b, style, hue);
  const text = r.chance(0.7) ? r.pick(TRADES.filter((t) => [...t.zh].length <= 4 && !/[A-Z]/.test(t.zh))).zh : madeUpName(r, 4);
  const chars = [...text];
  const size = Math.min(b.w * 0.7, (b.h * 0.86) / chars.length);
  ctx.font = `${style === 'neon' ? 700 : 900} ${size}px ${SIGN_CJK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const top = b.y + b.h / 2 - (size * chars.length) / 2 + size / 2;
  chars.forEach((c, i) => letters(ctx, c, b.x + b.w / 2, top + i * size, style, hue));
  return style;
}

function drawHorizontal(ctx: CanvasRenderingContext2D, b: Box, r: Rng, estate: boolean): SignStyle {
  const style: SignStyle = estate ? 'estate' : r.pick(['box', 'box', 'neon', 'white'] as const);
  const hue = estate ? r.pick(['#FF2D3C', '#ECE8DE'] as const) : r.pick(HUES);
  backing(ctx, b, style, hue);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (estate) {
    const name = madeUpName(r, 4);
    ctx.font = `900 ${b.h * 0.72}px ${SIGN_CJK}`;
    // Spaced out, as painted high on a block's end wall.
    const chars = [...name];
    const pitch = Math.min(b.h * 0.95, (b.w * 0.9) / chars.length);
    chars.forEach((c, i) => letters(ctx, c, b.x + b.w / 2 + (i - (chars.length - 1) / 2) * pitch, b.y + b.h / 2, style, hue));
    return style;
  }
  const trade = r.pick(TRADES);
  const zh = r.chance(0.35) ? madeUpName(r, 3) + trade.zh : trade.zh;
  const en = trade.en && r.chance(0.8) ? trade.en : null;
  const zhSize = Math.min(b.h * (en ? 0.56 : 0.74), (b.w * 0.88) / [...zh].length);
  ctx.font = `900 ${zhSize}px ${SIGN_CJK}`;
  letters(ctx, zh, b.x + b.w / 2, b.y + b.h * (en ? 0.38 : 0.5), style, hue);
  if (en) {
    const enSize = Math.min(b.h * 0.24, (b.w * 0.86) / (en.length * 0.62));
    ctx.font = `700 ${enSize}px ${SIGN_LATIN}`;
    letters(ctx, en, b.x + b.w / 2, b.y + b.h * 0.8, style, hue);
  }
  return style;
}

function cell(b: Box, vertical: boolean, style: SignStyle): SignCell {
  return {
    u0: (b.x + INSET) / SIZE,
    u1: (b.x + b.w - INSET) / SIZE,
    v0: 1 - (b.y + b.h - INSET) / SIZE,
    v1: 1 - (b.y + INSET) / SIZE,
    vertical,
    style,
    color: new Color(),
  };
}

export type SignAtlas = { texture: CanvasTexture; vertical: SignCell[]; horizontal: SignCell[]; estate: SignCell[] };

/** Draws this visit's signs. Call after the scene fonts have loaded (Drive.tsx waits for them). */
export function buildSignAtlas(): SignAtlas {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const r = rng('signs');
  const out: SignAtlas = { texture: new CanvasTexture(canvas), vertical: [], horizontal: [], estate: [] };

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < SIZE / V_W; col++) {
      const b = { x: col * V_W, y: row * V_H, w: V_W, h: V_H };
      out.vertical.push(cell(b, true, drawVertical(ctx, b, r)));
    }
  }
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < SIZE / H_W; col++) {
      const b = { x: col * H_W, y: 2 * V_H + row * H_H, w: H_W, h: H_H };
      const estate = row === 7;
      const c = cell(b, false, drawHorizontal(ctx, b, r, estate));
      (estate ? out.estate : out.horizontal).push(c);
    }
  }

  // Each sign's average colour, from a small copy of the atlas.
  const small = document.createElement('canvas');
  small.width = small.height = SIZE / 32;
  const sctx = small.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(canvas, 0, 0, small.width, small.height);
  const pixels = sctx.getImageData(0, 0, small.width, small.height).data;
  for (const c of [...out.vertical, ...out.horizontal, ...out.estate]) {
    const x0 = Math.floor(c.u0 * small.width);
    const x1 = Math.ceil(c.u1 * small.width);
    const y0 = Math.floor((1 - c.v1) * small.height);
    const y1 = Math.ceil((1 - c.v0) * small.height);
    const sum = [0, 0, 0];
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * small.width + x) * 4;
        const lin = new Color().setRGB(pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255, SRGBColorSpace);
        sum[0] += lin.r;
        sum[1] += lin.g;
        sum[2] += lin.b;
        n++;
      }
    }
    c.color.setRGB(sum[0] / n, sum[1] / n, sum[2] / n);
  }

  const t = out.texture;
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  return out;
}

/** How bright each style glows (times the `signs` tunable). */
export const SIGN_GLOW: Record<SignStyle, number> = { box: 1.6, neon: 2.6, white: 1.2, estate: 0.6 };

/**
 * The sign material. Per vertex, `sgn` = (brightness, flicker phase): phase 0 is a
 * steady sign; anything else flickers, each at its own phase.
 */
export function signMaterial(atlas: SignAtlas): MeshBasicNodeMaterial {
  const sgn = attribute('sgn', 'vec2');
  const m = new MeshBasicNodeMaterial({ side: DoubleSide, fog: false });
  const tex = texture(atlas.texture, uv()).rgb;
  const failing = step(-0.5, mx_noise_float(vec3(lookTime.mul(6), sgn.y.mul(13.7), 0.3)));
  const flicker = mix(float(1), mix(float(0.1), float(1), failing), step(0.001, sgn.y));
  m.colorNode = haze(tex.mul(sgn.x).mul(flicker).mul(city.signs));
  return m;
}
