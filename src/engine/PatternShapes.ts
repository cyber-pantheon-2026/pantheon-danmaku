import type { BulletColorId, BulletShapeId } from '../types/danmaku';
import {
  BULLET_FLAG_ALIGN_VEL,
  EnemyBulletPool,
  type EnemyBulletSpawnOpts,
} from './BulletPool';

const TAU = Math.PI * 2;

export interface Vec2 {
  x: number;
  y: number;
}

/** Samples points evenly along a multi-segment polyline in normalized [-1, 1] space. */
function samplePolyline(
  verts: readonly [number, number][],
  pointsPerSegment: number,
  closed = false,
): Vec2[] {
  const out: Vec2[] = [];
  const segCount = closed ? verts.length : verts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const [x0, y0] = verts[i];
    const [x1, y1] = verts[(i + 1) % verts.length];
    const steps = Math.max(1, pointsPerSegment);
    for (let k = 0; k < steps; k++) {
      const f = k / steps;
      out.push({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f });
    }
  }
  if (!closed && verts.length > 0) {
    const [lx, ly] = verts[verts.length - 1];
    out.push({ x: lx, y: ly });
  }
  return out;
}

/** Samples a quadratic Bezier curve into normalized points. */
function sampleQuadBezier(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  samples: number,
): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const inv = 1 - t;
    out.push({
      x: inv * inv * p0[0] + 2 * inv * t * p1[0] + t * t * p2[0],
      y: inv * inv * p0[1] + 2 * inv * t * p1[1] + t * t * p2[1],
    });
  }
  return out;
}

// ============================================================================
// 1. SVG LOGO BULLET FORMATIONS (SpaceX, Twitter Blue Bird, Big Fat Fish 大肥魚)
// ============================================================================

/** SpaceX stylized 'X' with sweeping orbital Starship arc */
const SPACEX_LOGO_POINTS: readonly Vec2[] = [
  // Primary diagonal downward-right bar of X
  ...samplePolyline([[-0.65, -0.58], [0.58, 0.62]], 9),
  // Lower-left leg of X
  ...samplePolyline([[-0.62, 0.62], [-0.08, 0.08]], 5),
  // Iconic SpaceX sweeping orbital arc curving up-right!
  ...sampleQuadBezier([-0.14, 0.02], [0.34, -0.44], [1.05, -0.78], 13),
];

/** Twitter Blue Bird soaring silhouette (beak, head, upper wing feathers, curved belly & tail) */
const TWITTER_BIRD_POINTS: readonly Vec2[] = [
  // Sweeping upper wing crest
  ...sampleQuadBezier([-0.75, -0.58], [-0.25, -0.25], [0.12, -0.18], 7),
  // Back wing notch & feather tips
  ...samplePolyline([[-0.75, -0.58], [-0.55, -0.12], [-0.82, -0.18], [-0.46, 0.16]], 3),
  // Head & pointed beak facing right
  ...sampleQuadBezier([0.12, -0.18], [0.38, -0.55], [0.72, -0.34], 6),
  ...samplePolyline([[0.72, -0.34], [0.96, -0.42], [0.76, -0.16], [0.92, -0.18], [0.72, -0.02]], 2),
  // Sweeping rounded breast & belly curving back to tail
  ...sampleQuadBezier([0.72, -0.02], [0.36, 0.68], [-0.88, 0.44], 12),
  // Tail return to lower wing
  ...sampleQuadBezier([-0.88, 0.44], [-0.52, 0.32], [-0.46, 0.16], 4),
];

/** Big Fat Fish (大肥魚 / Abyssal Chubby Whale-Fish) silhouette */
const BIG_FAT_FISH_POINTS: readonly Vec2[] = [
  // Plump rounded top back & forehead (facing right)
  ...sampleQuadBezier([-0.42, -0.22], [0.15, -0.82], [0.82, -0.06], 11),
  // Chubby round lower belly & smiling jaw
  ...sampleQuadBezier([0.82, -0.06], [0.22, 0.78], [-0.42, 0.24], 11),
  // Cute dorsal fin on top
  ...samplePolyline([[-0.12, -0.58], [-0.26, -0.92], [0.14, -0.62]], 3),
  // Sweeping forked whale/fish tail fin on left
  ...samplePolyline(
    [[-0.42, -0.22], [-0.96, -0.58], [-0.74, 0.0], [-0.96, 0.58], [-0.42, 0.24]],
    4,
  ),
  // Pectoral side fin
  ...sampleQuadBezier([0.08, 0.22], [-0.08, 0.56], [0.24, 0.46], 4),
];

