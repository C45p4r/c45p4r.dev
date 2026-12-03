/**
 * Greybox road materials: matte values that read at night under the greybox lights,
 * plus emissive lamp heads. Double-sided so swept surfaces never vanish from behind.
 */
import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three/webgpu';

const matte = (hex: string, roughness = 0.95) =>
  new MeshStandardMaterial({ color: new Color(hex), roughness, metalness: 0, side: DoubleSide });

export const roadMat = {
  asphalt: matte('#2e2f35'),
  marking: matte('#c9c9c2', 0.8),
  concrete: matte('#77767a'),
  deckUnder: matte('#34353a'),
  steel: matte('#5d6067', 0.7),
  dark: matte('#141418'),
  cushion: matte('#c99a12', 0.8),
  sodium: new MeshBasicMaterial({ color: new Color('#ffb05a') }),
  led: new MeshBasicMaterial({ color: new Color('#e4ecff') }),
};

export type RoadMaterial = keyof typeof roadMat;
