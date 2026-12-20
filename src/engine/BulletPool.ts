import type { BulletColorId, BulletShapeId } from '../types/danmaku';

export const PLAYFIELD_WIDTH = 600;
export const PLAYFIELD_HEIGHT = 680;

export const MAX_BULLETS = 8192;
export const MAX_PLAYER_BULLETS = 512;
export const MAX_PICKUPS = 512;
export const MAX_SPARKS = 512;

export const BULLET_SHAPES: readonly BulletShapeId[] = [
  'orb',
  'rice',
  'kunai',
  'star',
  'butterfly',
  'scale',
  'ring',
  'needle',
] as const;

export const BULLET_COLORS: readonly BulletColorId[] = [
  'red',
  'orange',
  'gold',
  'green',
  'cyan',
  'blue',
  'purple',
  'pink',
  'white',
] as const;

export const SHAPE_TO_INDEX: Record<BulletShapeId, number> = {
  orb: 0,
  rice: 1,
  kunai: 2,
  star: 3,
  butterfly: 4,
  scale: 5,
  ring: 6,
  needle: 7,
};

export const COLOR_TO_INDEX: Record<BulletColorId, number> = {
  red: 0,
  orange: 1,
  gold: 2,
  green: 3,
  cyan: 4,
  blue: 5,
  purple: 6,
  pink: 7,
  white: 8,
};

export const BULLET_COLOR_HEX: readonly number[] = [
  0xff3b5c, // red
  0xff8c2b, // orange
  0xffd84a, // gold
  0x3be87a, // green
  0x2ef0ff, // cyan
  0x4c8dff, // blue
  0xb26bff, // purple
  0xff5cc8, // pink
  0xeef4ff, // white
];

/** Enemy bullet bit flags */
export const BULLET_FLAG_ALIGN_VEL = 1 << 0;
export const BULLET_FLAG_BOUNCE_SIDE = 1 << 1;
export const BULLET_FLAG_BOUNCE_TOP = 1 << 2;
/** When set and morphAt > 0, bullet pauses briefly and refracts its angle/speed at age >= morphAt */
export const BULLET_FLAG_REFRACT = 1 << 3;

export interface EnemyBulletSpawnOpts {
  ax?: number;
  ay?: number;
  angle?: number;
  spin?: number;
  turnRate?: number;
  maxSpeed?: number;
  /** Freeze-then-bloom countdown in seconds (bullet hovers & crystallizes before launching!) */
  delay?: number;
  /** Optional mid-flight refraction age threshold in seconds */
  morphAt?: number;
  /** Angle delta (radians) applied when age crosses morphAt */
  morphAngleDelta?: number;
  /** Speed multiplier applied when age crosses morphAt (defaults to 1.0) */
  morphSpeedMul?: number;
  /** Optional post-refract turnRate override */
  morphTurnRate?: number;
  flags?: number;
}

/**
 * Zero-GC Struct-of-Arrays (SoA) TypedArray pool for enemy bullets.
 * Uses dense swap-remove so active bullets always occupy [0 .. count - 1].
 */
export class EnemyBulletPool {
  public readonly capacity = MAX_BULLETS;
  public count = 0;

