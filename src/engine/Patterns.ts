import type {
  BossCeoId,
  BulletColorId,
  BulletShapeId,
  DifficultyId,
} from '../types/danmaku';
import {
  BULLET_FLAG_ALIGN_VEL,
  BULLET_FLAG_BOUNCE_SIDE,
  EnemyBulletPool,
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
  easy: { density: 0.55, speed: 0.78, fireRate: 0.84 },
  normal: { density: 1.0, speed: 1.0, fireRate: 1.0 },
  hard: { density: 1.38, speed: 1.15, fireRate: 1.15 },
  lunatic: { density: 1.85, speed: 1.28, fireRate: 1.3 },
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
}

/** Returns how many interval ticks occurred in (prevT, t], and the latest tick index. */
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
): void {
  if (count <= 1) {
    pool.spawnPolar(x, y, speed, centerAngle, radius, shape, color);
    return;
  }
  const start = centerAngle - spreadRad * 0.5;
  const step = spreadRad / (count - 1);
  for (let i = 0; i < count; i++) {
    pool.spawnPolar(x, y, speed, start + i * step, radius, shape, color);
  }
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
    case 'jensen_rtx_grid':
    case 'zuck_meta_lattice':
    case 'elon_x_crossfire':
    case 'dario_guardrail':
    case 'dario_dawn_rescue':
      return {
        x: cx + Math.sin(t * 0.65) * 95,
        y: 138 + Math.sin(t * 1.1) * 18,
      };
    case 'jensen_cuda_storm':
    case 'sam_open_knot':
    case 'sam_agi_spiral':
      return {
        x: cx + Math.sin(t * 0.45) * 40,
        y: 158 + Math.cos(t * 0.9) * 16,
      };
    case 'elon_starship_rain':
    case 'zuck_llama_avalanche':
      return {
        x: cx + Math.sin(t * 0.85) * 135,
        y: 126 + Math.cos(t * 0.7) * 18,
      };
    case 'elon_starlink_orbit':
    case 'sam_stargate_ring':
    case 'dario_redteam_laser':
      return {
        x: cx + Math.sin(t * 0.55) * 115,
        y: 146 + Math.sin(t * 1.1) * 20,
      };
    case 'dario_scaling_law':
      return {
        x: cx + Math.sin(t * 0.72) * 125,
        y: 142 + Math.cos(t * 1.05) * 20,
      };
    default: {
      // Rhythmic Touhou glide-and-pause for non-spells
      const period = 4.2;
      const seg = Math.floor(t / period);
      const local = (t % period) / period;
      const side = seg % 2 === 0 ? 1 : -1;
      const amp = 110 + stageIndex * 8;
      const targetX = cx + side * amp * Math.sin(seg * 1.37 + 0.7);
      const prevX =
        seg === 0
          ? cx
          : cx - side * amp * Math.sin((seg - 1) * 1.37 + 0.7);
      const blend = Math.min(1, local * 2.2);
      const ease = blend * blend * (3 - 2 * blend);
      return {
        x: prevX + (targetX - prevX) * ease,
        y: 132 + Math.sin(t * 0.8 + stageIndex) * 20,
      };
    }
  }
}

/**
 * Main dispatcher for all 14 CEO Spell Card patterns + themed Non-Spell phases.
 */
