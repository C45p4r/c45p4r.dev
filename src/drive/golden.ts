/**
 * Golden-frame presets (`?golden=3` etc., with `?seed=1997&tier=high|medium`): put
 * the car at an exact spot on the seeded road and freeze time, the clock and camera
 * motion, so Playwright captures the same frame every run. Not available on the production site.
 *
 * - 1: the car park intro, standing about 35° off the car's front-left corner before
 *   the first click (the intro holds still, its tubes unflickering)
 * - 2: start-up, mid needle sweep, pulled over at the lay-by with no page open
 * - 3: cruising in the through lane, gantry 150 m ahead (the T_12831 overlay frame)
 * - 3b: the same, 40 m from the gantry so its panels read
 * - 4: halfway through a lane change from lane 2 into the Work lane, 80 m out
 * - 5: parked at the lay-by in the Work lane, the Work page open on the HUD (open
 *   `/work?golden=5`)
 */
import { car, clock } from './car';
import { isProductionHost } from './dev/gate';
import { GANTRY_S, LAYBY_S, LOOP } from './road/layout';
import { drive, placeCar, type DrivePreset } from './sim';

const LOOP_START = 2 * LOOP;

const PRESETS: Record<string, DrivePreset> = {
  '2': { s: LOOP_START + LAYBY_S, kmh: 0, from: 1, to: 1, t: 1, pulledOver: true },
  '3': { s: LOOP_START + GANTRY_S - 150, kmh: 70, from: 5, to: 5, t: 1 },
  '3b': { s: LOOP_START + GANTRY_S - 40, kmh: 70, from: 5, to: 5, t: 1 },
  '4': { s: LOOP_START + GANTRY_S - 80, kmh: 70, from: 2, to: 1, t: 0.5 },
  '5': { s: LOOP_START + LAYBY_S, kmh: 0, from: 1, to: 1, t: 1, parked: 'work' },
};

export function goldenFrame(): string | null {
  if (typeof location === 'undefined' || isProductionHost()) return null;
  const id = new URLSearchParams(location.search).get('golden');
  return id && (id in PRESETS || id === '1') ? id : null;
}

/** Applies the preset for `?golden=`. Returns false when there isn't one. */
export function applyGoldenPreset(): boolean {
  const id = goldenFrame();
  if (!id) return false;
  if (id === '1') drive.frozen = true;
  else placeCar(PRESETS[id]);
  // Every frame shows the same time, and frame 2 holds the start-up 1.2 s in (needle on its way back, splash up, phone lit).
  clock.fixed = new Date(2026, 11, 4, 1, 30);
  if (id === '2') {
    car.power = 'starting';
    car.startT = 1.2;
  }
  return true;
}

/** Frames to let settle (tiles, textures, tier resolution) before the capture is flagged ready. */
export const GOLDEN_SETTLE_FRAMES = 45;
