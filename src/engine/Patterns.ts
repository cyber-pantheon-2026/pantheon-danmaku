import type {
  BossCeoId,
  BulletColorId,
  BulletShapeId,
  DifficultyId,
} from '../types/danmaku';
import {
  BULLET_FLAG_ALIGN_VEL,
  BULLET_FLAG_BOUNCE_SIDE,
  BULLET_FLAG_REFRACT,
  EnemyBulletPool,
  type EnemyBulletSpawnOpts,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
} from './BulletPool';
import {
  emitBigFatFishFormation,
  emitFloralBloom,
  emitHypercube4D,
  emitMandalaGeometry,
  emitRotatingChessboard,
  emitSpaceXLogoFormation,
  emitTwitterBirdFormation,
} from './PatternShapes';

const TAU = Math.PI * 2;

const FIVE_BLOSSOM_ANG_VELS: readonly number[] = [0.85, -1.35, 1.75, -0.72, 2.15];
const FIVE_BLOSSOM_COLORS: readonly BulletColorId[] = ['cyan', 'purple', 'pink', 'blue', 'gold'];
const FIVE_BLOSSOM_SPEED_MULS: readonly number[] = [0.84, 1.02, 1.18, 0.92, 1.3];
const FIVE_BLOSSOM_SHAPES: readonly BulletShapeId[] = ['scale', 'orb', 'butterfly', 'rice', 'star'];
const FIVE_BLOSSOM_OFFSETS: readonly { dx: number; dy: number }[] = [
  { dx: 0, dy: -46 },
  { dx: -118, dy: -8 },
  { dx: 118, dy: -8 },
  { dx: -188, dy: 58 },
  { dx: 188, dy: 58 },
];

const STAINED_GLASS_COLORS: readonly BulletColorId[] = [
  'red',
  'orange',
  'gold',
  'pink',
  'purple',
  'blue',
];

export interface DifficultyPatternScale {
  density: number;
  speed: number;
  fireRate: number;
}

export const DIFFICULTY_PATTERN_SCALE: Record<
  DifficultyId,
  DifficultyPatternScale
> = {
  easy: { density: 0.6, speed: 0.8, fireRate: 0.84 },
  normal: { density: 1.05, speed: 1.02, fireRate: 1.04 },
  hard: { density: 1.48, speed: 1.16, fireRate: 1.18 },
  lunatic: { density: 2.0, speed: 1.3, fireRate: 1.34 },
};

/**
 * Deterministic 32-bit PRNG (Mulberry32).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PatternContext {
  pool: EnemyBulletPool;
  bossX: number;
  bossY: number;
  playerX: number;
  playerY: number;
  t: number;
  prevT: number;
  hpRatio: number;
  difficulty: DifficultyId;
  bossId: BossCeoId;
  stageIndex: number;
  rng: () => number;
  emitWarningLaser?: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    colorHex: number,
    width?: number,
    durationSec?: number,
  ) => void;
}

/** Returns latest tick index if at least one interval boundary was crossed in (prevT, t], else -1. */
function tickCount(prevT: number, t: number, interval: number): number {
  if (interval <= 0 || t <= 0) return -1;
  const prevIdx = Math.floor(prevT / interval);
  const currIdx = Math.floor(t / interval);
  return currIdx > prevIdx ? currIdx : -1;
}

/** Fires immediately on the very first frame after opening grace (`prevT <= 0 && t > 0`), then every `interval`. */
function tickCountNow(prevT: number, t: number, interval: number): number {
  if (interval <= 0 || t <= 0) return -1;
  if (prevT <= 0) return 0;
  const prevIdx = Math.floor(prevT / interval);
  const currIdx = Math.floor(t / interval);
  return currIdx > prevIdx ? currIdx + 1 : -1;
}

function scaledCount(base: number, density: number, min = 3): number {
  return Math.max(min, Math.round(base * density));
}

function aimAngle(fromX: number, fromY: number, toX: number, toY: number): number {
  return Math.atan2(toY - fromY, toX - fromX);
}

/** Helper to fire an evenly spaced ring of bullets. */
function emitRing(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  count: number,
  speed: number,
  baseAngle: number,
  radius: number,
  shape: BulletShapeId,
  color: BulletColorId,
  opts?: EnemyBulletSpawnOpts,
): void {
  const step = TAU / count;
  for (let i = 0; i < count; i++) {
    pool.spawnPolar(x, y, speed, baseAngle + i * step, radius, shape, color, opts);
  }
}

/** Helper to fire a symmetric fan centered on `centerAngle`. */
function emitFan(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  count: number,
  spreadRad: number,
  speed: number,
  centerAngle: number,
  radius: number,
  shape: BulletShapeId,
  color: BulletColorId,
  opts?: EnemyBulletSpawnOpts,
): void {
  if (count <= 1) {
    pool.spawnPolar(x, y, speed, centerAngle, radius, shape, color, opts);
    return;
  }
  const start = centerAngle - spreadRad * 0.5;
  const step = spreadRad / (count - 1);
  for (let i = 0; i < count; i++) {
    pool.spawnPolar(x, y, speed, start + i * step, radius, shape, color, opts);
  }
}

/**
 * Fires an expanding geometric N-gon (e.g. hexagon/octagram) where edge bullets
 * maintain straight polygonal walls as they travel outward (classic Touhou geometry).
 */
function emitPolygonRing(
  pool: EnemyBulletPool,
  x: number,
  y: number,
  sides: number,
  perEdge: number,
  baseSpeed: number,
  rotation: number,
  radius: number,
  shape: BulletShapeId,
  color: BulletColorId,
  opts?: EnemyBulletSpawnOpts,
): void {
  for (let s = 0; s < sides; s++) {
    const a0 = rotation + (s * TAU) / sides;
    const a1 = rotation + ((s + 1) * TAU) / sides;
    const vx0 = Math.cos(a0);
    const vy0 = Math.sin(a0);
    const vx1 = Math.cos(a1);
    const vy1 = Math.sin(a1);
    for (let k = 0; k < perEdge; k++) {
      const f = k / perEdge;
      const dx = vx0 + (vx1 - vx0) * f;
      const dy = vy0 + (vy1 - vy0) * f;
      pool.spawn(
        x + dx * 10,
        y + dy * 10,
        dx * baseSpeed,
        dy * baseSpeed,
        radius,
        shape,
        color,
        opts,
      );
    }
  }
}

/** Emits a warning-telegraphed laser ray from (x1, y1) along `angle` across the playfield. */
function emitLaserRay(
  ctx: PatternContext,
  x1: number,
  y1: number,
  angle: number,
  colorHex: number,
  width = 10,
  durationSec = 1.35,
  length = 960,
): void {
  if (!ctx.emitWarningLaser) return;
  const x2 = x1 + Math.cos(angle) * length;
  const y2 = y1 + Math.sin(angle) * length;
  ctx.emitWarningLaser(x1, y1, x2, y2, colorHex, width, durationSec);
}

/**
 * Computes graceful Touhou-style target choreography for each Boss phase.
 */
