/**
 * The instrument cluster as a live canvas texture (CLAUDE.md corrections: one large
 * central speedometer between two small screens). Left screen: the Hybrid System
 * Indicator (CHG / ECO / PWR), or the tachometer in Sport. Right screen: shift
 * position, the multi-information line, fuel at about 2/3 and 24 °C outside.
 * Blue rings in Eco/Normal, red in Sport. Lamps: READY, ECO, SPORT, EV, TRC OFF and
 * the turn arrows. With the car off it's dark but for the blinking security light;
 * at start-up its backlight fades in while the needles sweep.
 *
 * The canvas covers the binnacle opening, photo pixels x 545–885, y 335–470, at
 * 3 canvas pixels per photo pixel, so positions below are photo pixels × 3.
 */
import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';
import type { DriveMode, Gear } from '../state';
import { SIGN_LATIN } from '../fonts';

export const CLUSTER_RECT = { x0: 545, y0: 335, x1: 885, y1: 470 } as const;
const S = 3;
const W = (CLUSTER_RECT.x1 - CLUSTER_RECT.x0) * S;
const H = (CLUSTER_RECT.y1 - CLUSTER_RECT.y0) * S;
const px = (x: number) => (x - CLUSTER_RECT.x0) * S;
const py = (y: number) => (y - CLUSTER_RECT.y0) * S;

export type ClusterState = {
  /** Where the speedometer needle points (it sweeps at start-up). */
  speedKmh: number;
  /** The digital speed under the needle. */
  readoutKmh: number;
  gear: Gear;
  mode: DriveMode;
  /** −1 (full regeneration) … 0 (ECO) … 1 (full power). */
  hybrid: number;
  fuel: number;
  midLine: string;
  ready: boolean;
  ev: boolean;
  trcOff: boolean;
  /** Turn arrows lit right now (they blink with the flasher). */
  left: boolean;
  right: boolean;
  /** 0 (car off, dark) … 1 (fully lit). */
  backlight: number;
  /** The security light, blinking while the car is off. */
  security: boolean;
};

const FONT = SIGN_LATIN;

export class ClusterTexture {
  readonly canvas = document.createElement('canvas');
  readonly texture: CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private last = '';