export function emitBossPattern(patternId: string, ctx: PatternContext): void {
  const scale = DIFFICULTY_PATTERN_SCALE[ctx.difficulty];

  switch (patternId) {
    case 'jensen_rtx_grid':
      patternJensenRtxGrid(ctx, scale);
      return;
    case 'jensen_cuda_storm':
      patternJensenCudaStorm(ctx, scale);
      return;
    case 'zuck_meta_lattice':
      patternZuckMetaLattice(ctx, scale);
      return;
    case 'zuck_llama_avalanche':
      patternZuckLlamaAvalanche(ctx, scale);
      return;
    case 'elon_starship_rain':
      patternElonStarshipRain(ctx, scale);
      return;
    case 'elon_x_crossfire':
      patternElonXCrossfire(ctx, scale);
      return;
    case 'elon_starlink_orbit':
      patternElonStarlinkOrbit(ctx, scale);
      return;
    case 'sam_open_knot':
      patternSamOpenKnot(ctx, scale);
      return;
    case 'sam_agi_spiral':
      patternSamAgiSpiral(ctx, scale);
      return;
    case 'sam_stargate_ring':
      patternSamStargateRing(ctx, scale);
      return;
    case 'dario_guardrail':
      patternDarioGuardrail(ctx, scale);
      return;
    case 'dario_scaling_law':
      patternDarioScalingLaw(ctx, scale);
      return;
    case 'dario_redteam_laser':
      patternDarioRedteamLaser(ctx, scale);
      return;
    case 'dario_dawn_rescue':
      patternDarioDawnRescue(ctx, scale);
      return;
    default:
      patternBossNonSpell(ctx, scale);
      return;
  }
}

// ---------------------------------------------------------------------------
// Stage 1: Jensen Huang (GPU Foundry)
// ---------------------------------------------------------------------------

function patternJensenRtxGrid(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Ray-traced orthogonal grid pulses
  const gridTick = tickCount(prevT, t, 0.58 / s.fireRate);
  if (gridTick >= 0) {
    const rays = scaledCount(10, s.density, 6);
    const base = (gridTick % 2) * (Math.PI / rays) + Math.sin(t * 0.5) * 0.25;
    emitRing(
      pool,
      bossX,
      bossY,
      rays,
      148 * s.speed,
      base,
      5.5,
      'needle',
      gridTick % 2 === 0 ? 'green' : 'cyan',
    );
    emitRing(
      pool,
      bossX,
      bossY,
      rays,
      112 * s.speed,
      base + Math.PI / rays,
      5.0,
      'rice',
      'green',
    );
  }

  // Focused gold key-ray fan aimed at player
  const aimTick = tickCount(prevT, t, 1.35 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const fanCount = scaledCount(5, s.density, 3);
    emitFan(pool, bossX, bossY, fanCount, 0.56, 195 * s.speed, aim, 6.0, 'orb', 'gold');
  }
}

function patternJensenCudaStorm(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Dual counter-rotating CUDA core spirals
  const spiralTick = tickCount(prevT, t, 0.14 / s.fireRate);
  if (spiralTick >= 0) {
    const arms = scaledCount(6, s.density, 4);
    const cwAngle = t * 1.55;
    const ccwAngle = -t * 1.32 + 0.35;
    const speedPulse = (135 + Math.sin(t * 2.4) * 28) * s.speed;
    emitRing(pool, bossX, bossY, arms, speedPulse, cwAngle, 5.0, 'rice', 'green');
    if (spiralTick % 2 === 0) {
      emitRing(pool, bossX, bossY, arms, 118 * s.speed, ccwAngle, 5.5, 'kunai', 'cyan');
    }
  }

  // Periodic golden tensor core star ring
  const ringTick = tickCount(prevT, t, 1.7 / s.fireRate);
  if (ringTick >= 0) {
    const count = scaledCount(14, s.density, 8);
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      152 * s.speed,
      t * 0.7,
      7.0,
      'star',
      'gold',
      { spin: 3.0 },
    );
  }
}

// ---------------------------------------------------------------------------
// Stage 2: Mark Zuckerberg (Meta / Llama Dome)
// ---------------------------------------------------------------------------

function patternZuckMetaLattice(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Twin figure-8 infinity nodes emitting interlocking geometric diamond lattices
  const tick = tickCount(prevT, t, 0.24 / s.fireRate);
  if (tick >= 0) {
    const phase = t * 1.4;
    const ox = Math.sin(phase) * 90;
    const oy = Math.sin(phase * 2) * 28;
    const arms = scaledCount(6, s.density, 4);
    const angleA = Math.sin(t * 0.9) * 0.9 + tick * 0.16;
    const angleB = -angleA;
    emitRing(
      pool,
      bossX - ox,
      bossY + oy,
      arms,
      138 * s.speed,
      angleA,
      5.5,
      'kunai',
      'cyan',
    );
    emitRing(
      pool,
      bossX + ox,
      bossY - oy,
      arms,
      138 * s.speed,
      angleB,
      5.5,
      'scale',
      'blue',
    );
  }

  // Soft purple VR ring wave
  const waveTick = tickCount(prevT, t, 1.9 / s.fireRate);
  if (waveTick >= 0) {
    const count = scaledCount(12, s.density, 8);
    emitRing(pool, bossX, bossY, count, 115 * s.speed, waveTick * 0.4, 7.5, 'ring', 'purple');
  }
}

