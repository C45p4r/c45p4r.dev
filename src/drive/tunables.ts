/**
 * Every value Caspar can tune in the Leva panel, with its default.
 *
 * The scene reads `tune` live, so moving a slider takes effect on the next frame.
 * The panel's "Copy values" button exports `tune` as JSON; paste it over DEFAULTS
 * below and commit to make the tuned look permanent.
 */

export const DEFAULTS = {
  camera: {
    /** Horizontal field of view in degrees. Kept constant; vertical FOV follows the aspect. */
    hfov: 79,
    /** Look-down angle in degrees (negative = down), matched to Lexus press photo T_12831. */
    pitch: -12,
    /** Driver's eye above the road surface, in metres. */
    eyeHeight: 1.1,
    /** Raises the eye inside the cabin (0 to 0.20 m) to show more road. 0 matches the photo. */
    eyeLift: 0,
    /** Optical centre below screen centre, as a fraction of frame height (lens shift). */
    lensShiftY: 0.0622,
  },
  motion: {
    /** Road-texture micro-vibration amplitude in millimetres (kept under 1 mm). */
    vibrationMm: 0.6,
    /** Expansion-joint thump: peak vertical dip in millimetres (joints every 40 ± 8 m, set in road/dressing.ts). */
    thumpMm: 6,
    /** Seconds for the view to catch up with the road's pitch, yaw and bank. */
    followLagS: 0.35,
    /** Extra yaw toward the new lane during a lane change, in degrees. */
    laneLookDeg: 1.6,
  },
  drive: {
    /** Autopilot cruising speed. The Island Eastern Corridor is signed 70 km/h. */
    autopilotKmh: 70,
    minKmh: 30,
    maxKmh: 100,
    /** Acceleration and braking in m/s². */
    accel: 1.6,
    brake: 3,
    /** Seconds to move one lane across. */
    laneChangeS: 2.2,
    /** Seconds without input before autopilot takes over again. */
    autopilotResumeS: 15,
    /** Strongest braking (m/s²) the car uses on its own to stop at the lay-by in a page lane. */
    parkDecel: 2.6,
  },
};

export type Tunables = typeof DEFAULTS;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** The live values. Leva writes into this object; the scene reads from it every frame. */
export const tune: Tunables = clone(DEFAULTS);

/** Slider ranges for the panel (min, max, step), keyed like DEFAULTS. */
export const RANGES: { [G in keyof Tunables]: { [K in keyof Tunables[G]]: [number, number, number] } } = {
  camera: {
    hfov: [60, 100, 0.1],
    pitch: [-20, 0, 0.1],
    eyeHeight: [0.95, 1.3, 0.005],
    eyeLift: [0, 0.2, 0.005],
    lensShiftY: [-0.2, 0.2, 0.001],
  },
  motion: {
    vibrationMm: [0, 1, 0.05],
    thumpMm: [0, 15, 0.5],
    followLagS: [0.05, 1.5, 0.01],
    laneLookDeg: [0, 5, 0.1],
  },
  drive: {
    autopilotKmh: [30, 100, 1],
    minKmh: [0, 60, 1],
    maxKmh: [60, 140, 1],
    accel: [0.5, 4, 0.1],
    brake: [1, 8, 0.1],
    laneChangeS: [1, 4, 0.1],
    autopilotResumeS: [3, 60, 1],
    parkDecel: [1.5, 5, 0.1],
  },
};

export function tunablesJson(): string {
  return JSON.stringify(tune, null, 2);
}
