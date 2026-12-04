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
 * Markings follow TPDM Vol. 3 ch. 5 (Road Markings, August 2026 edition) for a
 * 70 km/h trunk road; the clauses are cited beside each value, all kept here.
 */

export const LOOP = 600;
export const GANTRY_S = 330;

/** Expressway lane width (m). */
export const LANE = 3.65;
/** Marginal strip between the edge line and the parapet (m). */
export const MARGIN = 1.0;

export const MARKING = {
  /** Lane line RM 1102, for speed limits of 70 km/h or more: mark, gap, width (m). Table 5.4.2.1. */
  laneMark: 2,
  laneGap: 7,
  laneWidth: 0.1,
  /** Edge line RM 1109: continuous, 100 mm, on the marginal strip against the carriageway edge. Table 5.4.2.7, 5.4.2.30. */
  edgeWidth: 0.1,
  /**
   * Lane-drop line RM 1143, used on expressways where lanes leave as a slip road:
   * 300 mm wide, 1 m mark, 1 m gap, from ahead of the signs up to the nose of the
   * chevrons. 5.4.2.23, Diagrams 5.4.2.4(A) and (B).
   */
  dropMark: 1,
  dropGap: 1,
  dropWidth: 0.3,
  /**
   * Double white lines RM 1001 (TC 501): two continuous 150 mm lines, 100 mm apart,
   * which no one may cross or drive on. Used as a lane divider to stop weaving on the
   * approach to a junction (5.3.2.1–2, 3.4.2.26). Here it runs from the gantry to the
   * split, where the page lanes are committed to the slip road.
   */
  doubleWidth: 0.15,
  doubleGap: 0.1,
  /** Warning line RM 1105 where carriageways merge (70 km/h or more): 6 m mark, 3 m gap, at least 7 marks. Table 5.4.2.3, 5.6.4.10. */
  warnMark: 6,
  warnGap: 3,
  warnWidth: 0.1,
  warnMarks: 7,
  /**
   * Prohibitory chevrons RM 1035 / 1036 (trunk roads, 5.3.2.42): a 90° chevron with
   * its point toward oncoming traffic, inside a continuous outline. Studs go every
   * 6–9 m between each three chevrons (5.5.3.10, Diagram 5.5.3.7), so the pitch is
   * 2–3 m; the stripe width isn't stated, and is 0.46 of the pitch as drawn. Both
   * measured along the road.
   */
  chevronWidth: 1.4,
  chevronSpacing: 3,
  /** The chevron outline, as the 200 mm junction edge line expressways use (5.6.4.5, Diagram 5.6.4.3). */
  goreWidth: 0.2,
} as const;

/** The slip road's split and rejoin, in loop metres. */
export const SPLIT = {
  /**
   * The lane 4 / 5 line becomes the lane-drop line here. On the real road it starts
   * ahead of the advance signs, about a kilometre out; the loop is shorter, so it
   * starts 150 m before the gantry.
   */
  dropFrom: GANTRY_S - 150,
  /**
   * No lane changes across the lane 4 / 5 line from here: it's double white lines up
   * to the split, and the page lanes are committed to the slip road. (TPDM wants them
   * to start at least 100 m after an advance direction sign, 3.4.2.27; the loop puts
   * the one gantry here.)
   */
  solidFrom: GANTRY_S,
  /** The page lanes start to diverge. */
  divergeFrom: 380,
  /** …and are fully apart. */
  divergeTo: 470,
  /** The slip road starts to come back. */
  mergeFrom: 500,
  /** …and has rejoined. */
  mergeTo: 580,
  /** Lane changes across it are allowed again from here (it's a warning line after the merge). */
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
 * What the lane 4 / through-lane line is at s while the decks are together: the
 * ordinary lane line, the lane-drop line on the approach to the gantry, double white
 * lines from the gantry to the split, or warning lines after the rejoin. (Where the
 * decks are apart it's the chevron outline.)
 */
export function throughLine(s: number): 'lane' | 'drop' | 'double' | 'warning' {
  const l = loopS(s);
  if (l >= SPLIT.dropFrom && l < SPLIT.solidFrom) return 'drop';
  if (l >= SPLIT.solidFrom && l < SPLIT.divergeFrom) return 'double';
  if (loopS(l - SPLIT.mergeTo) < MARKING.warnMarks * (MARKING.warnMark + MARKING.warnGap)) return 'warning';
  return 'lane';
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