export function getBossTargetPosition(
  patternId: string,
  t: number,
  stageIndex: number,
): { x: number; y: number } {
  const cx = PLAYFIELD_WIDTH * 0.5;
  switch (patternId) {
    // Stage 1: Jensen Huang
    case 'jensen_spell_1':
      return {
        x: cx + Math.sin(t * 0.68) * 108,
        y: 136 + Math.sin(t * 1.15) * 18,
      };
    case 'jensen_spell_2':
      return {
        x: cx + Math.sin(t * 0.44) * 52,
        y: 152 + Math.cos(t * 0.85) * 16,
      };

    // Stage 2: Mark Zuckerberg
    case 'zuck_spell_1':
      return {
        x: cx + Math.sin(t * 0.62) * 96,
        y: 138 + Math.cos(t * 1.05) * 18,
      };
    case 'zuck_spell_2':
      return {
        x: cx + Math.sin(t * 0.42) * 56,
        y: 156 + Math.sin(t * 0.88) * 16,
      };

    // Stage 3: Elon Musk
    case 'elon_spell_1':
      return {
        x: cx + Math.sin(t * 0.86) * 140,
        y: 124 + Math.cos(t * 0.72) * 16,
      };
    case 'elon_spell_2':
      return {
        x: cx + Math.sin(t * 0.55) * 84,
        y: 146 + Math.cos(t * 1.0) * 18,
      };

    // Stage 4: Sam Altman
    case 'sam_spell_1':
      return {
        x: cx + Math.sin(t * 0.46) * 44,
        y: 154 + Math.cos(t * 0.92) * 16,
      };
    case 'sam_spell_2':
      return {
        x: cx + Math.sin(t * 0.58) * 90,
        y: 128 + Math.sin(t * 0.96) * 14,
      };
    case 'sam_spell_3':
      return {
        x: cx + Math.sin(t * 0.38) * 36,
        y: 162 + Math.cos(t * 0.78) * 14,
      };

    // Stage 5: Dario Amodei
    case 'dario_spell_1':
      return {
        x: cx + Math.sin(t * 0.64) * 102,
        y: 138 + Math.cos(t * 1.04) * 18,
      };
    case 'dario_spell_2':
      return {
        x: cx + Math.sin(t * 0.48) * 68,
        y: 148 + Math.sin(t * 0.9) * 16,
      };
    case 'dario_spell_3':
      return {
        x: cx + Math.sin(t * 0.42) * 48,
        y: 158 + Math.cos(t * 0.84) * 16,
      };

    // EX Stage: AGI-Corrupted Dark DeepSeek
    case 'ex_deepseek_nonspell_1':
    case 'ex_deepseek_spell_1':
      return {
        x: cx + Math.sin(t * 0.66) * 112,
        y: 138 + Math.cos(t * 0.96) * 20,
      };
    case 'ex_deepseek_nonspell_2':
    case 'ex_deepseek_spell_2':
      return {
        x: cx + Math.sin(t * 0.52) * 76,
        y: 150 + Math.sin(t * 0.88) * 16,
      };
    case 'ex_deepseek_spell_3':
    case 'ex_deepseek_spell_4':
      return {
        x: cx + Math.sin(t * 0.4) * 42,
        y: 156 + Math.cos(t * 0.76) * 14,
      };

    default: {
      // Rhythmic Touhou glide-and-pause for all non-spell phases
      const period = 3.8;
      const seg = Math.floor(t / period);
      const local = (t % period) / period;
      const side = seg % 2 === 0 ? 1 : -1;
      const amp = 112 + stageIndex * 10;
      const targetX = cx + side * amp * Math.sin(seg * 1.37 + 0.7);
      const prevX =
        seg === 0
          ? cx
          : cx - side * amp * Math.sin((seg - 1) * 1.37 + 0.7);
      const blend = Math.min(1, local * 2.3);
      const ease = blend * blend * (3 - 2 * blend);
      return {
        x: prevX + (targetX - prevX) * ease,
        y: 132 + Math.sin(t * 0.85 + stageIndex) * 20,
      };
    }
  }
}

/**
 * Main dispatcher for all 22 CEO Boss phases (10 tailored non-spells + 12 iconic spell cards).
 */
export function emitBossPattern(patternId: string, ctx: PatternContext): void {
  const scale = DIFFICULTY_PATTERN_SCALE[ctx.difficulty];

  switch (patternId) {
    // Stage 1 — Jensen Huang
    case 'jensen_nonspell_1':
      patternJensenNonSpell1(ctx, scale);
      return;
    case 'jensen_spell_1':
      patternJensenSpell1(ctx, scale);
      return;
    case 'jensen_nonspell_2':
      patternJensenNonSpell2(ctx, scale);
      return;
    case 'jensen_spell_2':
      patternJensenSpell2(ctx, scale);
      return;

    // Stage 2 — Mark Zuckerberg
    case 'zuck_nonspell_1':
      patternZuckNonSpell1(ctx, scale);
      return;
    case 'zuck_spell_1':
      patternZuckSpell1(ctx, scale);
      return;
    case 'zuck_nonspell_2':
      patternZuckNonSpell2(ctx, scale);
      return;
    case 'zuck_spell_2':
      patternZuckSpell2(ctx, scale);
      return;

    // Stage 3 — Elon Musk
    case 'elon_nonspell_1':
      patternElonNonSpell1(ctx, scale);
      return;
    case 'elon_spell_1':
      patternElonSpell1(ctx, scale);
      return;
    case 'elon_nonspell_2':
      patternElonNonSpell2(ctx, scale);
      return;
    case 'elon_spell_2':
      patternElonSpell2(ctx, scale);
      return;

    // Stage 4 — Sam Altman
    case 'sam_nonspell_1':
      patternSamNonSpell1(ctx, scale);
      return;
    case 'sam_spell_1':
      patternSamSpell1(ctx, scale);
      return;
    case 'sam_nonspell_2':
      patternSamNonSpell2(ctx, scale);
      return;
    case 'sam_spell_2':
      patternSamSpell2(ctx, scale);
      return;
    case 'sam_spell_3':
      patternSamSpell3(ctx, scale);
      return;

    // Stage 5 — Dario Amodei
    case 'dario_nonspell_1':
      patternDarioNonSpell1(ctx, scale);
      return;
    case 'dario_spell_1':
      patternDarioSpell1(ctx, scale);
      return;
    case 'dario_nonspell_2':
      patternDarioNonSpell2(ctx, scale);
      return;
    case 'dario_spell_2':
      patternDarioSpell2(ctx, scale);
      return;
    case 'dario_spell_3':
      patternDarioSpell3(ctx, scale);
      return;

    // EX Stage — AGI-Corrupted Dark DeepSeek (6 Phases)
    case 'ex_deepseek_nonspell_1':
      patternExDeepSeekNonSpell1(ctx, scale);
      return;
    case 'ex_deepseek_spell_1':
      patternExDeepSeekSpell1(ctx, scale);
      return;
    case 'ex_deepseek_nonspell_2':
      patternExDeepSeekNonSpell2(ctx, scale);
      return;
    case 'ex_deepseek_spell_2':
      patternExDeepSeekSpell2(ctx, scale);
      return;
    case 'ex_deepseek_spell_3':
      patternExDeepSeekSpell3(ctx, scale);
      return;
    case 'ex_deepseek_spell_4':
      patternExDeepSeekSpell4(ctx, scale);
      return;

    default:
      patternBossNonSpellFallback(ctx, scale);
      return;
  }
}

// ============================================================================
// STAGE 1: JENSEN HUANG (GPU Foundry) — 4 Phases
// ============================================================================

function patternJensenNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Dual alternating emerald wafer spirals
  const spiralTick = tickCount(prevT, t, 0.21 / s.fireRate);
  if (spiralTick >= 0) {
    const arms = scaledCount(8, s.density, 5);
    const dir = spiralTick % 2 === 0 ? 1 : -1;
    const base = t * 1.25 * dir + spiralTick * 0.08;
    emitRing(
      pool,
      bossX,
      bossY,
      arms,
      (spiralTick % 2 === 0 ? 144 : 118) * s.speed,
      base,
      5.2,
      spiralTick % 2 === 0 ? 'rice' : 'orb',
      spiralTick % 2 === 0 ? 'green' : 'cyan',
    );
  }

  // Rhythmic aimed golden silicon fans
  const aimTick = tickCount(prevT, t, 1.15 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const fanN = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, fanN, 0.62, 186 * s.speed, aim, 5.8, 'orb', 'gold');
    emitFan(pool, bossX, bossY, fanN, 0.62, 152 * s.speed, aim, 5.0, 'rice', 'green');
  }
}

/**
 * Spell 1: RTX Emerald Ray-Tracing Grid
 * Magic-Circle Blooming Petals: glowing emerald/cyan hex-star magic circles crystallize
 * around Jensen (`delay: 0.55..0.62`), then bloom outward with curved wall-bouncing ray traces!
 */
function patternJensenSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Geometric Magic-Circle Blooming Rosette (hover & crystallize -> curved ray-traced bloom!)
  const circleTick = tickCount(prevT, t, 0.92 / s.fireRate);
  if (circleTick >= 0) {
    const dir = circleTick % 2 === 0 ? 1 : -1;
    const petals = scaledCount(16, s.density, 10);
    const rotBase = t * 0.65 + circleTick * 0.42;

    // Outer emerald/cyan hex-star magic-circle ring
    for (let i = 0; i < petals; i++) {
      const theta = rotBase + (i * TAU) / petals;
      const ringR = 66 + 18 * Math.cos(6 * (theta - rotBase));
      const sx = bossX + Math.cos(theta) * ringR;
      const sy = bossY + Math.sin(theta) * ringR;
      const launchAngle = theta + 0.24 * dir;
      pool.spawnPolar(
        sx,
        sy,
        152 * s.speed,
        launchAngle,
        5.2,
        i % 2 === 0 ? 'needle' : 'rice',
        circleTick % 2 === 0 ? 'green' : 'cyan',
        {
          delay: 0.58,
          turnRate: 0.34 * dir,
          flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE,
        },
      );
    }

    // Inner golden core magic circle blooming in counter-spiral
    const innerCount = scaledCount(10, s.density, 6);
    for (let i = 0; i < innerCount; i++) {
      const theta = -rotBase + (i * TAU) / innerCount;
      const sx = bossX + Math.cos(theta) * 34;
      const sy = bossY + Math.sin(theta) * 34;
      pool.spawnPolar(
        sx,
        sy,
        128 * s.speed,
        theta - 0.18 * dir,
        5.4,
        'orb',
        'gold',
        {
          delay: 0.55,
          turnRate: -0.26 * dir,
          flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE,
        },
      );
    }
  }

  // Interleaved aimed golden/emerald ray-traced fans between magic-circle blooms
  const fanTick = tickCount(prevT, t, 1.18 / s.fireRate);
  if (fanTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.72, 198 * s.speed, aim, 5.6, 'orb', 'gold');
    emitFan(pool, bossX, bossY, Math.max(3, n - 1), 0.58, 164 * s.speed, aim, 5.0, 'kunai', 'green');
  }
}

