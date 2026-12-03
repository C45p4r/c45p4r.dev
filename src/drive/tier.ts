/**
 * Quality tiers (docs/brief.md, Quality tiers). M1 is greybox, so the tiers only
 * change render resolution and roadside density; the reflection and lighting
 * differences arrive with the look milestone.
 *
 * - `?tier=ultra|high|medium` forces a tier (golden frames use this).
 * - Otherwise the drive starts at High and drops one tier after 3 s over budget,
 *   never below Medium. Ultra is opt-in until GPU timing can prove the headroom
 *   (rAF timing alone can't see below the display's refresh interval).
 */
import { $renderInfo, type Tier } from './state';

export const TIERS: Record<Tier, { resolution: number; propDensity: number }> = {
  ultra: { resolution: 1, propDensity: 1 },
  high: { resolution: 0.85, propDensity: 1 },
  medium: { resolution: 0.7, propDensity: 0.7 },
};

const ORDER: Tier[] = ['ultra', 'high', 'medium'];

export function forcedTier(): Tier | null {
  if (typeof location === 'undefined') return null;
  const asked = new URLSearchParams(location.search).get('tier');
  return asked && asked in TIERS ? (asked as Tier) : null;
}

/** Device pixel ratio to render at for a tier (capped at 2 so Retina doesn't quadruple cost). */
export function pixelRatioFor(tier: Tier): number {
  const device = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  return Math.min(device, 2) * TIERS[tier].resolution;
}

/**
 * Watches frame times and steps down a tier when the scene stays over budget.
 * Budget: 1.25× the display interval, so a 60 Hz panel trips at about 48 fps.
 */
export class TierGovernor {
  readonly forced = forcedTier();
  private overBudgetFor = 0;
  private interval = 1 / 60;
  private samples: number[] = [];

  /** Call once the scene is mounted (not during render: it writes to a store). */
  start() {
    $renderInfo.setKey('tier', this.forced ?? 'high');
  }

  get tier(): Tier {
    return $renderInfo.get().tier;
  }

  /** Feed the last frame's duration in seconds. Returns true when the tier changed. */
  sample(dt: number): boolean {
    if (dt <= 0 || dt > 0.5) return false; // tab switches, breakpoints
    // Learn the display interval from the fastest recent frames.
    this.samples.push(dt);
    if (this.samples.length > 120) this.samples.shift();
    if (this.samples.length === 120) {
      const sorted = [...this.samples].sort((a, b) => a - b);
      this.interval = Math.max(1 / 240, sorted[12]);
    }
    if (this.forced) return false;
    if (dt > this.interval * 1.25) this.overBudgetFor += dt;
    else this.overBudgetFor = Math.max(0, this.overBudgetFor - dt * 0.5);
    if (this.overBudgetFor < 3) return false;
    this.overBudgetFor = 0;
    const next = ORDER[ORDER.indexOf(this.tier) + 1];
    if (!next) return false;
    $renderInfo.setKey('tier', next);
    return true;
  }
}
