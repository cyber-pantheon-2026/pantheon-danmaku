import type {
  BossCeoId,
  BulletColorId,
  BulletShapeId,
  DifficultyId,
} from '../types/danmaku';
import {
  BULLET_FLAG_ALIGN_VEL,
  BULLET_FLAG_BOUNCE_SIDE,
  BULLET_FLAG_BOUNCE_TOP,
  EnemyBulletPool,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
} from './BulletPool';

const TAU = Math.PI * 2;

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
  opts?: {
    spin?: number;
    turnRate?: number;
    ax?: number;
    ay?: number;
    maxSpeed?: number;
    flags?: number;
  },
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
  opts?: {
    spin?: number;
    turnRate?: number;
    ax?: number;
    ay?: number;
    maxSpeed?: number;
    flags?: number;
  },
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
  opts?: {
    spin?: number;
    turnRate?: number;
    flags?: number;
  },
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
 * Wall-bouncing emerald rays + staggered fan waves creating ray-traced geometric grids.
 */
function patternJensenSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Wall-bouncing emerald & cyan ray-traced beams
  const rayTick = tickCount(prevT, t, 0.44 / s.fireRate);
  if (rayTick >= 0) {
    const rays = scaledCount(10, s.density, 6);
    const base = Math.sin(t * 0.65) * 0.42 + (rayTick % 2) * (Math.PI / rays);
    emitRing(
      pool,
      bossX,
      bossY,
      rays,
      166 * s.speed,
      base,
      5.2,
      'needle',
      rayTick % 2 === 0 ? 'green' : 'cyan',
      { flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE },
    );
    emitRing(
      pool,
      bossX,
      bossY,
      rays,
      120 * s.speed,
      base + Math.PI / rays,
      4.8,
      'rice',
      'green',
      { flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE },
    );
  }

  // Layered gold & lime fan waves aimed at player with readable gaps
  const fanTick = tickCount(prevT, t, 1.05 / s.fireRate);
  if (fanTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(6, s.density, 4);
    emitFan(pool, bossX, bossY, n, 0.85, 205 * s.speed, aim, 6.0, 'orb', 'gold');
    emitFan(pool, bossX, bossY, n - 1, 0.7, 168 * s.speed, aim, 5.2, 'kunai', 'green');
  }
}

/**
 * Non-Spell 2: Rapid alternating CUDA core rings + aimed kunai snipers
 */
function patternJensenNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  const ringTick = tickCount(prevT, t, 0.34 / s.fireRate);
  if (ringTick >= 0) {
    const count = scaledCount(12, s.density, 8);
    const offset = (ringTick % 2) * (Math.PI / count) + ringTick * 0.14;
    const isEven = ringTick % 2 === 0;
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      (isEven ? 156 : 126) * s.speed,
      offset,
      5.2,
      isEven ? 'ring' : 'rice',
      isEven ? 'green' : 'cyan',
    );
  }

  // Fast aimed kunai sniper burst (3-round staggered velocity stream)
  const sniperTick = tickCount(prevT, t, 0.88 / s.fireRate);
  if (sniperTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const fanN = scaledCount(3, s.density, 3);
    for (let layer = 0; layer < 3; layer++) {
      emitFan(
        pool,
        bossX,
        bossY,
        fanN,
        0.24 + layer * 0.06,
        (195 + layer * 30) * s.speed,
        aim,
        5.0,
        'kunai',
        layer === 1 ? 'gold' : 'green',
      );
    }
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

  // Warning-telegraphed emerald laser bursts (radial + aimed flanking beams)
  const laserTick = tickCount(prevT, t, 2.35 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const beamCount = s.density >= 1.4 ? 6 : 4;
    const spread = Math.PI * 0.85;
    const start = aim - spread * 0.5 + (laserTick % 2 === 0 ? 0.08 : -0.08);
    const step = spread / Math.max(1, beamCount - 1);
    for (let i = 0; i < beamCount; i++) {
      emitLaserRay(ctx, bossX, bossY, start + i * step, 0x3be87a, 11, 1.32);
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
 * Dual-mirrored intersecting petal curtains + aimed sapphire spears
 */
function patternZuckSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Dual-mirrored left/right curved petal curtains
  const petalTick = tickCount(prevT, t, 0.22 / s.fireRate);
  if (petalTick >= 0) {
    const ox = 88 + Math.sin(t * 1.1) * 34;
    const petals = scaledCount(7, s.density, 5);
    const angleA = t * 1.08 + Math.sin(t * 0.7) * 0.5;
    const angleB = Math.PI - angleA;
    emitRing(
      pool,
      bossX - ox,
      bossY + 14,
      petals,
      142 * s.speed,
      angleA,
      5.6,
      petalTick % 2 === 0 ? 'butterfly' : 'scale',
      'cyan',
      { turnRate: 0.24 },
    );
    emitRing(
      pool,
      bossX + ox,
      bossY + 14,
      petals,
      142 * s.speed,
      angleB,
      5.6,
      petalTick % 2 === 0 ? 'butterfly' : 'scale',
      'purple',
      { turnRate: -0.24 },
    );
  }

  // Aimed sapphire needle spears piercing the petal seams
  const spearTick = tickCount(prevT, t, 0.96 / s.fireRate);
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
        (190 + k * 36) * s.speed,
        aim,
        4.8,
        'needle',
        k === 0 ? 'blue' : 'white',
      );
    }
  }
}

