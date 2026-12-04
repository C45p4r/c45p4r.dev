/**
 * The small displays as canvas textures, laid over the model's display quads (their
 * UVs run u right, v down, so the textures don't flip):
 *
 * - the climate display: both set temperatures, the airflow, the fan speed and the
 *   clock (the facelift has no analogue clock; the press photo shows "1:30" here);
 * - the audio display: source, station or track, volume while it changes;
 * - the phone on the right vent: its lock screen with the time.
 *
 * Each redraws only when what it shows changes. All are dark with the car off.
 */
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three/webgpu';
import { type Airflow, car, STATIONS, TEMP_MAX, TEMP_MIN } from '../car';
import { SIGN_LATIN } from '../fonts';

export class Display {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: CanvasTexture;
  readonly material: MeshBasicMaterial;
  private last = '';

  constructor(
    readonly width: number,
    aspect: number,
  ) {
    this.canvas.width = width;
    this.canvas.height = Math.max(8, Math.round(width / aspect));
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.flipY = false;
    this.texture.anisotropy = 4;
    this.material = new MeshBasicMaterial({ map: this.texture });
    this.material.name = 'display';
  }

  get height() {
    return this.canvas.height;
  }

  /** Redraws when `key` differs from last time. */
  update(key: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): boolean {
    if (key === this.last) return false;
    this.last = key;
    this.ctx.save();
    draw(this.ctx, this.width, this.height);
    this.ctx.restore();
    this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }
}

/** The climate and audio displays' warm white segments (the press photo's pinkish white). */
const INK = '#ffd9df';
const DIM = 'rgba(255, 217, 223, 0.28)';

function font(c: CanvasRenderingContext2D, size: number, weight = 500) {
  c.font = `${weight} ${Math.round(size)}px ${SIGN_LATIN}`;
}

function glow(c: CanvasRenderingContext2D, h: number) {
  c.shadowColor = 'rgba(255, 190, 200, 0.6)';
  c.shadowBlur = h * 0.06;
}

export function tempText(t: number): string {
  return t < TEMP_MIN ? 'LO' : t > TEMP_MAX ? 'HI' : t.toFixed(1);
}

/**
 * The airflow as a seat in profile with arrows (no figure): to the face, the face
 * and feet, the feet, or the feet and windscreen.
 */
function airflowIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number, airflow: Airflow) {
  c.lineWidth = s * 0.07;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.fillStyle = INK;
  // The seat: backrest, cushion.
  c.beginPath();
  c.moveTo(x + s * 0.32, y - s * 0.42);
  c.lineTo(x + s * 0.2, y + s * 0.18);
  c.lineTo(x - s * 0.18, y + s * 0.18);
  c.stroke();
  const arrow = (x0: number, y0: number, x1: number, y1: number) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    const k = s * 0.14;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x1 - k * Math.cos(a - 0.5), y1 - k * Math.sin(a - 0.5));
    c.lineTo(x1 - k * Math.cos(a + 0.5), y1 - k * Math.sin(a + 0.5));
    c.closePath();
    c.fill();
  };
  if (airflow === 'face' || airflow === 'face-feet') arrow(x - s * 0.55, y - s * 0.28, x - s * 0.02, y - s * 0.28);
  if (airflow !== 'face') arrow(x - s * 0.55, y + s * 0.05, x - s * 0.3, y + s * 0.42);
  if (airflow === 'feet-screen') {
    c.beginPath();
    c.moveTo(x - s * 0.62, y - s * 0.5);
    c.lineTo(x - s * 0.42, y - s * 0.12);
    c.stroke();
    arrow(x - s * 0.42, y - s * 0.12, x - s * 0.5, y - s * 0.38);
  }
}

