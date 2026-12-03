/**
 * The drive simulation. The car never really moves: it has a distance `s` along the
 * endless road and a (fractional) lane, and the world is drawn relative to it.
 *
 * - Autopilot cruises the through lane at `tune.drive.autopilotKmh` and takes no exits.
 * - W/S (↑/↓) accelerate and brake; A/D (←/→) change one lane per press, smoothly.
 * - Any key takes over; after `autopilotResumeS` without input, autopilot returns,
 *   easing back to the through lane where the lines allow it.
 * - Lane changes across the lane 4 / through-lane line only start if they finish
 *   before it turns continuous at the gantry.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { frameAt, type Frame } from './road/centreline';
import { canCrossToThrough, gantryAhead, lanePosition, LOOP } from './road/layout';
import { tune } from './tunables';

/** The driver's eye relative to the car's centre on the road: right-hand drive. */
export const EYE_RIGHT = 0.37;

export const drive = {
  s: LOOP + 40,
  /** m/s */
  v: 70 / 3.6,
  /** Lane change: from → to over `duration` seconds; `t` in [0, 1]. */
  from: 5,
  to: 5,
  t: 1,
  duration: 1,
  /** Seconds since the drive started. */
  time: 0,
  lastInput: -Infinity,
  lastLaneChange: -Infinity,
  autopilot: true,
  /** −1 braking, 0 none, +1 accelerating. */
  pedal: 0,
  /** Frozen for golden frames: no time, no motion. */
  frozen: false,
  /** World → eye transform (eye space is the cabin's frame), recomputed each step. */
  worldToEye: new Matrix4(),
  /** The car body's orientation, following the road with a little lag. */
  attitude: new Quaternion(),
  attitudeReady: false,
};

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** The (fractional) lane `dt` seconds from now, following the current lane change. */
export function laneAt(dt = 0): number {
  if (drive.from === drive.to) return drive.to;
  const t = Math.min(1, drive.t + dt / drive.duration);
  return drive.from + (drive.to - drive.from) * ease(Math.max(0, t));
}

/** Lane-change progress 0…1 and direction (−1 left, +1 right), for the head-turn. */
export function laneChangeState(): { progress: number; dir: number } {
  if (drive.from === drive.to || drive.t >= 1) return { progress: 1, dir: 0 };
  return { progress: drive.t, dir: Math.sign(drive.to - drive.from) };
}

export function touch() {
  drive.lastInput = drive.time;
  drive.autopilot = false;
}

/** Ask for a lane change one lane left (−1) or right (+1). Returns false if not allowed now. */
export function changeLane(dir: -1 | 1): boolean {
  const current = laneAt();
  const target = Math.min(5, Math.max(1, Math.round(drive.to) + dir));
  if (target === Math.round(drive.to)) return false;
  const crossesThrough = (current <= 4 && target === 5) || (current > 4 && target <= 4);
  if (crossesThrough && !canCrossToThrough(drive.s, drive.v * tune.drive.laneChangeS)) return false;
  drive.from = current;
  drive.to = target;
  drive.duration = tune.drive.laneChangeS * Math.max(0.5, Math.abs(target - current));
  drive.t = 0;
  drive.lastLaneChange = drive.time;
  return true;
}

export function step(dt: number) {
  if (drive.frozen) {
    updatePose(0);
    return;
  }
  dt = Math.min(dt, 0.1);
  drive.time += dt;
  const d = tune.drive;

  if (!drive.autopilot && drive.time - drive.lastInput > d.autopilotResumeS) drive.autopilot = true;

  // Speed.
  const min = d.minKmh / 3.6;
  const max = d.maxKmh / 3.6;
  if (drive.pedal > 0) drive.v = Math.min(max, drive.v + d.accel * dt);
  else if (drive.pedal < 0) drive.v = Math.max(min, drive.v - d.brake * dt);
  else if (drive.autopilot) {
    const target = d.autopilotKmh / 3.6;
    const rate = (drive.v < target ? d.accel : d.brake) * 0.5 * dt;
    drive.v += Math.max(-rate, Math.min(rate, target - drive.v));
  }

  // Lane change progress.
  if (drive.from !== drive.to) {
    drive.t = Math.min(1, drive.t + dt / drive.duration);
    if (drive.t >= 1) drive.from = drive.to;
  }

  // Autopilot heads back to the through lane, one lane at a time, where allowed.
  if (drive.autopilot && drive.from === drive.to && drive.to < 5 && drive.time - drive.lastLaneChange > 1.5) {
    changeLane(1);
  }

  drive.s += drive.v * dt;
  updatePose(dt);
}

const fNow: Frame = { p: new Vector3(), t: new Vector3(), r: new Vector3(), u: new Vector3() };
const fNext: Frame = { p: new Vector3(), t: new Vector3(), r: new Vector3(), u: new Vector3() };
const pNow = new Vector3();
const pNext = new Vector3();
const fwd = new Vector3();
const right = new Vector3();
const up = new Vector3();
const basis = new Matrix4();
const target = new Quaternion();
const eye = new Matrix4();
const LOOK = 0.25;

/** Where the car is and which way it points, from the road, the lane and the lane change. */
function updatePose(dt: number) {
  const s = drive.s;
  const lane = laneAt();
  const now = lanePosition(lane, s);
  frameAt(s, fNow);
  pNow.copy(fNow.p).addScaledVector(fNow.r, now.x).addScaledVector(fNow.u, now.y);

  // Heading: toward where the car will be a moment from now (lane change and slip road included).
  const ahead = Math.max(1, drive.v * LOOK);
  const next = lanePosition(laneAt(ahead / Math.max(drive.v, 0.1)), s + ahead);
  frameAt(s + ahead, fNext);
  pNext.copy(fNext.p).addScaledVector(fNext.r, next.x).addScaledVector(fNext.u, next.y);
  fwd.subVectors(pNext, pNow).normalize();
  right.crossVectors(fwd, fNow.u).normalize();
  up.crossVectors(right, fwd);
  basis.makeBasis(right, up, fwd.clone().negate());
  target.setFromRotationMatrix(basis);

  const lag = tune.motion.followLagS;
  if (!drive.attitudeReady || dt === 0 || lag <= 0) {
    drive.attitude.copy(target);
    drive.attitudeReady = true;
  } else {
    drive.attitude.slerp(target, 1 - Math.exp(-dt / lag));
  }

  eye.compose(pNow, drive.attitude, new Vector3(1, 1, 1));
  eye.multiply(new Matrix4().makeTranslation(EYE_RIGHT, tune.camera.eyeHeight, 0));
  drive.worldToEye.copy(eye).invert();
}

/** Snapshot for the HUD and cluster. */
export function readout() {
  const ahead = gantryAhead(drive.s);
  return {
    speedKmh: drive.v * 3.6,
    lane: Math.min(5, Math.max(1, Math.round(laneAt()))) as 1 | 2 | 3 | 4 | 5,
    autopilot: drive.autopilot,
    gantryMetres: ahead <= 400 ? ahead : -1,
  };
}

export type DrivePreset = { s: number; kmh: number; from: number; to: number; t: number };

/** Put the car somewhere exactly, for golden frames. */
export function placeCar(p: DrivePreset) {
  drive.s = p.s;
  drive.v = p.kmh / 3.6;
  drive.from = p.from;
  drive.to = p.to;
  drive.t = p.from === p.to ? 1 : p.t;
  drive.duration = tune.drive.laneChangeS * Math.max(0.5, Math.abs(p.to - p.from));
  drive.attitudeReady = false;
  drive.frozen = true;
  updatePose(0);
}