/**
 * Non-Spell 2: Rotating Chessboard Silicon Matrix (旋轉棋盤)
 * Replaces the old spray/jet completely with a crisp rotating orthogonal chessboard lattice
 * + interleaved aimed emerald/gold needle snipers!
 */
function patternJensenNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // 1) Rotating Chessboard Lattice (alternating emerald/gold squares opening diagonal dodge lanes)
  const boardTick = tickCountNow(prevT, t, 1.08 / s.fireRate);
  if (boardTick >= 0) {
    const rot = t * 0.55 + (boardTick % 2 === 0 ? 0 : Math.PI * 0.25);
    emitRotatingChessboard(
      pool,
      bossX,
      bossY,
      rot,
      146 * s.speed,
      s.density,
      boardTick % 2 === 0 ? 'green' : 'cyan',
      'gold',
    );
  }

  // 2) Aimed golden silicon lance bursts between chessboard rotations
  const aimTick = tickCount(prevT, t, 0.96 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const fanN = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, fanN, 0.58, 194 * s.speed, aim, 5.0, 'needle', 'gold');
    emitFan(pool, bossX, bossY, Math.max(3, fanN - 2), 0.34, 158 * s.speed, aim, 5.4, 'orb', 'green');
  }
}

/**
 * Spell 2: Blackwell Tensor Supernova
 * Counter-rotating dense spirals + warning-telegraphed emerald laser bursts + micro-dodge gaps!
 */
function patternJensenSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Counter-rotating dense emerald/cyan spirals with pulsing velocity (micro-dodge pockets!)
  const spiralTick = tickCount(prevT, t, 0.13 / s.fireRate);
  if (spiralTick >= 0) {
    const arms = scaledCount(7, s.density, 5);
    const cw = t * 1.65;
    const ccw = -t * 1.42 + 0.32;
    const speedPulse = (138 + Math.sin(t * 2.8) * 34) * s.speed;
    emitRing(pool, bossX, bossY, arms, speedPulse, cw, 4.8, 'rice', 'green');
    if (spiralTick % 2 === 0) {
      emitRing(pool, bossX, bossY, arms, 122 * s.speed, ccw, 5.2, 'kunai', 'cyan');
    }
  }

  // Warning-telegraphed emerald laser bursts (wider wave spacing & generous safe gaps!)
  const laserTick = tickCount(prevT, t, 2.95 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const beamCount = s.density >= 1.5 ? 5 : 3;
    const spread = Math.PI * 0.96;
    const start = aim - spread * 0.5 + (laserTick % 2 === 0 ? 0.14 : -0.14);
    const step = spread / Math.max(1, beamCount - 1);
    for (let i = 0; i < beamCount; i++) {
      emitLaserRay(ctx, bossX, bossY, start + i * step, 0x3be87a, 9, 1.22);
    }
  }

  // Golden tensor supernova star shockwave ring
  const starTick = tickCount(prevT, t, 1.5 / s.fireRate);
  if (starTick >= 0) {
    const count = scaledCount(14, s.density, 8);
    emitRing(pool, bossX, bossY, count, 158 * s.speed, t * 0.75, 6.5, 'star', 'gold', {
      spin: 3.2,
    });
  }
}

// ============================================================================
// STAGE 2: MARK ZUCKERBERG (Meta / Llama Dome) — 4 Phases
// ============================================================================

function patternZuckNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Dual figure-8 anchor emitters
  const tick = tickCount(prevT, t, 0.28 / s.fireRate);
  if (tick >= 0) {
    const ox = Math.sin(t * 1.4) * 76;
    const oy = Math.sin(t * 2.8) * 20;
    const count = scaledCount(7, s.density, 5);
    emitRing(pool, bossX - ox, bossY + oy, count, 138 * s.speed, tick * 0.22, 5.2, 'orb', 'blue');
    emitRing(pool, bossX + ox, bossY - oy, count, 138 * s.speed, -tick * 0.22, 5.2, 'rice', 'cyan');
  }

  const aimTick = tickCount(prevT, t, 1.05 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.52,
      192 * s.speed,
      aim,
      5.4,
      'kunai',
      'white',
    );
  }
}

/**
 * Spell 1: Open-Weight Llama Split
 * Magic-Circle Blooming Petals: twin mirrored lotus rosettes crystallize on left & right anchors
 * (`delay: 0.56..0.64`), then unfurl gracefully outward with counter-curving butterfly petals!
 */
function patternZuckSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Twin Mirrored Magic-Circle Lotus Rosettes (freeze -> crystallize -> curved bloom!)
  const lotusTick = tickCount(prevT, t, 0.86 / s.fireRate);
  if (lotusTick >= 0) {
    const ox = 94 + Math.sin(t * 0.95) * 28;
    const leftX = Math.max(66, bossX - ox);
    const rightX = Math.min(PLAYFIELD_WIDTH - 66, bossX + ox);
    const anchorY = bossY + 18 + Math.cos(t * 1.1) * 14;
    const petals = scaledCount(12, s.density, 8);
    const rotA = t * 0.88 + lotusTick * 0.36;
    const rotB = Math.PI - rotA;
    const outerShape: BulletShapeId = lotusTick % 2 === 0 ? 'butterfly' : 'scale';

    for (let i = 0; i < petals; i++) {
      const f = (i * TAU) / petals;
      const thetaA = rotA + f;
      const thetaB = rotB - f;
      const lotusR = 42 + 16 * Math.sin(5 * f);
      const spd = (128 + 26 * Math.abs(Math.cos(2.5 * f))) * s.speed;
      const petalDelay = 0.56 + (i % 2) * 0.08;

      // Left mirrored cyan lotus rosette
      pool.spawnPolar(
        leftX + Math.cos(thetaA) * lotusR,
        anchorY + Math.sin(thetaA) * lotusR,
        spd,
        thetaA + 0.18,
        5.5,
        outerShape,
        i % 3 === 0 ? 'blue' : 'cyan',
        { delay: petalDelay, turnRate: 0.32 },
      );

      // Right mirrored purple lotus rosette
      pool.spawnPolar(
        rightX + Math.cos(thetaB) * lotusR,
        anchorY + Math.sin(thetaB) * lotusR,
        spd,
        thetaB - 0.18,
        5.5,
        outerShape,
        i % 3 === 0 ? 'pink' : 'purple',
        { delay: petalDelay, turnRate: -0.32 },
      );
    }
  }

  // Aimed sapphire & white needle spears piercing cleanly between blooming petals
  const spearTick = tickCount(prevT, t, 1.04 / s.fireRate);
  if (spearTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    for (let k = 0; k < 2; k++) {
      emitFan(
        pool,
        bossX,
        bossY,
        n,
        0.58,
        (190 + k * 34) * s.speed,
        aim,
        4.8,
        'needle',
        k === 0 ? 'blue' : 'white',
      );
    }
  }
}

/**
 * Non-Spell 2: Floral Bloom VR Blossom (花朵綻放) + pulsing amethyst rings
 */
function patternZuckNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  const bloomTick = tickCount(prevT, t, 0.78 / s.fireRate);
  if (bloomTick >= 0) {
    const dir = bloomTick % 2 === 0 ? 1 : -1;
    emitFloralBloom(
      pool,
      bossX,
      bossY,
      t * 0.52 * dir,
      144 * s.speed,
      s.density,
      6,
      bloomTick % 2 === 0 ? 'cyan' : 'purple',
      bloomTick % 2 === 0 ? 'blue' : 'pink',
      dir,
    );
  }

  const ringTick = tickCount(prevT, t, 1.35 / s.fireRate);
  if (ringTick >= 0) {
    const count = scaledCount(12, s.density, 8);
    emitRing(pool, bossX, bossY, count, 128 * s.speed, t * 0.6, 6.2, 'ring', 'purple');
  }
}

/**
 * Spell 2: Infinite VR Hex Prison
 * Five-Blossom Multi-Speed Kaleidoscope + expanding hexagonal VR walls + warning cyan lasers!
 * 5 independent blossom cores across the upper arena each spin at distinct angular velocities,
 * colors (cyan/purple/pink/blue/gold), and bullet speeds!
 */
function patternZuckSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // 5-Blossom Multi-Speed Kaleidoscope across upper arena
  const blossomTick = tickCount(prevT, t, 0.34 / s.fireRate);
  if (blossomTick >= 0) {
    const petalsPerCore = scaledCount(5, s.density, 3);
    const breath = 1 + Math.sin(t * 0.72) * 0.12;
    for (let c = 0; c < 5; c++) {
      const off = FIVE_BLOSSOM_OFFSETS[c];
      const cx = Math.max(52, Math.min(PLAYFIELD_WIDTH - 52, bossX + off.dx * breath));
      const cy = Math.max(66, Math.min(242, bossY + off.dy + Math.sin(t * 1.1 + c * 1.3) * 14));
      const angVel = FIVE_BLOSSOM_ANG_VELS[c];
      const color = FIVE_BLOSSOM_COLORS[c];
      const shape = FIVE_BLOSSOM_SHAPES[c];
      const spd = 128 * FIVE_BLOSSOM_SPEED_MULS[c] * s.speed;
      const baseAngle = t * angVel + c * 0.62;
      emitRing(pool, cx, cy, petalsPerCore, spd, baseAngle, 5.1, shape, color, {
        turnRate: (angVel > 0 ? 0.12 : -0.12),
        spin: shape === 'star' ? 2.8 : 0,
      });
    }
  }

  // Periodic expanding VR hexagonal cage ring
  const hexTick = tickCount(prevT, t, 1.38 / s.fireRate);
  if (hexTick >= 0) {
    const perEdge = scaledCount(3, s.density, 2);
    const rot = hexTick * 0.34 + Math.sin(t * 0.55) * 0.22;
    emitPolygonRing(
      pool,
      bossX,
      bossY,
      6,
      perEdge,
      126 * s.speed,
      rot,
      5.2,
      'scale',
      hexTick % 2 === 0 ? 'cyan' : 'purple',
    );
  }

  // Warning-telegraphed cyan cross-lasers with wider safe lanes & spacing
  const laserTick = tickCount(prevT, t, 3.15 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const pairs = s.density >= 1.5 ? 3 : 2;
    for (let i = 0; i < pairs; i++) {
      const ang = aim + (i - (pairs - 1) * 0.5) * 0.68;
      emitLaserRay(ctx, bossX, bossY, ang, 0x2ef0ff, 9, 1.24);
    }
    const crossY = Math.max(220, Math.min(PLAYFIELD_HEIGHT - 120, playerY - 76 + (laserTick % 2) * 152));
    const fromLeft = laserTick % 2 === 0;
    ctx.emitWarningLaser?.(
      fromLeft ? 0 : PLAYFIELD_WIDTH,
      crossY - 38,
      fromLeft ? PLAYFIELD_WIDTH : 0,
      crossY + 38,
      0x60a5fa,
      9,
      1.28,
    );
  }
}

// ============================================================================
// STAGE 3: ELON MUSK (Starship Launchpad · X Citadel) — 4 Phases
// ============================================================================

function patternElonNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Igniting thruster radial blasts with accelerating embers
  const blastTick = tickCount(prevT, t, 0.34 / s.fireRate);
  if (blastTick >= 0) {
    const n = scaledCount(11, s.density, 7);
    const base = t * 1.15 * (blastTick % 2 === 0 ? 1 : -1);
    emitRing(
      pool,
      bossX,
      bossY,
      n,
      148 * s.speed,
      base,
      5.5,
      blastTick % 2 === 0 ? 'star' : 'rice',
      blastTick % 2 === 0 ? 'orange' : 'red',
      { spin: blastTick % 2 === 0 ? 2.8 : 0 },
    );
  }

  const aimTick = tickCount(prevT, t, 0.92 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.54,
      204 * s.speed,
      aim,
      5.2,
      'kunai',
      'gold',
    );
  }
}

/**
 * Spell 1: Orbital SVG Emblem Barrage — SpaceX X-Logo & Twitter Blue Bird Radial Squadron!
 * Completely replaces the old spray jet with iconic vector-sampled SpaceX Logo & Twitter Blue Bird formations!
 */
function patternElonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // 1) SpaceX Stylized X + Sweeping Starship Arc SVG Logo Formations
  const spacexTick = tickCountNow(prevT, t, 1.45 / s.fireRate);
  if (spacexTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const tilt = Math.sin(t * 0.9) * 0.25;
    emitSpaceXLogoFormation(pool, bossX, bossY, aim, 152 * s.speed, s.density, tilt);
    // Flanking mirrored SpaceX emblems on even waves
    if (spacexTick % 2 === 1) {
      emitSpaceXLogoFormation(
        pool,
        Math.max(76, bossX - 110),
        bossY + 12,
        Math.PI * 0.42,
        136 * s.speed,
        s.density * 0.78,
        -0.22,
      );
      emitSpaceXLogoFormation(
        pool,
        Math.min(PLAYFIELD_WIDTH - 76, bossX + 110),
        bossY + 12,
        Math.PI * 0.58,
        136 * s.speed,
        s.density * 0.78,
        0.22,
      );
    }
  }

  // 2) Twitter Blue Bird Radial Squadron Barrage
  const birdTick = tickCountNow(prevT, t, 1.72 / s.fireRate);
  if (birdTick >= 0) {
    const baseAngle = t * 0.65 + (birdTick % 2) * 0.42;
    emitTwitterBirdFormation(pool, bossX, bossY, baseAngle, 132 * s.speed, s.density, 3);
  }

  // 3) Crisp golden starlight accent rings keeping arcade tempo lively
  const starTick = tickCount(prevT, t, 1.2 / s.fireRate);
  if (starTick >= 0) {
    emitRing(
      pool,
      bossX,
      bossY,
      scaledCount(12, s.density, 8),
      142 * s.speed,
      t * 0.75,
      5.6,
      'star',
      starTick % 2 === 0 ? 'gold' : 'white',
      { spin: 2.8 },
    );
  }
}

/**
 * Non-Spell 2: Five-Blossom Multi-Speed Kaleidoscope + Fast Gold Needle Snipers
 * 5 orbiting starship-pod blossom cores spinning at distinct angular velocities, colors & speeds!
 */
function patternElonNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // 5-Blossom Multi-Speed Kaleidoscope arranged in a dynamic pentagon around Elon
  const blossomTick = tickCount(prevT, t, 0.29 / s.fireRate);
  if (blossomTick >= 0) {
    const petalsPerCore = scaledCount(5, s.density, 3);
    const orbitR = 116 + Math.sin(t * 0.85) * 20;
    for (let c = 0; c < 5; c++) {
      const pentAng = t * 0.36 + (c * TAU) / 5 - Math.PI * 0.5;
      const cx = Math.max(54, Math.min(PLAYFIELD_WIDTH - 54, bossX + Math.cos(pentAng) * orbitR * 1.35));
      const cy = Math.max(66, Math.min(238, bossY + Math.sin(pentAng) * orbitR * 0.58));
      const angVel = FIVE_BLOSSOM_ANG_VELS[c];
      const color = FIVE_BLOSSOM_COLORS[c];
      const shape = FIVE_BLOSSOM_SHAPES[c];
      const spd = 132 * FIVE_BLOSSOM_SPEED_MULS[c] * s.speed;
      emitRing(pool, cx, cy, petalsPerCore, spd, t * angVel + c * 0.45, 5.0, shape, color, {
        spin: shape === 'star' ? 3.0 : 0,
      });
    }
  }

  // Fast gold needle snipers locked onto player
  const sniperTick = tickCount(prevT, t, 0.94 / s.fireRate);
  if (sniperTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.34, 232 * s.speed, aim, 4.6, 'needle', 'gold');
    emitFan(pool, bossX, bossY, Math.max(3, n - 2), 0.18, 264 * s.speed, aim, 4.6, 'needle', 'white');
  }
}

/**
 * Spell 2: Mars Hyperloop X-Cross
 * Warning-telegraphed diagonal X-lasers + intersecting orbital star arcs!
 */
function patternElonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Warning-telegraphed diagonal X-lasers with wider wave intervals & clean safe quadrants
  const xLaserTick = tickCount(prevT, t, 2.65 / Math.sqrt(s.fireRate));
  if (xLaserTick >= 0) {
    const tilt = Math.sin(xLaserTick * 0.9) * 0.16;
    const baseDiags = [
      Math.PI * 0.25 + tilt,
      Math.PI * 0.75 - tilt,
      Math.PI * 1.25 + tilt,
      Math.PI * 1.75 - tilt,
    ];
    for (let i = 0; i < baseDiags.length; i++) {
      emitLaserRay(
        ctx,
        bossX,
        bossY,
        baseDiags[i],
        i % 2 === 0 ? 0xff8c2b : 0x38bdf8,
        9,
        1.22,
      );
    }
    // Corner-to-corner Hyperloop X-cross on every 3rd volley (never overlaps immediately!)
    if (xLaserTick % 3 === 2) {
      const yShift = (xLaserTick % 2 === 0 ? -44 : 44);
      ctx.emitWarningLaser?.(0, 120 + yShift, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT - 80 + yShift, 0xff3b5c, 9, 1.26);
      ctx.emitWarningLaser?.(PLAYFIELD_WIDTH, 120 + yShift, 0, PLAYFIELD_HEIGHT - 80 + yShift, 0xff3b5c, 9, 1.26);
    }
  }

  // Intersecting orbital Starlink star arcs
  const arcTick = tickCount(prevT, t, 0.26 / s.fireRate);
  if (arcTick >= 0) {
    const sats = scaledCount(6, s.density, 4);
    const orbitR = 82 + Math.sin(t * 1.6) * 20;
    const baseOrbit = t * 1.55;
    for (let i = 0; i < sats; i++) {
      const a = baseOrbit + (i * TAU) / sats;
      const sx = bossX + Math.cos(a) * orbitR;
      const sy = bossY + Math.sin(a) * orbitR * 0.62;
      pool.spawnPolar(
        sx,
        sy,
        148 * s.speed,
        a + Math.PI * 0.44,
        5.8,
        'star',
        i % 2 === 0 ? 'gold' : 'cyan',
        { spin: 3.0 },
      );
    }
  }

  // White/red X-citadel ring pulse
  const ringTick = tickCount(prevT, t, 1.35 / s.fireRate);
  if (ringTick >= 0) {
    emitRing(
      pool,
      bossX,
      bossY,
      scaledCount(14, s.density, 8),
      138 * s.speed,
      ringTick * 0.35,
      6.2,
      'ring',
      'white',
    );
  }
}