/**
 * Emits a cohesive SVG-vector shape formation of bullets that travels along `travelAngle`
 * while gently expanding so the player clearly reads the silhouette mid-flight!
 */
function emitVectorFormation(
  pool: EnemyBulletPool,
  points: readonly Vec2[],
  originX: number,
  originY: number,
  travelAngle: number,
  baseSpeed: number,
  expandSpeed: number,
  shapeScale: number,
  shapeRot: number,
  radius: number,
  shape: BulletShapeId,
  color: BulletColorId,
  accentColor: BulletColorId,
  densityStride: number,
  opts?: EnemyBulletSpawnOpts,
): void {
  const cosR = Math.cos(shapeRot);
  const sinR = Math.sin(shapeRot);
  const baseVx = Math.cos(travelAngle) * baseSpeed;
  const baseVy = Math.sin(travelAngle) * baseSpeed;

  for (let i = 0; i < points.length; i += densityStride) {
    const pt = points[i];
    const rx = pt.x * cosR - pt.y * sinR;
    const ry = pt.x * sinR + pt.y * cosR;
    const sx = originX + rx * shapeScale;
    const sy = originY + ry * shapeScale;
    const vx = baseVx + rx * expandSpeed;
    const vy = baseVy + ry * expandSpeed;
    pool.spawn(
      sx,
      sy,
      vx,
      vy,
      radius,
      shape,
      i % 4 === 0 ? accentColor : color,
      opts,
    );
  }
}

/**
 * SVG Logo Pattern 1: SpaceX Stylized X + Sweeping Arc Logo Formation
 */
export function emitSpaceXLogoFormation(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  travelAngle: number,
  speed: number,
  density: number,
  tilt = 0,
): void {
  const stride = density < 0.8 ? 2 : 1;
  emitVectorFormation(
    pool,
    SPACEX_LOGO_POINTS,
    x,
    y,
    travelAngle,
    speed,
    speed * 0.28,
    36,
    tilt,
    5.2,
    'star',
    'cyan',
    'white',
    stride,
    { delay: 0.34, spin: 2.6 },
  );
}

/**
 * SVG Logo Pattern 2: Twitter Blue Bird Radial Barrage
 * Launches `birdCount` soaring Blue Bird vector silhouettes radially around the boss!
 */
export function emitTwitterBirdFormation(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  baseAngle: number,
  speed: number,
  density: number,
  birdCount = 3,
): void {
  const stride = density < 0.85 ? 3 : density < 1.3 ? 2 : 1;
  const count = Math.max(2, Math.round(birdCount * Math.min(1.4, Math.max(0.75, density))));
  for (let b = 0; b < count; b++) {
    const ang = baseAngle + (b * TAU) / count;
    const ox = x + Math.cos(ang) * 28;
    const oy = y + Math.sin(ang) * 28;
    emitVectorFormation(
      pool,
      TWITTER_BIRD_POINTS,
      ox,
      oy,
      ang,
      speed,
      speed * 0.24,
      28,
      ang,
      4.9,
      'needle',
      'blue',
      'cyan',
      stride,
      { delay: 0.38, flags: BULLET_FLAG_ALIGN_VEL },
    );
  }
}

/**
 * SVG Logo Pattern 3: Big Fat Fish (大肥魚) Barrage
 * Launches plump swimming whale/fish vector formations with a glowing eye orb!
 */
export function emitBigFatFishFormation(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  travelAngle: number,
  speed: number,
  density: number,
  primaryColor: BulletColorId = 'cyan',
  accentColor: BulletColorId = 'gold',
): void {
  const stride = density < 0.85 ? 2 : 1;
  emitVectorFormation(
    pool,
    BIG_FAT_FISH_POINTS,
    x,
    y,
    travelAngle,
    speed,
    speed * 0.22,
    34,
    travelAngle,
    5.4,
    'scale',
    primaryColor,
    accentColor,
    stride,
    { delay: 0.36, flags: BULLET_FLAG_ALIGN_VEL },
  );
  // Bright glowing eye orb inside the Big Fat Fish's forehead!
  const cosR = Math.cos(travelAngle);
  const sinR = Math.sin(travelAngle);
  const ex = 0.44 * cosR - -0.18 * sinR;
  const ey = 0.44 * sinR + -0.18 * cosR;
  pool.spawn(
    x + ex * 34,
    y + ey * 34,
    Math.cos(travelAngle) * speed + ex * speed * 0.22,
    Math.sin(travelAngle) * speed + ey * speed * 0.22,
    6.8,
    'orb',
    'white',
    { delay: 0.36 },
  );
}

