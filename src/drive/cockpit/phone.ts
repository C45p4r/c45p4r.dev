/**
 * The phone on the right vent (brief: Phone music player). With the sound off it
 * shows its lock screen and a "Tap for music" card; with it on, the now-playing
 * screen: the track's art, title and artist, a progress bar to seek on, ⏮ ⏯ ⏭, and
 * the car's volume with a mute toggle. An original layout in the site's own type;
 * no platform's logos, fonts or icons.
 *
 * The layout is in units of the screen's width (its height is about 1.9 of them);
 * phoneAction() maps a tap on the screen to what's under it.
 */
import { car, VOLUME_MAX } from '../car';
import { SIGN_LATIN } from '../fonts';
import { $sound } from '../state';
import { artwork, palette } from '../audio/artwork';
import { currentTrack, formatTime } from '../audio/playlist';
import type { Display } from './screens';

/** Rows of the now-playing screen, in screen widths from the top. */
const L = {
  status: 0.085,
  art: { x: 0.12, y: 0.16, size: 0.76 },
  title: 1.04,
  artist: 1.12,
  bar: { y: 1.22, x0: 0.12, x1: 0.88 },
  times: 1.3,
  controls: 1.46,
  volume: { y: 1.66, x0: 0.24, x1: 0.88 },
};

/** The screen's height over its width; the cockpit sets it from the model. */
export const phone = { ratio: 1.91 };

export type PhoneAction = 'wake' | 'prev' | 'play' | 'next' | 'mute' | { seek: number } | { volume: number } | null;

