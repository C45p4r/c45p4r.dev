/**
 * One loop of the Island Eastern Corridor westbound, repeated every LOOP metres:
 *
 *    0 ─────────── 330 ──── 380 ───────── 470 ── 500 ────────── 580 ── 600
 *    five lanes    gantry   lanes 1–4 diverge   slip road      rejoin
 *                           as one slip road     (lay-by)
 *
 * Lateral `x` is metres right of the reference line, which is the boundary between
 * lane 4 and the through lane (lane 5). Traffic keeps left: lanes 1–4 lead to pages,
 * lane 5 on the right carries on to Central. After the gantry the four page lanes
 * peel off to the left on their own curve and drop slightly, then come back before
 * the next loop (CLAUDE.md, M1: simple slip road).
 *
 * Marking dimensions below follow UK-derived HK practice and still need checking
 * against TPDM Vol. 3 ch. 5 (Road Markings); they're kept here in one place.
 */

export const LOOP = 600;
export const GANTRY_S = 330;

/** Expressway lane width (m). */
export const LANE = 3.65;
/** Marginal strip between the edge line and the parapet (m). */
export const MARGIN = 1.0;

export const MARKING = {
  /** Broken lane line: mark, gap, width (m). To confirm against TPDM Vol. 3. */
  laneMark: 6,
  laneGap: 12,
  laneWidth: 0.15,
  /** Continuous edge line width (m). */
  edgeWidth: 0.2,
  /** Gore chevrons: stripe width and spacing along the road (m). */
  chevronWidth: 0.6,
  chevronSpacing: 6,
} as const;

/** The slip road's split and rejoin, in loop metres. */
export const SPLIT = {
  /** The lane 4 / 5 line turns continuous here (no more lane changes across it). */
  solidFrom: GANTRY_S,
  /** The page lanes start to diverge. */
  divergeFrom: 380,
  /** …and are fully apart. */
  divergeTo: 470,
  /** The slip road starts to come back. */
  mergeFrom: 500,
  /** …and has rejoined. */
  mergeTo: 580,
  /** Broken line again from here. */
  solidTo: 595,
  /** Lateral separation when fully apart (m), and how far the slip road drops. */
  separation: 7,
  drop: 1.1,
  /** Below this separation the gap between the decks is a painted gore on one deck. */
  goreDeck: 2.5,
} as const;

/**
 * Where the car stops on the slip road to open a page (loop metres): past the split,
 * where the decks are fully apart, before the slip road starts back.
 */
export const LAYBY_S = 485;

export function loopS(s: number): number {
  return ((s % LOOP) + LOOP) % LOOP;
}

export function loopIndex(s: number): number {
  return Math.floor(s / LOOP);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** 0 → 1 as the page lanes diverge, back to 0 as they rejoin. */
export function splitAmount(s: number): number {
  const l = loopS(s);
  return smooth(SPLIT.divergeFrom, SPLIT.divergeTo, l) * (1 - smooth(SPLIT.mergeFrom, SPLIT.mergeTo, l));
}

/** Lateral shift of the page lanes (negative = left). */
export function slipShift(s: number): number {
  return -SPLIT.separation * splitAmount(s);
}

/** Height of the slip road relative to the main deck (m). The drop lags the split slightly. */
export function slipDrop(s: number): number {
  const a = splitAmount(s);
  return -SPLIT.drop * a * a;
}

/** Centre of lane n (1–5, fractional during a lane change) before any split. */
export function laneCentre(lane: number): number {
  return (lane - 4.5) * LANE;
}

/** How much a lane position follows the slip road: lanes 1–4 fully, lane 5 not at all. */
export function slipWeight(lane: number): number {
  return Math.min(1, Math.max(0, 5 - lane));
}

/** Where a car in (possibly fractional) lane `lane` is, at distance s: lateral x and height. */
export function lanePosition(lane: number, s: number): { x: number; y: number } {
  const w = slipWeight(lane);
  return { x: laneCentre(lane) + w * slipShift(s), y: w * slipDrop(s) };
}

/**
 * Can a lane change between lanes 4 and 5 start here and finish before the line turns
 * continuous? `metresNeeded` is how far the car travels during the change.
 */
export function canCrossToThrough(s: number, metresNeeded: number): boolean {
  const l = loopS(s);
  if (l >= SPLIT.solidTo) return l + metresNeeded - LOOP < SPLIT.solidFrom;
  return l + metresNeeded < SPLIT.solidFrom;
}

/** Edges of the decks at s (x of each side's carriageway edge line). */
export function edges(s: number) {
  const shift = slipShift(s);
  return {
    /** Left edge line of lane 1 (moves with the slip road). */
    left: laneCentre(1) - LANE / 2 + shift,
    /** Right edge line of lane 5. */
    right: laneCentre(5) + LANE / 2,
    /** Right edge of lane 4 (moves with the slip road). */
    slipRight: shift,
    /** Gap between lane 4's right edge and lane 5's left edge. */
    separation: -shift,
  };
}

/** Distance to the next gantry ahead (m), wrapping into the next loop. */
export function gantryAhead(s: number): number {
  const l = loopS(s);
  return l <= GANTRY_S ? GANTRY_S - l : LOOP - l + GANTRY_S;
}
