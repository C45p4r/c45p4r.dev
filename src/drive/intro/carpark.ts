/**
 * The car park (brief: First visit: the car park intro): a generic old Hong Kong
 * multi-storey at night, not a real place. Built once in code, in car park coordinates
 * (paths.ts): x east, y up, z south, the car's bay at the origin.
 *
 * - The car's floor: low concrete ceiling and beams, wet concrete with puddles and oil
 *   stains, white bay lines, pillars with yellow-and-black corners and painted level
 *   numbers, bay numbers on the back wall, fluorescent tubes (one buzzing, one dying),
 *   a green exit sign and a speed limit roundel by the ramp.
 * - The spiral ramp down, lit by a few sodium lamps.
 * - The ground floor: the exit lane, its barrier and pay station, the exit framed
 *   against the street.
 * - The street: wet asphalt, double yellow lines at the kerb, sodium street lamps, the
 *   shops and neon across the road and along it.
 *
 * Signs are text only (no pictograms, nothing human), in the scene's sign fonts; the
 * parking "P" and the speed limit follow the Transport Department's shapes. Everything
 * here is lit by light.ts, and the bright parts show in the wet floor (REFLECT layer).
 */
import {
  float,
  fract,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  rand,
  screenUV,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  LinearMipmapLinearFilter,
  type Material,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  type Node,
  type Object3D,
  SRGBColorSpace,
  Vector3,
} from 'three/webgpu';
import { SIGN_CJK, SIGN_LATIN } from '../fonts';
import { reflectionSize, reflectionTarget, REFLECT } from '../look/wet';
import { rng } from '../rng';
import { parkLight } from './light';
import { BARRIER_Z, EXIT_X, FACADE_Z, RAMP, STOREY, STREET_Z } from './paths';
import { type V3, Writer } from './writer';

/** Clear height under the ceiling on each floor (m). */
const CLEAR = 2.6;
/** Where the tubes hang (m above each floor). */
const HANG = CLEAR - 0.24;
const GROUND = -STOREY;
/** The car's floor: x and z extents, the aisle's z extents. */
const L1 = { x0: -14, x1: 8.75, z0: FACADE_Z, z1: 2.6, a0: -8.6, a1: -2.4 };
/** The ramp's lane: inner and outer radius. */
const RAMP_IN = RAMP.radius - 1.9;
const RAMP_OUT = RAMP.radius + 1.9;
/** The ground floor's exit lane. */
const G = { x0: EXIT_X - 1.9, x1: EXIT_X + 4.1, z1: 0 };
/** The exit opening in the north face. */
const OPENING = { x0: EXIT_X - 1.6, x1: EXIT_X + 1.6, y1: GROUND + 2.3 };
const STREET = { kerb: -16.5, far: -26, farWall: -29, x0: -60, x1: 60 };

export type LightKind = 'tube' | 'sodium' | 'neon' | 'shop';
export type Flicker = 'steady' | 'buzz' | 'dying';

/** A light in the car park (car park coordinates); light.ts takes the best few each frame. */
export type ParkLight = {
  kind: LightKind;
  p: Vector3;
  /** Linear colour times strength. */
  color: Color;
  aim: Vector3;
  beam: number;
  flicker: Flicker;
  /** The lamp's own glowing part, dimmed with its flicker. */
  glow?: { color: { value: Color }; base: Color };
  /** Current level (flicker), set by Intro.tsx. */
  level: number;
};

const DOWN = new Vector3(0, -1, 0);
const linear = (hex: string, k = 1) => new Color(hex).multiplyScalar(k);

// ---------------------------------------------------------------------------
// Materials.

function lit(hex: string, roughness: number, metalness = 0, albedo?: Node<'vec3'>, rough?: Node<'float'>): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ color: new Color(hex), roughness, metalness, side: DoubleSide });
  const a = albedo ?? vec3(new Color(hex).r, new Color(hex).g, new Color(hex).b);
  if (albedo) m.colorNode = albedo;
  if (rough) m.roughnessNode = rough;
  m.emissiveNode = parkLight(a, rough ?? roughness, metalness);
  return m;
}

const reflection = texture(reflectionTarget.texture);
const TAPS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const WEIGHTS = TAPS.map((t) => Math.exp(-2.2 * t * t));
const WSUM = WEIGHTS.reduce((a, b) => a + b, 0);

/** The floor's reflection (drawn by Intro.tsx into the road's reflection target), streaked a little, by Fresnel. */
function floorReflection(puddle: Node<'float'>): Node<'vec3'> {
  const base = screenUV.flipX();
  const reach = mix(float(0.03), float(0.008), puddle);
  // As the road (look/wet.ts): each tap blurred about as far as the next, and jittered, so they run together.
  const spacing = 2 / (TAPS.length - 1);
  const gap = reach
    .mul(reflectionSize.y)
    .mul(spacing / 2)
    .max(1);
  const blur = gap.log2().add(1);
  const jitter = rand(screenUV).sub(0.5).mul(spacing);
  let sum: Node<'vec3'> = vec3(0);
  TAPS.forEach((t, i) => {
    sum = sum.add(
      reflection
        .sample(base.add(vec2(0, reach.mul(jitter.add(t)))))
        .level(blur)
        .rgb.mul(WEIGHTS[i] / WSUM),
    );
  });
  const nv = normalView.dot(positionViewDirection).abs().clamp(0, 1);
  const fresnel = float(0.06).add(float(0.94).mul(float(1).sub(nv).pow(4)));
  return sum.mul(fresnel);
}

