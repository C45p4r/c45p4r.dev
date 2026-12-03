/**
 * The 3D drive: one canvas, one WebGPURenderer (WebGL 2 fallback), loaded after
 * first paint by Drive.tsx. Everything under here is in the lazy scene chunk.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useStore } from '@nanostores/react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { PCFShadowMap, WebGPURenderer } from 'three/webgpu';
import { DriverCamera } from './camera/DriverCamera';
import { Blockout } from './cabin/Blockout';
import { at } from './cabin/trace';
import { Driving } from './Driving';
import { Post } from './look/Post';
import { Treadmill } from './road/Treadmill';
import { VisorLinks } from './cabin/VisorLinks';
import { visorShapes } from './dev/visorShapes';
import { devToolsAllowed, isProductionHost } from './dev/gate';
import { installProbe, recordFrame } from './dev/probe';
import { applyGoldenPreset, GOLDEN_SETTLE_FRAMES, goldenFrame } from './golden';
import { $driveLive, $renderInfo } from './state';
import { pixelRatioFor, TierGovernor } from './tier';

// R3F hands us its canvas; the DOM typings it was built against differ from ours, so stay loose.
type RendererProps = { canvas: unknown };

async function createRenderer({ canvas }: RendererProps) {
  const forceWebGL = new URLSearchParams(location.search).get('renderer') === 'webgl';
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias: true,
    powerPreference: 'high-performance',
    // The eye is centimetres from the wheel and kilometres from the skyline.
    reversedDepthBuffer: true,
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

/** Applies the quality tier's render resolution and steps down when over budget. */
function Quality() {
  const tier = useStore($renderInfo, { keys: ['tier'] }).tier;
  const setDpr = useThree((s) => s.setDpr);
  const governor = useRef<TierGovernor>(null);
  useEffect(() => {
    governor.current = new TierGovernor();
    governor.current.start();
  }, []);
  useEffect(() => setDpr(pixelRatioFor(tier)), [tier, setDpr]);
  useFrame((_, dt) => {
    governor.current?.sample(dt);
  });
  return null;
}

// Loaded only where dev tools may run, so the panel code never reaches c45p4r.dev.
const DevTools = devToolsAllowed() ? lazy(() => import('./dev/DevTools')) : null;

/**
 * Frame-time probe for tests (not on c45p4r.dev). With `?golden=`, applies the preset
 * and flags `<html data-golden="ready">` once the frame has settled.
 */
function Probe() {
  const frames = useRef(0);
  const golden = useRef(goldenFrame());
  const get = useThree((s) => s.get);
  useEffect(() => {
    installProbe();
    if (window.__drive) {
      window.__drive.three = get;
      window.__drive.visorShapes = () => {
        const { scene, camera, size } = get();
        return visorShapes(scene, camera, size.width, size.height);
      };
      window.__drive.projectPhoto = (px, py, depth) => {
        // Read the camera at call time: DriverCamera replaces R3F's default after mount.
        const { camera, gl } = get();
        const ndc = at(px, py, depth).project(camera);
        const r = gl.domElement.getBoundingClientRect();
        return [r.left + ((ndc.x + 1) / 2) * r.width, r.top + ((1 - ndc.y) / 2) * r.height];
      };
    }
    if (golden.current) applyGoldenPreset();
    return () => {
      delete document.documentElement.dataset.golden;
    };
  }, [get]);
  useFrame((_, dt) => {
    recordFrame(dt);
    if (golden.current && ++frames.current === GOLDEN_SETTLE_FRAMES) {
      document.documentElement.dataset.golden = 'ready';
    }
  });
  return null;
}

/** Greybox lighting: readable clay-like forms for layout review, not the night look. */
function Lighting() {
  return (
    <>
      <hemisphereLight args={['#9aa2bb', '#3a3a42', 2.2]} />
      <directionalLight position={[-2, 3, -4]} intensity={1.8} />
      <directionalLight position={[3, 1.5, 2]} intensity={0.35} />
    </>
  );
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
      {/* The road fades into the night before the last tile ends. */}
      <fog attach="fog" args={['#070A1C', 140, 480]} />
      <Driving />
      <DriverCamera />
      <Quality />
      <Lighting />
      <Treadmill />
      <Blockout />
      <VisorLinks />
      <Post />
      <FirstFrame />
      {!isProductionHost() && <Probe />}
      {DevTools && (
        <Suspense fallback={null}>
          <DevTools />
        </Suspense>
      )}
    </Canvas>
  );
}
