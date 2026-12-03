/**
 * Runs the drive each frame: keyboard input, the simulation step, the readout for the
 * cluster and HUD, and the eye's road feel (micro-vibration, expansion-joint thumps
 * and a small head-turn into lane changes).
 */
import { useFrame } from '@react-three/fiber';
import { useEffect } from 'react';
import { MathUtils } from 'three/webgpu';
import { cameraMotion } from './camera/DriverCamera';
import { JOINTS, placements } from './road/dressing';
import { noise1 } from './rng';
import { changeLane, drive, laneChangeState, readout, step, touch } from './sim';
import { $drive, $view } from './state';
import { tune } from './tunables';

const LEFT = new Set(['a', 'A', 'ArrowLeft']);
const RIGHT = new Set(['d', 'D', 'ArrowRight']);
const GAS = new Set(['w', 'W', 'ArrowUp']);
const BRAKE = new Set(['s', 'S', 'ArrowDown']);

function ignored(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  if ($view.get() !== 'drive') return true;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))) return true;
  return !!document.querySelector('dialog[open]');
}

function useKeyboard() {
  useEffect(() => {
    const held = new Set<string>();
    const pedal = () => {
      drive.pedal = (held.has('gas') ? 1 : 0) - (held.has('brake') ? 1 : 0);
    };
    const down = (e: KeyboardEvent) => {
      if (ignored(e) || drive.frozen) return;
      if (LEFT.has(e.key) || RIGHT.has(e.key)) {
        e.preventDefault();
        touch();
        if (!e.repeat) changeLane(LEFT.has(e.key) ? -1 : 1);
      } else if (GAS.has(e.key) || BRAKE.has(e.key)) {
        e.preventDefault();
        touch();
        held.add(GAS.has(e.key) ? 'gas' : 'brake');
        pedal();
      } else if (e.key === 'Escape') {
        drive.autopilot = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (GAS.has(e.key)) held.delete('gas');
      else if (BRAKE.has(e.key)) held.delete('brake');
      else return;
      pedal();
    };
    const blur = () => {
      held.clear();
      pedal();
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', blur);
    };
  }, []);
}

const vibration = noise1('vibration');
const vibrationRoll = noise1('vibration-roll');
/** Front and rear wheels relative to the eye along the road (m). */
const FRONT_AXLE = 1.1;
const REAR_AXLE = -1.5;

/** Vertical offset from expansion joints the wheels have crossed recently. */
function jointThump(s: number, amplitude: number): number {
  let y = 0;
  for (const { s: j } of placements(JOINTS, s - 4, s + 2)) {
    for (const [axle, gain] of [
      [FRONT_AXLE, 1],
      [REAR_AXLE, 0.7],
    ] as const) {
      const behind = s + axle - j; // metres since this axle crossed the joint
      if (behind < 0 || behind > 3) continue;
      const t = behind / Math.max(drive.v, 1); // seconds since
      y -= amplitude * gain * Math.exp(-t / 0.045) * Math.cos(t * 2 * Math.PI * 9);
    }
  }
  return y;
}

let published = '';

export function Driving() {
  useKeyboard();

  useFrame((_, dt) => {
    step(dt);

    const m = tune.motion;
    if (drive.frozen) {
      Object.assign(cameraMotion, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 });
    } else {
      const speed = Math.min(1, drive.v / (80 / 3.6));
      const tt = drive.time;
      cameraMotion.y = (m.vibrationMm / 1000) * speed * vibration(tt * 23) + jointThump(drive.s, m.thumpMm / 1000);
      cameraMotion.roll = (m.vibrationMm / 1000) * 0.5 * speed * vibrationRoll(tt * 17);
      const lc = laneChangeState();
      cameraMotion.yaw = -lc.dir * MathUtils.degToRad(m.laneLookDeg) * Math.sin(Math.PI * lc.progress);
    }

    const r = readout();
    const key = `${r.speedKmh.toFixed(1)}|${r.lane}|${r.autopilot}|${r.gantryMetres < 0 ? -1 : Math.round(r.gantryMetres)}`;
    if (key !== published) {
      published = key;
      $drive.set({ ...$drive.get(), ...r });
    }
  }, -200);

  return null;
}