// ============================================================================
// 2. GEOMETRIC AESTHETIC PATTERNS
//    (Rotating Chessboard 旋轉棋盤, Floral Bloom 花朵綻放, Mandala 曼陀羅, Hypercube 超立方體)
// ============================================================================

/**
 * Geometric Pattern A: Rotating Chessboard (旋轉棋盤)
 * Emits a rotating orthogonal grid lattice with alternating checker colors that expands
 * outward into crisp geometric chessboard corridors!
 */
export function emitRotatingChessboard(
  pool: EnemyBulletPool,
  cx: number,
  cy: number,
  rotation: number,
  baseSpeed: number,
  density: number,
  colorA: BulletColorId,
  colorB: BulletColorId,
): void {
  const halfGrid = density >= 1.45 ? 3 : 2; // 5x5 or 7x7 rotating lattice
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const cellStep = 22;

  for (let gx = -halfGrid; gx <= halfGrid; gx++) {
    for (let gy = -halfGrid; gy <= halfGrid; gy++) {
      if (gx === 0 && gy === 0) continue;
      // Checkerboard parity creates alternating square tiles & clean diagonal weave lanes!
      const isLight = (gx + gy + 16) % 2 === 0;
      const lx = gx * cellStep;
      const ly = gy * cellStep;
      const rx = lx * cosR - ly * sinR;
      const ry = lx * sinR + ly * cosR;
      const dist = Math.hypot(rx, ry) || 1;
      const speed = baseSpeed * (0.72 + (dist / (halfGrid * cellStep * 1.42)) * 0.62);
      pool.spawn(
        cx + rx * 0.65,
        cy + ry * 0.65,
        (rx / dist) * speed,
        (ry / dist) * speed,
        isLight ? 5.4 : 4.8,
        isLight ? 'ring' : 'rice',
        isLight ? colorA : colorB,
        {
          delay: 0.42,
          turnRate: isLight ? 0.14 : -0.14,
        },
      );
    }
  }
}

/**
 * Geometric Pattern B: Floral Bloom (花朵綻放)
 * Parametric multi-layered blooming flower (`r = 0.55 + 0.45 * cos(petals * θ)`)
 * with outer curved petals + golden stamen core!
 */
export function emitFloralBloom(
  pool: EnemyBulletPool,
  cx: number,
  cy: number,
  rotation: number,
  baseSpeed: number,
  density: number,
  petals: number,
  petalColor: BulletColorId,
  coreColor: BulletColorId,
  dir: 1 | -1 = 1,
): void {
  const count = Math.max(14, Math.round(24 * Math.min(1.5, Math.max(0.7, density))));
  for (let i = 0; i < count; i++) {
    const theta = (i * TAU) / count;
    const petalMod = 0.54 + 0.48 * Math.pow(Math.abs(Math.cos((petals * 0.5) * theta)), 0.85);
    const ang = rotation + theta;
    const spawnR = 18 + 30 * petalMod;
    const spd = baseSpeed * (0.68 + 0.58 * petalMod);
    pool.spawnPolar(
      cx + Math.cos(ang) * spawnR,
      cy + Math.sin(ang) * spawnR,
      spd,
      ang + 0.16 * dir,
      petalMod > 0.86 ? 5.8 : 4.9,
      petalMod > 0.86 ? 'butterfly' : 'scale',
      petalMod > 0.86 ? coreColor : petalColor,
      {
        delay: 0.46,
        turnRate: 0.28 * dir,
      },
    );
  }
}

/**
 * Geometric Pattern C: Sacred Mandala (神聖曼陀羅)
 * Concentric sacred-geometry mandala combining counter-spinning starlight rings,
 * alternating lotus harmonics, and crisp geometric radial symmetry!
 */
