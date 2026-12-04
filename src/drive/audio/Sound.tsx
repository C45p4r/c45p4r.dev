/**
 * The sound, in a chunk of its own that loads the first time the visitor turns it on
 * (unlock.ts made the AudioContext and the music's element inside their click). Once
 * a frame it brings the music in line with the car's audio unit and the car's own
 * sounds in line with the drive; with the sound off it fades out and lets the context
 * sleep.
 *
 *   music ─────┐
 *   car sounds ┴→ master → limiter → speakers
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { isProductionHost } from '../dev/gate';
import { $sound } from '../state';
import { CarSound } from './engine';
import { Music } from './music';
import { core } from './unlock';

export default function Sound() {
  const rig = useMemo(() => {
    const ctx = core.ctx!;
    const master = ctx.createGain();
    // A limiter, so the music's loudest steps plus the road never clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 4;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    master.connect(limiter).connect(ctx.destination);
    const music = new Music(ctx, core.element!, master);
    const carSound = new CarSound(ctx, master);
    return { ctx, master, limiter, music, carSound, quiet: 0 };
  }, []);

  useEffect(() => {
    if (!isProductionHost() && window.__drive) window.__drive.sound = rig;
    return () => {
      if (window.__drive) delete window.__drive.sound;
      rig.music.dispose();
      rig.carSound.dispose();
      rig.master.disconnect();
      rig.limiter.disconnect();
    };
  }, [rig]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    rig.music.update(dt);
    rig.carSound.update(dt, $sound.get());
    // With the sound off, let the context sleep once everything has faded.
    if ($sound.get()) rig.quiet = 0;
    else if ((rig.quiet += dt) > 0.6 && rig.ctx.state === 'running') void rig.ctx.suspend();
  });

  return null;
}