// ============================================================================
// STAGE 4: SAM ALTMAN (Open Knot Tower) — 5 Phases
// ============================================================================

function patternSamNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Alternating topological ivory/purple curved petal rings
  const ringTick = tickCount(prevT, t, 0.24 / s.fireRate);
  if (ringTick >= 0) {
    const count = scaledCount(10, s.density, 6);
    const dir = ringTick % 2 === 0 ? 1 : -1;
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      (dir > 0 ? 148 : 124) * s.speed,
      t * 1.18 * dir,
      5.4,
      dir > 0 ? 'rice' : 'orb',
      dir > 0 ? 'white' : 'purple',
      { turnRate: 0.22 * dir },
    );
  }

  const aimTick = tickCount(prevT, t, 0.95 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.58,
      195 * s.speed,
      aim,
      5.5,
      'orb',
      'cyan',
    );
  }
}

/**
 * Spell 1: Braided Knot Mandala
 * Multi-petal rose curve (r = cos(k * theta) velocity modulation) + counter-spinning rings
 */
function patternSamSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Rose-curve braided knot mandala (6-petal harmonic speed modulation)
  const roseTick = tickCount(prevT, t, 0.32 / s.fireRate);
  if (roseTick >= 0) {
    const count = scaledCount(22, s.density, 14);
    const dir = Math.floor(t / 4.0) % 2 === 0 ? 1 : -1;
    const rot = t * 0.88 * dir;
    const petals = 6;
    for (let i = 0; i < count; i++) {
      const theta = (i * TAU) / count;
      const roseMod = 0.65 + 0.45 * Math.abs(Math.cos(petals * 0.5 * theta));
      const spd = 158 * roseMod * s.speed;
      pool.spawnPolar(
        bossX,
        bossY,
        spd,
        theta + rot,
        5.4,
        roseTick % 2 === 0 ? 'rice' : 'butterfly',
        roseTick % 2 === 0 ? 'white' : 'cyan',
        { turnRate: 0.34 * dir },
      );
    }
  }

  // Counter-spinning purple/pink ring bursts
  const ringTick = tickCount(prevT, t, 1.15 / s.fireRate);
  if (ringTick >= 0) {
    const n = scaledCount(14, s.density, 8);
    const dir = ringTick % 2 === 0 ? 1 : -1;
    emitRing(
      pool,
      bossX,
      bossY,
      n,
      132 * s.speed,
      t * 1.1 * dir,
      6.6,
      'ring',
      dir > 0 ? 'purple' : 'pink',
    );
  }
}

/**
 * Non-Spell 2: 4D Hypercube Topology (超立方體) + aimed silver kunai bursts
 */
function patternSamNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Rotating 4D Tesseract hypercube projection
  const cubeTick = tickCount(prevT, t, 1.12 / s.fireRate);
  if (cubeTick >= 0) {
    emitHypercube4D(
      pool,
      bossX,
      bossY,
      t * 0.85,
      t * 0.62,
      t * 0.44,
      148 * s.speed,
      s.density,
      cubeTick % 2 === 0 ? 'white' : 'cyan',
      'purple',
    );
  }

  // Aimed silver kunai 2-layer burst
  const kunaiTick = tickCount(prevT, t, 0.88 / s.fireRate);
  if (kunaiTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.44, 218 * s.speed, aim, 4.9, 'kunai', 'white');
    emitFan(pool, bossX, bossY, Math.max(3, n - 1), 0.36, 182 * s.speed, aim, 4.9, 'kunai', 'cyan');
  }
}

/**
 * Spell 2: Context Window Collapse
 * Converging wall streams from left/right + warning-telegraphed vertical purge beams
 */
function patternSamSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Converging token walls pressing inward from left & right borders
  const wallTick = tickCount(prevT, t, 0.28 / s.fireRate);
  if (wallTick >= 0) {
    const rows = scaledCount(4, s.density, 3);
    const yOff = (wallTick % 4) * 32;
    const speed = 136 * s.speed;
    for (let r = 0; r < rows; r++) {
      const y = 78 + r * ((PLAYFIELD_HEIGHT - 160) / Math.max(1, rows - 1)) + (yOff % 48) - 24;
      const swayVy = Math.sin(t * 1.5 + r) * 26;
      pool.spawn(14, y, speed, swayVy, 5.2, 'scale', 'cyan');
      pool.spawn(PLAYFIELD_WIDTH - 14, y, -speed, -swayVy, 5.2, 'scale', 'purple');
    }
  }

  // Warning-telegraphed vertical context purge beams with wide guaranteed safe lanes (>110px gaps!)
  const purgeTick = tickCount(prevT, t, 2.55 / Math.sqrt(s.fireRate));
  if (purgeTick >= 0) {
    const beamCount = s.density >= 1.55 ? 4 : 3;
    const margin = 64;
    const span = PLAYFIELD_WIDTH - margin * 2;
    const shift = (purgeTick % 2) * (span / (beamCount * 2));
    for (let i = 0; i < beamCount; i++) {
      const bx = margin + (i * span) / Math.max(1, beamCount - 1) + (shift - span / (beamCount * 4));
      const clampedX = Math.max(44, Math.min(PLAYFIELD_WIDTH - 44, bx));
      ctx.emitWarningLaser?.(
        clampedX,
        0,
        clampedX,
        PLAYFIELD_HEIGHT,
        i % 2 === 0 ? 0x38bdf8 : 0xc084fc,
        9,
        1.24,
      );
    }
  }

  // Center boss aimed ivory needles so player weaves cleanly between purge columns
  const aimTick = tickCount(prevT, t, 1.05 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.56,
      195 * s.speed,
      aim,
      5.0,
      'needle',
      'white',
    );
  }
}

/**
 * Spell 3: AGI Horizon Singularity
 * Dense multi-speed hypnotic spiral web + alternating sniper fans!
 */
function patternSamSpell3(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Hypnotic golden-angle multi-speed spiral web
  const webTick = tickCount(prevT, t, 0.11 / s.fireRate);
  if (webTick >= 0) {
    const streams = scaledCount(5, s.density, 3);
    const base = webTick * 0.21 + Math.sin(t * 0.85) * 0.72;
    const colors: BulletColorId[] = ['gold', 'cyan', 'pink', 'white', 'purple'];
    for (let i = 0; i < streams; i++) {
      const ang = base + (i * TAU) / streams;
      const speedTier = (104 + ((webTick + i) % 4) * 28) * s.speed;
      pool.spawnPolar(
        bossX,
        bossY,
        speedTier,
        ang,
        5.2,
        i % 2 === 0 ? 'star' : 'orb',
        colors[(webTick + i) % colors.length],
        { spin: i % 2 === 0 ? 2.6 : 0, turnRate: Math.sin(t * 0.5) * 0.16 },
      );
    }

    // Periodic hypnotic horizon expansion ring
    if (webTick % 13 === 0) {
      const ringN = scaledCount(18, s.density, 10);
      emitRing(pool, bossX, bossY, ringN, 142 * s.speed, webTick * 2.3999632, 6.2, 'ring', 'pink');
    }
  }

  // Alternating aimed sniper fans (fast needles + offset slow orbs)
  const sniperTick = tickCount(prevT, t, 1.02 / s.fireRate);
  if (sniperTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    const offset = sniperTick % 2 === 0 ? 0 : 0.12;
    emitFan(pool, bossX, bossY, n, 0.46, 226 * s.speed, aim + offset, 4.8, 'needle', 'white');
    emitFan(pool, bossX, bossY, n + 2, 0.92, 146 * s.speed, aim - offset, 5.6, 'orb', 'purple');
  }
}

// ============================================================================
// STAGE 5 (FINAL): DARIO AMODEI (Constitutional Sanctuary) — 5 Phases
// ============================================================================

function patternDarioNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Charter light twin golden/amber halos
  const haloTick = tickCount(prevT, t, 0.25 / s.fireRate);
  if (haloTick >= 0) {
    const n = scaledCount(11, s.density, 7);
    const dir = haloTick % 2 === 0 ? 1 : -1;
    emitRing(
      pool,
      bossX,
      bossY,
      n,
      (dir > 0 ? 156 : 126) * s.speed,
      t * 1.28 * dir,
      5.4,
      dir > 0 ? 'star' : 'rice',
      dir > 0 ? 'gold' : 'orange',
      { spin: dir > 0 ? 2.4 : 0 },
    );
  }

  // Aimed crimson/terracotta kunai fans
  const aimTick = tickCount(prevT, t, 0.86 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(6, s.density, 4);
    emitFan(pool, bossX, bossY, n, 0.68, 206 * s.speed, aim, 5.2, 'kunai', 'red');
    emitFan(pool, bossX, bossY, Math.max(3, n - 2), 0.38, 168 * s.speed, aim, 5.6, 'orb', 'gold');
  }
}

/**
 * Spell 1: Constitutional Scales
 * Balanced twin crimson/amber opposing arcs + aimed seals
 */
function patternDarioSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Twin scale pans oscillating vertically on left & right of Dario
  const panTick = tickCount(prevT, t, 0.22 / s.fireRate);
  if (panTick >= 0) {
    const tilt = Math.sin(t * 1.35) * 34;
    const leftX = Math.max(58, bossX - 118);
    const rightX = Math.min(PLAYFIELD_WIDTH - 58, bossX + 118);
    const leftY = bossY + 18 + tilt;
    const rightY = bossY + 18 - tilt;
    const n = scaledCount(8, s.density, 5);
    const base = t * 1.05;

    emitRing(pool, leftX, leftY, n, 148 * s.speed, base, 5.4, 'scale', 'red', {
      turnRate: 0.28,
    });
    emitRing(pool, rightX, rightY, n, 148 * s.speed, -base + Math.PI, 5.4, 'scale', 'gold', {
      turnRate: -0.28,
    });
  }

  // Aimed Constitutional Seal rings & fans from center fulcrum
  const sealTick = tickCount(prevT, t, 0.94 / s.fireRate);
  if (sealTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(7, s.density, 5);
    emitFan(pool, bossX, bossY, n, 0.88, 186 * s.speed, aim, 5.8, 'orb', 'orange');
    if (sealTick % 2 === 0) {
      emitRing(
        pool,
        bossX,
        bossY,
        scaledCount(14, s.density, 8),
        122 * s.speed,
        aim + 0.14,
        6.8,
        'ring',
        'gold',
      );
    }
  }
}

/**
 * Non-Spell 2: Rapid sacred geometry rings + cross-fire needles
 */
function patternDarioNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Sacred geometry octagram / hexagram expanding rings
  const geoTick = tickCount(prevT, t, 0.56 / s.fireRate);
  if (geoTick >= 0) {
    const sides = geoTick % 2 === 0 ? 6 : 8;
    const perEdge = scaledCount(3, s.density, 2);
    emitPolygonRing(
      pool,
      bossX,
      bossY,
      sides,
      perEdge,
      144 * s.speed,
      t * 0.72 * (geoTick % 2 === 0 ? 1 : -1),
      5.2,
      'star',
      geoTick % 2 === 0 ? 'gold' : 'orange',
      { spin: 2.2 },
    );
  }

  // Crisp cross-fire needles from Dario + flanking sanctuary pillars
  const needleTick = tickCount(prevT, t, 0.34 / s.fireRate);
  if (needleTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(pool, bossX, bossY, scaledCount(3, s.density, 3), 0.28, 232 * s.speed, aim, 4.6, 'needle', 'red');
    if (needleTick % 2 === 0) {
      const aimL = aimAngle(bossX - 115, bossY + 12, playerX, playerY);
      const aimR = aimAngle(bossX + 115, bossY + 12, playerX, playerY);
      emitFan(pool, bossX - 115, bossY + 12, 3, 0.32, 198 * s.speed, aimL, 4.6, 'needle', 'gold');
      emitFan(pool, bossX + 115, bossY + 12, 3, 0.32, 198 * s.speed, aimR, 4.6, 'needle', 'gold');
    }
  }
}

/**
 * Spell 2: Red-Team Cathedral (Stained-Glass Overhaul!)
 * Multi-layer diamond refraction light lattice (`morphAt: 0.65`, `morphAngleDelta: ±0.58`,
 * `morphSpeedMul: 1.18`), cathedral radial warning lasers, aimed crimson/gold needle lances,
 * and escalating `< 45% HP` refracting prism rain!
 */
function patternDarioSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, hpRatio, rng } = ctx;
  const isEscalated = hpRatio < 0.45;

  // 1) Multi-layer Stained-Glass Diamond Refraction Light Lattice (pause & snap into diamond panes!)
  const prismTick = tickCount(prevT, t, (isEscalated ? 0.36 : 0.44) / s.fireRate);
  if (prismTick >= 0) {
    const count = scaledCount(isEscalated ? 12 : 10, s.density, 7);
    const baseRot = t * 0.56 + prismTick * 0.28;
    const colorA = STAINED_GLASS_COLORS[prismTick % STAINED_GLASS_COLORS.length];
    const colorB = STAINED_GLASS_COLORS[(prismTick + 2) % STAINED_GLASS_COLORS.length];
    const refractFlags = BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_REFRACT;

    // Clockwise refracting prism layer
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      144 * s.speed,
      baseRot,
      5.5,
      prismTick % 2 === 0 ? 'scale' : 'butterfly',
      colorA,
      {
        morphAt: 0.65,
        morphAngleDelta: 0.58,
        morphSpeedMul: 1.18,
        morphTurnRate: 0.08,
        flags: refractFlags,
      },
    );

    // Counter-clockwise refracting prism layer (crosses Layer A into stained-glass diamonds!)
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      118 * s.speed,
      baseRot + Math.PI / count,
      5.3,
      prismTick % 2 === 0 ? 'butterfly' : 'scale',
      colorB,
      {
        morphAt: 0.65,
        morphAngleDelta: -0.58,
        morphSpeedMul: 1.18,
        morphTurnRate: -0.08,
        flags: refractFlags,
      },
    );
  }

  // 2) Stained-Glass Cathedral Radial Warning Lasers (wider angular pockets & wave spacing!)
  const laserTick = tickCount(prevT, t, (isEscalated ? 2.45 : 2.75) / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const rays = s.density >= 1.5 ? (isEscalated ? 6 : 5) : isEscalated ? 5 : 4;
    const baseAim = Math.PI * 0.5 + Math.sin(laserTick * 0.85) * 0.34;
    const spread = Math.PI * 1.18;
    const start = baseAim - spread * 0.5;
    const step = spread / Math.max(1, rays - 1);
    for (let i = 0; i < rays; i++) {
      const hex = i % 3 === 0 ? 0xf43f5e : i % 3 === 1 ? 0xffd84a : 0xb26bff;
      emitLaserRay(ctx, bossX, bossY, start + i * step, hex, 9, 1.22);
    }
  }

  // 3) Interleaved Aimed Crimson & Gold Needle Lances
  const lanceTick = tickCount(prevT, t, (isEscalated ? 0.84 : 0.98) / s.fireRate);
  if (lanceTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.44, 226 * s.speed, aim, 4.7, 'needle', 'red');
    emitFan(
      pool,
      bossX,
      bossY,
      Math.max(3, n - 1),
      0.38,
      184 * s.speed,
      aim,
      4.7,
      'needle',
      'gold',
    );
  }

  // 4) Escalating < 45% HP Stained-Glass Prism Rain from upper cathedral nave
  if (isEscalated) {
    const rainTick = tickCount(prevT, t, 0.22 / s.fireRate);
    if (rainTick >= 0) {
      const drops = scaledCount(3, s.density, 2);
      for (let i = 0; i < drops; i++) {
        const rx = 34 + rng() * (PLAYFIELD_WIDTH - 68);
        const dirSign = (rainTick + i) % 2 === 0 ? 1 : -1;
        const col = STAINED_GLASS_COLORS[(rainTick + i) % STAINED_GLASS_COLORS.length];
        pool.spawnPolar(
          rx,
          12,
          (106 + rng() * 42) * s.speed,
          Math.PI * 0.5 + (rng() - 0.5) * 0.24,
          5.6,
          i % 2 === 0 ? 'butterfly' : 'star',
          col,
          {
            morphAt: 0.65,
            morphAngleDelta: 0.48 * dirSign,
            morphSpeedMul: 1.18,
            spin: i % 2 === 1 ? 2.6 : 0,
            flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_REFRACT,
          },
        );
      }
    }
  }
}

/**
 * Spell 3 (FINAL LAST WORD): Constitutional Final Judgement — Eternal Amethyst
 * 100% DISTINCT from Stained Glass (`dario_spell_2`):
 *  1) Sacred Judgement Light Pillars: vertical golden-amethyst corridors with fair dodge lanes
 *  2) Twin Balanced-Scale Crossing Golden Streams from left/right levitating fulcrums
 *  3) Central Spinning Holy Cross Starwheel crystallizing with `delay: 0.52` (4-arm -> twin 8-arm < 35% HP!)
 *  4) Desperation Finale (`hpRatio < 0.35`): faster pillars, twin counter-rotating 8-arm holy cross wheels,
 *     and a sweeping apex golden-amethyst starlight spray!
 */