function patternZuckLlamaAvalanche(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, rng } = ctx;

  // Descending Llama open-weight scale avalanche from upper crest
  const snowTick = tickCount(prevT, t, 0.22 / s.fireRate);
  if (snowTick >= 0) {
    const drops = scaledCount(4, s.density, 2);
    for (let i = 0; i < drops; i++) {
      const x = 30 + rng() * (PLAYFIELD_WIDTH - 60);
      const drift = (rng() - 0.5) * 42;
      const spd = (105 + rng() * 65) * s.speed;
      const colors: BulletColorId[] = ['blue', 'cyan', 'purple', 'white'];
      const col = colors[(snowTick + i) % colors.length];
      pool.spawn(x, 12, drift, spd, 5.5, 'scale', col, {
        ay: 26 * s.speed,
        maxSpeed: 235 * s.speed,
      });
    }
  }

  // Boss aimed cyan orb fan with safe spacing
  const fanTick = tickCount(prevT, t, 1.15 / s.fireRate);
  if (fanTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(7, s.density, 4);
    emitFan(pool, bossX, bossY, n, 1.05, 165 * s.speed, aim, 6.0, 'orb', 'cyan');
  }
}

// ---------------------------------------------------------------------------
// Stage 3: Elon Musk (Starship Launchpad · X Citadel)
// ---------------------------------------------------------------------------

function patternElonStarshipRain(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT, rng } = ctx;

  // Booster plumes shooting upward & cascading back down with gravity
  const plumeTick = tickCount(prevT, t, 0.16 / s.fireRate);
  if (plumeTick >= 0) {
    const sparks = scaledCount(3, s.density, 2);
    for (let i = 0; i < sparks; i++) {
      const spread = (rng() - 0.5) * 210 * s.speed;
      const launchVy = -(85 + rng() * 95) * s.speed;
      const col: BulletColorId = i % 2 === 0 ? 'orange' : 'gold';
      pool.spawn(
        bossX + (rng() - 0.5) * 32,
        bossY - 12,
        spread,
        launchVy,
        6.0,
        i % 2 === 0 ? 'star' : 'rice',
        col,
        {
          ay: 155 * s.speed,
          maxSpeed: 270 * s.speed,
          spin: i % 2 === 0 ? 3.5 : 0,
        },
      );
    }
  }

  // Thruster shockwave ring
  const shockTick = tickCount(prevT, t, 1.55 / s.fireRate);
  if (shockTick >= 0) {
    const n = scaledCount(14, s.density, 8);
    emitRing(pool, bossX, bossY, n, 155 * s.speed, t * 0.5, 6.5, 'orb', 'red');
  }
}

function patternElonXCrossfire(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Crisp X-shaped diagonal needle crossfire from Boss + mirrored side anchors
  const crossTick = tickCount(prevT, t, 0.22 / s.fireRate);
  if (crossTick >= 0) {
    const diagAngles = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      Math.PI * 1.25,
      Math.PI * 1.75,
    ];
    const wobble = Math.sin(t * 1.8) * 0.22;
    const layers = s.density >= 1.3 ? 2 : 1;
    for (let k = 0; k < diagAngles.length; k++) {
      const ang = diagAngles[k] + wobble;
      for (let l = 0; l < layers; l++) {
        pool.spawnPolar(
          bossX,
          bossY,
          (185 + l * 38) * s.speed,
          ang,
          5.0,
          'needle',
          k % 2 === 0 ? 'white' : 'cyan',
        );
      }
    }

    // Side X-citadel turrets firing diagonal sweeps
    if (crossTick % 2 === 0) {
      const sweep = Math.sin(t * 1.35) * 0.35;
      const sideSpeed = 148 * s.speed;
      pool.spawnPolar(48, 120, sideSpeed, Math.PI * 0.32 + sweep, 5.5, 'kunai', 'red');
      pool.spawnPolar(
        PLAYFIELD_WIDTH - 48,
        120,
        sideSpeed,
        Math.PI * 0.68 - sweep,
        5.5,
        'kunai',
        'red',
      );
    }
  }

  // Periodic white X-ring burst
  const ringTick = tickCount(prevT, t, 1.8 / s.fireRate);
  if (ringTick >= 0) {
    const n = scaledCount(12, s.density, 8);
    emitRing(pool, bossX, bossY, n, 128 * s.speed, ringTick * 0.3, 7.0, 'ring', 'white');
  }
}

