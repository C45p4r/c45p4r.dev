/**
 * State shared between the Astro pages (HTML, visor, HUD) and the 3D island.
 * Both import this module, so they share one instance in the client bundle.
 *
 * The scene keeps its per-frame simulation in plain objects and publishes a
 * snapshot here a few times a second; nothing here should be written every frame.
 */
import { atom, map } from 'nanostores';

export type PageId = 'home' | 'work' | 'notes' | 'cv' | 'about' | 'contact';
export const PAGE_PATHS: Record<PageId, string> = {
  home: '/',
  work: '/work',
  notes: '/notes',
  cv: '/cv',
  about: '/about',
  contact: '/contact',
};

export function pageFromPath(pathname: string): PageId {
  const first = pathname.replace(/\/+$/, '').split('/')[1] ?? '';
  return (Object.keys(PAGE_PATHS) as PageId[]).find((p) => p !== 'home' && p === first) ?? 'home';
}

/** The page the visitor is on. Set from the URL on every page load. */
export const $page = atom<PageId>(typeof location === 'undefined' ? 'home' : pageFromPath(location.pathname));

/** The visor paper under the pointer or keyboard focus; its 3D paper slides out a little. */
export const $visorHover = atom<PageId | null>(null);

// ---------------------------------------------------------------------------
// View: the 3D drive, or Simple view (Lite: the still poster and plain pages).

export type View = 'drive' | 'simple';
export type ViewReason = '' | 'chosen' | 'reduced-motion' | 'phone' | 'no-webgl';

const VIEW_KEY = 'c45p4r:view';
const root = typeof document === 'undefined' ? null : document.documentElement;

/** Read what the inline head script decided before first paint. */
export const $view = atom<View>(root?.dataset.view === 'simple' ? 'simple' : 'drive');
export const $viewReason = atom<ViewReason>((root?.dataset.viewReason as ViewReason) ?? '');
/** True once the canvas has drawn its first frame (the poster then fades out). */
export const $driveLive = atom(false);
/** True once the cabin (the Blender model, or the code blockout in its place) is in the scene. */
export const $cabinReady = atom(false);
/** True once the cockpit's controls and screens (cockpit/, their own chunk) are live on the cabin model. */
export const $cockpitReady = atom(false);
/**
 * Sound on: the music and the car's own sounds (audio/). Off on every visit until the
 * visitor turns it on with a click or key press (the intro's choice, the phone, the
 * Sound button or M), since browsers only let audio start from one.
 */
export const $sound = atom(false);

function applyViewAttributes() {
  if (!root) return;
  root.dataset.view = $view.get();
  root.dataset.viewReason = $viewReason.get();
  root.dataset.drive = $driveLive.get() ? 'live' : 'loading';
}

/** The visitor picked a view with the Simple view toggle. Remembered for next time. */
export function chooseView(view: View) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Private mode or blocked storage: the choice just isn't remembered.
  }
  $viewReason.set(view === 'simple' ? 'chosen' : '');
  $view.set(view);
}

/** The scene couldn't start (no WebGPU or WebGL 2). Not remembered. */
export function fallBackToSimple(reason: ViewReason) {
  $viewReason.set(reason);
  $view.set('simple');
}

if (root) {
  $view.listen(applyViewAttributes);
  $viewReason.listen(applyViewAttributes);
  $driveLive.listen(applyViewAttributes);
  // The client router replaces <html>'s attributes with the new page's; put ours back.
  document.addEventListener('astro:after-swap', applyViewAttributes);
  document.addEventListener('astro:page-load', () => $page.set(pageFromPath(location.pathname)));
}

// ---------------------------------------------------------------------------
// Drive snapshot for the HUD, cluster readouts and tests.

export type Gear = 'P' | 'R' | 'N' | 'D' | 'B';
export type DriveMode = 'ECO' | 'NORMAL' | 'SPORT';
export type Phase = 'cruise' | 'exiting' | 'parked' | 'rejoining';
/** Lanes are numbered left to right: 1–4 lead to pages, 5 is the through lane. */
export type Lane = 1 | 2 | 3 | 4 | 5;
export const THROUGH_LANE: Lane = 5;
export const LANE_PAGES: Record<Exclude<Lane, 5>, PageId> = { 1: 'work', 2: 'notes', 3: 'cv', 4: 'about' };
/**
 * The lane the car parks in for each page. Contact has no lane (it's only in the
 * visor), so it parks in lane 1, at the kerb, as you would to pull over in HK.
 */
export const PAGE_LANES: Record<Exclude<PageId, 'home'>, Exclude<Lane, 5>> = {
  work: 1,
  notes: 2,
  cv: 3,
  about: 4,
  contact: 1,
};

export const $drive = map({
  speedKmh: 0,
  lane: THROUGH_LANE as Lane,
  gear: 'D' as Gear,
  mode: 'NORMAL' as DriveMode,
  autopilot: true,
  phase: 'cruise' as Phase,
  /** Metres to the next gantry, or -1 when none is ahead in this loop. */
  gantryMetres: -1,
  /** Turn signal for a lane change under way: −1 left, 1 right, 0 none. */
  signal: 0,
});

export type Backend = 'webgpu' | 'webgl' | '';
export type Tier = 'ultra' | 'high' | 'medium';
export const $renderInfo = map({ backend: '' as Backend, tier: 'high' as Tier });
