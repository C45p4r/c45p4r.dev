/**
 * Blockout materials: clay-like matte greys at a few distinct values so parts read
 * apart in review (the real trim is near-black; that comes with the look milestone),
 * plus the emissive pieces (cluster, screens, POWER ring, hazard). No textures.
 */
import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three/webgpu';

// Double-sided: traced slabs come from several projections and some are seen from behind.
const matte = (hex: string, roughness = 0.92, metalness = 0) =>
  new MeshStandardMaterial({ color: new Color(hex), roughness, metalness, side: DoubleSide });

export const mat = {
  /** Dash body, door, console sides. */
  shell: matte('#5c5d64'),
  /** Upper dash surfaces and pillar trim, a step lighter so edges read. */
  shellLight: matte('#74757c'),
  /** Bezels and panels that sit on the shell. */
  panel: matte('#4a4b52'),
  /** Openings: vent throats, slots, recesses. */
  recess: matte('#1e1e22'),
  /** Physical buttons and stalks. */
  button: matte('#8e8f96'),
  /** Leather: knee pads, armrests, wheel rim, door insert (red in the real car). */
  leather: matte('#68696f', 0.85),
  /** Satin-silver trim, the wheel's lower spoke, the shift lever. */
  silver: matte('#b9bdc5', 0.55, 0.15),
  /** Chrome rings and the door handle. */
  chrome: matte('#dfe2e7', 0.35, 0.3),
  /** The white body paint (door mirror housing). */
  paint: matte('#f1f2f4', 0.6),
  /** Dark glass: mirrors, screen faces when off. */
  glass: matte('#171a2a', 0.3),
  /** Headliner and visor. */
  headliner: matte('#808188', 1),
  /** Paper in the visor pouch. */
  paper: matte('#e2dfd6', 1),

  // Emissive parts (unlit).
  screen: new MeshBasicMaterial({ color: new Color('#0f1c38'), side: DoubleSide }),
  powerRing: new MeshBasicMaterial({ color: new Color('#3aa0ff') }),
  hazard: new MeshBasicMaterial({ color: new Color('#c9282f') }),
  readout: new MeshBasicMaterial({ color: new Color('#0c2a3c') }),
  phoneScreen: new MeshBasicMaterial({ color: new Color('#24163a') }),
};
