/**
 * The look's own clock: drizzle, wipers and film grain run on it. Golden frames
 * stop it at a fixed moment (a few seconds after a wipe, with drops gathering on the
 * glass again and the blades parked), so every capture is the same.
 */
import { uniform } from 'three/tsl';
import { drive } from '../sim';

/** Where the clock stands in golden frames, in seconds. */
export const GOLDEN_LOOK_TIME = 11.4;

/** Wraps after an hour so float precision on the GPU stays fine. */
const WRAP = 3600;

/** Seconds, as a shader uniform. */
export const lookTime = uniform(0);

/** A time to hold the clock at (dev and tests: `window.__drive.holdLook`), or null to let it run. */
export const lookHold = { at: null as number | null };

export function advanceLookTime(dt: number) {
  if (lookHold.at !== null) {
    lookTime.value = lookHold.at;
    return;
  }
  if (drive.frozen) {
    lookTime.value = GOLDEN_LOOK_TIME;
    return;
  }
  // A hidden tab hands back one huge step; don't let the wipers jump.
  lookTime.value = (lookTime.value + Math.min(dt, 0.1)) % WRAP;
}