/** Wet concrete or asphalt: puddles (glossy, darker, reflecting), and on the car park floors oil stains in the bays. */
function wetFloor(hex: string, puddles: number, stains: boolean): MeshStandardNodeMaterial {
  const p = positionGeometry;
  const broad = mx_noise_float(vec3(p.x.mul(0.31), p.z.mul(0.31), 2.3));
  const fine = mx_noise_float(vec3(p.x.mul(1.9), p.z.mul(1.9), 5.1));
  const grit = mx_noise_float(vec3(p.x.mul(9.0), p.z.mul(9.0), 1.1));
  const puddle = smoothstep(puddles, puddles + 0.1, broad.add(fine.mul(0.25)));
  let oil: Node<'float'> = float(0);
  if (stains) {
    // Under where engines stand, in the middle of each bay of both rows.
    const bayX = fract(p.x.div(2.5).add(0.5)).sub(0.5).abs();
    const rowA = step(-1.6, p.z).mul(step(p.z, 1.6));
    const rowB = step(-12.6, p.z).mul(step(p.z, -9.6));
    const blot = smoothstep(0.05, 0.45, mx_noise_float(vec3(p.x.mul(1.3), p.z.mul(1.3), 8.8)));
    oil = float(1)
      .sub(smoothstep(0.12, 0.28, bayX))
      .mul(rowA.add(rowB))
      .mul(blot);
  }
  const c = new Color(hex);
  const albedo = vec3(c.r, c.g, c.b)
    .mul(fine.mul(0.1).add(grit.mul(0.05)).add(0.88))
    .mul(mix(float(1), float(0.58), puddle))
    .mul(mix(float(1), float(0.35), oil));
  const rough = mix(mix(float(0.86), float(0.05), puddle), float(0.32), oil);
  const m = new MeshStandardNodeMaterial({ color: c, roughness: 0.8, side: DoubleSide });
  m.colorNode = albedo;
  m.roughnessNode = rough;
  m.emissiveNode = parkLight(albedo, rough).add(floorReflection(puddle).mul(mix(float(0.15), float(1.5), puddle)));
  return m;
}

/** Concrete walls: painted grey-green to waist height on each floor, bare above. */
function walls(): MeshStandardNodeMaterial {
  const y = positionGeometry.y;
  const local = fract(y.div(STOREY)).mul(STOREY);
  const band = float(1).sub(step(1.1, local));
  const stain = mx_noise_float(vec3(positionGeometry.x.mul(0.6), y.mul(1.4), positionGeometry.z.mul(0.6)))
    .mul(0.12)
    .add(0.94);
  const albedo = mix(vec3(0.33, 0.33, 0.31), vec3(0.09, 0.15, 0.12), band).mul(stain);
  return lit('#55554f', 0.9, 0, albedo);
}

/** The ceiling: bare concrete, lit from below by the tubes and by what the floor and walls bounce up. */
function ceiling(): MeshStandardNodeMaterial {
  const m = lit('#8f8f89', 0.95);
  const c = new Color('#8f8f89');
  m.emissiveNode = (m.emissiveNode as Node<'vec3'>).add(vec3(c.r, c.g, c.b).mul(vec3(0.05, 0.056, 0.06)));
  return m;
}

/** Pillars: bare concrete, with yellow-and-black hazard stripes to 1.2 m on each floor. */
function pillars(): MeshStandardNodeMaterial {
  const p = positionGeometry;
  const local = fract(p.y.div(STOREY)).mul(STOREY);
  const low = float(1).sub(step(1.2, local));
  const stripe = step(0.5, fract(p.x.add(p.z).add(p.y).mul(2.6)));
  const hazard = mix(vec3(0.02, 0.02, 0.02), vec3(0.72, 0.52, 0.02), stripe);
  const albedo = mix(vec3(0.36, 0.36, 0.34), hazard, low);
  return lit('#5c5c58', 0.85, 0, albedo);
}

/** The barrier's arm: red and white bands along it. */
function boom(): MeshStandardNodeMaterial {
  const band = step(0.5, fract(positionGeometry.x.mul(1.6)));
  return lit('#c0c0c0', 0.5, 0, mix(vec3(0.62, 0.03, 0.03), vec3(0.75, 0.75, 0.72), band));
}

function glowing(hex: string, k = 1) {
  const base = linear(hex, k);
  const color = uniform(base.clone());
  const m = new MeshBasicNodeMaterial({ side: DoubleSide });
  m.colorNode = color;
  return { m, color, base };
}

// ---------------------------------------------------------------------------
// Signs and painted labels: one canvas.

const ATLAS = 1024;
type Cell = { x: number; y: number; w: number; h: number };
const CELLS = {
  exit: { x: 0, y: 0, w: 512, h: 128 },
  park: { x: 512, y: 0, w: 128, h: 128 },
  level1: { x: 640, y: 0, w: 256, h: 128 },
  speed: { x: 896, y: 0, w: 128, h: 128 },
  levelG: { x: 0, y: 128, w: 256, h: 128 },
  carPark: { x: 256, y: 128, w: 512, h: 128 },
  pay: { x: 768, y: 128, w: 256, h: 128 },
  bays: { x: 0, y: 256, w: 100, h: 128 },
  neon0: { x: 0, y: 384, w: 128, h: 384 },
  neon1: { x: 128, y: 384, w: 128, h: 384 },
  neon2: { x: 256, y: 384, w: 128, h: 384 },
  neon3: { x: 384, y: 384, w: 384, h: 128 },
  neon4: { x: 384, y: 512, w: 384, h: 128 },
  neon5: { x: 384, y: 640, w: 384, h: 128 },
} satisfies Record<string, Cell>;