export function drawClimate(display: Display, on: boolean, clock: string) {
  const cl = car.climate;
  const key = on ? JSON.stringify([cl, clock]) : 'off';
  display.update(key, (c, w, h) => {
    c.fillStyle = '#050307';
    c.fillRect(0, 0, w, h);
    if (!on) return;
    glow(c, h);
    c.textBaseline = 'middle';
    c.fillStyle = INK;
    font(c, h * 0.5);
    c.textAlign = 'center';
    c.fillText(clock, w * 0.56, h * 0.52);
    if (cl.fan === 0) return;

    // Set temperatures, passenger (left) and driver (right).
    font(c, h * 0.46);
    c.textAlign = 'left';
    c.fillText(tempText(cl.dual ? cl.tempLeft : cl.tempRight), w * 0.025, h * 0.56);
    c.textAlign = 'right';
    c.fillText(tempText(cl.tempRight), w * 0.975, h * 0.56);
    font(c, h * 0.2, 600);
    c.textAlign = 'left';
    if (cl.auto) c.fillText('AUTO', w * 0.025, h * 0.17);
    c.textAlign = 'right';
    if (cl.dual) c.fillText('DUAL', w * 0.975, h * 0.17);

    airflowIcon(c, w * 0.36, h * 0.5, h * 0.62, cl.airflow);

    // Fan speed: seven bars, rising.
    const x0 = w * 0.68;
    const bw = w * 0.012;
    for (let i = 0; i < 7; i++) {
      const bh = h * (0.18 + i * 0.07);
      c.fillStyle = i < cl.fan ? INK : DIM;
      c.fillRect(x0 + i * bw * 1.8, h * 0.78 - bh, bw, bh);
    }
  });
}

/** The volume shows on the audio display for a moment after it changes (performance.now() s). */
export const audioNotice = { until: 0 };

function playIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number, playing: boolean) {
  c.fillStyle = INK;
  if (playing) {
    c.beginPath();
    c.moveTo(x - s * 0.35, y - s * 0.45);
    c.lineTo(x + s * 0.45, y);
    c.lineTo(x - s * 0.35, y + s * 0.45);
    c.closePath();
    c.fill();
  } else {
    c.fillRect(x - s * 0.4, y - s * 0.45, s * 0.28, s * 0.9);
    c.fillRect(x + s * 0.12, y - s * 0.45, s * 0.28, s * 0.9);
  }
}

export function drawAudio(display: Display, on: boolean) {
  const a = car.audio;
  const volume = performance.now() / 1000 < audioNotice.until;
  const key = on ? JSON.stringify([a, volume]) : 'off';
  display.update(key, (c, w, h) => {
    c.fillStyle = '#050307';
    c.fillRect(0, 0, w, h);
    if (!on) return;
    glow(c, h);
    c.fillStyle = INK;
    c.textBaseline = 'middle';
    font(c, h * 0.52);
    if (a.muted || volume) {
      c.textAlign = 'center';
      c.fillText(a.muted ? 'MUTE' : `VOL ${a.volume}`, w / 2, h * 0.54);
      return;
    }
    c.textAlign = 'left';
    if (a.source === 'radio') {
      c.fillText(`FM ${STATIONS[a.station].toFixed(1)}`, w * 0.06, h * 0.54);
    } else {
      c.fillText(`BT  TRK ${String(a.track).padStart(2, '0')}`, w * 0.06, h * 0.54);
      playIcon(c, w * 0.9, h * 0.52, h * 0.46, a.playing);
    }
  });
}

/** A few soft neon blurs on the lock screen's wallpaper (abstract, fixed). */
const BOKEH = [
  { x: 0.2, y: 0.32, r: 0.32, color: 'rgba(255, 60, 170, 0.35)' },
  { x: 0.82, y: 0.55, r: 0.4, color: 'rgba(40, 200, 255, 0.25)' },
  { x: 0.4, y: 0.82, r: 0.36, color: 'rgba(255, 140, 40, 0.22)' },
];

export function drawPhone(display: Display, on: boolean, clock: string, date: string) {
  const key = on ? `${clock}|${date}` : 'off';
  display.update(key, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    if (!on) return;
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#120c33');
    sky.addColorStop(1, '#2a0f2e');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (const b of BOKEH) {
      const g = c.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, b.r * w);
      g.addColorStop(0, b.color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    font(c, w * 0.07, 600);
    c.fillText(date, w / 2, h * 0.13);
    font(c, w * 0.3, 600);
    c.fillText(clock, w / 2, h * 0.28);
    // Torch and camera, and the home bar.
    c.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (const x of [0.2, 0.8]) {
      c.beginPath();
      c.arc(w * x, h * 0.9, w * 0.075, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(255, 255, 255, 0.7)';
    c.fillRect(w * 0.34, h * 0.975, w * 0.32, Math.max(2, h * 0.006));
  });
}
