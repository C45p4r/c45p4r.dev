/**
 * The look's own clock: drizzle, wipers and film grain run on it. Golden frames
 * stop it at a fixed moment (just after a wipe, with fresh drops on the glass), so
 * every capture is the same.
 */
import { uniform } from 'three/tsl';
import { drive } from '../sim';

/** Where the clock stands in golden frames, in seconds. */
export const GOLDEN_LOOK_TIME = 9.3;

/** Wraps after an hour so float precision on the GPU stays fine. */
const WRAP = 3600;

/** Seconds, as a shader uniform. */
export const lookTime = uniform(0);

export function advanceLookTime(dt: number) {
  if (drive.frozen) {
    lookTime.value = GOLDEN_LOOK_TIME;
    return;
  }
  // A hidden tab hands back one huge step; don't let the wipers jump.
  lookTime.value = (lookTime.value + Math.min(dt, 0.1)) % WRAP;
}
