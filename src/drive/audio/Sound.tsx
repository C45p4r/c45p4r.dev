/**
 * The sound, in a chunk of its own that loads the first time the visitor turns it on
 * (unlock.ts made the AudioContext and the music's element inside their click). Once
 * a frame it brings the music in line with the car's audio unit; with the sound off
 * it fades out and lets the context sleep.
 *
 *   music ─┐
 *          ├→ master → speakers
 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { $sound } from '../state';
import { Music } from './music';
import { core } from './unlock';

export default function Sound() {
  const rig = useMemo(() => {
    const ctx = core.ctx!;
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const music = new Music(ctx, core.element!, master);
    return { ctx, master, music, quiet: 0 };
  }, []);

  useEffect(
    () => () => {
      rig.music.dispose();
      rig.master.disconnect();
    },
    [rig],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    rig.music.update(dt);
    // With the sound off, let the context sleep once everything has faded.
    if ($sound.get()) rig.quiet = 0;
    else if ((rig.quiet += dt) > 0.6 && rig.ctx.state === 'running') void rig.ctx.suspend();
  });

  return null;
}
