/**
 * Golden-frame presets (`?golden=3` etc., with `?seed=1997&tier=high|medium`): put
 * the drive in a fixed state so Playwright captures the same frame every run.
 * Not available on the production site.
 *
 * - 3: cabin, cruising in the through lane, gantry ahead (the T_12831 overlay frame)
 * - 3b: the same, closer to the gantry so its panels read
 *
 * Frames 4 (lane change under the gantry) and 5 (parked at Work) arrive with the
 * road and the Work lane.
 */
import { isProductionHost } from './dev/gate';
import { $drive } from './state';

type Preset = Partial<ReturnType<typeof $drive.get>>;

const PRESETS: Record<string, Preset> = {
  '3': { speedKmh: 70, gear: 'D', mode: 'NORMAL', lane: 5, autopilot: true, phase: 'cruise', gantryMetres: 150 },
  '3b': { speedKmh: 70, gear: 'D', mode: 'NORMAL', lane: 5, autopilot: true, phase: 'cruise', gantryMetres: 40 },
};

export function goldenFrame(): string | null {
  if (typeof location === 'undefined' || isProductionHost()) return null;
  const id = new URLSearchParams(location.search).get('golden');
  return id && id in PRESETS ? id : null;
}

/** Applies the preset for `?golden=`. Returns false when there isn't one. */
export function applyGoldenPreset(): boolean {
  const id = goldenFrame();
  if (!id) return false;
  for (const [key, value] of Object.entries(PRESETS[id])) $drive.setKey(key as keyof Preset, value as never);
  return true;
}

/** Frames to let settle (textures, tier resolution) before the capture is flagged ready. */
export const GOLDEN_SETTLE_FRAMES = 45;