function patternElonStarlinkOrbit(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Orbiting Starlink satellites shedding tangent constellation trails
  const satTick = tickCount(prevT, t, 0.18 / s.fireRate);
  if (satTick >= 0) {
    const sats = scaledCount(5, s.density, 3);
    const orbitR = 78 + Math.sin(t * 1.5) * 18;
    const baseOrbit = t * 1.6;
    for (let i = 0; i < sats; i++) {
      const a = baseOrbit + (i * TAU) / sats;
      const sx = bossX + Math.cos(a) * orbitR;
      const sy = bossY + Math.sin(a) * orbitR * 0.65;
      const tangent = a + Math.PI * 0.45;
      pool.spawnPolar(
        sx,
        sy,
        142 * s.speed,
        tangent,
        5.0,
        'rice',
        i % 2 === 0 ? 'cyan' : 'white',
      );
    }
  }

  // Aimed golden satellite downlink pulse
  const aimTick = tickCount(prevT, t, 1.4 / s.fireRate);
  if (aimTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.52,
      190 * s.speed,
      aim,
      6.5,
      'star',
      'gold',
    );
  }
}

// ---------------------------------------------------------------------------
// Stage 4: Sam Altman (Open Knot Tower)
// ---------------------------------------------------------------------------

function patternSamOpenKnot(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // 6-petal Möbius Open Knot curving spiral weave
  const knotTick = tickCount(prevT, t, 0.16 / s.fireRate);
  if (knotTick >= 0) {
    const petals = scaledCount(6, s.density, 4);
    const dir = Math.floor(t / 3.5) % 2 === 0 ? 1 : -1;
    const base = t * 1.15 * dir;
    emitRing(
      pool,
      bossX,
      bossY,
      petals,
      146 * s.speed,
      base,
      5.5,
      'rice',
      'white',
      { turnRate: 0.42 * dir },
    );
    if (knotTick % 2 === 0) {
      emitRing(
        pool,
        bossX,
        bossY,
        petals,
        122 * s.speed,
        -base + 0.28,
        6.0,
        'butterfly',
        'cyan',
        { turnRate: -0.36 * dir },
      );
    }
  }

  // Subtle purple core pulse
  const pulseTick = tickCount(prevT, t, 1.85 / s.fireRate);
  if (pulseTick >= 0) {
    emitRing(
      pool,
      bossX,
      bossY,
      scaledCount(12, s.density, 8),
      118 * s.speed,
      t,
      7.0,
      'ring',
      'purple',
    );
  }
}

function patternSamAgiSpiral(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // Golden-angle / Fibonacci AGI spiral vortex with breathing layers
  const tick = tickCount(prevT, t, 0.11 / s.fireRate);
  if (tick >= 0) {
    const streams = scaledCount(4, s.density, 2);
    const goldenStep = 2.3999632;
    const base = tick * 0.23 + Math.sin(t * 0.9) * 0.6;
    const colors: BulletColorId[] = ['gold', 'cyan', 'pink', 'white'];
    for (let i = 0; i < streams; i++) {
      const ang = base + i * (TAU / streams) + (tick % 3) * 0.08;
      const spd = (118 + (tick % 4) * 22) * s.speed;
      pool.spawnPolar(
        bossX,
        bossY,
        spd,
        ang,
        5.5,
        i % 2 === 0 ? 'star' : 'orb',
        colors[(tick + i) % colors.length],
        { spin: i % 2 === 0 ? 2.5 : 0 },
      );
    }
    if (tick % 14 === 0) {
      const ringN = scaledCount(16, s.density, 10);
      emitRing(pool, bossX, bossY, ringN, 145 * s.speed, tick * goldenStep, 6.0, 'orb', 'pink');
    }
  }
}

