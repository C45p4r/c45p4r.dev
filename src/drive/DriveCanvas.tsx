/**
 * The 3D drive: one canvas, one WebGPURenderer (WebGL 2 fallback), loaded after
 * first paint by Drive.tsx. Everything under here is in the lazy scene chunk.
 */
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PCFShadowMap, WebGPURenderer } from 'three/webgpu';
import { $driveLive, $renderInfo } from './state';

// R3F hands us its canvas; the DOM typings it was built against differ from ours, so stay loose.
type RendererProps = { canvas: unknown };

async function createRenderer({ canvas }: RendererProps) {
  const forceWebGL = new URLSearchParams(location.search).get('renderer') === 'webgl';
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias: true,
    powerPreference: 'high-performance',
    forceWebGL,
  });
  await renderer.init();
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl';
  $renderInfo.setKey('backend', backend);
  return renderer;
}

/** Flags the first drawn frame so the poster underneath can fade out. */
function FirstFrame() {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => $driveLive.set(true));
  });
  useEffect(() => () => $driveLive.set(false), []);
  return null;
}

export default function DriveCanvas() {
  return (
    <Canvas
      className="drive-canvas"
      gl={createRenderer}
      // Passed as an object so R3F doesn't pick PCFSoftShadowMap, which WebGPURenderer lacks.
      shadows={{ enabled: false, type: PCFShadowMap }}
      aria-hidden="true"
    >
      <color attach="background" args={['#070A1C']} />
      <FirstFrame />
    </Canvas>
  );
}
