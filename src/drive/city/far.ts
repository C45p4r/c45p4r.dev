/**
 * The far frame: a level frame that rides with the car and holds what is too far
 * away to pass (the Central skyline ahead, the Kowloon shore, the hills, the sky).
 *
 * It faces a smoothed road heading: the heading averaged over the road a kilometre
 * either side of the car. On a steady bend that average matches the road, so the
 * skyline stays ahead; where the road swings one way and then back, the view turns
 * more than the frame does, so the skyline drifts across the windscreen and back
 * (brief: the Central skyline drifts across the windscreen as the road curves). The
 * drift is capped so the skyline never leaves the glass for long.
 *
 * Everything here is a function of distance along the road, not of time, so golden
 * frames always see the same skyline.
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import { pointAt, TILE, tileStart } from '../road/centreline';

/** The deck's height above the harbour (m): the far frame's origin is at sea level. */
export const DECK_HEIGHT = 12;

const HALF = 1000;
const STEP = 50;
/** Furthest the smoothed heading may differ from the road's (radians, about 23°). */
const MAX_DRIFT = 0.4;

/** Heading (i = 3) or height (i = 1) at s, linear between tile starts. */
function between(s: number, i: 1 | 3): number {
  const x = Math.max(0, s) / TILE;
  const k = Math.floor(x);
  const a = tileStart(k)[i];
  return a + (tileStart(k + 1)[i] - a) * (x - k);
}

const p = new Vector3();

/** The far frame's world matrix at road distance s: +X right, +Y up, −Z the smoothed heading. */
export function farFrame(s: number, out: Matrix4): Matrix4 {
  let h = 0;
  let y = 0;
  let w = 0;
  for (let o = -HALF; o <= HALF; o += STEP) {
    const weight = HALF + STEP - Math.abs(o);
    h += between(s + o, 3) * weight;
    y += between(s + o, 1) * weight;
    w += weight;
  }
  const here = between(s, 3);
  h = here + Math.max(-MAX_DRIFT, Math.min(MAX_DRIFT, h / w - here));
  pointAt(s, 0, 0, p);
  const c = Math.cos(h);
  const n = Math.sin(h);
  // Columns: right (cos h, 0, sin h), up, back (−sin h, 0, cos h).
  // prettier-ignore
  return out.set(
    c, 0, -n, p.x,
    0, 1, 0, y / w - DECK_HEIGHT,
    n, 0, c, p.z,
    0, 0, 0, 1,
  );
}