export function emitMandalaGeometry(
  pool: EnemyBulletPool,
  cx: number,
  cy: number,
  rotation: number,
  baseSpeed: number,
  density: number,
  primaryColor: BulletColorId,
  secondaryColor: BulletColorId,
  accentColor: BulletColorId,
): void {
  const spokes = Math.max(8, Math.round(12 * Math.min(1.4, Math.max(0.75, density))));
  // Outer lotus star ring (CW curve)
  for (let i = 0; i < spokes; i++) {
    const a = rotation + (i * TAU) / spokes;
    const mod = i % 2 === 0 ? 1.12 : 0.82;
    pool.spawnPolar(
      cx + Math.cos(a) * 44,
      cy + Math.sin(a) * 44,
      baseSpeed * mod,
      a,
      i % 2 === 0 ? 6.0 : 5.0,
      i % 2 === 0 ? 'star' : 'ring',
      i % 2 === 0 ? primaryColor : secondaryColor,
      { delay: 0.44, turnRate: 0.24, spin: i % 2 === 0 ? 2.6 : 0 },
    );
  }
  // Inner counter-rotating mandala ring (CCW curve)
  for (let i = 0; i < spokes; i++) {
    const a = -rotation + ((i + 0.5) * TAU) / spokes;
    pool.spawnPolar(
      cx + Math.cos(a) * 22,
      cy + Math.sin(a) * 22,
      baseSpeed * 0.92,
      a,
      5.2,
      'butterfly',
      accentColor,
      { delay: 0.48, turnRate: -0.24 },
    );
  }
}

// Precomputed 4D Hypercube (Tesseract): 16 vertices in {-1, +1}^4 and 32 edges!
const TESSERACT_VERTS: readonly [number, number, number, number][] = (() => {
  const v: [number, number, number, number][] = [];
  for (let i = 0; i < 16; i++) {
    v.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1,
    ]);
  }
  return v;
})();

const TESSERACT_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (j > i) edges.push([i, j]);
    }
  }
  return edges;
})();

/**
 * Geometric Pattern D: 4D Hypercube / Tesseract (超立方體)
 * Rotates a real 4D Tesseract across XW, YZ, and XY planes, perspective-projects
 * 4D → 3D → 2D, and emits glowing vertex nodes + wireframe edge bullets!
 */
export function emitHypercube4D(
  pool: EnemyBulletPool,
  cx: number,
  cy: number,
  angleXW: number,
  angleYZ: number,
  angleXY: number,
  baseSpeed: number,
  density: number,
  vertexColor: BulletColorId,
  edgeColor: BulletColorId,
): void {
  const cXW = Math.cos(angleXW);
  const sXW = Math.sin(angleXW);
  const cYZ = Math.cos(angleYZ);
  const sYZ = Math.sin(angleYZ);
  const cXY = Math.cos(angleXY);
  const sXY = Math.sin(angleXY);

  const proj: Vec2[] = new Array(16);
  for (let i = 0; i < 16; i++) {
    const [ox, oy, oz, ow] = TESSERACT_VERTS[i];
    // 4D XW rotation
    const x1 = ox * cXW - ow * sXW;
    const w1 = ox * sXW + ow * cXW;
    // 4D YZ rotation
    const y1 = oy * cYZ - oz * sYZ;
    const z1 = oy * sYZ + oz * cYZ;
    // XY plane spin
    const x2 = x1 * cXY - y1 * sXY;
    const y2 = x1 * sXY + y1 * cXY;

    // 4D -> 3D -> 2D perspective projection
    const p4 = 1 / (2.75 - w1 * 0.72);
    const p3 = 1 / (2.85 - z1 * p4 * 0.65);
    proj[i] = { x: x2 * p4 * p3 * 3.1, y: y2 * p4 * p3 * 3.1 };
  }

  const scale = 58;
  // 1) 16 glowing Tesseract vertices
  for (let i = 0; i < 16; i++) {
    const p = proj[i];
    const len = Math.hypot(p.x, p.y) || 0.1;
    const spd = baseSpeed * (0.76 + Math.min(0.65, len * 0.42));
    pool.spawn(
      cx + p.x * scale,
      cy + p.y * scale,
      (p.x / len) * spd,
      (p.y / len) * spd,
      6.0,
      'star',
      vertexColor,
      { delay: 0.48, spin: 3.0 },
    );
  }

  // 2) Wireframe Tesseract edge midpoints (forms unmistakably crisp nested hypercube!)
  const edgeStride = density < 0.85 ? 2 : 1;
  for (let e = 0; e < TESSERACT_EDGES.length; e += edgeStride) {
    const [a, b] = TESSERACT_EDGES[e];
    const pa = proj[a];
    const pb = proj[b];
    const mx = (pa.x + pb.x) * 0.5;
    const my = (pa.y + pb.y) * 0.5;
    const len = Math.hypot(mx, my) || 0.1;
    const spd = baseSpeed * (0.7 + Math.min(0.6, len * 0.4));
    pool.spawn(
      cx + mx * scale,
      cy + my * scale,
      (mx / len) * spd,
      (my / len) * spd,
      4.5,
      'orb',
      edgeColor,
      { delay: 0.48 },
    );
  }
}
