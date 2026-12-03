/**
 * The persistent 3D island. This module stays tiny: it decides whether the drive
 * can run, waits until the page has painted, and only then loads the scene chunk.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { $view, fallBackToSimple } from './state';
import { loadSceneFonts } from './fonts';

// The scene's canvas textures need their fonts, so both load together.
const DriveCanvas = lazy(() => Promise.all([import('./DriveCanvas'), loadSceneFonts()]).then(([m]) => m));

/** WebGPURenderer needs WebGPU, or WebGL 2 for its automatic fallback. */
function canRender3D(): boolean {
  if ('gpu' in navigator) return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

function afterFirstPaint(run: () => void): () => void {
  let cancelled = false;
  const go = () => {
    if (cancelled) return;
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 800 });
    else setTimeout(run, 50);
  };
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
  return () => {
    cancelled = true;
  };
}

export default function Drive() {
  const view = useStore($view);
  const [painted, setPainted] = useState(false);

  useEffect(() => afterFirstPaint(() => setPainted(true)), []);

  useEffect(() => {
    if (view === 'drive' && painted && !canRender3D()) fallBackToSimple('no-webgl');
  }, [view, painted]);

  if (view !== 'drive' || !painted) return null;
  return (
    <Suspense fallback={null}>
      <DriveCanvas />
    </Suspense>
  );
}