  constructor() {
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  /** Redraw if anything visible changed. Returns true when the texture was updated. */
  draw(state: ClusterState): boolean {
    const key = JSON.stringify({
      ...state,
      speedKmh: Math.round(state.speedKmh * 2),
      readoutKmh: Math.round(state.readoutKmh),
      hybrid: Math.round(state.hybrid * 40),
      backlight: Math.round(state.backlight * 20),
    });
    if (key === this.last) return false;
    this.last = key;
    const c = this.ctx;
    const accent = state.mode === 'SPORT' ? '#ff3b3b' : '#3aa0ff';

    c.fillStyle = '#020306';
    c.fillRect(0, 0, W, H);

    if (state.backlight > 0) {
      this.speedometer(c, state, accent);
      if (state.mode === 'SPORT') this.tachometer(c, state, accent);
      else this.hybridIndicator(c, state, accent);
      this.infoScreen(c, state, accent);
      if (state.backlight < 1) {
        c.fillStyle = `rgba(2, 3, 6, ${1 - state.backlight})`;
        c.fillRect(0, 0, W, H);
      }
    }
    // Turn arrows and the security light are lamps of their own, lit whatever the backlight.
    this.arrows(c, state);
    if (state.security) {
      c.fillStyle = '#ff2a2a';
      c.beginPath();
      c.arc(px(700), py(380), 1.6 * S, 0, Math.PI * 2);
      c.fill();
    }

    this.texture.needsUpdate = true;
    return true;
  }

  private speedometer(c: CanvasRenderingContext2D, s: ClusterState, accent: string) {
    const kmh = s.speedKmh;
    const cx = px(700);
    const cy = py(405);
    const r = 52 * S;
    const max = 220;
    const a0 = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const angle = (v: number) => a0 + (Math.min(max, Math.max(0, v)) / max) * sweep;

    c.fillStyle = '#060a14';
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 2.5 * S;
    c.strokeStyle = accent;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = '#e8eef8';
    c.font = `600 ${7 * S}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let v = 0; v <= max; v += 10) {
      const a = angle(v);
      const major = v % 20 === 0;
      const r0 = r - (major ? 9 : 5) * S;
      c.strokeStyle = major ? '#e8eef8' : '#7f8aa0';
      c.lineWidth = (major ? 1.6 : 1) * S;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * (r - 2 * S), cy + Math.sin(a) * (r - 2 * S));
      c.stroke();
      if (v % 40 === 0) {
        const rl = r - 17 * S;
        c.fillText(String(v), cx + Math.cos(a) * rl, cy + Math.sin(a) * rl);
      }
    }
    c.fillStyle = '#9aa6bb';
    c.font = `500 ${5 * S}px ${FONT}`;
    c.fillText('km/h', cx, cy + 22 * S);
    c.fillStyle = '#ffffff';
    c.font = `600 ${11 * S}px ${FONT}`;
    c.fillText(String(Math.round(s.readoutKmh)), cx, cy + 10 * S);

    const a = angle(kmh);
    c.strokeStyle = '#ff3b3b';
    c.lineWidth = 2.4 * S;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx - Math.cos(a) * 6 * S, cy - Math.sin(a) * 6 * S);
    c.lineTo(cx + Math.cos(a) * (r - 8 * S), cy + Math.sin(a) * (r - 8 * S));
    c.stroke();
    c.lineCap = 'butt';
    c.fillStyle = '#20242e';
    c.beginPath();
    c.arc(cx, cy, 4 * S, 0, Math.PI * 2);
    c.fill();
  }

  private hybridIndicator(c: CanvasRenderingContext2D, s: ClusterState, accent: string) {
    // Left screen: CHG | ECO | PWR bar with a marker.
    const x0 = px(560);
    const x1 = px(640);
    const y = py(395);
    const w = x1 - x0;
    const zones: [number, number, string][] = [
      [0, 0.22, '#2a7fff'],
      [0.24, 0.66, '#2ee07a'],
      [0.68, 1, '#ffa31a'],
    ];
    for (const [a, b, col] of zones) {
      c.fillStyle = col;
      c.fillRect(x0 + a * w, y, (b - a) * w, 4 * S);
    }
    const t = 0.23 + ((s.hybrid + 1) / 2) * 0.77;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(x0 + t * w, y - 1 * S);
    c.lineTo(x0 + t * w - 3 * S, y - 6 * S);
    c.lineTo(x0 + t * w + 3 * S, y - 6 * S);
    c.fill();
    c.font = `600 ${5 * S}px ${FONT}`;
    c.textAlign = 'center';
    c.fillStyle = '#c9d2e4';
    c.fillText('CHG', x0 + 0.11 * w, y + 11 * S);
    c.fillText('ECO', x0 + 0.45 * w, y + 11 * S);
    c.fillText('PWR', x0 + 0.84 * w, y + 11 * S);
    c.fillStyle = '#8f9ab0';
    c.fillText('HYBRID SYSTEM', x0 + w / 2, py(375));
    this.lamps(c, s, accent, px(600));
  }

  private tachometer(c: CanvasRenderingContext2D, s: ClusterState, accent: string) {
    const cx = px(600);
    const cy = py(405);
    const r = 32 * S;
    const rpm = 900 + Math.max(0, s.hybrid) * 4000 + s.speedKmh * 18;
    const a0 = Math.PI * 0.8;
    const sweep = Math.PI * 1.1;
    c.strokeStyle = accent;
    c.lineWidth = 2 * S;
    c.beginPath();
    c.arc(cx, cy, r, a0, a0 + sweep);
    c.stroke();
    const a = a0 + (Math.min(6000, rpm) / 6000) * sweep;
    c.strokeStyle = '#ffffff';
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * (r - 4 * S), cy + Math.sin(a) * (r - 4 * S));
    c.stroke();
    c.fillStyle = '#c9d2e4';
    c.font = `600 ${5 * S}px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('×1000 r/min', cx, cy + 14 * S);
    this.lamps(c, s, accent, cx);
  }

  private lamps(c: CanvasRenderingContext2D, s: ClusterState, accent: string, cx: number) {
    c.font = `700 ${5 * S}px ${FONT}`;
    c.textAlign = 'center';
    if (s.ready) {
      c.fillStyle = '#2ee07a';
      c.fillText('READY', cx - 12 * S, py(432));
    }
    // ECO lights green and SPORT red; Normal has no lamp.
    if (s.mode !== 'NORMAL') {
      c.fillStyle = s.mode === 'ECO' ? '#2ee07a' : accent;
      c.fillText(s.mode, cx + 14 * S, py(432));
    }
    if (s.ev) {
      c.fillStyle = '#2ee07a';
      c.fillText('EV', cx - 12 * S, py(442));
    }
    if (s.trcOff) {
      c.fillStyle = '#ffb21a';
      c.fillText('TRC OFF', cx + 12 * S, py(442));
    }
  }

  /** Turn arrows either side of the speedometer's top, below the hood's edge. */
  private arrows(c: CanvasRenderingContext2D, s: ClusterState) {
    c.fillStyle = '#2ee07a';
    for (const [lit, x, dir] of [
      [s.left, px(632), -1],
      [s.right, px(768), 1],
    ] as const) {
      if (!lit) continue;
      c.beginPath();
      c.moveTo(x + dir * 7 * S, py(364));
      c.lineTo(x, py(358));
      c.lineTo(x, py(361.5));
      c.lineTo(x - dir * 5 * S, py(361.5));
      c.lineTo(x - dir * 5 * S, py(366.5));
      c.lineTo(x, py(366.5));
      c.lineTo(x, py(370));
      c.closePath();
      c.fill();
    }
  }

  private infoScreen(c: CanvasRenderingContext2D, s: ClusterState, _accent: string) {
    const x0 = px(752);
    const x1 = px(850);
    const mid = (x0 + x1) / 2;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // Shift position: the active gear lit.
    const gears: Gear[] = ['P', 'R', 'N', 'D', 'B'];
    c.font = `700 ${8 * S}px ${FONT}`;
    gears.forEach((g, i) => {
      c.fillStyle = g === s.gear ? '#ffffff' : '#3d4558';
      c.fillText(g, mid + (i - 2) * 9 * S, py(372));
    });
    c.font = `600 ${5.5 * S}px ${FONT}`;
    c.fillStyle = '#d6deee';
    c.fillText(s.midLine, mid, py(392));
    // Fuel bar, E to F.
    const y = py(410);
    c.fillStyle = '#2a3142';
    c.fillRect(x0 + 8 * S, y, x1 - x0 - 16 * S, 3 * S);
    c.fillStyle = '#e8eef8';
    c.fillRect(x0 + 8 * S, y, (x1 - x0 - 16 * S) * s.fuel, 3 * S);
    c.font = `600 ${4.5 * S}px ${FONT}`;
    c.fillStyle = '#9aa6bb';
    c.fillText('E', x0 + 4 * S, y + 1.5 * S);
    c.fillText('F', x1 - 4 * S, y + 1.5 * S);
    c.textAlign = 'left';
    c.fillText('24°C', x0 + 4 * S, py(424));
  }
}