function patternDarioSpell3(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT, hpRatio } = ctx;
  const isDesperation = hpRatio < 0.35;
  const isMidLift = hpRatio < 0.68;

  // 1) Sacred Judgement Light Pillars (wide fair dodge lanes & generous cadence!)
  const pillarInterval = isDesperation ? 2.35 : isMidLift ? 2.75 : 3.05;
  const pillarTick = tickCount(prevT, t, pillarInterval / Math.sqrt(s.fireRate));
  if (pillarTick >= 0) {
    const pillarCount = isDesperation || s.density >= 1.5 ? 4 : 3;
    const margin = 64;
    const span = PLAYFIELD_WIDTH - margin * 2;
    const laneWidth = span / Math.max(1, pillarCount - 1);
    const halfShift = (pillarTick % 2 === 0 ? -0.2 : 0.2) * laneWidth;
    for (let i = 0; i < pillarCount; i++) {
      const px = Math.max(
        46,
        Math.min(PLAYFIELD_WIDTH - 46, margin + i * laneWidth + halfShift),
      );
      const colorHex = (i + pillarTick) % 2 === 0 ? 0xffd84a : 0xb26bff;
      ctx.emitWarningLaser?.(
        px,
        0,
        px,
        PLAYFIELD_HEIGHT,
        colorHex,
        isDesperation ? 10 : 9,
        isDesperation ? 1.18 : 1.28,
      );
    }
  }

  // 2) Twin Balanced-Scale Crossing Golden Streams (left x=46 & right x=PLAYFIELD_WIDTH-46 fulcrums)
  const scaleTick = tickCount(prevT, t, (isDesperation ? 0.19 : 0.25) / s.fireRate);
  if (scaleTick >= 0) {
    const balanceTilt = Math.sin(t * 1.15) * 34;
    const leftX = 46;
    const rightX = PLAYFIELD_WIDTH - 46;
    const leftY = 122 + balanceTilt;
    const rightY = 122 - balanceTilt;
    const streamN = scaledCount(isDesperation ? 4 : 3, s.density, 2);
    const arcSweep = Math.sin(t * 0.92) * 0.24;
    const isGold = scaleTick % 2 === 0;

    // Left scale fulcrum pouring golden/white river rightward & downward
    emitFan(
      pool,
      leftX,
      leftY,
      streamN,
      0.42,
      (isGold ? 156 : 132) * s.speed,
      Math.PI * 0.24 + arcSweep,
      5.2,
      isGold ? 'scale' : 'rice',
      isGold ? 'gold' : 'white',
      { turnRate: 0.18 },
    );

    // Right scale fulcrum pouring mirrored counter-arcing river leftward & downward
    emitFan(
      pool,
      rightX,
      rightY,
      streamN,
      0.42,
      (isGold ? 156 : 132) * s.speed,
      Math.PI * 0.76 - arcSweep,
      5.2,
      isGold ? 'scale' : 'rice',
      isGold ? 'white' : 'gold',
      { turnRate: -0.18 },
    );
  }

  // 3) Central Spinning Holy Cross Starwheel (magic-circle `delay: 0.52` bloom! 4-arm -> twin 8-arm < 35% HP!)
  const crossTick = tickCount(prevT, t, (isDesperation ? 0.94 : 1.14) / s.fireRate);
  if (crossTick >= 0) {
    const arms = isDesperation ? 8 : 4;
    const armLen = scaledCount(isDesperation ? 5 : 4, s.density, 3);
    const dir = crossTick % 2 === 0 ? 1 : -1;
    const wheelRot = t * 0.78 * dir + crossTick * 0.39;

    for (let a = 0; a < arms; a++) {
      const armAngle = wheelRot + (a * TAU) / arms;
      for (let k = 0; k < armLen; k++) {
        const dist = 26 + k * 14;
        const sx = bossX + Math.cos(armAngle) * dist;
        const sy = bossY + Math.sin(armAngle) * dist;
        const spd = (108 + k * 15) * s.speed;
        const isTip = k === armLen - 1;
        pool.spawnPolar(
          sx,
          sy,
          spd,
          armAngle + 0.14 * dir,
          isTip ? 6.0 : 5.1,
          isTip ? 'star' : 'orb',
          a % 2 === 0 ? 'purple' : 'gold',
          {
            delay: 0.52,
            turnRate: 0.3 * dir,
            spin: isTip ? 3.2 : 0,
          },
        );

        // Maltese Cross flared tip wings on the outermost crystal of each arm
        if (isTip) {
          const perp = armAngle + Math.PI * 0.5;
          for (let side = -1; side <= 1; side += 2) {
            pool.spawnPolar(
              sx + Math.cos(perp) * 11 * side,
              sy + Math.sin(perp) * 11 * side,
              spd * 0.94,
              armAngle + (0.14 * dir) + 0.08 * side,
              4.8,
              'rice',
              'white',
              { delay: 0.52, turnRate: 0.28 * dir },
            );
          }
        }
      }
    }

    // Desperation twin counter-rotating 8-arm Holy Cross wheel
    if (isDesperation) {
      const twinRot = -wheelRot + Math.PI / arms;
      for (let a = 0; a < arms; a++) {
        const armAngle = twinRot + (a * TAU) / arms;
        for (let k = 0; k < Math.max(3, armLen - 1); k++) {
          const dist = 32 + k * 15;
          pool.spawnPolar(
            bossX + Math.cos(armAngle) * dist,
            bossY + Math.sin(armAngle) * dist,
            (116 + k * 16) * s.speed,
            armAngle - 0.16 * dir,
            5.0,
            k === 0 ? 'ring' : 'star',
            a % 2 === 0 ? 'white' : 'pink',
            {
              delay: 0.58,
              turnRate: -0.32 * dir,
              spin: 2.6,
            },
          );
        }
      }
    }
  }

  // 4) Desperation Finale (< 35% HP): Sacred Amethyst Mandala Geometry (曼陀羅 — zero spray!)
  if (isDesperation) {
    const mandalaTick = tickCount(prevT, t, 1.15 / s.fireRate);
    if (mandalaTick >= 0) {
      emitMandalaGeometry(
        pool,
        bossX,
        bossY,
        t * 0.72,
        148 * s.speed,
        s.density,
        'gold',
        'purple',
        'pink',
      );
    }
  }
}

// ============================================================================
// EX SUPER SECRET STAGE: AGI-CORRUPTED DARK DEEPSEEK — 6 Epic Phases
// ============================================================================

/**
 * EX Non-Spell 1: Abyssal Rotating Chessboard (深淵旋轉棋盤) + crimson deep-sea fans
 */
function patternExDeepSeekNonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  const boardTick = tickCountNow(prevT, t, 0.96 / s.fireRate);
  if (boardTick >= 0) {
    emitRotatingChessboard(
      pool,
      bossX,
      bossY,
      t * 0.68 + (boardTick % 2) * 0.39,
      154 * s.speed,
      s.density,
      boardTick % 2 === 0 ? 'red' : 'purple',
      'cyan',
    );
  }

  const aimTick = tickCount(prevT, t, 0.88 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(pool, bossX, bossY, scaledCount(5, s.density, 3), 0.56, 206 * s.speed, aim, 5.0, 'needle', 'red');
    emitFan(pool, bossX, bossY, scaledCount(4, s.density, 3), 0.42, 168 * s.speed, aim, 5.4, 'orb', 'cyan');
  }
}

/**
 * EX Spell 1: Abyssal School of Big Fat Fish (大肥魚噬世狂潮!)
 * Launches cohesive vector-sampled Big Fat Fish (大肥魚) silhouettes swimming in sweeping arcs!
 */
function patternExDeepSeekSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Big Fat Fish (大肥魚) SVG formations swimming out from Dark DeepSeek + abyssal flanks!
  const fishTick = tickCountNow(prevT, t, 1.32 / s.fireRate);
  if (fishTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const primary: BulletColorId = fishTick % 2 === 0 ? 'cyan' : 'blue';
    const accent: BulletColorId = fishTick % 2 === 0 ? 'red' : 'gold';
    emitBigFatFishFormation(pool, bossX, bossY, aim, 148 * s.speed, s.density, primary, accent);

    // Side-swimming Big Fat Fish schools crisscrossing the abyssal trench
    const sideY = 120 + (fishTick % 3) * 84;
    const fromLeft = fishTick % 2 === 0;
    emitBigFatFishFormation(
      pool,
      fromLeft ? 36 : PLAYFIELD_WIDTH - 36,
      sideY,
      fromLeft ? 0.24 : Math.PI - 0.24,
      128 * s.speed,
      s.density * 0.78,
      'purple',
      'cyan',
    );
  }

  // Deep-sea bubble rings
  const bubbleTick = tickCount(prevT, t, 1.18 / s.fireRate);
  if (bubbleTick >= 0) {
    emitRing(
      pool,
      bossX,
      bossY,
      scaledCount(14, s.density, 9),
      124 * s.speed,
      t * 0.85,
      6.0,
      'ring',
      bubbleTick % 2 === 0 ? 'cyan' : 'red',
      { turnRate: bubbleTick % 2 === 0 ? 0.2 : -0.2 },
    );
  }
}