/**
 * Non-Spell 2: Oscillating metaverse rings with speed-varied rice streams
 */
function patternZuckNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  const streamTick = tickCount(prevT, t, 0.19 / s.fireRate);
  if (streamTick >= 0) {
    const arms = scaledCount(9, s.density, 6);
    const osc = Math.sin(t * 1.75) * 1.45;
    const speedBand = (112 + (streamTick % 4) * 28) * s.speed;
    emitRing(
      pool,
      bossX,
      bossY,
      arms,
      speedBand,
      osc + streamTick * 0.05,
      4.9,
      'rice',
      streamTick % 2 === 0 ? 'cyan' : 'blue',
    );
  }

  const ringTick = tickCount(prevT, t, 1.25 / s.fireRate);
  if (ringTick >= 0) {
    const count = scaledCount(14, s.density, 8);
    emitRing(pool, bossX, bossY, count, 132 * s.speed, t * 0.6, 6.8, 'ring', 'purple');
  }
}

/**
 * Spell 2: Infinite VR Hex Prison
 * Hexagonal cage walls + warning-telegraphed cyan cross-lasers + tight gap weaving
 */
function patternZuckSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Expanding hexagonal geometric cage walls
  const hexTick = tickCount(prevT, t, 0.72 / s.fireRate);
  if (hexTick >= 0) {
    const perEdge = scaledCount(4, s.density, 3);
    const rot = hexTick * 0.26 + Math.sin(t * 0.6) * 0.2;
    emitPolygonRing(
      pool,
      bossX,
      bossY,
      6,
      perEdge,
      134 * s.speed,
      rot,
      5.2,
      'scale',
      hexTick % 2 === 0 ? 'cyan' : 'blue',
    );
    emitPolygonRing(
      pool,
      bossX,
      bossY,
      6,
      Math.max(2, perEdge - 1),
      98 * s.speed,
      rot + Math.PI / 6,
      5.5,
      'orb',
      'purple',
    );
  }

  // Warning-telegraphed cyan cross-lasers locking horizontal/diagonal VR cage slices
  const laserTick = tickCount(prevT, t, 2.25 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const pairs = s.density >= 1.45 ? 3 : 2;
    for (let i = 0; i < pairs; i++) {
      const ang = aim + (i - (pairs - 1) * 0.5) * 0.52;
      emitLaserRay(ctx, bossX, bossY, ang, 0x2ef0ff, 11, 1.35);
    }
    // Cross-arena horizontal/slanted VR lattice beam near player's upper/lower band
    const crossY = Math.max(220, Math.min(PLAYFIELD_HEIGHT - 120, playerY - 68 + (laserTick % 2) * 136));
    const fromLeft = laserTick % 2 === 0;
    ctx.emitWarningLaser?.(
      fromLeft ? 0 : PLAYFIELD_WIDTH,
      crossY - 45,
      fromLeft ? PLAYFIELD_WIDTH : 0,
      crossY + 45,
      0x60a5fa,
      10,
      1.42,
    );
  }

  // Tight micro-weaving aimed ring pulse
  const weaveTick = tickCount(prevT, t, 1.35 / s.fireRate);
  if (weaveTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(7, s.density, 5),
      1.15,
      166 * s.speed,
      aim,
      5.4,
      'rice',
      'white',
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
 * Spell 1: Raptor Orbital Barrage
 * Accelerating thruster flame meteors + side-sweeping fans
 */
function patternElonSpell1(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT, rng } = ctx;

  // Accelerating thruster flame meteors (upward launch -> blazing downward acceleration)
  const meteorTick = tickCount(prevT, t, 0.14 / s.fireRate);
  if (meteorTick >= 0) {
    const sparks = scaledCount(4, s.density, 2);
    for (let i = 0; i < sparks; i++) {
      const spread = (rng() - 0.5) * 235 * s.speed;
      const launchVy = -(85 + rng() * 105) * s.speed;
      const isStar = i % 2 === 0;
      pool.spawn(
        bossX + (rng() - 0.5) * 40,
        bossY - 10,
        spread,
        launchVy,
        isStar ? 6.0 : 5.0,
        isStar ? 'star' : 'rice',
        isStar ? 'orange' : 'gold',
        {
          ay: 175 * s.speed,
          maxSpeed: 295 * s.speed,
          spin: isStar ? 3.8 : 0,
        },
      );
    }
  }

  // Side-sweeping thruster fans from left & right launchpad towers
  const sweepTick = tickCount(prevT, t, 0.58 / s.fireRate);
  if (sweepTick >= 0) {
    const sweep = Math.sin(t * 1.45) * 0.42;
    const fanN = scaledCount(4, s.density, 3);
    emitFan(pool, 26, 130, fanN, 0.48, 172 * s.speed, Math.PI * 0.28 + sweep, 5.2, 'kunai', 'red');
    emitFan(
      pool,
      PLAYFIELD_WIDTH - 26,
      130,
      fanN,
      0.48,
      172 * s.speed,
      Math.PI * 0.72 - sweep,
      5.2,
      'kunai',
      'red',
    );
  }

  // Orbital shock ring
  const shockTick = tickCount(prevT, t, 1.55 / s.fireRate);
  if (shockTick >= 0) {
    emitRing(
      pool,
      bossX,
      bossY,
      scaledCount(14, s.density, 8),
      154 * s.speed,
      t * 0.6,
      6.4,
      'orb',
      'white',
    );
  }
}