function patternSamStargateRing(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Twin Stargate portals flanking Sam blooming nested rings
  const gateTick = tickCount(prevT, t, 0.72 / s.fireRate);
  if (gateTick >= 0) {
    const gxL = Math.max(70, bossX - 135);
    const gxR = Math.min(PLAYFIELD_WIDTH - 70, bossX + 135);
    const gy = bossY + 26;
    const ringCount = scaledCount(10, s.density, 6);
    const rot = gateTick * 0.35;
    emitRing(pool, gxL, gy, ringCount, 134 * s.speed, rot, 6.5, 'ring', 'cyan');
    emitRing(pool, gxR, gy, ringCount, 134 * s.speed, -rot, 6.5, 'ring', 'purple');
    emitRing(pool, gxL, gy, ringCount, 98 * s.speed, rot + 0.18, 5.0, 'orb', 'white');
    emitRing(pool, gxR, gy, ringCount, 98 * s.speed, -rot - 0.18, 5.0, 'orb', 'white');
  }

  // Aimed needle triad from center gate
  const lanceTick = tickCount(prevT, t, 1.15 / s.fireRate);
  if (lanceTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitFan(
      pool,
      bossX,
      bossY,
      scaledCount(5, s.density, 3),
      0.42,
      205 * s.speed,
      aim,
      5.0,
      'needle',
      'gold',
    );
  }
}

// ---------------------------------------------------------------------------
// Stage 5 (Final): Dario Amodei (Constitutional Sanctuary)
// ---------------------------------------------------------------------------

function patternDarioGuardrail(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Twin swaying amber Constitutional Guardrail walls
  const railTick = tickCount(prevT, t, 0.17 / s.fireRate);
  if (railTick >= 0) {
    const sway = Math.sin(t * 1.1) * 58;
    const leftX = 115 + sway;
    const rightX = PLAYFIELD_WIDTH - 115 + sway;
    const spd = 175 * s.speed;
    pool.spawn(leftX, 24, 0, spd, 5.0, 'needle', 'gold');
    pool.spawn(rightX, 24, 0, spd, 5.0, 'needle', 'gold');
    if (s.density >= 1.25) {
      pool.spawn(leftX - 42, 24, 0, spd * 0.9, 5.0, 'rice', 'orange');
      pool.spawn(rightX + 42, 24, 0, spd * 0.9, 5.0, 'rice', 'orange');
    }
  }

  // Rhythmic terracotta/orange aimed scale bursts inside the safe corridor
  const burstTick = tickCount(prevT, t, 0.85 / s.fireRate);
  if (burstTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(7, s.density, 4);
    emitFan(pool, bossX, bossY, n, 0.95, 152 * s.speed, aim, 5.5, 'scale', 'orange');
    if (burstTick % 2 === 0) {
      emitRing(
        pool,
        bossX,
        bossY,
        scaledCount(12, s.density, 8),
        118 * s.speed,
        aim + 0.15,
        6.0,
        'orb',
        'red',
      );
    }
  }
}

function patternDarioScalingLaw(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, t, prevT } = ctx;

  // 4-step scaling crescendo cycle: orb -> kunai -> star -> butterfly
  const cycleTick = tickCount(prevT, t, 0.42 / s.fireRate);
  if (cycleTick >= 0) {
    const step = cycleTick % 4;
    const mult = 1 + step * 0.25;
    const count = scaledCount(8 * mult, s.density, 6);
    const speed = (108 + step * 24) * s.speed;
    const shapes: BulletShapeId[] = ['orb', 'kunai', 'star', 'butterfly'];
    const colors: BulletColorId[] = ['gold', 'orange', 'pink', 'cyan'];
    emitRing(
      pool,
      bossX,
      bossY,
      count,
      speed,
      t * (step % 2 === 0 ? 0.9 : -0.9),
      step === 3 ? 6.5 : 5.5,
      shapes[step],
      colors[step],
      step === 2 ? { spin: 2.8 } : undefined,
    );
  }
}