const BAY_NUMBERS = 10;
const bayCell = (i: number): Cell => ({ ...CELLS.bays, x: CELLS.bays.x + i * CELLS.bays.w });
const NEON = [
  { cell: CELLS.neon0, text: '茶餐廳', hue: '#ff2d3c', vertical: true },
  { cell: CELLS.neon1, text: '大藥房', hue: '#2ee07a', vertical: true },
  { cell: CELLS.neon2, text: '酒家', hue: '#ff2e88', vertical: true },
  { cell: CELLS.neon3, text: '粥麵 CONGEE', hue: '#ffc21a', vertical: false },
  { cell: CELLS.neon4, text: '眼鏡 OPTICAL', hue: '#22b8ff', vertical: false },
  { cell: CELLS.neon5, text: '海鮮酒家', hue: '#ff2d3c', vertical: false },
] as const;

function drawAtlas(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, ATLAS, ATLAS);
  const box = (c: Cell, fill: string, radius = 10) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8, radius);
    ctx.fill();
  };
  const text = (s: string, x: number, y: number, size: number, font: string, fill: string, weight = 700) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  };

  // Exit: white on green, Chinese then English, the arrow pointing the way.
  const e = CELLS.exit;
  box(e, '#0b7a42', 8);
  text('出口', e.x + 120, e.y + 64, 64, SIGN_CJK, '#fff', 700);
  text('EXIT', e.x + 290, e.y + 66, 58, SIGN_LATIN, '#fff', 700);
  text('→', e.x + 430, e.y + 62, 72, SIGN_LATIN, '#fff', 600);

  // Parking: the white P on blue.
  const k = CELLS.park;
  box(k, '#1d4f9c', 12);
  text('P', k.x + 64, k.y + 68, 96, SIGN_LATIN, '#fff', 700);

  // Level numbers, painted yellow on a black band, both floors.
  for (const [c, en, zh] of [
    [CELLS.level1, '1/F', '一樓'],
    [CELLS.levelG, 'G/F', '地下'],
  ] as const) {
    box(c, '#111', 4);
    text(en, c.x + 90, c.y + 66, 66, SIGN_LATIN, '#f2c21a', 800);
    text(zh, c.x + 190, c.y + 66, 48, SIGN_CJK, '#f2c21a', 700);
  }

  // Speed limit: a red ring on white, the number in black.
  const v = CELLS.speed;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(v.x + 64, v.y + 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d0141e';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(v.x + 64, v.y + 64, 51, 0, Math.PI * 2);
  ctx.stroke();
  text('10', v.x + 64, v.y + 67, 50, SIGN_LATIN, '#111', 700);

  // The building's name board: black on lit yellow.
  const b = CELLS.carPark;
  box(b, '#f3cf3a', 6);
  // Chinese then English, measured, so the pair sits centred whatever the fallback font's widths.
  ctx.font = `800 70px ${SIGN_CJK}`;
  const zh = ctx.measureText('停車場').width;
  ctx.font = `700 52px ${SIGN_LATIN}`;
  const en = ctx.measureText('CAR PARK').width;
  const x0 = b.x + (b.w - (zh + 34 + en)) / 2;
  text('停車場', x0 + zh / 2, b.y + 66, 70, SIGN_CJK, '#111', 800);
  text('CAR PARK', x0 + zh + 34 + en / 2, b.y + 68, 52, SIGN_LATIN, '#111', 700);

  // The pay station's little screen.
  const s = CELLS.pay;
  box(s, '#0d2c4a', 6);
  text('$ 18', s.x + 128, s.y + 64, 56, SIGN_LATIN, '#9fe0ff', 600);

  // Bay numbers, stencilled white.
  for (let i = 0; i < BAY_NUMBERS; i++) {
    const c = bayCell(i);
    text(String(101 + i), c.x + c.w / 2, c.y + 64, 46, SIGN_LATIN, '#e8e6dc', 700);
  }

  // Neon: coloured tubes on a dark backing.
  for (const n of NEON) {
    const c = n.cell;
    box(c, '#120c10', 8);
    ctx.save();
    ctx.shadowColor = n.hue;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = n.hue;
    ctx.lineWidth = 3;
    ctx.fillStyle = '#fff5f0';
    if (n.vertical) {
      const chars = [...n.text];
      const step = (c.h - 40) / chars.length;
      chars.forEach((ch, i) => {
        ctx.font = `700 ${Math.min(96, step * 0.8)}px ${SIGN_CJK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const y = c.y + 20 + step * (i + 0.5);
        ctx.strokeText(ch, c.x + c.w / 2, y);
        ctx.fillText(ch, c.x + c.w / 2, y);
      });
    } else {
      ctx.font = `700 60px ${SIGN_CJK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(n.text, c.x + c.w / 2, c.y + 66);
      ctx.fillText(n.text, c.x + c.w / 2, c.y + 66);
    }
    ctx.restore();
  }

  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** The shops and flats across the street: shutters, a few lit shopfronts, windows above (some lit). */
function drawFacade(): CanvasTexture {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const r = rng('carpark-facade');
  ctx.fillStyle = '#06070a';
  ctx.fillRect(0, 0, W, H);
  // Street level (the bottom eighth): shopfronts, each lit or shuttered.
  const shopTop = H - 128;
  for (let x = 0; x < W;) {
    const w = r.range(90, 170);
    if (r.chance(0.55)) {
      const g = ctx.createLinearGradient(0, shopTop, 0, H);
      const warm = r.pick(['#ffd9a0', '#fff1d6', '#d6f0ff', '#ffe6b8']);
      g.addColorStop(0, warm);
      g.addColorStop(1, '#3a2a18');
      ctx.fillStyle = g;
      ctx.fillRect(x + 4, shopTop + 22, w - 8, 106);
      // Shelves and goods as dark bars (no people).
      ctx.fillStyle = 'rgba(30,20,10,0.55)';
      for (let y = shopTop + 40; y < H - 10; y += 18) ctx.fillRect(x + 10, y, w - 20, 4);
    } else {
      ctx.fillStyle = '#2b2d30';
      ctx.fillRect(x + 4, shopTop + 22, w - 8, 106);
      ctx.fillStyle = '#1d1f22';
      for (let y = shopTop + 24; y < H; y += 6) ctx.fillRect(x + 4, y, w - 8, 2);
    }
    // The fascia above each shop.
    ctx.fillStyle = r.pick(['#1a1a1a', '#3a0d10', '#0d2a1a', '#2c2410']);
    ctx.fillRect(x + 2, shopTop, w - 4, 20);
    x += w;
  }
  // Flats above: a grid of windows, some lit warm or cool, a few with a TV's blue.
  for (let y = 24; y < shopTop - 40; y += 54) {
    for (let x = 14; x < W - 30; x += 46) {
      const roll = r.float();
      const fill = roll < 0.3 ? r.pick(['#ffd28a', '#ffe7b8', '#cfe6ff', '#fff4dc']) : roll < 0.34 ? '#5a8cff' : '#111318';
      ctx.fillStyle = fill;
      ctx.globalAlpha = roll < 0.34 ? r.range(0.55, 1) : 1;
      ctx.fillRect(x, y, 30, 34);
      ctx.globalAlpha = 1;
      // Air conditioners under some windows.
      if (r.chance(0.35)) {
        ctx.fillStyle = '#2a2c2e';
        ctx.fillRect(x + 2, y + 37, 26, 12);
      }
    }
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------
// Building it.

export type CarPark = {
  group: Group;
  lights: ParkLight[];
  /** The barrier's arm: rotate about z (negative lifts it). */
  boom: Object3D;
  dispose(): void;
};

export function buildCarPark(): CarPark {
  const group = new Group();
  group.name = 'car-park';
  group.matrixAutoUpdate = false;
  const lights: ParkLight[] = [];
  const materials: Material[] = [];
  const textures: CanvasTexture[] = [];
  const keep = <M extends Material>(m: M) => (materials.push(m), m);

  const w = {
    floor: new Writer(),
    ramp: new Writer(),
    street: new Writer(),
    pavement: new Writer(),
    walls: new Writer(),
    ceiling: new Writer(),
    pillars: new Writer(),
    paint: new Writer(),
    yellow: new Writer(),
    metal: new Writer(),
    dark: new Writer(),
  };

  // --- The car's floor -----------------------------------------------------
  w.floor.flat(L1.x0, L1.x1, L1.z0, L1.z1, 0);
  w.floor.flat(L1.x1, RAMP.x, L1.a0, L1.a1, 0);
  w.ceiling.flat(L1.x0, L1.x1, L1.z0, L1.z1, CLEAR, true);
  w.ceiling.flat(L1.x1, RAMP.x, L1.a0, L1.a1, CLEAR, true);
  // Beams across, every three bays (on the pillar lines).
  for (const x of [-11.25, -3.75, 3.75]) w.ceiling.box([x - 0.2, CLEAR - 0.42, L1.z0], [x + 0.2, CLEAR, L1.z1], 'y+');
  // Walls round the floor, facing in.
  w.walls.wall(L1.x0, L1.z1, L1.x1, L1.z1, 0, CLEAR, [0, 0, -1]);
  w.walls.wall(L1.x0, L1.z0, L1.x1, L1.z0, 0, CLEAR, [0, 0, 1]);
  w.walls.wall(L1.x0, L1.z0, L1.x0, L1.z1, 0, CLEAR, [1, 0, 0]);
  w.walls.wall(L1.x1, L1.z0, L1.x1, L1.a0, 0, CLEAR, [-1, 0, 0]);
  w.walls.wall(L1.x1, L1.a1, L1.x1, L1.z1, 0, CLEAR, [-1, 0, 0]);
  w.walls.wall(L1.x1, L1.a0, RAMP.x, L1.a0, 0, CLEAR, [0, 0, 1]);
  w.walls.wall(L1.x1, L1.a1, RAMP.x, L1.a1, 0, CLEAR, [0, 0, -1]);
  w.walls.wall(RAMP.x, L1.a0, RAMP.x, RAMP.z - RAMP_OUT, 0, CLEAR, [-1, 0, 0]);
  w.walls.wall(RAMP.x, RAMP.z - RAMP_IN, RAMP.x, L1.a1, 0, CLEAR, [-1, 0, 0]);
  // A wheel stop in each bay of the car's row, and bay lines in both rows.
  for (let x = -12.5; x <= 7.5; x += 2.5) w.dark.box([x - 0.75, 0, 1.95], [x + 0.75, 0.1, 2.1]);
  for (let x = L1.x0 + 0.25; x <= L1.x1 + 0.01; x += 2.5) {
    w.paint.box([x - 0.05, 0, L1.a1], [x + 0.05, 0.004, L1.z1 - 0.15]);
    w.paint.box([x - 0.05, 0, L1.z0 + 0.15], [x + 0.05, 0.004, L1.a0]);
  }
  // The exit sign's hanger, over the aisle.
  w.metal.box([2.49, CLEAR - 0.23, -5.52], [2.51, CLEAR, -5.48]);
  // Pillars on the aisle's edges, every three bays.
  for (const x of [-11.25, -3.75, 3.75]) {
    for (const z of [L1.a1 - 0.35, L1.a0 + 0.35]) w.pillars.box([x - 0.35, 0, z - 0.35], [x + 0.35, CLEAR, z + 0.35]);
  }

  // --- The spiral ramp -----------------------------------------------------
  const STEPS = 72;
  const turn = RAMP.to - RAMP.from;
  const yAt = (a: number) => (-STOREY * (a - RAMP.from)) / turn;
  const at = (a: number, r: number, y: number): V3 => [RAMP.x + Math.cos(a) * r, y, RAMP.z + Math.sin(a) * r];
  for (let i = 0; i < STEPS; i++) {
    const a0 = RAMP.from + (turn * i) / STEPS;
    const a1 = RAMP.from + (turn * (i + 1)) / STEPS;
    const [y0, y1] = [yAt(a0), yAt(a1)];
    w.ramp.quad(at(a0, RAMP_IN, y0), at(a1, RAMP_IN, y1), at(a1, RAMP_OUT, y1), at(a0, RAMP_OUT, y0), [0, 1, 0]);
    w.ceiling.quad(at(a0, RAMP_IN, y0 + CLEAR), at(a1, RAMP_IN, y1 + CLEAR), at(a1, RAMP_OUT, y1 + CLEAR), at(a0, RAMP_OUT, y0 + CLEAR), [0, -1, 0]);
    const mid = (a0 + a1) / 2;
    const inward: V3 = [-Math.cos(mid), 0, -Math.sin(mid)];
    w.walls.quad(at(a0, RAMP_OUT, y0), at(a1, RAMP_OUT, y1), at(a1, RAMP_OUT, y1 + CLEAR), at(a0, RAMP_OUT, y0 + CLEAR), inward);
    w.walls.quad(at(a0, RAMP_IN, y0), at(a1, RAMP_IN, y1), at(a1, RAMP_IN, y1 + CLEAR), at(a0, RAMP_IN, y0 + CLEAR), [-inward[0], 0, -inward[2]]);
    // A yellow line down the middle of the lane... and kerbs along both walls.
    const lane = (r: number, width: number, wr: Writer) =>
      wr.quad(at(a0, r - width, y0 + 0.004), at(a1, r - width, y1 + 0.004), at(a1, r + width, y1 + 0.004), at(a0, r + width, y0 + 0.004), [0, 1, 0]);
    lane(RAMP_OUT - 0.08, 0.06, w.yellow);
    lane(RAMP_IN + 0.08, 0.06, w.yellow);
  }

  // --- The ground floor ----------------------------------------------------
  w.floor.flat(G.x0, G.x1, FACADE_Z, G.z1, GROUND);
  w.ceiling.flat(G.x0, G.x1, FACADE_Z, G.z1, GROUND + CLEAR, true);
  w.walls.wall(G.x0, FACADE_Z, G.x0, G.z1, GROUND, GROUND + CLEAR, [1, 0, 0]);
  w.walls.wall(G.x1, FACADE_Z, G.x1, -1.2, GROUND, GROUND + CLEAR, [-1, 0, 0]);
  w.walls.wall(RAMP.x - RAMP_IN, -1.2, G.x1, -1.2, GROUND, GROUND + CLEAR, [0, 0, -1]);
  w.walls.wall(RAMP.x - RAMP_IN, -1.2, RAMP.x - RAMP_IN, G.z1, GROUND, GROUND + CLEAR, [-1, 0, 0]);
  // The north wall inside, round the exit.
  const north = (xa: number, xb: number, ya: number, yb: number, facing: V3) => w.walls.wall(xa, FACADE_Z, xb, FACADE_Z, ya, yb, facing);
  north(G.x0, OPENING.x0, GROUND, GROUND + CLEAR, [0, 0, 1]);
  north(OPENING.x1, G.x1, GROUND, GROUND + CLEAR, [0, 0, 1]);
  north(OPENING.x0, OPENING.x1, OPENING.y1, GROUND + CLEAR, [0, 0, 1]);
  w.pillars.box([G.x0, GROUND, -6.2], [G.x0 + 0.5, GROUND + CLEAR, -5.6]);
  // The pay station's island, kerbed in yellow, with the barrier's post and the machine on it.
  const island = { x0: EXIT_X + 2.15, x1: G.x1, z0: BARRIER_Z - 1.6, z1: BARRIER_Z + 1.4 };
  w.yellow.box([island.x0, GROUND, island.z0], [island.x1, GROUND + 0.15, island.z1]);
  w.metal.box([island.x0 + 0.1, GROUND + 0.15, BARRIER_Z - 0.15], [island.x0 + 0.4, GROUND + 1.05, BARRIER_Z + 0.15]);
  w.metal.box([island.x0 + 0.75, GROUND + 0.15, BARRIER_Z + 0.35], [island.x0 + 1.35, GROUND + 1.65, BARRIER_Z + 0.85]);
  // Lane lines through the barrier.
  w.paint.box([EXIT_X - 0.06, GROUND, BARRIER_Z - 0.1], [EXIT_X + 1.9, GROUND + 0.004, BARRIER_Z + 0.1]);

  // --- The building's north face and the street ---------------------------
  const facadeTop = 7.5;
  const face = (xa: number, xb: number, ya: number, yb: number) => w.walls.wall(xa, FACADE_Z - 0.3, xb, FACADE_Z - 0.3, ya, yb, [0, 0, -1]);
  face(-40, OPENING.x0, GROUND, facadeTop);
  face(OPENING.x1, 40, GROUND, facadeTop);
  face(OPENING.x0, OPENING.x1, OPENING.y1, facadeTop);
  // The opening's reveals.
  w.walls.wall(OPENING.x0, FACADE_Z - 0.3, OPENING.x0, FACADE_Z, GROUND, OPENING.y1, [1, 0, 0]);
  w.walls.wall(OPENING.x1, FACADE_Z - 0.3, OPENING.x1, FACADE_Z, GROUND, OPENING.y1, [-1, 0, 0]);
  w.walls.quad(
    [OPENING.x0, OPENING.y1, FACADE_Z - 0.3],
    [OPENING.x1, OPENING.y1, FACADE_Z - 0.3],
    [OPENING.x1, OPENING.y1, FACADE_Z],
    [OPENING.x0, OPENING.y1, FACADE_Z],
    [0, -1, 0],
  );
  // Pavements (dropped at the exit) and the road.
  const kerbH = 0.12;
  for (const [xa, xb] of [
    [STREET.x0, OPENING.x0 - 0.6],
    [OPENING.x1 + 0.6, STREET.x1],
  ]) {
    w.pavement.box([xa, GROUND, STREET.kerb], [xb, GROUND + kerbH, FACADE_Z - 0.3], 'y-');
  }
  w.pavement.flat(OPENING.x0 - 0.6, OPENING.x1 + 0.6, STREET.kerb, FACADE_Z - 0.3, GROUND + 0.002);
  w.pavement.box([STREET.x0, GROUND, STREET.farWall], [STREET.x1, GROUND + kerbH, STREET.far], 'y-');
  w.street.flat(STREET.x0, STREET.x1, STREET.far, STREET.kerb, GROUND);
  // Double yellow lines along our kerb, and the dashed white line down the middle.
  for (const dz of [-0.12, -0.3]) {
    for (const [xa, xb] of [
      [STREET.x0, OPENING.x0 - 1.5],
      [OPENING.x1 + 1.5, STREET.x1],
    ]) {
      w.yellow.flat(xa, xb, STREET.kerb + dz - 0.05, STREET.kerb + dz + 0.05, GROUND + 0.004);
    }
  }
  const middle = (STREET.kerb + STREET.far) / 2;
  for (let x = STREET.x0; x < STREET.x1; x += 6) w.paint.flat(x, x + 3, middle - 0.06, middle + 0.06, GROUND + 0.004);
  // The buildings across the road.
  w.dark.wall(STREET.x0, STREET.farWall, STREET.x1, STREET.farWall, GROUND, 40, [0, 0, 1]);

  // Street lamps on our kerb.
  const lampHeads: Vector3[] = [];
  for (const x of [-9, 15]) {
    const z = STREET.kerb + 0.5;
    w.metal.box([x - 0.08, GROUND, z - 0.08], [x + 0.08, GROUND + 6.4, z + 0.08]);
    w.metal.box([x - 0.06, GROUND + 6.3, z - 1.6], [x + 0.06, GROUND + 6.42, z]);
    lampHeads.push(new Vector3(x, GROUND + 6.22, z - 1.5));
  }

  // --- Meshes --------------------------------------------------------------
  const add = (writer: Writer, material: Material, reflects = false) => {
    if (writer.empty) return null;
    const mesh = new Mesh(writer.build(), material);
    mesh.matrixAutoUpdate = false;
    if (reflects) mesh.layers.enable(REFLECT);
    group.add(mesh);
    return mesh;
  };
  add(w.floor, keep(wetFloor('#57585a', 0.22, true)));
  // The ramp is under cover all the way down: dry.
  add(w.ramp, keep(lit('#4a4a48', 0.78)));
  add(w.street, keep(wetFloor('#232427', -0.05, false)));
  add(w.pavement, keep(lit('#4b4a47', 0.8)));
  add(w.walls, keep(walls()), true);
  add(w.ceiling, keep(ceiling()));
  add(w.pillars, keep(pillars()), true);
  add(w.paint, keep(lit('#c9c7bd', 0.55)));
  add(w.yellow, keep(lit('#c9a019', 0.55)), true);
  add(w.metal, keep(lit('#6c7074', 0.45, 0.6)), true);
  add(w.dark, keep(lit('#141518', 0.9)));

  // The barrier's arm, pivoting on its post.
  const armWriter = new Writer();
  const armLength = island.x0 + 0.25 - (EXIT_X - 1.75);
  armWriter.box([-armLength, -0.05, -0.04], [0, 0.05, 0.04]);
  const arm = new Mesh(armWriter.build(), keep(boom()));
  arm.position.set(island.x0 + 0.25, GROUND + 1.0, BARRIER_Z);
  arm.layers.enable(REFLECT);
  group.add(arm);

  // --- Signs and labels ----------------------------------------------------
  const atlas = drawAtlas();
  textures.push(atlas);
  const signLit = keep(new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true }));
  signLit.colorNode = texture(atlas, uv()).rgb.mul(1.6);
  signLit.opacityNode = texture(atlas, uv()).a;
  const neonLit = keep(new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true }));
  neonLit.colorNode = texture(atlas, uv()).rgb.mul(3.2);
  neonLit.opacityNode = texture(atlas, uv()).a;
  const paintTex = texture(atlas, uv());
  const painted = keep(new MeshStandardNodeMaterial({ side: DoubleSide, transparent: true, roughness: 0.8 }));
  painted.colorNode = paintTex.rgb;
  painted.opacityNode = paintTex.a;
  painted.emissiveNode = parkLight(paintTex.rgb, 0.8);

  const signs = { lit: new Writer(), neon: new Writer(), paint: new Writer() };
  /** A label on a plane: centre, size (w, h), facing (one of the axes, in xz), from an atlas cell. */
  const label = (wr: Writer, cell: Cell, c: V3, width: number, height: number, facing: V3) => {
    const [u0, u1] = [cell.x / ATLAS, (cell.x + cell.w) / ATLAS];
    const [v0, v1] = [1 - (cell.y + cell.h) / ATLAS, 1 - cell.y / ATLAS];
    // Right-hand direction as seen from the front.
    const rx = facing[2];
    const rz = -facing[0];
    const hx = (rx * width) / 2;
    const hz = (rz * width) / 2;
    const [x, y, z] = c;
    wr.quad([x - hx, y - height / 2, z - hz], [x + hx, y - height / 2, z + hz], [x + hx, y + height / 2, z + hz], [x - hx, y + height / 2, z - hz], undefined, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]);
  };

  // Bay numbers on the back wall, above each bay of the car's row.
  for (let i = 0; i < BAY_NUMBERS; i++) {
    const x = -12.5 + i * 2.5;
    if (x > 7.6) break;
    label(signs.paint, bayCell(i), [x, 1.7, L1.z1 - 0.01], 0.62, 0.8, [0, 0, -1]);
  }
  // Level numbers on the pillars (both aisle faces) and on the ground floor.
  for (const x of [-11.25, -3.75, 3.75]) {
    label(signs.paint, CELLS.level1, [x, 1.75, L1.a1 - 0.71], 0.62, 0.31, [0, 0, -1]);
    label(signs.paint, CELLS.level1, [x, 1.75, L1.a0 + 0.71], 0.62, 0.31, [0, 0, 1]);
  }
  label(signs.paint, CELLS.levelG, [G.x0 + 0.51, GROUND + 1.75, -5.9], 0.5, 0.25, [1, 0, 0]);
  // Exit signs: hanging over the aisle toward the ramp, and over the way out inside.
  label(signs.lit, CELLS.exit, [2.5, CLEAR - 0.38, -5.5], 1.2, 0.3, [-1, 0, 0]);
  label(signs.lit, CELLS.exit, [EXIT_X, OPENING.y1 + 0.12, FACADE_Z + 0.02], 1.2, 0.3, [0, 0, 1]);
  // The speed limit by the ramp's mouth.
  label(signs.paint, CELLS.speed, [L1.x1 + 0.4, 1.6, L1.a1 - 0.01], 0.45, 0.45, [0, 0, -1]);
  // The pay station's screen.
  label(signs.lit, CELLS.pay, [island.x0 + 0.74, GROUND + 1.25, BARRIER_Z + 0.6], 0.36, 0.18, [-1, 0, 0]);
  // Outside: the building's name board and the P over the exit.
  label(signs.lit, CELLS.carPark, [EXIT_X, GROUND + 3.3, FACADE_Z - 0.32], 3.2, 0.8, [0, 0, -1]);
  label(signs.lit, CELLS.park, [EXIT_X + 2.4, GROUND + 3.3, FACADE_Z - 0.32], 0.8, 0.8, [0, 0, -1]);
  lights.push(light('shop', new Vector3(EXIT_X, GROUND + 3.0, FACADE_Z - 1.2), linear('#ffd75a', 3), new Vector3(0, 0, -1), 0.6));

  // Neon across the street and along this side, projecting over the pavements.
  const neonSpots: [number, number, number, number, boolean][] = [
    // x, z, y, which sign, across the road (else on this side)
    [-6, STREET.farWall + 0.9, 1.9, 0, true],
    [3.5, STREET.farWall + 0.9, 2.3, 1, true],
    [12, STREET.farWall + 0.9, 1.7, 2, true],
    [-16, FACADE_Z - 1.0, 1.4, 3, false],
    [19, FACADE_Z - 1.0, 1.6, 4, false],
    [27, FACADE_Z - 1.0, 1.4, 5, false],
  ];
  for (const [x, z, y, i, across] of neonSpots) {
    const n = NEON[i];
    const height = n.vertical ? 3.0 : 0.9;
    const width = n.vertical ? 1.0 : 2.7;
    if (n.vertical) {
      // Projecting signs read from along the street: both faces.
      label(signs.neon, n.cell, [x, GROUND + y + height / 2, z], width, height, [1, 0, 0]);
      label(signs.neon, n.cell, [x, GROUND + y + height / 2, z], width, height, [-1, 0, 0]);
    } else {
      label(signs.neon, n.cell, [x, GROUND + y + height / 2, z + (across ? 0 : 0.6)], width, height, across ? [0, 0, 1] : [0, 0, -1]);
    }
    lights.push(light('neon', new Vector3(x, GROUND + y + height / 2, z + (across ? 1.2 : -1.2)), linear(n.hue, 2.4), DOWN, 0));
  }

  add(signs.paint, painted);
  const litMesh = add(signs.lit, signLit, true);
  const neonMesh = add(signs.neon, neonLit, true);
  if (litMesh) litMesh.renderOrder = 2;
  if (neonMesh) neonMesh.renderOrder = 2;

  // The shops and flats across the road, lit from within.
  const facadeTex = drawFacade();
  textures.push(facadeTex);
  const facadeLit = keep(new MeshBasicNodeMaterial({ side: DoubleSide }));
  facadeLit.colorNode = texture(facadeTex, uv()).rgb.mul(0.9);
  const facadeW = new Writer();
  facadeW.quad(
    [STREET.x0, GROUND, STREET.farWall + 0.02],
    [STREET.x1, GROUND, STREET.farWall + 0.02],
    [STREET.x1, GROUND + 30, STREET.farWall + 0.02],
    [STREET.x0, GROUND + 30, STREET.farWall + 0.02],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  add(facadeW, facadeLit, true);
  // The shopfronts' glow on the far pavement and the road.
  for (const x of [-20, -8, 4, 16, 28])
    lights.push(light('shop', new Vector3(x, GROUND + 1.6, STREET.farWall + 1.5), linear('#ffd9a8', 1.6), new Vector3(0, -0.3, 1).normalize(), 0.5));

  // --- Lamps ---------------------------------------------------------------
  const tubeGeometry = new Writer();
  tubeGeometry.box([-0.6, -0.018, -0.018], [0.6, 0.018, 0.018]);
  const tubeShape = tubeGeometry.build();
  const housing = new Writer();
  housing.box([-0.64, 0.018, -0.07], [0.64, 0.06, 0.07]);
  // Hung a little below the ceiling on two rods.
  for (const x of [-0.45, 0.45]) housing.box([x - 0.006, 0.06, -0.006], [x + 0.006, CLEAR - HANG, 0.006], 'y-');
  const housingShape = housing.build();
  const housingMat = keep(lit('#8a8c88', 0.5, 0.3));
  const tube = (x: number, y: number, z: number, flicker: Flicker, alongZ = false) => {
    const g = glowing('#eef6ff', 3.2);
    keep(g.m);
    const t = new Mesh(tubeShape, g.m);
    const h = new Mesh(housingShape, housingMat);
    for (const o of [t, h]) {
      o.position.set(x, y, z);
      if (alongZ) o.rotation.y = Math.PI / 2;
      group.add(o);
    }
    t.layers.enable(REFLECT);
    lights.push({ ...light('tube', new Vector3(x, y - 0.03, z), linear('#dfeeff', 3.4), DOWN, 1, flicker), glow: { color: g.color, base: g.base } });
  };
  // The car's floor: down the aisle, and over both rows of bays.
  const aisle = (L1.a0 + L1.a1) / 2;
  for (const x of [-12, -7, -2, 3, 7.5]) tube(x, HANG, aisle, x === -7 ? 'dying' : x === -2 ? 'buzz' : 'steady');
  for (const x of [-6.25, 0, 6.25]) tube(x, HANG, 0.9, 'steady');
  for (const x of [-6.25, 0, 6.25]) tube(x, HANG, -11, x === 6.25 ? 'buzz' : 'steady');
  // The ground floor.
  for (const z of [-2.5, -7, -11.6]) tube(EXIT_X + 0.6, GROUND + HANG, z, 'steady', true);

  // Sodium lamps on the ramp's outer wall.
  const sodiumShape = new Writer();
  sodiumShape.box([-0.16, -0.06, -0.08], [0.16, 0.06, 0.08]);
  const sodiumGeo = sodiumShape.build();
  for (const a of [-0.35, 0.75, 1.9, 2.8]) {
    const r = RAMP_OUT - 0.12;
    const y = yAt(a) + CLEAR - 0.35;
    const g = glowing('#ff9a2a', 3.6);
    keep(g.m);
    const head = new Mesh(sodiumGeo, g.m);
    head.position.set(RAMP.x + Math.cos(a) * r, y, RAMP.z + Math.sin(a) * r);
    head.rotation.y = -a;
    head.layers.enable(REFLECT);
    group.add(head);
    const inward = new Vector3(-Math.cos(a), -0.8, -Math.sin(a)).normalize();
    lights.push({ ...light('sodium', head.position.clone(), linear('#ff9532', 4.5), inward, 1), glow: { color: g.color, base: g.base } });
  }
  // Street lamps.
  for (const p of lampHeads) {
    const g = glowing('#ffb04a', 5);
    keep(g.m);
    const head = new Mesh(sodiumGeo, g.m);
    head.position.copy(p);
    head.scale.set(1.6, 1, 2.2);
    head.layers.enable(REFLECT);
    group.add(head);
    lights.push({ ...light('sodium', p.clone(), linear('#ff9a3c', 26), DOWN, 1), glow: { color: g.color, base: g.base } });
  }

  return {
    group,
    lights,
    boom: arm,
    dispose() {
      group.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}

function light(kind: LightKind, p: Vector3, color: Color, aim: Vector3, beam: number, flicker: Flicker = 'steady'): ParkLight {
  return { kind, p, color, aim, beam, flicker, level: 1 };
}

/** Where the ground floor and the street are (the floor the reflection is drawn about). */
export const GROUND_Y = GROUND;
/** The street's lane the car turns into (z), for the tracking shot. */
export const STREET_LANE = STREET_Z;