  public readonly x = new Float32Array(MAX_BULLETS);
  public readonly y = new Float32Array(MAX_BULLETS);
  public readonly vx = new Float32Array(MAX_BULLETS);
  public readonly vy = new Float32Array(MAX_BULLETS);
  public readonly ax = new Float32Array(MAX_BULLETS);
  public readonly ay = new Float32Array(MAX_BULLETS);
  public readonly angle = new Float32Array(MAX_BULLETS);
  public readonly spin = new Float32Array(MAX_BULLETS);
  public readonly turnRate = new Float32Array(MAX_BULLETS);
  public readonly maxSpeed = new Float32Array(MAX_BULLETS);
  public readonly delay = new Float32Array(MAX_BULLETS);
  public readonly morphAt = new Float32Array(MAX_BULLETS);
  public readonly morphAngleDelta = new Float32Array(MAX_BULLETS);
  public readonly morphSpeedMul = new Float32Array(MAX_BULLETS);
  public readonly morphTurnRate = new Float32Array(MAX_BULLETS);
  public readonly radius = new Float32Array(MAX_BULLETS);
  public readonly shape = new Uint8Array(MAX_BULLETS);
  public readonly color = new Uint8Array(MAX_BULLETS);
  public readonly grazed = new Uint8Array(MAX_BULLETS);
  public readonly age = new Float32Array(MAX_BULLETS);
  public readonly flags = new Uint8Array(MAX_BULLETS);
  public readonly active = new Uint8Array(MAX_BULLETS);

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    shape: BulletShapeId | number,
    color: BulletColorId | number,
    opts?: EnemyBulletSpawnOpts,
  ): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    const shapeIdx = typeof shape === 'number' ? shape : SHAPE_TO_INDEX[shape];
    const colorIdx = typeof color === 'number' ? color : COLOR_TO_INDEX[color];

    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.ax[i] = opts?.ax ?? 0;
    this.ay[i] = opts?.ay ?? 0;
    const baseAngle = opts?.angle ?? Math.atan2(vy, vx);
    this.angle[i] = baseAngle;
    this.spin[i] = opts?.spin ?? 0;
    this.turnRate[i] = opts?.turnRate ?? 0;
    this.maxSpeed[i] = opts?.maxSpeed ?? 0;
    this.delay[i] = opts?.delay ?? 0;
    this.morphAt[i] = opts?.morphAt ?? 0;
    this.morphAngleDelta[i] = opts?.morphAngleDelta ?? 0;
    this.morphSpeedMul[i] = opts?.morphSpeedMul ?? 1;
    this.morphTurnRate[i] = opts?.morphTurnRate ?? 0;
    this.radius[i] = radius;
    this.shape[i] = shapeIdx;
    this.color[i] = colorIdx;
    this.grazed[i] = 0;
    this.age[i] = 0;
    let baseFlags = opts?.flags ?? (opts?.spin ? 0 : BULLET_FLAG_ALIGN_VEL);
    if ((opts?.morphAt ?? 0) > 0) {
      baseFlags |= BULLET_FLAG_REFRACT;
    }
    this.flags[i] = baseFlags;
    this.active[i] = 1;
    return i;
  }

  public spawnPolar(
    x: number,
    y: number,
    speed: number,
    angleRad: number,
    radius: number,
    shape: BulletShapeId | number,
    color: BulletColorId | number,
    opts?: EnemyBulletSpawnOpts,
  ): number {
    return this.spawn(
      x,
      y,
      Math.cos(angleRad) * speed,
      Math.sin(angleRad) * speed,
      radius,
      shape,
      color,
      opts ? { ...opts, angle: opts.angle ?? angleRad } : { angle: angleRad },
    );
  }

  public removeAt(i: number): void {
    const last = --this.count;
    if (i < last) {
      this.x[i] = this.x[last];
      this.y[i] = this.y[last];
      this.vx[i] = this.vx[last];
      this.vy[i] = this.vy[last];
      this.ax[i] = this.ax[last];
      this.ay[i] = this.ay[last];
      this.angle[i] = this.angle[last];
      this.spin[i] = this.spin[last];
      this.turnRate[i] = this.turnRate[last];
      this.maxSpeed[i] = this.maxSpeed[last];
      this.delay[i] = this.delay[last];
      this.morphAt[i] = this.morphAt[last];
      this.morphAngleDelta[i] = this.morphAngleDelta[last];
      this.morphSpeedMul[i] = this.morphSpeedMul[last];
      this.morphTurnRate[i] = this.morphTurnRate[last];
      this.radius[i] = this.radius[last];
      this.shape[i] = this.shape[last];
      this.color[i] = this.color[last];
      this.grazed[i] = this.grazed[last];
      this.age[i] = this.age[last];
      this.flags[i] = this.flags[last];
      this.active[i] = 1;
    }
    this.active[last] = 0;
  }

  public clear(): void {
    this.active.fill(0, 0, this.count);
    this.count = 0;
  }
}

export const enum PlayerBulletKind {
  Normal = 0,
  Homing = 1,
  LaserNeedle = 2,
  CrescentLance = 3,
}

/**
 * Zero-GC SoA pool for player projectiles.
 */
export class PlayerBulletPool {
  public readonly capacity = MAX_PLAYER_BULLETS;
  public count = 0;