function patternDarioRedteamLaser(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT } = ctx;

  // Sweeping red-team adversarial needle trains from Dario + mirror nodes
  const beamTick = tickCount(prevT, t, 0.11 / s.fireRate);
  if (beamTick >= 0) {
    const sweepA = Math.PI * 0.5 + Math.sin(t * 1.55) * 0.78;
    const sweepB = Math.PI * 0.5 - Math.sin(t * 1.55) * 0.78;
    const spd = 225 * s.speed;
    pool.spawnPolar(bossX, bossY, spd, sweepA, 4.8, 'needle', 'red');
    pool.spawnPolar(bossX, bossY, spd, sweepB, 4.8, 'needle', 'orange');

    if (s.density >= 1.15 && beamTick % 2 === 0) {
      pool.spawnPolar(bossX - 110, bossY + 14, spd * 0.85, sweepA * 0.95, 4.5, 'needle', 'gold');
      pool.spawnPolar(bossX + 110, bossY + 14, spd * 0.85, sweepB * 1.05, 4.5, 'needle', 'gold');
    }
  }

  // Slow floating white/pink rings to read & weave around
  const ringTick = tickCount(prevT, t, 1.35 / s.fireRate);
  if (ringTick >= 0) {
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    const n = scaledCount(10, s.density, 6);
    emitRing(
      pool,
      bossX,
      bossY,
      n,
      108 * s.speed,
      aim,
      7.0,
      'ring',
      ringTick % 2 === 0 ? 'pink' : 'white',
    );
  }
}

function patternDarioDawnRescue(
  ctx: PatternContext,
  s: DifficultyPatternScale,
): void {
  const { pool, bossX, bossY, playerX, playerY, t, prevT, hpRatio } = ctx;
  const overdrive = hpRatio < 0.35 ? 1.18 : 1.0;

  // Grand finale mandala petals (butterflies + stars + shimmering orbs)
  const petalTick = tickCount(prevT, t, 0.24 / (s.fireRate * overdrive));
  if (petalTick >= 0) {
    const petals = scaledCount(8, s.density, 5);
    const dir = petalTick % 2 === 0 ? 1 : -1;
    const base = t * 0.92 * dir;
    const col: BulletColorId =
      petalTick % 3 === 0 ? 'gold' : petalTick % 3 === 1 ? 'pink' : 'cyan';
    emitRing(
      pool,
      bossX,
      bossY,
      petals,
      132 * s.speed * overdrive,
      base,
      6.0,
      petalTick % 2 === 0 ? 'butterfly' : 'star',
      col,
      {
        turnRate: 0.28 * dir,
        spin: petalTick % 2 === 1 ? 2.4 : 0,
      },
    );
  }

  // Twin bouncing sanctuary dawn curtains
  const curtainTick = tickCount(prevT, t, 0.92 / s.fireRate);
  if (curtainTick >= 0) {
    const n = scaledCount(10, s.density, 6);
    const aim = aimAngle(bossX, bossY, playerX, playerY);
    emitRing(
      pool,
      bossX,
      bossY,
      n,
      148 * s.speed,
      aim + Math.PI / n,
      6.5,
      'orb',
      curtainTick % 2 === 0 ? 'orange' : 'white',
      { flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE },
    );
  }

  // Final-phase desperation halo rings
  if (hpRatio < 0.45) {
    const haloTick = tickCount(prevT, t, 1.55 / s.fireRate);
    if (haloTick >= 0) {
      const n = scaledCount(14, s.density, 8);
      emitRing(pool, bossX, bossY, n, 112 * s.speed, t * 0.5, 7.2, 'ring', 'gold');
    }
  }
}

// ---------------------------------------------------------------------------
// Boss Non-Spell (stage-flavored readable warm-up & interlude patterns)
// ---------------------------------------------------------------------------

function patternBossNonSpell(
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