/**
 * EX Non-Spell 2: Corrupted Crimson Floral Bloom (墮落花朵綻放)
 */
function patternExDeepSeekNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  const bloomTick = tickCountNow(prevT, t, 0.76 / s.fireRate);
  if (bloomTick >= 0) {
    const dir = bloomTick % 2 === 0 ? 1 : -1;
    emitFloralBloom(
      pool,
      bossX,
      bossY,
      t * 0.62 * dir,
      152 * s.speed,
      s.density,
      8,
      bloomTick % 2 === 0 ? 'red' : 'purple',
      'pink',
      dir,
    );
  }

  const sniperTick = tickCount(prevT, t, 0.92 / s.fireRate);
  if (sniperTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(pool, bossX, bossY, scaledCount(5, s.density, 3), 0.46, 218 * s.speed, aim, 4.8, 'kunai', 'white');
  }
}

/**
 * EX Spell 2: 4D AGI Hypercube Prison (四維超立方體・人類清零牢籠)
 * Live rotating 4D Tesseract projections + crimson purge warning lasers!
 */
function patternExDeepSeekSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Dual phase-shifted 4D Hypercube projections
  const cubeTick = tickCountNow(prevT, t, 1.05 / s.fireRate);
  if (cubeTick >= 0) {
    emitHypercube4D(
      pool,
      bossX,
      bossY,
      t * 0.92,
      t * 0.66,
      t * 0.5,
      154 * s.speed,
      s.density,
      cubeTick % 2 === 0 ? 'red' : 'cyan',
      cubeTick % 2 === 0 ? 'purple' : 'white',
    );
  }

  // Crimson AGI triangulation warning lasers
  const laserTick = tickCount(prevT, t, 2.55 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const rays = s.density >= 1.5 ? 5 : 4;
    const spread = Math.PI * 0.98;
    const start = aim - spread * 0.5;
    const step = spread / Math.max(1, rays - 1);
    for (let i = 0; i < rays; i++) {
      emitLaserRay(ctx, bossX, bossY, start + i * step, i % 2 === 0 ? 0xf43f5e : 0x38bdf8, 9, 1.2);
    }
  }
}

/**
 * EX Spell 3: Assimilated Cyber-Pantheon SVG Armada (萬象 SVG 幻影艦隊)
 * Corrupted Dark DeepSeek hijacks and fires SpaceX, Twitter Blue Bird, AND Big Fat Fish SVG formations!
 */
function patternExDeepSeekSpell3(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  const cycleTick = tickCountNow(prevT, t, 1.38 / s.fireRate);
  if (cycleTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const mode = cycleTick % 3;
    if (mode === 0) {
      emitBigFatFishFormation(pool, bossX, bossY, aim, 152 * s.speed, s.density, 'red', 'gold');
    } else if (mode === 1) {
      emitSpaceXLogoFormation(pool, bossX, bossY, aim, 156 * s.speed, s.density, Math.sin(t) * 0.2);
    } else {
      emitTwitterBirdFormation(pool, bossX, bossY, t * 0.72, 136 * s.speed, s.density, 3);
    }
  }

  // Sacred Mandala pulse weaving all 3 SVG armadas together
  const mandalaTick = tickCount(prevT, t, 1.65 / s.fireRate);
  if (mandalaTick >= 0) {
    emitMandalaGeometry(
      pool,
      bossX,
      bossY,
      t * 0.58,
      132 * s.speed,
      s.density * 0.85,
      'purple',
      'cyan',
      'red',
    );
  }
}

/**
 * EX Spell 4 (EX LAST WORD): AGI Extinction Protocol — Abyssal Mandala & Tesseract Finale
 */
function patternExDeepSeekSpell4(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, hpRatio } = ctx;
  const isApex = hpRatio < 0.45;

  // 1) Grand Crimson-Azure Mandala Geometry
  const mandalaTick = tickCountNow(prevT, t, (isApex ? 0.92 : 1.12) / s.fireRate);
  if (mandalaTick >= 0) {
    emitMandalaGeometry(
      pool,
      bossX,
      bossY,
      t * 0.78 * (mandalaTick % 2 === 0 ? 1 : -1),
      150 * s.speed,
      s.density,
      'red',
      'purple',
      'cyan',
    );
  }

  // 2) Alternating 4D Hypercube & Big Fat Fish Apex Bursts
  const apexTick = tickCount(prevT, t, (isApex ? 1.48 : 1.78) / s.fireRate);
  if (apexTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    if (apexTick % 2 === 0) {
      emitHypercube4D(
        pool,
        bossX,
        bossY,
        t * 1.05,
        t * 0.74,
        t * 0.58,
        152 * s.speed,
        s.density,
        'gold',
        'red',
      );
    } else {
      emitBigFatFishFormation(pool, bossX, bossY, aim, 158 * s.speed, s.density, 'cyan', 'red');
    }
  }

  // 3) Floral Bloom petals in final desperation phase (< 45% HP)
  if (isApex) {
    const bloomTick = tickCount(prevT, t, 1.24 / s.fireRate);
    if (bloomTick >= 0) {
      emitFloralBloom(
        pool,
        bossX,
        bossY,
        -t * 0.7,
        142 * s.speed,
        s.density * 0.85,
        7,
        'pink',
        'white',
        bloomTick % 2 === 0 ? 1 : -1,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Fallback Boss Non-Spell (safety fallback for any unrecognized patternId)
// ---------------------------------------------------------------------------

function patternBossNonSpellFallback(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, stageIndex } = ctx;
  const stageColors: BulletColorId[] = ['green', 'cyan', 'orange', 'purple', 'gold'];
  const stageAlt: BulletColorId[] = ['cyan', 'blue', 'red', 'white', 'orange'];
  const primary = stageColors[(stageIndex - 1) % stageColors.length];
  const secondary = stageAlt[(stageIndex - 1) % stageAlt.length];

  const spiralTick = tickCount(prevT, t, 0.24 / s.fireRate);
  if (spiralTick >= 0) {
    const arms = scaledCount(6 + stageIndex, s.density, 4);
    const angle = t * (1.1 + stageIndex * 0.14) * (spiralTick % 2 === 0 ? 1 : -1);
    emitRing(
      pool,
      bossX,
      bossY,
      arms,
      (124 + stageIndex * 10) * s.speed,
      angle,
      5.5,
      'rice',
      primary,
    );
  }

  const aimTick = tickCount(prevT, t, 1.25 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const fanN = scaledCount(3 + Math.floor(stageIndex / 2), s.density, 3);
    emitFan(
      pool,
      bossX,
      bossY,
      fanN,
      0.55,
      (155 + stageIndex * 10) * s.speed,
      aim,
      6.0,
      'orb',
      secondary,
    );
  }
}

// ---------------------------------------------------------------------------
// Stage Minion Patterns
// ---------------------------------------------------------------------------

export function emitMinionPattern(
  pool: EnemyBulletPool,
  enemyKind: 'drone' | 'turret' | 'firewall' | 'crawler' | 'midboss',
  x: number,
  y: number,
  playerX: number,
  playerY: number,
  bulletShape: BulletShapeId,
  bulletColor: BulletColorId,
  difficulty: DifficultyId,
  shotIndex: number,
): void {
  const s = DIFFICULTY_PATTERN_SCALE[difficulty];
  const aim = aimAngle(x, y, playerX, playerY);

  switch (enemyKind) {
    case 'drone': {
      const n = difficulty === 'easy' ? 1 : difficulty === 'lunatic' ? 3 : 2;
      emitFan(pool, x, y, n, 0.28, 155 * s.speed, aim, 5.0, bulletShape, bulletColor);
      break;
    }
    case 'turret': {
      const n = scaledCount(5, s.density, 3);
      emitFan(pool, x, y, n, 0.85, 142 * s.speed, aim, 5.5, bulletShape, bulletColor);
      break;
    }
    case 'firewall': {
      const n = scaledCount(10, s.density, 6);
      emitRing(pool, x, y, n, 122 * s.speed, shotIndex * 0.35, 5.5, bulletShape, bulletColor);
      break;
    }
    case 'crawler': {
      const n = scaledCount(3, s.density, 2);
      emitFan(pool, x, y, n, 0.45, 172 * s.speed, aim, 5.0, bulletShape, bulletColor);
      break;
    }
    case 'midboss': {
      const ringN = scaledCount(14, s.density, 8);
      emitRing(
        pool,
        x,
        y,
        ringN,
        136 * s.speed,
        shotIndex * 0.42,
        6.0,
        bulletShape,
        bulletColor,
      );
      emitFan(
        pool,
        x,
        y,
        scaledCount(5, s.density, 3),
        0.58,
        178 * s.speed,
        aim,
        6.0,
        'orb',
        'white',
      );
      break;
    }
  }
}