  public readonly x = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly y = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly vx = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly vy = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly angle = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly radius = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly damage = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly kind = new Uint8Array(MAX_PLAYER_BULLETS);
  public readonly color = new Uint8Array(MAX_PLAYER_BULLETS);
  public readonly pierce = new Uint8Array(MAX_PLAYER_BULLETS);
  public readonly age = new Float32Array(MAX_PLAYER_BULLETS);
  public readonly active = new Uint8Array(MAX_PLAYER_BULLETS);

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    kind: PlayerBulletKind,
    color: BulletColorId | number,
    pierce = 1,
  ): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.angle[i] = Math.atan2(vy, vx);
    this.radius[i] = radius;
    this.damage[i] = damage;
    this.kind[i] = kind;
    this.color[i] = typeof color === 'number' ? color : COLOR_TO_INDEX[color];
    this.pierce[i] = pierce;
    this.age[i] = 0;
    this.active[i] = 1;
    return i;
  }

  public removeAt(i: number): void {
    const last = --this.count;
    if (i < last) {
      this.x[i] = this.x[last];
      this.y[i] = this.y[last];
      this.vx[i] = this.vx[last];
      this.vy[i] = this.vy[last];
      this.angle[i] = this.angle[last];
      this.radius[i] = this.radius[last];
      this.damage[i] = this.damage[last];
      this.kind[i] = this.kind[last];
      this.color[i] = this.color[last];
      this.pierce[i] = this.pierce[last];
      this.age[i] = this.age[last];
      this.active[i] = 1;
    }
    this.active[last] = 0;
  }

  public clear(): void {
    this.active.fill(0, 0, this.count);
    this.count = 0;
  }
}

export const enum PickupKind {
  Power = 0,
  Point = 1,
  Faith = 2,
  LifeFrag = 3,
  BombFrag = 4,
  BigPower = 5,
  HackShard = 6,
}

/**
 * Zero-GC SoA pool for score / power / faith / fragment pickups.
 */
export class PickupPool {
  public readonly capacity = MAX_PICKUPS;
  public count = 0;

  public readonly x = new Float32Array(MAX_PICKUPS);
  public readonly y = new Float32Array(MAX_PICKUPS);
  public readonly vx = new Float32Array(MAX_PICKUPS);
  public readonly vy = new Float32Array(MAX_PICKUPS);
  public readonly kind = new Uint8Array(MAX_PICKUPS);
  public readonly magnetized = new Uint8Array(MAX_PICKUPS);
  public readonly age = new Float32Array(MAX_PICKUPS);
  public readonly active = new Uint8Array(MAX_PICKUPS);

  public spawn(
    x: number,
    y: number,
    kind: PickupKind,
    vx = 0,
    vy = -120,
    magnetized = false,
  ): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.kind[i] = kind;
    this.magnetized[i] = magnetized ? 1 : 0;
    this.age[i] = 0;
    this.active[i] = 1;
    return i;
  }

  public removeAt(i: number): void {
    const last = --this.count;
    if (i < last) {
      this.x[i] = this.x[last];
      this.y[i] = this.y[last];
      this.vx[i] = this.vx[last];
      this.vy[i] = this.vy[last];
      this.kind[i] = this.kind[last];
      this.magnetized[i] = this.magnetized[last];
      this.age[i] = this.age[last];
      this.active[i] = 1;
    }
    this.active[last] = 0;
  }

  public clear(): void {
    this.active.fill(0, 0, this.count);
    this.count = 0;
  }
}

export const enum SparkKind {
  Graze = 0,
  Hit = 1,
  Burst = 2,
  Cancel = 3,
}

/**
 * Zero-GC SoA pool for graze sparks, hit pops, and bullet-cancel petals.
 */
export class SparkPool {
  public readonly capacity = MAX_SPARKS;
  public count = 0;

  public readonly x = new Float32Array(MAX_SPARKS);
  public readonly y = new Float32Array(MAX_SPARKS);
  public readonly vx = new Float32Array(MAX_SPARKS);
  public readonly vy = new Float32Array(MAX_SPARKS);
  public readonly size = new Float32Array(MAX_SPARKS);
  public readonly age = new Float32Array(MAX_SPARKS);
  public readonly life = new Float32Array(MAX_SPARKS);
  public readonly color = new Uint8Array(MAX_SPARKS);
  public readonly kind = new Uint8Array(MAX_SPARKS);
  public readonly active = new Uint8Array(MAX_SPARKS);

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: BulletColorId | number,
    kind: SparkKind,
  ): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.size[i] = size;
    this.age[i] = 0;
    this.life[i] = life;
    this.color[i] = typeof color === 'number' ? color : COLOR_TO_INDEX[color];
    this.kind[i] = kind;
    this.active[i] = 1;
    return i;
  }

  public removeAt(i: number): void {
    const last = --this.count;
    if (i < last) {
      this.x[i] = this.x[last];
      this.y[i] = this.y[last];
      this.vx[i] = this.vx[last];
      this.vy[i] = this.vy[last];
      this.size[i] = this.size[last];
      this.age[i] = this.age[last];
      this.life[i] = this.life[last];
      this.color[i] = this.color[last];
      this.kind[i] = this.kind[last];
      this.active[i] = 1;
    }
    this.active[last] = 0;
  }

  public clear(): void {
    this.active.fill(0, 0, this.count);
    this.count = 0;
  }
}