/**
 * Non-Spell 2: Twin booster spirals + fast gold needle snipers
 */
function patternElonNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Flanking twin booster counter-spirals
  const spiralTick = tickCount(prevT, t, 0.16 / s.fireRate);
  if (spiralTick >= 0) {
    const arms = scaledCount(5, s.density, 3);
    const podOffset = 78;
    const rot = t * 2.1;
    emitRing(pool, bossX - podOffset, bossY + 12, arms, 152 * s.speed, rot, 5.0, 'rice', 'orange');
    emitRing(pool, bossX + podOffset, bossY + 12, arms, 152 * s.speed, -rot, 5.0, 'rice', 'red');
  }

  // Fast gold needle snipers locked onto player
  const sniperTick = tickCount(prevT, t, 0.74 / s.fireRate);
  if (sniperTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.34, 235 * s.speed, aim, 4.6, 'needle', 'gold');
    emitFan(pool, bossX, bossY, Math.max(3, n - 2), 0.18, 268 * s.speed, aim, 4.6, 'needle', 'white');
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

  // Warning-telegraphed diagonal X-lasers sweeping across the arena
  const xLaserTick = tickCount(prevT, t, 2.05 / Math.sqrt(s.fireRate));
  if (xLaserTick >= 0) {
    const tilt = Math.sin(xLaserTick * 0.9) * 0.18;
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
        12,
        1.32,
      );
    }
    // Corner-to-corner Hyperloop X-cross on alternating volleys
    if (xLaserTick % 2 === 1) {
      const yShift = (xLaserTick % 4 === 1 ? -40 : 40);
      ctx.emitWarningLaser?.(0, 120 + yShift, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT - 80 + yShift, 0xff3b5c, 10, 1.38);
      ctx.emitWarningLaser?.(PLAYFIELD_WIDTH, 120 + yShift, 0, PLAYFIELD_HEIGHT - 80 + yShift, 0xff3b5c, 10, 1.38);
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
 * Non-Spell 2: Swirling token rings + aimed silver kunai bursts
 */
function patternSamNonSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Swirling multi-speed token rings
  const tokenTick = tickCount(prevT, t, 0.38 / s.fireRate);
  if (tokenTick >= 0) {
    const n = scaledCount(12, s.density, 8);
    const base = t * 1.35;
    emitRing(pool, bossX, bossY, n, 152 * s.speed, base, 6.0, 'ring', 'purple', {
      turnRate: 0.25,
    });
    emitRing(pool, bossX, bossY, n, 114 * s.speed, -base + 0.2, 5.2, 'orb', 'cyan', {
      turnRate: -0.25,
    });
  }

  // Aimed silver kunai 3-layer burst
  const kunaiTick = tickCount(prevT, t, 0.78 / s.fireRate);
  if (kunaiTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, n, 0.44, 224 * s.speed, aim, 4.9, 'kunai', 'white');
    emitFan(pool, bossX, bossY, Math.max(3, n - 1), 0.36, 186 * s.speed, aim, 4.9, 'kunai', 'cyan');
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

  // Warning-telegraphed vertical context purge beams with guaranteed safe lanes
  const purgeTick = tickCount(prevT, t, 1.95 / Math.sqrt(s.fireRate));
  if (purgeTick >= 0) {
    const beamCount = s.density >= 1.5 ? 5 : 4;
    const margin = 52;
    const span = PLAYFIELD_WIDTH - margin * 2;
    const shift = (purgeTick % 2) * (span / (beamCount * 2));
    for (let i = 0; i < beamCount; i++) {
      const bx = margin + (i * span) / Math.max(1, beamCount - 1) + (shift - span / (beamCount * 4));
      const clampedX = Math.max(36, Math.min(PLAYFIELD_WIDTH - 36, bx));
      ctx.emitWarningLaser?.(
        clampedX,
        0,
        clampedX,
        PLAYFIELD_HEIGHT,
        i % 2 === 0 ? 0x38bdf8 : 0xc084fc,
        12,
        1.38,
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
 * Spell 2: Red-Team Cathedral
 * Stained-glass radial beams with warning laser telegraphs + cascading butterfly curtains
 */
function patternDarioSpell2(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, rng } = ctx;

  // Stained-glass cathedral radial warning lasers (rotating symmetric fan)
  const laserTick = tickCount(prevT, t, 2.05 / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const rays = s.density >= 1.45 ? 7 : 5;
    const baseAim = Math.PI * 0.5 + Math.sin(laserTick * 0.85) * 0.35;
    const spread = Math.PI * 1.15;
    const start = baseAim - spread * 0.5;
    const step = spread / Math.max(1, rays - 1);
    for (let i = 0; i < rays; i++) {
      emitLaserRay(
        ctx,
        bossX,
        bossY,
        start + i * step,
        i % 2 === 0 ? 0xf43f5e : 0xffd84a,
        12,
        1.34,
      );
    }
  }

  // Cascading stained-glass butterfly curtains from boss & upper nave
  const butterflyTick = tickCount(prevT, t, 0.24 / s.fireRate);
  if (butterflyTick >= 0) {
    const count = scaledCount(9, s.density, 6);
    const colors: BulletColorId[] = ['red', 'orange', 'gold', 'pink', 'purple'];
    const col = colors[butterflyTick % colors.length];
    const dir = butterflyTick % 2 === 0 ? 1 : -1;
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      (butterflyTick % 2 === 0 ? 136 : 108) * s.speed,
      t * 0.96 * dir,
      6.0,
      'butterfly',
      col,
      { turnRate: 0.2 * dir },
    );

    // Upper stained-glass rose window cascade
    const drops = scaledCount(2, s.density, 1);
    for (let i = 0; i < drops; i++) {
      const rx = 38 + rng() * (PLAYFIELD_WIDTH - 76);
      pool.spawn(
        rx,
        12,
        (rng() - 0.5) * 32,
        (98 + rng() * 52) * s.speed,
        5.8,
        'butterfly',
        colors[(butterflyTick + i + 2) % colors.length],
        { ay: 22 * s.speed, maxSpeed: 210 * s.speed },
      );
    }
  }

  // Aimed crimson seal pulse
  const aimTick = tickCount(prevT, t, 1.3 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.52,
      196 * s.speed,
      aim,
      5.5,
      'orb',
      'white',
    );
  }
}

/**
 * Spell 3 (FINAL LAST WORD): Constitutional Judgment — Eternal Amethyst
 * Iconic Touhou climax with 3-stage escalation as HP drops (hpRatio < 0.65 and < 0.30),
 * rotating warning lasers, weaving star/butterfly curtains, and epic speed contrast!
 */
function patternDarioSpell3(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, hpRatio } = ctx;

  // 3-Stage Escalation: Stage 1 (100%..65%), Stage 2 (<65%), Stage 3 (<30% Desperation!)
  const stage = hpRatio < 0.3 ? 3 : hpRatio < 0.65 ? 2 : 1;
  const rateMul = stage === 3 ? 1.28 : stage === 2 ? 1.14 : 1.0;
  const speedMul = stage === 3 ? 1.14 : stage === 2 ? 1.06 : 1.0;

  // 1) Eternal Amethyst weaving star & butterfly curtains (epic fast/slow speed contrast!)
  const curtainTick = tickCount(prevT, t, 0.22 / (s.fireRate * rateMul));
  if (curtainTick >= 0) {
    const petals = scaledCount(stage === 3 ? 10 : 8, s.density, 6);
    const dir = curtainTick % 2 === 0 ? 1 : -1;
    const base = t * (0.85 + stage * 0.14) * dir;
    const palette: BulletColorId[] =
      stage === 3
        ? ['purple', 'pink', 'gold', 'cyan']
        : stage === 2
          ? ['purple', 'gold', 'pink', 'white']
          : ['purple', 'gold', 'cyan', 'pink'];
    const col = palette[curtainTick % palette.length];

    // Fast shimmering star/butterfly outer wave
    emitRing(
      pool,
      bossX,
      bossY,
      petals,
      168 * s.speed * speedMul,
      base,
      5.8,
      curtainTick % 2 === 0 ? 'butterfly' : 'star',
      col,
      {
        turnRate: (0.24 + stage * 0.05) * dir,
        spin: curtainTick % 2 === 1 ? 2.8 : 0,
      },
    );

    // Contrasting slow luminous inner weave (creates Touhou speed-contrast lanes!)
    if (curtainTick % 2 === 0) {
      emitRing(
        pool,
        bossX,
        bossY,
        petals,
        92 * s.speed,
        -base + Math.PI / petals,
        5.4,
        'orb',
        stage === 3 ? 'white' : 'purple',
        { turnRate: -0.18 * dir },
      );
    }
  }

  // 2) Rotating Eternal Amethyst warning lasers (intensifying across all 3 HP stages)
  const laserInterval = stage === 3 ? 1.68 : stage === 2 ? 1.98 : 2.35;
  const laserTick = tickCount(prevT, t, laserInterval / Math.sqrt(s.fireRate));
  if (laserTick >= 0) {
    const arms = stage === 3 ? 6 : stage === 2 ? 5 : 4;
    const rotBase = t * 0.55 + laserTick * 0.38;
    for (let i = 0; i < arms; i++) {
      const ang = rotBase + (i * TAU) / arms;
      emitLaserRay(
        ctx,
        bossX,
        bossY,
        ang,
        i % 2 === 0 ? 0xb26bff : 0xffd84a,
        stage === 3 ? 12 : 10,
        stage === 3 ? 1.26 : 1.38,
      );
    }
  }

  // 3) Stage 2+ (< 65% HP): Bouncing sanctuary wall curtains
  if (stage >= 2) {
    const bounceTick = tickCount(prevT, t, 0.96 / s.fireRate);
    if (bounceTick >= 0) {
      const n = scaledCount(10, s.density, 6);
      const aim = aimAngle(bossX, bossY, playerX, playerY);
      emitRing(
        pool,
        bossX,
        bossY,
        n,
        152 * s.speed,
        aim + Math.PI / n,
        5.8,
        'scale',
        bounceTick % 2 === 0 ? 'pink' : 'cyan',
        { flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE | BULLET_FLAG_BOUNCE_TOP },
      );
    }
  }

  // 4) Stage 3 (< 30% HP Desperation Climax): Majestic golden halo rings + aimed diamond needles
  if (stage === 3) {
    const haloTick = tickCount(prevT, t, 1.18 / s.fireRate);
    if (haloTick >= 0) {
      const n = scaledCount(16, s.density, 10);
      emitRing(pool, bossX, bossY, n, 118 * s.speed, t * 0.6, 6.8, 'ring', 'gold');
      const aim = aimAngle(bossX, bossY, playerX, playerY);
      emitFan(
        pool,
        bossX,
        bossY,
        scaledCount(5, s.density, 3),
        0.48,
        228 * s.speed,
        aim,
        4.8,
        'needle',
        'white',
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
