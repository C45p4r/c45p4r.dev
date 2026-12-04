/**
 * Turning the sound on. Browsers only let audio start from a click, tap or key press,
 * and Safari only from inside its handler, so this tiny module makes the AudioContext
 * and the music's <audio> element there and then, and plays a blip of silence on it.
 * The player itself (Sound.tsx, its own chunk) loads afterwards and takes them over.
 *
 * It imports nothing heavy: the page's Sound button uses it too.
 */
import { $sound } from '../state';

/**
 * What the scenes set for the sound to follow: the car park's tubes buzzing (0 … 1), the
 * rain on the car (0 under cover), and one-off sounds to play (the door's thunk, the
 * exit barrier's clunk), which the car's sound takes off the list.
 */
export const ambience = { buzz: 0, rain: 1, events: [] as ('thunk' | 'clunk')[] };

/** The audio graph's roots, made on the first soundOn(). */
export const core = { ctx: null as AudioContext | null, element: null as HTMLAudioElement | null };

/** A tenth of a second of silence (16-bit mono WAV), to unlock the element. */
const SILENCE =
  'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/** Turns the sound on. Call it from inside a click, tap or key handler. */
export function soundOn() {
  if (!core.ctx) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    core.ctx = new Context({ latencyHint: 'playback' });
    const element = new Audio();
    element.preload = 'none';
    element.src = SILENCE;
    element.play().catch(() => {});
    core.element = element;
  }
  void core.ctx.resume();
  $sound.set(true);
}

export function soundOff() {
  $sound.set(false);
}

export function toggleSound() {
  if ($sound.get()) soundOff();
  else soundOn();
}