/** What a tap at (u, v) on the screen does (texture coordinates, v down). */
export function phoneAction(u: number, v: number): PhoneAction {
  if (!$sound.get()) return 'wake';
  const y = v * phone.ratio;
  const near = (row: number, half: number) => Math.abs(y - row) < half;
  if (y >= L.art.y && y <= L.art.y + L.art.size) return 'play';
  if (near(L.bar.y, 0.05)) return { seek: clamp01((u - L.bar.x0) / (L.bar.x1 - L.bar.x0)) };
  if (near(L.controls, 0.1)) return u < 0.37 ? 'prev' : u > 0.63 ? 'next' : 'play';
  if (near(L.volume.y, 0.07)) {
    if (u < L.volume.x0 - 0.02) return 'mute';
    return { volume: Math.round(clamp01((u - L.volume.x0) / (L.volume.x1 - L.volume.x0)) * VOLUME_MAX) };
  }
  return null;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function font(c: CanvasRenderingContext2D, size: number, weight = 500) {
  c.font = `${weight} ${Math.round(size)}px ${SIGN_LATIN}`;
}

/** Text cut to `max` px with an ellipsis. */
function fit(c: CanvasRenderingContext2D, text: string, max: number): string {
  if (c.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && c.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Time on the left; signal and battery on the right. */
function statusBar(c: CanvasRenderingContext2D, w: number, clock: string) {
  const y = w * L.status;
  c.fillStyle = 'rgba(255, 255, 255, 0.92)';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  font(c, w * 0.055, 600);
  c.fillText(clock, w * 0.1, y);
  for (let i = 0; i < 4; i++) {
    const bh = w * (0.014 + i * 0.008);
    c.fillRect(w * (0.68 + i * 0.022), y + w * 0.018 - bh, w * 0.014, bh);
  }
  c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  c.lineWidth = w * 0.006;
  roundRect(c, w * 0.79, y - w * 0.017, w * 0.08, w * 0.036, w * 0.01);
  c.stroke();
  c.fillRect(w * 0.797, y - w * 0.01, w * 0.05, w * 0.022);
  c.fillRect(w * 0.874, y - w * 0.007, w * 0.007, w * 0.014);
}

function homeBar(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = 'rgba(255, 255, 255, 0.7)';
  roundRect(c, w * 0.34, h - w * 0.045, w * 0.32, Math.max(2, w * 0.012), w * 0.006);
  c.fill();
}

/** A few soft neon blurs on the lock screen's wallpaper (abstract, fixed). */
const BOKEH = [
  { x: 0.2, y: 0.32, r: 0.32, color: 'rgba(255, 60, 170, 0.35)' },
  { x: 0.82, y: 0.55, r: 0.4, color: 'rgba(40, 200, 255, 0.25)' },
  { x: 0.4, y: 0.82, r: 0.36, color: 'rgba(255, 140, 40, 0.22)' },
];

function lockScreen(c: CanvasRenderingContext2D, w: number, h: number, clock: string, date: string) {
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

  // The hint: a card that wakes the music.
  const track = currentTrack();
  const x = w * 0.07;
  const y = h * 0.47;
  const cw = w * 0.86;
  const ch = w * 0.27;
  c.fillStyle = 'rgba(255, 255, 255, 0.16)';
  roundRect(c, x, y, cw, ch, w * 0.05);
  c.fill();
  if (track) {
    const s = ch - w * 0.08;
    c.save();
    roundRect(c, x + w * 0.04, y + w * 0.04, s, s, w * 0.025);
    c.clip();
    c.drawImage(artwork(track), x + w * 0.04, y + w * 0.04, s, s);
    c.restore();
  }
  c.textAlign = 'left';
  c.fillStyle = '#fff';
  font(c, w * 0.072, 700);
  const tx = x + ch + w * 0.01;
  c.fillText('Tap for music', tx, y + ch * 0.46);
  c.fillStyle = 'rgba(255, 255, 255, 0.62)';
  font(c, w * 0.055, 500);
  if (track) c.fillText(fit(c, track.title, cw - (tx - x) - w * 0.04), tx, y + ch * 0.74);

  // Torch and camera.
  c.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (const px of [0.2, 0.8]) {
    c.beginPath();
    c.arc(w * px, h * 0.9, w * 0.075, 0, Math.PI * 2);
    c.fill();
  }
}

function triangle(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: 1 | -1) {
  c.beginPath();
  c.moveTo(x - dir * s * 0.5, y - s * 0.55);
  c.lineTo(x + dir * s * 0.5, y);
  c.lineTo(x - dir * s * 0.5, y + s * 0.55);
  c.closePath();
  c.fill();
}

function nowPlaying(c: CanvasRenderingContext2D, w: number, h: number, clock: string) {
  const a = car.audio;
  const track = currentTrack();
  const { hue, hue2 } = palette(track);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, `hsl(${hue} 34% 17%)`);
  bg.addColorStop(0.55, `hsl(${hue2} 30% 9%)`);
  bg.addColorStop(1, '#050508');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  statusBar(c, w, clock);

  // Art, a little smaller while paused.
  const k = a.playing ? 1 : 0.9;
  const s = w * L.art.size * k;
  const ax = w * (L.art.x + (L.art.size * (1 - k)) / 2);
  const ay = w * (L.art.y + (L.art.size * (1 - k)) / 2);
  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = w * 0.06;
  c.shadowOffsetY = w * 0.02;
  roundRect(c, ax, ay, s, s, w * 0.04);
  c.fillStyle = '#000';
  c.fill();
  c.restore();
  c.save();
  roundRect(c, ax, ay, s, s, w * 0.04);
  c.clip();
  c.drawImage(artwork(track), ax, ay, s, s);
  c.restore();

  // Title and artist.
  const x0 = w * L.bar.x0;
  const span = w * (L.bar.x1 - L.bar.x0);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  font(c, w * 0.08, 700);
  c.fillText(fit(c, track.title, span), x0, w * L.title);
  c.fillStyle = 'rgba(255, 255, 255, 0.6)';
  font(c, w * 0.06, 500);
  c.fillText(fit(c, track.artist, span), x0, w * L.artist);

  // Progress.
  const t = a.duration > 0 ? clamp01(a.position / a.duration) : 0;
  const by = w * L.bar.y;
  c.fillStyle = 'rgba(255, 255, 255, 0.22)';
  roundRect(c, x0, by - w * 0.009, span, w * 0.018, w * 0.009);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.88)';
  roundRect(c, x0, by - w * 0.009, Math.max(w * 0.018, span * t), w * 0.018, w * 0.009);
  c.fill();
  font(c, w * 0.046, 600);
  c.fillStyle = 'rgba(255, 255, 255, 0.55)';
  c.fillText(formatTime(a.position), x0, w * L.times);
  c.textAlign = 'right';
  c.fillText(a.duration > 0 ? `-${formatTime(a.duration - a.position)}` : '-:--', x0 + span, w * L.times);

  // ⏮ ⏯ ⏭
  const cy = w * L.controls;
  const g = w * 0.075;
  c.fillStyle = '#fff';
  triangle(c, w * 0.25 + g * 0.1, cy, g, -1);
  triangle(c, w * 0.25 - g * 0.75, cy, g, -1);
  triangle(c, w * 0.75 - g * 0.1, cy, g, 1);
  triangle(c, w * 0.75 + g * 0.75, cy, g, 1);
  const p = w * 0.13;
  if (a.playing) {
    c.fillRect(w * 0.5 - p * 0.42, cy - p * 0.5, p * 0.3, p);
    c.fillRect(w * 0.5 + p * 0.12, cy - p * 0.5, p * 0.3, p);
  } else {
    triangle(c, w * 0.5 + p * 0.08, cy, p, 1);
  }

  // Volume and mute: the car's own volume (the knob turns it too).
  const vy = w * L.volume.y;
  const v0 = w * L.volume.x0;
  const vspan = w * (L.volume.x1 - L.volume.x0);
  const sx = w * 0.12;
  c.fillStyle = a.muted ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.8)';
  c.fillRect(sx - w * 0.03, vy - w * 0.016, w * 0.02, w * 0.032);
  c.beginPath();
  c.moveTo(sx - w * 0.012, vy - w * 0.016);
  c.lineTo(sx + w * 0.016, vy - w * 0.04);
  c.lineTo(sx + w * 0.016, vy + w * 0.04);
  c.lineTo(sx - w * 0.012, vy + w * 0.016);
  c.closePath();
  c.fill();
  c.strokeStyle = c.fillStyle;
  c.lineWidth = w * 0.009;
  c.lineCap = 'round';
  if (a.muted) {
    c.beginPath();
    c.moveTo(sx + w * 0.035, vy - w * 0.022);
    c.lineTo(sx + w * 0.075, vy + w * 0.022);
    c.moveTo(sx + w * 0.075, vy - w * 0.022);
    c.lineTo(sx + w * 0.035, vy + w * 0.022);
    c.stroke();
  } else {
    c.beginPath();
    c.arc(sx + w * 0.02, vy, w * 0.035, -0.8, 0.8);
    c.stroke();
  }
  const level = a.muted ? 0 : a.volume / VOLUME_MAX;
  c.fillStyle = 'rgba(255, 255, 255, 0.22)';
  roundRect(c, v0, vy - w * 0.008, vspan, w * 0.016, w * 0.008);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.8)';
  roundRect(c, v0, vy - w * 0.008, Math.max(w * 0.016, vspan * level), w * 0.016, w * 0.008);
  c.fill();
}

export function drawPhone(display: Display, on: boolean, clock: string, date: string) {
  const a = car.audio;
  const playing = $sound.get();
  const key = !on
    ? 'off'
    : playing
      ? JSON.stringify(['np', a.track, a.playing, a.muted, a.volume, Math.floor(a.position), Math.round(a.duration), clock])
      : JSON.stringify(['lock', a.track, clock, date]);
  display.update(key, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    if (!on) return;
    if (playing) nowPlaying(c, w, h, clock);
    else lockScreen(c, w, h, clock, date);
    homeBar(c, w, h);
  });
}
