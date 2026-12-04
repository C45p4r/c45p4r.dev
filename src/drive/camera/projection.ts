/**
 * The driver's-eye lens, matched to Lexus press photo T_12831.
 *
 * - Horizontal FOV stays constant at any aspect ratio; the vertical FOV follows.
 * - The trace maps the photo to a 1440×900 frame with `Y = 26 + 1.0714·y`, so the
 *   photo's optical centre (its middle) sits below screen centre. `shiftY` moves the
 *   optical centre down by that fraction of the frame height, as a lens shift: the
 *   frustum is made asymmetric through the camera's view offset, so verticals stay
 *   true instead of converging as they would if the camera were tilted.
 */
import { MathUtils, PerspectiveCamera } from 'three/webgpu';

export class DriverPerspectiveCamera extends PerspectiveCamera {
  hfovDeg = 79;
  shiftY = 0.0622;
  frameW = 0;
  frameH = 0;
  /** Tells @react-three/fiber not to manage aspect on resize: we do. */
  readonly manual = true;

  constructor() {
    // Far enough for the hills behind Central (about 8 km) and the sky dome around them.
    super(55, 1.6, 0.02, 12000);
  }

  /** Update the lens; recomputes the projection only when something changed. */
  configure(hfovDeg: number, shiftY: number, width: number, height: number): boolean {
    if (hfovDeg === this.hfovDeg && shiftY === this.shiftY && width === this.frameW && height === this.frameH) {
      return false;
    }
    this.hfovDeg = hfovDeg;
    this.shiftY = shiftY;
    this.frameW = width;
    this.frameH = height;
    this.updateProjectionMatrix();
    return true;
  }

  /** Focal length in CSS pixels. */
  get focalPx(): number {
    return this.frameW / 2 / Math.tan(MathUtils.degToRad(this.hfovDeg) / 2);
  }

  /** Optical centre in CSS pixels from the top-left of the canvas. */
  get opticalCentre(): { x: number; y: number } {
    return { x: this.frameW / 2, y: this.frameH / 2 + this.shiftY * this.frameH };
  }

  override updateProjectionMatrix(): void {
    // PerspectiveCamera's constructor calls this before our fields exist.
    if (!this.frameW || !this.frameH) {
      super.updateProjectionMatrix();
      return;
    }
    const W = this.frameW;
    const H = this.frameH;
    const f = this.focalPx;
    const cy = this.opticalCentre.y;
    // A virtual frame centred on the optical axis, tall enough to contain the view.
    const fullH = 2 * Math.max(cy, H - cy);
    this.fov = MathUtils.radToDeg(2 * Math.atan(fullH / 2 / f));
    this.aspect = W / fullH;
    this.view = {
      enabled: true,
      fullWidth: W,
      fullHeight: fullH,
      offsetX: 0,
      offsetY: fullH / 2 - cy,
      width: W,
      height: H,
    };
    super.updateProjectionMatrix();
  }
}
