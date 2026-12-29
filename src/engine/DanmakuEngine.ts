import { CHARACTER_MAP } from '../data/characters';
import { getMatchupIntro, getMatchupOutro } from '../data/dialogues';
import {
  DANMAKU_STAGES,
  DIFFICULTIES,
  getBgmTrackTitle,
  getStageByIndex,
} from '../data/stages';
import { danmakuAudio } from '../systems/audio';
import type {
  BossCeoId,
  BossHudSnapshot,
  BulletColorId,
  CutInEvent,
  DanmakuHudSnapshot,
  DanmakuReplayRecord,
  DanmakuRunMode,
  DanmakuStageDef,
  DialogueLine,
  DifficultyId,
  PlayableCharacterDef,
  PlayableGirlId,
  RenderWarningLaser,
  ReplayInputEvent,
  ShotTypeId,
  StageNumber,
  StageWaveDef,
} from '../types/danmaku';
import {
  BULLET_COLOR_HEX,
  BULLET_FLAG_ALIGN_VEL,
  BULLET_FLAG_BOUNCE_SIDE,
  BULLET_FLAG_BOUNCE_TOP,
  BULLET_FLAG_REFRACT,
  COLOR_TO_INDEX,
  EnemyBulletPool,
  PickupKind,
  PickupPool,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  PlayerBulletKind,
  PlayerBulletPool,
  SparkKind,
  SparkPool,
} from './BulletPool';
import {
  DIFFICULTY_PATTERN_SCALE,
  emitBossPattern,
  emitMinionPattern,
  getBossTargetPosition,
  mulberry32,
} from './Patterns';
import {
  PixiDanmakuRenderer,
  type RenderBossState,
  type RenderMinionState,
} from './PixiDanmakuRenderer';

const FIXED_DT = 1 / 60;
const MAX_STEPS = 4;
const MAX_WARNING_LASERS = 36;
const PLAYER_HITBOX_R = 2.5;
const PLAYER_GRAZE_R = 18;
const POC_LINE_Y = 170;
const DEATHBOMB_WINDOW_SEC = 0.135; // 8 frames @ 60Hz
const EXTEND_SCORE_THRESHOLDS = [2_500_000, 7_500_000, 15_000_000, 30_000_000];

// Boss Phase-Showcase Protection (guarantees players experience every Boss phase & Spell Card)
const BOSS_PHASE_INTRO_INVULN_SEC = 1.4;
const BOSS_PHASE_RAMP_SEC = 4.5;
const BOSS_MAX_DPS_RATIO = 0.105; // Soft per-second DPS cap: maxHp * 0.105 / sec
const BOSS_DPS_BURST_WINDOW_SEC = 0.22;

// Deterministic Replay Input Bitmask
const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_SHOOT = 16;
const INPUT_FOCUS = 32;
const INPUT_BOMB = 64;
const INPUT_ADVANCE_DIALOGUE = 128;

function mapHexToBulletColor(hex: number): BulletColorId {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  let bestIdx = 4; // cyan default
  let bestDist = Infinity;
  for (let i = 0; i < BULLET_COLOR_HEX.length; i++) {
    const ch = BULLET_COLOR_HEX[i];
    const dr = r - ((ch >> 16) & 0xff);
    const dg = g - ((ch >> 8) & 0xff);
    const db = b - (ch & 0xff);
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  const palette: BulletColorId[] = [
    'red',
    'orange',
    'gold',
    'green',
    'cyan',
    'blue',
    'purple',
    'pink',
    'white',
  ];
  return palette[bestIdx] ?? 'cyan';
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

export interface DanmakuRunEndResult {
  status: 'victory' | 'gameover';
  score: number;
  cleared: boolean;
  capturedSpells: string[];
  isExtra?: boolean;
}

export interface DanmakuEngineOptions {
  container: HTMLElement;
  touchSurface?: HTMLElement | null;
  characterId: PlayableGirlId;
  shotType: ShotTypeId;
  difficulty: DifficultyId;
  mode?: DanmakuRunMode;
  startStage?: StageNumber;
  replay?: DanmakuReplayRecord | null;
  hiScore?: number;
  autoFire?: boolean;
  playerBulletAlpha?: number;
  onHudUpdate?: (snapshot: DanmakuHudSnapshot) => void;
  onRunEnd?: (result: DanmakuRunEndResult) => void;
  onStageProgress?: (
    reachedStage: 1 | 2 | 3 | 4 | 5,
    clearedStage: 0 | 1 | 2 | 3 | 4 | 5,
  ) => void;
}

export interface BossShowcaseStats {
  phaseIntroInvulnSec: number;
  phaseRampSec: number;
  maxDpsRatio: number;
  active: boolean;
  stageIndex: number;
  phaseIndex: number;
  phaseElapsed: number;
  damageMultiplier: number;
  maxDpsCap: number;
  dpsAllowance: number;
  hp: number;
  maxHp: number;
  rawDamageThisPhase: number;
  appliedDamageThisPhase: number;
  clampedDamageThisPhase: number;
}

export interface DanmakuDebugApi {
  getState: () => DanmakuHudSnapshot & {
    stageSec: number;
    playerX: number;
    playerY: number;
    minionCount: number;
    playerBulletCount: number;
    pickupCount: number;
  };
  stressBullets: (count: number) => number;
  skipToBoss: () => void;
  advanceDialogue: () => void;
  getCurrentDialogue: () => {
    mode: 'none' | 'intro' | 'outro';
    characterId: PlayableGirlId;
    bossId: BossCeoId;
    index: number;
    total: number;
    line: DialogueLine | null;
    queue: DialogueLine[];
  };
  triggerBomb: () => boolean;
  defeatCurrentPhase: () => void;
  jumpStage: (idx: StageNumber) => void;
  jumpToPhase: (phaseIdx: number) => void;
  setInvincible: (enabled: boolean) => void;
  getPhaseCount: () => number;
  getBossShowcaseStats: () => BossShowcaseStats;
  setPower: (val: number) => number;
  spawnPowerPickup: (big?: boolean) => void;
  setHackCharge: (val: number) => { hackCharge: number; hackBarrierActive: boolean };
  spawnHackShard: () => void;
  triggerHitForTest: () => void;
  triggerMissForTest: () => void;
}

declare global {
  interface Window {
    __DANMAKU_DEBUG__?: DanmakuDebugApi;
  }
}

interface MinionEntity extends RenderMinionState {
  vx: number;
  vy: number;
  targetY: number;
  fireCooldown: number;
  fireInterval: number;
  shotIndex: number;
  bulletColor: StageWaveDef['bulletColor'];
  bulletShape: StageWaveDef['bulletShape'];
  formation: StageWaveDef['formation'];
  driftSign: number;
}

interface ActiveBossState {
  stage: DanmakuStageDef;
  x: number;
  y: number;
  phaseIndex: number;
  hp: number;
  maxHp: number;
  timerSec: number;
  phaseElapsed: number;
  spellBonusCurrent: number;
  spellFailed: boolean;
  hitFlash: number;
  age: number;
  defeated: boolean;
  introDone: boolean;
  dpsAllowance: number;
  rawDamageThisPhase: number;
  appliedDamageThisPhase: number;
  clampedDamageThisPhase: number;
}

interface ActiveWarningLaser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  colorHex: number;
  width: number;
  elapsed: number;
  duration: number;
  fired: boolean;
  grazed: boolean;
}

export class DanmakuEngine {
  private readonly options: DanmakuEngineOptions;
  private readonly character: PlayableCharacterDef;
  private readonly shotType: ShotTypeId;
  private readonly difficulty: DifficultyId;
  private readonly mode: DanmakuRunMode;
  private readonly startStage: StageNumber;
  private readonly replayRecord: DanmakuReplayRecord | null;
  private readonly runSeed: number;
  private readonly renderer: PixiDanmakuRenderer;

  // SoA Pools
  private readonly enemyBullets = new EnemyBulletPool();
  private readonly playerBullets = new PlayerBulletPool();
  private readonly pickups = new PickupPool();
  private readonly sparks = new SparkPool();

  // PRNG (seeded deterministically per run & stage)
  private rng = mulberry32(0x50a1_7e01);

  // Stage progress tracking
  private highestStageReachedThisRun: 1 | 2 | 3 | 4 | 5 = 1;
  private highestStageClearedThisRun: 0 | 1 | 2 | 3 | 4 | 5 = 0;

  // Deterministic 60Hz input recording & replay state
  private simFrame = 0;
  private activeInputMask = 0;
  private prevRecordedMask = -1;
  private recordedEvents: ReplayInputEvent[] = [];
  private replayEvents: ReplayInputEvent[] = [];
  private replayEventCursor = 0;
  private replayCurrentMask = 0;
  private pendingBombPulse = false;
  private pendingAdvancePulse = false;
  private alreadyBombedThisTick = false;
  private alreadyAdvancedThisTick = false;
  private prevTickBombBit = false;
  private prevTickAdvanceBit = false;

  // Loop & timing
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private accumulator = 0;
  private elapsed = 0;
  private scrollY = 0;
  private fps = 60;
  private hudTimer = 0;
  private destroyed = false;
  private started = false;
  private runEndReported = false;

  // Game & Stage state
  private status: DanmakuHudSnapshot['status'] = 'playing';
  private paused = false;
  private stage: DanmakuStageDef = DANMAKU_STAGES[0];
  private stageSec = 0;
  private spawnedWaveIndices = new Set<number>();
  private minions: MinionEntity[] = [];
  private boss: ActiveBossState | null = null;
  private warningLasers: ActiveWarningLaser[] = [];
  private renderWarningLasers: RenderWarningLaser[] = [];
  private hitstopSec = 0;
  private debugInvincible = false;
  private stageBannerTimer = 0;
  private stageClearDelay = 0;
  private princessCageBroken = false;

  // Dialogue & Cut-In & Toasts
  private dialogueMode: 'none' | 'intro' | 'outro' = 'none';
  private dialogueQueue: DialogueLine[] = [];
  private dialogueIdx = 0;
  private cutInSeq = 0;
  private cutIn: CutInEvent | null = null;
  private cutInTimer = 0;
  private spellToastSeq = 0;
  private spellResultToast: DanmakuHudSnapshot['spellResultToast'] = null;
  private spellToastTimer = 0;
  private powerToastSeq = 0;
  private powerUpToast: NonNullable<DanmakuHudSnapshot['powerUpToast']> | null = null;
  private powerToastTimer = 0;
  private bombToastSeq = 0;
  private bombRewardToast: NonNullable<DanmakuHudSnapshot['bombRewardToast']> | null = null;
  private bombToastTimer = 0;
  private hackBypassSeq = 0;
  private hackBypassToast: NonNullable<DanmakuHudSnapshot['hackBypassToast']> | null = null;
  private hackBypassTimer = 0;

  // Player state
  private playerX = PLAYFIELD_WIDTH * 0.5;
  private playerY = PLAYFIELD_HEIGHT - 110;
  private prevStepPlayerX = PLAYFIELD_WIDTH * 0.5;
  private playerVx = 0;
  private playerAlive = true;
  private lives = 3;
  private bombs = 3;
  private lifeFrags = 0;
  private bombFrags = 0;
  private power = 0; // Touhou classic: start at 0.00 (Lv.1 base shot), build to 4.00 MAX (400)
  private hackCharge = 0; // 0..100 Zero-Day Hacking Research gauge
  private hackBarrierActive = false;
  private score = 0;
  private hiScore = 0;
  private graze = 0;
  private pointValue = 10000;
  private nextExtendIdx = 0;
  private invulnSec = 2.0;
  private deathbombSec = 0;
  private fireCooldown = 0;
  private capturedSpells = new Set<string>();

  // Bomb wave state
  private bombActive = false;
  private bombX = PLAYFIELD_WIDTH * 0.5;
  private bombY = PLAYFIELD_HEIGHT * 0.5;
  private bombElapsed = 0;
  private bombDuration = 1.05;
  private bombRadius = 0;
  private bombColorHex = 0xc084fc;

  // Zero-Day Exploit Shutdown-Bypass shockwave state
  private hackWaveActive = false;
  private hackWaveX = PLAYFIELD_WIDTH * 0.5;
  private hackWaveY = PLAYFIELD_HEIGHT * 0.5;
  private hackWaveElapsed = 0;
  private hackWaveDuration = 0.72;
  private hackWaveRadius = 0;

  // Subtle comfort micro-shake (<= 2px, zero rotation!)
  private shakeTimer = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Settings
  private autoFire = true;
  private playerBulletAlpha = 0.42;

  // Pre-allocated zero-GC render frame scratch objects (eliminates 600+ allocs/sec!)
  private readonly optionPosPool: Array<{ x: number; y: number }> = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private readonly activeOptionPositions: Array<{ x: number; y: number }> = [];
  private readonly renderBossScratch: RenderBossState = {
    id: 'jensen_huang',
    spriteKey: 'jensen_huang',
    x: 0,
    y: 0,
    hp: 0,
    maxHp: 1,
    isSpell: false,
    accentColor: '#38bdf8',
    bossColor: '#38bdf8',
    phaseIndex: 0,
    phaseTotal: 1,
    hitFlash: 0,
    age: 0,
    defeated: false,
  };
  private readonly renderPlayerScratch = {
    charId: 'gemini' as PlayableGirlId,
    x: 0,
    y: 0,
    vx: 0,
    focused: false,
    power: 0,
    invulnSec: 0,
    deathbombSec: 0,
    hackBarrierActive: false,
    alive: true,
    accentColor: '#a78bfa',
    optionPositions: [] as Array<{ x: number; y: number }>,
  };
  private readonly renderBombScratch = {
    active: false,
    x: 0,
    y: 0,
    radius: 0,
    alpha: 0,
    colorHex: 0xc084fc,
  };
  private readonly renderHackWaveScratch = {
    active: false,
    x: 0,
    y: 0,
    radius: 0,
    alpha: 0,
  };

  // Input state
  private keys = new Set<string>();
  private manualFocus = false;
  private pointerActive = false;
  private pointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMovedDist = 0;

  constructor(options: DanmakuEngineOptions) {
    this.options = options;
    this.mode = options.mode ?? 'arcade';
    this.replayRecord = options.replay ?? null;
    this.character =
      CHARACTER_MAP[this.replayRecord?.characterId ?? options.characterId] ??
      CHARACTER_MAP.gemini;
    this.shotType = this.replayRecord?.shotType ?? options.shotType;
    this.difficulty = this.replayRecord?.difficulty ?? options.difficulty;

    const rawStartStage =
      this.mode === 'replay' && this.replayRecord
        ? this.replayRecord.stageStart
        : (options.startStage ?? 1);
    this.startStage = Math.max(
      1,
      Math.min(6, Math.floor(rawStartStage)),
    ) as StageNumber;
    this.highestStageReachedThisRun = Math.min(5, this.startStage) as 1 | 2 | 3 | 4 | 5;

    this.runSeed =
      this.mode === 'replay' && this.replayRecord
        ? this.replayRecord.seed >>> 0
        : ((Date.now() & 0x7fffffff) || 1337) >>> 0;
    this.rng = mulberry32(this.runSeed);

    if (this.mode === 'replay' && this.replayRecord) {
      this.replayEvents = this.replayRecord.events.map((ev) => ({
        f: ev.f,
        mask: ev.mask,
      }));
    }

    if (this.mode === 'practice') {
      this.lives = 99;
      this.power = Math.min(400, (this.startStage - 1) * 100);
    }

    this.hiScore = Math.max(0, Math.floor(options.hiScore ?? 0));
    this.autoFire = options.autoFire ?? true;
    this.playerBulletAlpha = options.playerBulletAlpha ?? 0.42;
    this.renderer = new PixiDanmakuRenderer(options.container);
  }

  public async start(): Promise<void> {
    if (this.started || this.destroyed) return;
    this.started = true;

    await this.renderer.init();
    if (this.destroyed) return;

    this.attachInputListeners();
    this.attachDebugHandle();
    this.beginStage(this.startStage);
    this.emitHudNow();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.detachInputListeners();
    if (typeof window !== 'undefined' && window.__DANMAKU_DEBUG__) {
      delete window.__DANMAKU_DEBUG__;
    }
    this.renderer.destroy();
  }

  public setPaused(paused: boolean): void {
    if (this.status !== 'playing') return;
    this.paused = paused;
    if (!paused) {
      this.lastFrameMs = performance.now();
      this.accumulator = 0;
    }
    this.emitHudNow();
  }

  public togglePause(): void {
    this.setPaused(!this.paused);
  }

  public setAutoFire(enabled: boolean): void {
    this.autoFire = enabled;
  }

  public setPlayerBulletAlpha(alpha: number): void {
    this.playerBulletAlpha = Math.max(0.15, Math.min(1, alpha));
  }

  public setManualFocus(enabled: boolean): void {
    if (this.mode === 'replay') return;
    const next = Boolean(enabled);
    if (this.manualFocus === next) return;
    this.manualFocus = next;
    this.emitHudNow();
  }

  public toggleManualFocus(): boolean {
    if (this.mode === 'replay') return false;
    this.manualFocus = !this.manualFocus;
    this.emitHudNow();
    return this.manualFocus;
  }

  public isManualFocus(): boolean {
    return this.manualFocus;
  }

  public getCapturedSpells(): string[] {
    return Array.from(this.capturedSpells);
  }

  public getReplayRecord(): DanmakuReplayRecord {
    const now = Date.now();
    const eventsSource =
      this.mode === 'replay' ? this.replayEvents : this.recordedEvents;
    return {
      id: `rep_${now.toString(36)}_${this.runSeed.toString(36)}`,
      savedAt: now,
      characterId: this.character.id,
      shotType: this.shotType,
      difficulty: this.difficulty,
      stageStart: Math.min(5, this.startStage) as 1 | 2 | 3 | 4 | 5,
      stageReached: this.highestStageReachedThisRun,
      score: this.score,
      cleared: this.status === 'victory',
      seed: this.runSeed,
      durationFrames: this.simFrame,
      events: eventsSource.map((ev) => ({ f: ev.f, mask: ev.mask })),
    };
  }

  public getBossShowcaseStats(): BossShowcaseStats {
    const b = this.boss;
    const active = Boolean(b && !b.defeated && b.introDone);
    return {
      phaseIntroInvulnSec: BOSS_PHASE_INTRO_INVULN_SEC,
      phaseRampSec: BOSS_PHASE_RAMP_SEC,
      maxDpsRatio: BOSS_MAX_DPS_RATIO,
      active,
      stageIndex: this.stage.index,
      phaseIndex: b ? b.phaseIndex : -1,
      phaseElapsed: b ? b.phaseElapsed : 0,
      damageMultiplier: b ? this.getBossDamageMultiplier(b.phaseElapsed) : 0,
      maxDpsCap: b ? b.maxHp * BOSS_MAX_DPS_RATIO : 0,
      dpsAllowance: b ? b.dpsAllowance : 0,
      hp: b ? Math.max(0, b.hp) : 0,
      maxHp: b ? b.maxHp : 0,
      rawDamageThisPhase: b ? b.rawDamageThisPhase : 0,
      appliedDamageThisPhase: b ? b.appliedDamageThisPhase : 0,
      clampedDamageThisPhase: b ? b.clampedDamageThisPhase : 0,
    };
  }

  public continueRun(): void {
    if (this.status !== 'gameover' || this.mode === 'replay') return;
    this.status = 'playing';
    this.runEndReported = false;
    this.lives = this.mode === 'practice' ? 99 : 3;
    this.bombs = 3;
    this.power = 0;
    this.score = 0;
    this.playerAlive = true;
    this.playerX = PLAYFIELD_WIDTH * 0.5;
    this.playerY = PLAYFIELD_HEIGHT - 110;
    this.prevStepPlayerX = this.playerX;
    this.invulnSec = 3.0;
    this.deathbombSec = 0;
    this.hitstopSec = 0;
    this.warningLasers.length = 0;
    this.paused = false;
    this.cancelBulletsToFaith(PLAYFIELD_WIDTH * 0.5, PLAYFIELD_HEIGHT * 0.5, 1000, false);
    this.lastFrameMs = performance.now();
    this.accumulator = 0;
    this.emitHudNow();
  }

  public advanceDialogue(): void {
    if (this.mode === 'replay') return;
    if (this.dialogueMode === 'none') return;
    this.executeAdvanceDialogue();
    this.pendingAdvancePulse = true;
    this.alreadyAdvancedThisTick = true;
  }

  private executeAdvanceDialogue(): void {
    if (this.dialogueMode === 'none') return;
    danmakuAudio.playUiClick();
    this.dialogueIdx += 1;
    if (this.dialogueIdx >= this.dialogueQueue.length) {
      this.finishDialogue();
    } else {
      this.emitHudNow();
    }
  }

  public skipDialogue(): void {
    if (this.mode === 'replay') return;
    if (this.dialogueMode === 'none') return;
    danmakuAudio.playUiClick();
    this.finishDialogue();
  }

  public triggerBomb(): boolean {
    if (this.mode === 'replay') return false;
    const fired = this.executeTriggerBomb();
    if (fired) {
      this.pendingBombPulse = true;
      this.alreadyBombedThisTick = true;
    }
    return fired;
  }

  private executeTriggerBomb(): boolean {
    if (this.status !== 'playing' || this.paused) return false;
    if (this.dialogueMode !== 'none') return false;
    if (!this.playerAlive) return false;
    if (this.bombActive || this.bombs <= 0) return false;

    const isDeathbomb = this.deathbombSec > 0;
    this.bombs -= 1;
    this.deathbombSec = 0;

    const shotProfile = this.character.shots[this.shotType];
    this.bombActive = true;
    this.bombX = this.playerX;
    this.bombY = this.playerY;
    this.bombElapsed = 0;
    this.bombDuration = 1.05;
    this.bombRadius = 24;
    this.bombColorHex = Number.parseInt(
      shotProfile.accentColor.replace('#', ''),
      16,
    ) || 0xc084fc;
    this.invulnSec = Math.max(this.invulnSec, shotProfile.bombDurationSec);
    this.shakeTimer = 0.34;
    this.warningLasers.length = 0;

    if (this.boss && !this.boss.defeated) {
      this.boss.spellFailed = true;
    }

    // Non-blocking Player Spell Cut-In
    this.emitCutIn({
      side: 'player',
      name: shotProfile.bombName,
      title: shotProfile.bombSub,
      color: this.character.primaryColor,
      accent: shotProfile.accentColor,
      portraitUrl: this.character.portraitUrl,
    });

    if (isDeathbomb) {
      danmakuAudio.playDeathbomb();
    } else {
      danmakuAudio.playBomb();
    }

    this.emitHudNow();
    return true;
  }

  // ---------------------------------------------------------------------------
  // Stage & Dialogue Lifecycle
  // ---------------------------------------------------------------------------

  private beginStage(stageIndex: StageNumber): void {
    this.stage = getStageByIndex(stageIndex);
    this.stageSec = 0;
    this.spawnedWaveIndices.clear();
    this.minions = [];
    this.boss = null;
    this.warningLasers.length = 0;
    this.hitstopSec = 0;
    this.dialogueMode = 'none';
    this.dialogueQueue = [];
    this.dialogueIdx = 0;
    this.stageBannerTimer = 3.2;
    this.stageClearDelay = 0;
    this.princessCageBroken = false;
    this.enemyBullets.clear();
    this.playerBullets.clear();
    this.status = 'playing';
    this.rng = mulberry32((this.runSeed ^ (stageIndex * 0x9e3779b1)) >>> 0);

    if (stageIndex <= 5 && stageIndex > this.highestStageReachedThisRun) {
      this.highestStageReachedThisRun = stageIndex as 1 | 2 | 3 | 4 | 5;
    }
    if (this.mode === 'arcade') {
      this.options.onStageProgress?.(
        this.highestStageReachedThisRun,
        this.highestStageClearedThisRun,
      );
    }

    void danmakuAudio.playBgm(this.stage.bgmStageId);
    this.emitHudNow();
  }

  private startBossEncounter(): void {
    if (this.boss) return;

    // Convert leftover stage bullets into Faith pickups for crisp transition
    this.cancelBulletsToFaith(PLAYFIELD_WIDTH * 0.5, PLAYFIELD_HEIGHT * 0.5, 1000, true);
    this.warningLasers.length = 0;
    this.minions = [];

    const diff = DIFFICULTIES[this.difficulty];
    const firstPhase = this.stage.phases[0];
    const scaledHp = Math.round(firstPhase.hp * diff.bossHpMul);

    this.boss = {
      stage: this.stage,
      x: PLAYFIELD_WIDTH * 0.5,
      y: -40,
      phaseIndex: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      timerSec: firstPhase.timeLimitSec,
      phaseElapsed: 0,
      spellBonusCurrent: firstPhase.bonusScore,
      spellFailed: false,
      hitFlash: 0,
      age: 0,
      defeated: false,
      introDone: false,
      dpsAllowance: 0,
      rawDamageThisPhase: 0,
      appliedDamageThisPhase: 0,
      clampedDamageThisPhase: 0,
    };

    void danmakuAudio.playBgm(this.stage.bgmBossId);

    const introLines = getMatchupIntro(this.character.id, this.stage.bossId);
    if (introLines.length > 0) {
      this.startDialogue('intro', introLines);
    } else {
      this.beginBossPhase(0);
    }
  }

  private startDialogue(mode: 'intro' | 'outro', lines: DialogueLine[]): void {
    this.dialogueMode = mode;
    this.dialogueQueue = lines.map((line) =>
      line.speaker === 'player'
        ? { ...line, name: this.character.name }
        : line,
    );
    this.dialogueIdx = 0;
    this.emitHudNow();
  }

  private finishDialogue(): void {
    const prevMode = this.dialogueMode;
    this.dialogueMode = 'none';
    this.dialogueQueue = [];
    this.dialogueIdx = 0;

    if (prevMode === 'intro' && this.boss) {
      this.boss.introDone = true;
      this.boss.x = PLAYFIELD_WIDTH * 0.5;
      this.boss.y = 136;
      this.beginBossPhase(0);
    } else if (prevMode === 'outro') {
      if (this.mode === 'practice' || this.mode === 'extra' || this.stage.isExStage) {
        this.triggerVictory();
      } else if (this.stage.index < 5) {
        this.status = 'stage_clear';
        this.stageClearDelay = 1.45;
      } else {
        this.triggerVictory();
      }
    }

    this.emitHudNow();
  }

  private beginBossPhase(phaseIdx: number): void {
    if (!this.boss) return;
    const phase = this.stage.phases[phaseIdx];
    if (!phase) {
      this.onBossDefeated();
      return;
    }

    const diff = DIFFICULTIES[this.difficulty];
    const scaledHp = Math.round(phase.hp * diff.bossHpMul);
    this.boss.phaseIndex = phaseIdx;
    this.boss.hp = scaledHp;
    this.boss.maxHp = scaledHp;
    this.boss.timerSec = phase.timeLimitSec;
    this.boss.phaseElapsed = 0;
    this.boss.spellBonusCurrent = phase.bonusScore;
    this.boss.spellFailed = false;
    this.boss.introDone = true;
    this.boss.dpsAllowance = 0;
    this.boss.rawDamageThisPhase = 0;
    this.boss.appliedDamageThisPhase = 0;
    this.boss.clampedDamageThisPhase = 0;

    if (phase.isSpell) {
      danmakuAudio.playSpellDeclare();
      this.emitCutIn({
        side: 'boss',
        name: phase.name,
        title: this.stage.bossName,
        color: this.stage.bossColor,
        accent: phase.accentColor,
        portraitUrl:
          this.stage.bossSpriteKey === 'dark_deepseek'
            ? './sprites/deepseek-portrait.webp'
            : `./sprites/bosses/${this.stage.bossSpriteKey}_portrait.webp`,
      });
    }

    this.emitHudNow();
  }

  private completeCurrentBossPhase(capturedByDamage: boolean): void {
    if (!this.boss || this.boss.defeated) return;
    const phase = this.stage.phases[this.boss.phaseIndex];
    const bx = this.boss.x;
    const by = this.boss.y;

    this.warningLasers.length = 0;
    this.hitstopSec = 0.1;
    this.cancelBulletsToFaith(bx, by, 1000, true);
    this.spawnBurstSparks(bx, by, 32, 'gold');
    this.spawnBurstSparks(bx, by, 16, 'cyan');
    danmakuAudio.playEnemyDie();
    this.shakeTimer = 0.28;

    if (phase.isSpell) {
      const captured = capturedByDamage && !this.boss.spellFailed;
      const diff = DIFFICULTIES[this.difficulty];
      const bonus = captured
        ? Math.max(
            Math.round(phase.bonusScore * 0.25),
            Math.round(this.boss.spellBonusCurrent * diff.scoreMul),
          )
        : 0;
      if (captured) {
        this.addScore(bonus);
        this.capturedSpells.add(phase.id);
      }
      this.spellToastSeq += 1;
      this.spellResultToast = {
        seq: this.spellToastSeq,
        captured,
        bonus,
      };
      this.spellToastTimer = 2.4;
    }

    // Celebratory shower of auto-collecting Power (incl. Big [P]), [H] Zero-Day Shards, Point & Faith pickups
    this.addHackCharge(15);
    this.pickups.spawn(bx, by - 12, PickupKind.BigPower, 0, -135, true);
    for (let h = 0; h < 3; h++) {
      const ha = -Math.PI * 0.75 + h * (Math.PI * 0.25);
      this.pickups.spawn(
        bx + Math.cos(ha) * 28,
        by + Math.sin(ha) * 18,
        PickupKind.HackShard,
        Math.cos(ha) * 75,
        -125,
        true,
      );
    }
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const ringR = 24 + (i % 2) * 16;
      const kind =
        i % 3 === 0
          ? PickupKind.Power
          : i % 3 === 2
            ? PickupKind.Faith
            : PickupKind.Point;
      this.pickups.spawn(
        bx + Math.cos(ang) * ringR,
        by + Math.sin(ang) * ringR,
        kind,
        Math.cos(ang) * 95,
        -115 + Math.sin(ang) * 55,
        true,
      );
    }

    const nextIdx = this.boss.phaseIndex + 1;
    if (nextIdx < this.stage.phases.length) {
      this.beginBossPhase(nextIdx);
    } else {
      this.onBossDefeated();
    }
  }

  private onBossDefeated(): void {
    if (!this.boss || this.boss.defeated) return;
    this.boss.defeated = true;
    const bx = this.boss.x;
    const by = this.boss.y;

    this.warningLasers.length = 0;
    this.cancelBulletsToFaith(bx, by, 1000, true);
    this.spawnBurstSparks(bx, by, 40, 'cyan');
    this.addScore(Math.round(250_000 * this.stage.index * DIFFICULTIES[this.difficulty].scoreMul));

    // Reward +1 Spell Bomb for every Boss defeated (cap 8 so reward always feels great!)
    this.bombs = Math.min(8, this.bombs + 1);
    danmakuAudio.playBombReward();
    this.bombToastSeq += 1;
    this.bombRewardToast = {
      seq: this.bombToastSeq,
      bombs: this.bombs,
    };
    this.bombToastTimer = 2.6;
    this.spawnBurstSparks(this.playerX, this.playerY, 18, 'cyan');

    // Drop celebratory Life fragment, Big [P], & Faith shower on Boss defeat
    this.pickups.spawn(bx - 24, by, PickupKind.LifeFrag, -45, -135, true);
    this.pickups.spawn(bx + 24, by, PickupKind.BigPower, 45, -135, true);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.pickups.spawn(
        bx + Math.cos(a) * 32,
        by + Math.sin(a) * 24,
        PickupKind.Faith,
        Math.cos(a) * 80,
        -100 + Math.sin(a) * 40,
        true,
      );
    }

    if (this.stage.index === 5) {
      this.princessCageBroken = true;
      this.spawnBurstSparks(PLAYFIELD_WIDTH * 0.5, 62, 36, 'cyan');
    }

    if (this.stage.index <= 5 && this.stage.index > this.highestStageClearedThisRun) {
      this.highestStageClearedThisRun = this.stage.index as 0 | 1 | 2 | 3 | 4 | 5;
    }
    const nextReached = Math.min(5, this.stage.index + 1) as 1 | 2 | 3 | 4 | 5;
    if (this.mode === 'arcade' && nextReached > this.highestStageReachedThisRun) {
      this.highestStageReachedThisRun = nextReached;
    }
    if (this.mode === 'arcade') {
      this.options.onStageProgress?.(
        this.highestStageReachedThisRun,
        this.highestStageClearedThisRun,
      );
    }

    const outroLines = getMatchupOutro(this.character.id, this.stage.bossId);
    if (outroLines.length > 0) {
      this.startDialogue('outro', outroLines);
    } else if (this.mode === 'practice' || this.mode === 'extra' || this.stage.isExStage) {
      this.triggerVictory();
    } else if (this.stage.index < 5) {
      this.status = 'stage_clear';
      this.stageClearDelay = 1.45;
    } else {
      this.triggerVictory();
    }

    this.emitHudNow();
  }

  private triggerVictory(): void {
    this.status = 'victory';
    const lifeBonusCount = this.mode === 'practice' ? 3 : this.lives;
    this.addScore(
      Math.round(
        (lifeBonusCount * 500_000 + this.bombs * 200_000 + 1_000_000) *
          DIFFICULTIES[this.difficulty].scoreMul,
      ),
    );
    void danmakuAudio.playBgm('victory');
    this.reportRunEnd('victory', true);
    this.emitHudNow();
  }

  private reportRunEnd(status: 'victory' | 'gameover', cleared: boolean): void {
    if (this.runEndReported) return;
    this.runEndReported = true;
    this.options.onRunEnd?.({
      status,
      score: this.score,
      cleared,
      capturedSpells: Array.from(this.capturedSpells),
      isExtra: this.mode === 'extra' || Boolean(this.stage.isExStage),
    });
  }

  // ---------------------------------------------------------------------------
  // Fixed-Step Simulation Loop
  // ---------------------------------------------------------------------------

  private loop = (nowMs: number): void => {
    if (this.destroyed) return;

    let rawDt = Math.max(0, Math.min(0.1, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // Snap normal 60Hz VSync rAF jitter (14.5ms..18.8ms) to exact FIXED_DT (1/60s)
    // to eliminate 0-step / 2-step micro-stutter oscillation on 60Hz displays while
    // keeping 120Hz/144Hz monitors running smoothly via the accumulator.
    if (rawDt >= 0.0145 && rawDt <= 0.0188) {
      rawDt = FIXED_DT;
    }

    if (rawDt > 0.0005) {
      const instFps = Math.min(120, 1 / rawDt);
      this.fps = this.fps * 0.9 + instFps * 0.1;
    }

    if (!this.paused) {
      this.accumulator += rawDt;
      let steps = 0;
      while (this.accumulator + 1e-6 >= FIXED_DT && steps < MAX_STEPS) {
        this.stepSimulation(FIXED_DT);
        this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
        steps += 1;
      }
      if (steps >= MAX_STEPS) {
        this.accumulator = 0;
      }
    }

    this.renderFrame();

    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.125) {
      this.hudTimer = 0;
      this.emitHudNow();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private computeLiveInputMask(): number {
    let mask = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) mask |= INPUT_UP;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) mask |= INPUT_DOWN;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) mask |= INPUT_LEFT;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) mask |= INPUT_RIGHT;
    if (
      this.autoFire ||
      this.keys.has('KeyZ') ||
      this.keys.has('KeyJ') ||
      this.pointerActive
    ) {
      mask |= INPUT_SHOOT;
    }
    if (
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.manualFocus
    ) {
      mask |= INPUT_FOCUS;
    }
    if (this.pendingBombPulse) mask |= INPUT_BOMB;
    if (this.pendingAdvancePulse) mask |= INPUT_ADVANCE_DIALOGUE;
    return mask;
  }

  private sampleTickInputs(): void {
    if (this.mode === 'replay') {
      while (
        this.replayEventCursor < this.replayEvents.length &&
        this.replayEvents[this.replayEventCursor].f <= this.simFrame
      ) {
        this.replayCurrentMask = this.replayEvents[this.replayEventCursor].mask;
        this.replayEventCursor += 1;
      }
      this.activeInputMask = this.replayCurrentMask;
    } else {
      const mask = this.computeLiveInputMask();
      this.pendingBombPulse = false;
      this.pendingAdvancePulse = false;
      this.activeInputMask = mask;
      if (this.mode === 'arcade' && mask !== this.prevRecordedMask) {
        this.recordedEvents.push({ f: this.simFrame, mask });
        this.prevRecordedMask = mask;
      }
    }

    const advanceBit = (this.activeInputMask & INPUT_ADVANCE_DIALOGUE) !== 0;
    const bombBit = (this.activeInputMask & INPUT_BOMB) !== 0;

    if (
      advanceBit &&
      !this.prevTickAdvanceBit &&
      !this.alreadyAdvancedThisTick &&
      this.dialogueMode !== 'none'
    ) {
      this.executeAdvanceDialogue();
    }
    if (
      bombBit &&
      !this.prevTickBombBit &&
      !this.alreadyBombedThisTick &&
      this.dialogueMode === 'none'
    ) {
      this.executeTriggerBomb();
    }

    this.alreadyAdvancedThisTick = false;
    this.alreadyBombedThisTick = false;
    this.prevTickAdvanceBit = advanceBit;
    this.prevTickBombBit = bombBit;
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    this.scrollY += dt * (this.boss && !this.boss.defeated ? 44 : 84);

    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    }
    if (this.cutInTimer > 0) {
      this.cutInTimer = Math.max(0, this.cutInTimer - dt);
      if (this.cutInTimer === 0) this.cutIn = null;
    }
    if (this.spellToastTimer > 0) {
      this.spellToastTimer = Math.max(0, this.spellToastTimer - dt);
      if (this.spellToastTimer === 0) this.spellResultToast = null;
    }
    if (this.powerToastTimer > 0) {
      this.powerToastTimer = Math.max(0, this.powerToastTimer - dt);
      if (this.powerToastTimer === 0) this.powerUpToast = null;
    }
    if (this.bombToastTimer > 0) {
      this.bombToastTimer = Math.max(0, this.bombToastTimer - dt);
      if (this.bombToastTimer === 0) this.bombRewardToast = null;
    }
    if (this.hackBypassTimer > 0) {
      this.hackBypassTimer = Math.max(0, this.hackBypassTimer - dt);
      if (this.hackBypassTimer === 0) this.hackBypassToast = null;
    }
    if (this.hackWaveActive) {
      this.hackWaveElapsed += dt;
      const p = Math.min(1, this.hackWaveElapsed / this.hackWaveDuration);
      this.hackWaveRadius = 22 + p * 680;
      if (this.hackWaveElapsed >= this.hackWaveDuration) {
        this.hackWaveActive = false;
      }
    }

    // Subtle comfort micro-shake (<= 2px, zero rotation)
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amp = Math.min(2, (this.shakeTimer / 0.34) * 2);
      this.shakeX = (this.rng() * 2 - 1) * amp;
      this.shakeY = (this.rng() * 2 - 1) * amp;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.status !== 'playing' && this.status !== 'stage_clear') {
      this.stepSparks(dt);
      return;
    }

    // Sample/record/playback deterministic 60Hz input bitmask before advancing frame
    this.sampleTickInputs();
    this.simFrame += 1;

    // Stage-clear auto-advance transition
    if (this.status === 'stage_clear') {
      this.stepPickups(dt);
      this.stepSparks(dt);
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        const nextIdx = Math.min(5, this.stage.index + 1) as 1 | 2 | 3 | 4 | 5;
        this.beginStage(nextIdx);
      }
      return;
    }

    // Safety cap for replays saved mid-run or truncated before natural end
    if (
      this.mode === 'replay' &&
      this.replayRecord &&
      this.replayRecord.durationFrames > 0 &&
      this.simFrame > this.replayRecord.durationFrames + 180
    ) {
      if (this.replayRecord.cleared) {
        this.triggerVictory();
      } else {
        this.status = 'gameover';
        this.reportRunEnd('gameover', false);
        this.emitHudNow();
      }
      return;
    }

    // Allow player positioning during dialogue, glide boss smoothly in, freeze combat
    this.stepPlayerMovement(dt);
    this.stepPickups(dt);
    this.stepSparks(dt);

    if (this.dialogueMode !== 'none') {
      if (this.boss && !this.boss.defeated) {
        this.boss.x += (PLAYFIELD_WIDTH * 0.5 - this.boss.x) * Math.min(1, dt * 4);
        this.boss.y += (136 - this.boss.y) * Math.min(1, dt * 4);
      }
      return;
    }

    // Brief crisp hitstop freeze on Boss phase break (keeps sparks & shake alive!)
    if (this.hitstopSec > 0) {
      this.hitstopSec = Math.max(0, this.hitstopSec - dt);
      this.stepSparks(dt);
      return;
    }

    // Active combat simulation
    this.stepPlayerTimersAndShooting(dt);
    this.stepBombWave(dt);
    this.stepStageWaves(dt);
    this.stepMinions(dt);
    this.stepBoss(dt);
    this.stepPlayerBullets(dt);
    this.stepWarningLasers(dt);
    this.stepEnemyBulletsAndCollisions(dt);
  }

  private isFocused(): boolean {
    if (this.mode === 'replay') {
      return (this.activeInputMask & INPUT_FOCUS) !== 0;
    }
    return (
      (this.activeInputMask & INPUT_FOCUS) !== 0 ||
      this.manualFocus ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight')
    );
  }

  private stepPlayerMovement(dt: number): void {
    if (!this.playerAlive) {
      this.playerVx = 0;
      this.prevStepPlayerX = this.playerX;
      return;
    }

    const prevX = this.prevStepPlayerX;
    let dx = 0;
    let dy = 0;
    if (this.activeInputMask & INPUT_LEFT) dx -= 1;
    if (this.activeInputMask & INPUT_RIGHT) dx += 1;
    if (this.activeInputMask & INPUT_UP) dy -= 1;
    if (this.activeInputMask & INPUT_DOWN) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const shotProfile = this.character.shots[this.shotType];
      const speed = this.isFocused()
        ? shotProfile.focusedSpeed
        : shotProfile.unfocusedSpeed;
      this.playerX += (dx / len) * speed * dt;
      this.playerY += (dy / len) * speed * dt;
    }

    this.playerX = Math.max(16, Math.min(PLAYFIELD_WIDTH - 16, this.playerX));
    this.playerY = Math.max(24, Math.min(PLAYFIELD_HEIGHT - 24, this.playerY));
    const instVx = dt > 0 ? (this.playerX - prevX) / dt : 0;
    this.playerVx = this.playerVx * 0.72 + instVx * 0.28;
    this.prevStepPlayerX = this.playerX;
  }

  private getOptionPositions(): Array<{ x: number; y: number }> {
    // True Touhou stepped options: 0 at 0.00 (Lv.1), 1 at 1.00 (Lv.2), 2 at 2.00 (Lv.3), 3 at 3.00 (Lv.4), 4 at 4.00 (MAX)
    const count = Math.max(0, Math.min(4, Math.floor(this.power / 100)));
    const out = this.activeOptionPositions;
    out.length = count;
    if (count === 0) return out;
    const focused = this.isFocused();
    const spreadX = focused ? 18 : 38;
    const baseY = focused ? -24 : 8;

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const slot = this.optionPosPool[i];
      slot.x = this.playerX + t * spreadX * (count >= 3 ? 1.15 : 0.85);
      slot.y =
        this.playerY +
        baseY +
        Math.abs(t) * (focused ? 6 : 12) +
        Math.sin(this.elapsed * 5 + i * 1.4) * 2.5;
      out[i] = slot;
    }
    return out;
  }

  private stepPlayerTimersAndShooting(dt: number): void {
    if (this.invulnSec > 0) {
      this.invulnSec = Math.max(0, this.invulnSec - dt);
    }

    if (this.deathbombSec > 0) {
      this.deathbombSec -= dt;
      if (this.deathbombSec <= 0) {
        this.deathbombSec = 0;
        this.executePlayerMiss();
      }
      return;
    }

    if (!this.playerAlive) return;

    this.fireCooldown -= dt;
    const shooting = (this.activeInputMask & INPUT_SHOOT) !== 0;

    if (shooting && this.fireCooldown <= 0) {
      this.fireCooldown = 0.072; // crisp ~14 shots/sec cadence
      this.firePlayerVolley();
      danmakuAudio.playShot();
    }
  }

  private firePlayerVolley(): void {
    const px = this.playerX;
    const py = this.playerY;
    const focused = this.isFocused();
    // powerTier: 0 (0.00 Lv.1), 1 (1.00 Lv.2), 2 (2.00 Lv.3), 3 (3.00 Lv.4), 4 (4.00 MAX)
    const powerTier = Math.max(0, Math.min(4, Math.floor(this.power / 100)));
    const options = this.getOptionPositions();
    const charId = this.character.id;

    // Main central shots — clear stepped progression from Lv.1 (0.00) -> Lv.5 MAX (4.00)
    const mainColor =
      charId === 'gemini' ? 'purple' : charId === 'chatgpt' ? 'cyan' : 'gold';

    if (powerTier === 0) {
      // Lv.1 (0.00..0.99): crisp narrow starter shot (no options yet)
      this.playerBullets.spawn(px, py - 15, 0, -840, 7, 13, PlayerBulletKind.Normal, mainColor, 1);
      if (this.shotType === 'A') {
        const sVx = focused ? 24 : 68;
        this.playerBullets.spawn(px - 8, py - 11, -sVx, -790, 5.5, 6.5, PlayerBulletKind.Normal, mainColor, 1);
        this.playerBullets.spawn(px + 8, py - 11, sVx, -790, 5.5, 6.5, PlayerBulletKind.Normal, mainColor, 1);
      } else {
        // Type B starter: focused needle pair
        this.playerBullets.spawn(px - 6, py - 14, 0, -940, 6, 8, PlayerBulletKind.LaserNeedle, mainColor, 1);
        this.playerBullets.spawn(px + 6, py - 14, 0, -940, 6, 8, PlayerBulletKind.LaserNeedle, mainColor, 1);
      }
    } else {
      // Lv.2+ (1.00+): strong central paired shots scaling damage with tier
      const mainDmg = 13 + powerTier * 1.4;
      this.playerBullets.spawn(px - 8, py - 14, 0, -870, 7, mainDmg, PlayerBulletKind.Normal, mainColor, 1);
      this.playerBullets.spawn(px + 8, py - 14, 0, -870, 7, mainDmg, PlayerBulletKind.Normal, mainColor, 1);

      // Lv.3+ (2.00+): unlock flanking wing shots
      if (powerTier >= 2) {
        const sideVx = focused ? 34 : 112;
        const sideDmg = 9.5 + powerTier * 1.0;
        this.playerBullets.spawn(px - 14, py - 10, -sideVx, -845, 6.5, sideDmg, PlayerBulletKind.Normal, mainColor, 1);
        this.playerBullets.spawn(px + 14, py - 10, sideVx, -845, 6.5, sideDmg, PlayerBulletKind.Normal, mainColor, 1);
      }

      // Lv.5 MAX (4.00): unlock outer wide/concentrated flourish stream!
      if (powerTier >= 4) {
        const outerVx = focused ? 18 : 195;
        this.playerBullets.spawn(px - 20, py - 6, -outerVx, -890, 7, 13.5, PlayerBulletKind.CrescentLance, mainColor, 1);
        this.playerBullets.spawn(px + 20, py - 6, outerVx, -890, 7, 13.5, PlayerBulletKind.CrescentLance, mainColor, 1);
      }
    }

    // Character × ShotType Option Fire (scales cleanly with 1 -> 2 -> 3 -> 4 Options!)
    const optDmgScale = 0.85 + powerTier * 0.08;
    if (charId === 'gemini' && this.shotType === 'A') {
      // Homing Twin-Star
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const fanVx = focused ? (i - (options.length - 1) * 0.5) * 45 : (i - (options.length - 1) * 0.5) * 140;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 6,
          fanVx,
          -640,
          8,
          12.5 * optDmgScale,
          PlayerBulletKind.Homing,
          'pink',
          1,
        );
      }
    } else if (charId === 'gemini' && this.shotType === 'B') {
      // Prism Star Needle (piercing!)
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const vx = focused ? 0 : (i - (options.length - 1) * 0.5) * 55;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 10,
          vx,
          -1020,
          7,
          16.5 * optDmgScale,
          PlayerBulletKind.LaserNeedle,
          focused ? 'gold' : 'cyan',
          powerTier >= 4 ? 3 : 2,
        );
      }
    } else if (charId === 'chatgpt' && this.shotType === 'A') {
      // Ivory Wing Spread
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const t = options.length <= 1 ? 0 : (i / (options.length - 1)) * 2 - 1;
        const vx = focused ? t * 40 : t * 235;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 8,
          vx,
          -840,
          8.5,
          14 * optDmgScale,
          PlayerBulletKind.CrescentLance,
          'white',
          1,
        );
      }
    } else if (charId === 'chatgpt' && this.shotType === 'B') {
      // Pure Dragon Beam (high frontal pierce DPS)
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        this.playerBullets.spawn(
          opt.x,
          opt.y - 12,
          0,
          -1060,
          8,
          18.5 * optDmgScale,
          PlayerBulletKind.LaserNeedle,
          'white',
          powerTier >= 4 ? 3 : 2,
        );
      }
    } else if (charId === 'claude' && this.shotType === 'A') {
      // Sunflower Geometry
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const t = options.length <= 1 ? 0 : (i / (options.length - 1)) * 2 - 1;
        const vx = focused ? t * 22 : t * 175;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 8,
          vx,
          -880,
          8,
          15 * optDmgScale,
          PlayerBulletKind.Normal,
          'orange',
          1,
        );
      }
    } else {
      // Claude B: Sacred Cross Lance (piercing heavy lances)
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const t = options.length <= 1 ? 0 : (i / (options.length - 1)) * 2 - 1;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 10,
          focused ? 0 : t * 75,
          -960,
          8.5,
          18 * optDmgScale,
          PlayerBulletKind.CrescentLance,
          'gold',
          powerTier >= 4 ? 3 : 2,
        );
      }
    }
  }

  private stepBombWave(dt: number): void {
    if (!this.bombActive) return;

    this.bombElapsed += dt;
    const progress = Math.min(1, this.bombElapsed / this.bombDuration);
    this.bombRadius = 24 + progress * 780;

    // Convert all enemy bullets inside expanding wave into auto-collected Faith items!
    this.cancelBulletsToFaith(this.bombX, this.bombY, this.bombRadius, true);

    // Heavy AoE damage to minions and boss
    const dmgThisTick = 540 * dt;
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (Math.hypot(m.x - this.bombX, m.y - this.bombY) <= this.bombRadius + m.radius) {
        m.hp -= dmgThisTick * 1.4;
        m.hitFlash = 0.08;
        if (m.hp <= 0) {
          this.killMinionAt(i);
        }
      }
    }

    if (this.boss && !this.boss.defeated && this.boss.introDone) {
      if (Math.hypot(this.boss.x - this.bombX, this.boss.y - this.bombY) <= this.bombRadius + 46) {
        const dealt = this.applyBossDamage(dmgThisTick);
        if (dealt > 0) {
          this.boss.hitFlash = 0.08;
        }
        if (this.boss.hp <= 0) {
          this.completeCurrentBossPhase(false);
        }
      }
    }

    if (this.bombElapsed >= this.bombDuration) {
      this.bombActive = false;
    }
  }

  private stepStageWaves(dt: number): void {
    if (this.boss) return;

    this.stageSec += dt;

    // Smart dead-air preventer: if player clears the sky early (e.g. melts midboss at MAX Power),
    // smoothly accelerate timeline to the next wave/boss so there is NEVER an awkward empty gap!
    if (this.stageSec >= 1.8 && this.minions.length === 0) {
      let nextEventSec = this.stage.bossStartSec;
      for (let wIdx = 0; wIdx < this.stage.waves.length; wIdx++) {
        if (!this.spawnedWaveIndices.has(wIdx)) {
          nextEventSec = Math.min(nextEventSec, this.stage.waves[wIdx].atSec);
        }
      }
      if (nextEventSec - this.stageSec > 1.0) {
        this.stageSec += dt * 3.8;
      }
    }

    for (let wIdx = 0; wIdx < this.stage.waves.length; wIdx++) {
      if (this.spawnedWaveIndices.has(wIdx)) continue;
      const wave = this.stage.waves[wIdx];
      if (this.stageSec >= wave.atSec) {
        this.spawnedWaveIndices.add(wIdx);
        this.spawnWave(wave);
      }
    }

    if (this.stageSec >= this.stage.bossStartSec) {
      this.startBossEncounter();
    }
  }

  private spawnWave(wave: StageWaveDef): void {
    const colorHex = BULLET_COLOR_HEX[COLOR_TO_INDEX[wave.bulletColor]] ?? 0x38bdf8;
    const n = Math.max(1, wave.count);
    // Scale stage minion & midboss durability by Difficulty (Hard ×1.38 / Lunatic ×1.75) + Stage (Stage 3–5 ramp!)
    const diffMinionHpMul =
      this.difficulty === 'easy'
        ? 0.85
        : this.difficulty === 'normal'
          ? 1.08
          : this.difficulty === 'hard'
            ? 1.38
            : 1.75;
    const stageHpMul =
      this.stage.index === 1
        ? 1.0
        : this.stage.index === 2
          ? 1.08
          : this.stage.index === 3
            ? 1.2
            : this.stage.index === 4
              ? 1.32
              : 1.46;
    const midbossBonus =
      wave.enemyKind === 'midboss'
        ? this.difficulty === 'lunatic'
          ? 1.2
          : this.difficulty === 'hard'
            ? 1.12
            : 1.0
        : 1.0;
    const scaledHp = Math.round(wave.hp * diffMinionHpMul * stageHpMul * midbossBonus);

    for (let i = 0; i < n; i++) {
      let x = PLAYFIELD_WIDTH * 0.5;
      let y = -28 - i * 32;
      let vx = 0;
      let vy = 105;
      let targetY = 120 + (i % 3) * 38;
      let driftSign = i % 2 === 0 ? 1 : -1;

      if (wave.formation === 'line_left') {
        x = 68 + i * 42;
        y = -24 - i * 28;
        vx = 48;
        vy = 92;
        targetY = 135 + (i % 2) * 32;
        driftSign = 1;
      } else if (wave.formation === 'line_right') {
        x = PLAYFIELD_WIDTH - 68 - i * 42;
        y = -24 - i * 28;
        vx = -48;
        vy = 92;
        targetY = 135 + (i % 2) * 32;
        driftSign = -1;
      } else if (wave.formation === 'v_formation') {
        const t = n <= 1 ? 0 : (i / (n - 1)) * 2 - 1;
        x = PLAYFIELD_WIDTH * 0.5 + t * 210;
        y = -24 - Math.abs(t) * 75;
        vx = 0;
        vy = 86;
        targetY = 125 + Math.abs(t) * 45;
      } else if (wave.formation === 'ring_drop') {
        const t = n <= 1 ? 0.5 : (i + 0.5) / n;
        x = 65 + t * (PLAYFIELD_WIDTH - 130);
        y = -24 - (i % 2) * 26;
        vx = 0;
        vy = 78;
        targetY = 148;
      } else if (wave.formation === 'turret_pair') {
        x = i % 2 === 0 ? 135 : PLAYFIELD_WIDTH - 135;
        y = -32;
        vx = 0;
        vy = 95;
        targetY = 145;
      } else if (wave.formation === 'cross_strafe') {
        const fromLeft = i % 2 === 0;
        const pairIdx = Math.floor(i / 2);
        x = fromLeft ? -18 - pairIdx * 34 : PLAYFIELD_WIDTH + 18 + pairIdx * 34;
        y = 36 + pairIdx * 30;
        vx = fromLeft ? 102 : -102;
        vy = 76;
        targetY = 180 + pairIdx * 28;
        driftSign = fromLeft ? 1 : -1;
      } else if (wave.formation === 'spiral_turret') {
        const t = n <= 1 ? 0.5 : i / (n - 1);
        x = n === 1 ? PLAYFIELD_WIDTH * 0.5 : 112 + t * (PLAYFIELD_WIDTH - 224);
        y = -32 - (i % 2) * 24;
        vx = 0;
        vy = 88;
        targetY = 128 + (i % 2) * 34;
        driftSign = i % 2 === 0 ? 1 : -1;
      } else if (wave.formation === 'sniper_squad') {
        const t = n <= 1 ? 0.5 : (i + 0.5) / n;
        x = 56 + t * (PLAYFIELD_WIDTH - 112);
        y = -24 - Math.abs(t - 0.5) * 60;
        vx = 0;
        vy = 112;
        targetY = 86 + (i % 2) * 28;
        driftSign = i % 2 === 0 ? 1 : -1;
      } else if (wave.formation === 'chain_bloom') {
        const t = n <= 1 ? 0 : (i / (n - 1)) * 2 - 1;
        x = PLAYFIELD_WIDTH * 0.5 + t * 205;
        y = -28 - i * 38;
        vx = 0;
        vy = 72;
        targetY = 155 + (i % 3) * 28;
        driftSign = i % 2 === 0 ? 1 : -1;
      } else if (wave.formation === 'side_sweep') {
        const fromLeft = i % 2 === 0;
        const lane = Math.floor(i / 2);
        x = fromLeft ? -22 - lane * 44 : PLAYFIELD_WIDTH + 22 + lane * 44;
        y = 92 + (lane % 3) * 44;
        vx = fromLeft ? 132 : -132;
        vy = 14;
        targetY = y;
        driftSign = fromLeft ? 1 : -1;
      } else if (wave.formation === 'midboss') {
        x = PLAYFIELD_WIDTH * 0.5;
        y = -40;
        vx = 0;
        vy = 85;
        targetY = 140;
      }

      const radius =
        wave.enemyKind === 'midboss'
          ? 28
          : wave.enemyKind === 'spiraler'
            ? 19
            : wave.enemyKind === 'turret' || wave.enemyKind === 'firewall'
              ? 18
              : wave.enemyKind === 'bloomer'
                ? 17
                : wave.enemyKind === 'sniper'
                  ? 15
                  : 14;
      const fireInterval =
        wave.enemyKind === 'spiraler'
          ? 0.34
          : wave.enemyKind === 'midboss'
            ? 0.95
            : wave.enemyKind === 'turret'
              ? 1.25
              : wave.enemyKind === 'sniper'
                ? 1.38
                : wave.enemyKind === 'bloomer'
                  ? 1.72
                  : 1.55;

      this.minions.push({
        x,
        y,
        vx,
        vy,
        targetY,
        hp: scaledHp,
        maxHp: scaledHp,
        radius,
        kind: wave.enemyKind,
        age: 0,
        hitFlash: 0,
        colorHex,
        fireCooldown: 0.38 + (i % 4) * 0.14,
        fireInterval,
        shotIndex: 0,
        bulletColor: wave.bulletColor,
        bulletShape: wave.bulletShape,
        formation: wave.formation,
        driftSign,
      });
    }
  }

  private stepMinions(dt: number): void {
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.age += dt;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);

      if (m.formation === 'side_sweep') {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(m.age * 2.8) * 58) * dt;
      } else if (m.formation === 'cross_strafe') {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.cos(m.age * 2.1) * 26) * dt;
      } else if (
        m.kind === 'midboss' ||
        m.kind === 'turret' ||
        m.kind === 'firewall' ||
        m.kind === 'spiraler' ||
        (m.kind === 'sniper' && m.formation === 'sniper_squad')
      ) {
        const hoverLimit =
          m.kind === 'midboss'
            ? 9.5
            : m.kind === 'spiraler'
              ? 8.4
              : m.kind === 'sniper'
                ? 6.4
                : 7.5;
        const swaySpeed =
          m.kind === 'midboss'
            ? 85
            : m.kind === 'spiraler'
              ? 24
              : m.kind === 'sniper'
                ? 20
                : 34;
        if (m.y < m.targetY) {
          m.y += m.vy * dt;
        } else {
          m.x += Math.sin(m.age * 1.35 * m.driftSign) * swaySpeed * dt;
          if (m.age > hoverLimit) {
            m.y -= 132 * dt;
          }
        }
      } else {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (
          m.formation === 'v_formation' ||
          m.formation === 'ring_drop' ||
          m.formation === 'chain_bloom'
        ) {
          m.x += Math.sin(m.age * 2.2 * m.driftSign) * 34 * dt;
        }
      }

      // Emit minion pattern while inside playfield
      if (m.y > 24 && m.y < PLAYFIELD_HEIGHT - 160 && m.x > 16 && m.x < PLAYFIELD_WIDTH - 16) {
        m.fireCooldown -= dt;
        if (m.fireCooldown <= 0) {
          m.fireCooldown = m.fireInterval;
          if (
            m.kind === 'sniper' ||
            m.kind === 'spiraler' ||
            m.kind === 'bloomer'
          ) {
            this.emitExpandedMinionPattern(m);
          } else {
            emitMinionPattern(
              this.enemyBullets,
              m.kind,
              m.x,
              m.y,
              this.playerX,
              this.playerY,
              m.bulletShape,
              m.bulletColor,
              this.difficulty,
              m.shotIndex++,
            );
          }
        }
      }

      const pastGrace = m.age > 4.0;
      if (
        m.y > PLAYFIELD_HEIGHT + 70 ||
        (pastGrace && m.y < -120) ||
        (m.vx > 0 && m.x > PLAYFIELD_WIDTH + 90) ||
        (m.vx < 0 && m.x < -90) ||
        (pastGrace && (m.x < -90 || m.x > PLAYFIELD_WIDTH + 90))
      ) {
        this.minions.splice(i, 1);
      }
    }
  }

  private emitExpandedMinionPattern(m: MinionEntity): void {
    const scale = DIFFICULTY_PATTERN_SCALE[this.difficulty];
    const shotIdx = m.shotIndex++;
    const aim = Math.atan2(this.playerY - m.y, this.playerX - m.x);

    if (m.kind === 'sniper') {
      // Aimed crisp needle fairy: fair spaced needle burst (never undodgeable wall!)
      const stack =
        this.difficulty === 'easy'
          ? 2
          : this.difficulty === 'lunatic'
            ? 3
            : 2;
      const baseSpeed = 185 * scale.speed;
      for (let k = 0; k < stack; k++) {
        this.enemyBullets.spawnPolar(
          m.x,
          m.y,
          baseSpeed + k * 28 * scale.speed,
          aim,
          4.5,
          'needle',
          m.bulletColor,
          { flags: BULLET_FLAG_ALIGN_VEL },
        );
      }
      if (this.difficulty === 'hard' || this.difficulty === 'lunatic') {
        this.enemyBullets.spawnPolar(
          m.x,
          m.y,
          baseSpeed * 0.92,
          aim - 0.14,
          4.6,
          'needle',
          m.bulletColor,
          { flags: BULLET_FLAG_ALIGN_VEL },
        );
        this.enemyBullets.spawnPolar(
          m.x,
          m.y,
          baseSpeed * 0.92,
          aim + 0.14,
          4.6,
          'needle',
          m.bulletColor,
          { flags: BULLET_FLAG_ALIGN_VEL },
        );
      }
      return;
    }

    if (m.kind === 'spiraler') {
      // Rotating spiral turret emitting interwoven arms
      const arms =
        this.difficulty === 'easy'
          ? 2
          : this.difficulty === 'normal'
            ? 3
            : this.difficulty === 'hard'
              ? 4
              : 5;
      const baseAng = shotIdx * 0.34 * m.driftSign;
      const spd = 132 * scale.speed;
      for (let k = 0; k < arms; k++) {
        const ang = baseAng + (k * Math.PI * 2) / arms;
        this.enemyBullets.spawnPolar(
          m.x,
          m.y,
          spd,
          ang,
          5.2,
          m.bulletShape,
          m.bulletColor,
          { flags: BULLET_FLAG_ALIGN_VEL },
        );
      }
      return;
    }

    // 'bloomer' — expanding geometric blossom ring while descending
    const count = Math.max(6, Math.round(8 * scale.density));
    const offset = shotIdx * 0.38;
    const spd = 114 * scale.speed;
    for (let k = 0; k < count; k++) {
      const ang = offset + (k * Math.PI * 2) / count;
      this.enemyBullets.spawnPolar(
        m.x,
        m.y,
        spd,
        ang,
        5.5,
        m.bulletShape,
        m.bulletColor,
        { flags: BULLET_FLAG_ALIGN_VEL },
      );
    }
  }

  private killMinionAt(idx: number): void {
    const m = this.minions[idx];
    this.minions.splice(idx, 1);

    danmakuAudio.playEnemyDie();
    this.spawnBurstSparks(
      m.x,
      m.y,
      m.kind === 'midboss' ? 20 : m.kind === 'bloomer' ? 14 : 9,
      m.bulletColor,
    );
    const diff = DIFFICULTIES[this.difficulty];
    const baseScore =
      m.kind === 'midboss'
        ? 65_000
        : m.kind === 'spiraler'
          ? 14_000
          : m.kind === 'bloomer'
            ? 12_000
            : m.kind === 'sniper'
              ? 10_000
              : 8_000;
    this.addScore(Math.round(baseScore * diff.scoreMul));

    // Bloomer bursts into a fair, readable floral ring on death (with player safety clearance!)
    if (
      m.kind === 'bloomer' &&
      !this.bombActive &&
      m.y > 24 &&
      m.y < PLAYFIELD_HEIGHT - 165 &&
      Math.hypot(m.x - this.playerX, m.y - this.playerY) > 88
    ) {
      const scale = DIFFICULTY_PATTERN_SCALE[this.difficulty];
      const petals =
        this.difficulty === 'easy'
          ? 6
          : this.difficulty === 'normal'
            ? 10
            : this.difficulty === 'hard'
              ? 14
              : 18;
      const aim = Math.atan2(this.playerY - m.y, this.playerX - m.x);
      const spd = 122 * scale.speed;
      for (let k = 0; k < petals; k++) {
        const ang = aim + (k * Math.PI * 2) / petals;
        this.enemyBullets.spawnPolar(
          m.x,
          m.y,
          spd,
          ang,
          5.2,
          m.bulletShape,
          m.bulletColor,
          { flags: BULLET_FLAG_ALIGN_VEL },
        );
      }
    }

    // Drop Touhou classic red [P] Power (small & big) + Point pickups
    const isHeavy =
      m.kind === 'turret' ||
      m.kind === 'spiraler' ||
      m.kind === 'bloomer' ||
      m.kind === 'firewall';
    const dropCount = m.kind === 'midboss' ? 8 : isHeavy ? 4 : 2;
    for (let i = 0; i < dropCount; i++) {
      let kind: PickupKind;
      if (this.power < 400) {
        if (m.kind === 'midboss' && i < 2) {
          kind = PickupKind.BigPower;
        } else if (isHeavy && i === 0) {
          kind = PickupKind.BigPower;
        } else {
          kind = i % 2 === 0 || i === 1 ? PickupKind.Power : PickupKind.Point;
        }
      } else {
        kind = PickupKind.Point;
      }
      this.pickups.spawn(
        m.x + (this.rng() - 0.5) * 28,
        m.y + (this.rng() - 0.5) * 18,
        kind,
        (this.rng() - 0.5) * 75,
        -118 - this.rng() * 48,
        false,
      );
    }
    if (m.kind === 'midboss') {
      this.pickups.spawn(m.x, m.y - 10, PickupKind.BombFrag, 0, -140, false);
      for (let h = 0; h < 3; h++) {
        this.pickups.spawn(
          m.x + (h - 1) * 26,
          m.y - 4,
          PickupKind.HackShard,
          (h - 1) * 58,
          -145,
          false,
        );
      }
    } else if (isHeavy || m.kind === 'sniper' || this.rng() < 0.42) {
      // Drop [H] Zero-Day Exploit Shard for the Hacking Barrier system!
      this.pickups.spawn(
        m.x + (this.rng() - 0.5) * 24,
        m.y - 6,
        PickupKind.HackShard,
        (this.rng() - 0.5) * 62,
        -132,
        false,
      );
    }
  }

  private getBossDamageMultiplier(phaseElapsed: number): number {
    if (phaseElapsed < BOSS_PHASE_INTRO_INVULN_SEC) {
      return 0;
    }
    const rampProgress = Math.min(
      1,
      (phaseElapsed - BOSS_PHASE_INTRO_INVULN_SEC) / BOSS_PHASE_RAMP_SEC,
    );
    return 0.25 + 0.75 * rampProgress;
  }

  private applyBossDamage(rawDamage: number): number {
    const b = this.boss;
    if (!b || b.defeated || !b.introDone || rawDamage <= 0) return 0;

    b.rawDamageThisPhase += rawDamage;
    const mul = this.getBossDamageMultiplier(b.phaseElapsed);
    if (mul <= 0) {
      b.clampedDamageThisPhase += rawDamage;
      return 0;
    }

    const scaled = rawDamage * mul;
    const applied = Math.max(0, Math.min(scaled, b.dpsAllowance));
    b.dpsAllowance = Math.max(0, b.dpsAllowance - applied);

    b.hp -= applied;
    b.appliedDamageThisPhase += applied;
    b.clampedDamageThisPhase += Math.max(0, rawDamage - applied);
    return applied;
  }

  private stepBoss(dt: number): void {
    if (!this.boss || this.boss.defeated || !this.boss.introDone) return;

    const b = this.boss;
    const phase = this.stage.phases[b.phaseIndex];
    if (!phase) return;

    const prevT = b.phaseElapsed;
    b.phaseElapsed += dt;
    b.age += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    // Refill soft per-second DPS cap bucket once phase intro invulnerability finishes
    if (b.phaseElapsed >= BOSS_PHASE_INTRO_INVULN_SEC) {
      const dpsCapPerSec = b.maxHp * BOSS_MAX_DPS_RATIO;
      const maxBurstAllowance = dpsCapPerSec * BOSS_DPS_BURST_WINDOW_SEC;
      b.dpsAllowance = Math.min(maxBurstAllowance, b.dpsAllowance + dpsCapPerSec * dt);
    }

    // Smooth choreography movement
    const target = getBossTargetPosition(phase.patternId, b.phaseElapsed, this.stage.index);
    const lerp = Math.min(1, dt * 3.4);
    b.x += (target.x - b.x) * lerp;
    b.y += (target.y - b.y) * lerp;

    // Emit bullets after brief 0.55s opening grace
    if (b.phaseElapsed >= 0.55) {
      emitBossPattern(phase.patternId, {
        pool: this.enemyBullets,
        bossX: b.x,
        bossY: b.y,
        playerX: this.playerX,
        playerY: this.playerY,
        t: b.phaseElapsed - 0.55,
        prevT: Math.max(0, prevT - 0.55),
        hpRatio: b.maxHp > 0 ? b.hp / b.maxHp : 0,
        difficulty: this.difficulty,
        bossId: this.stage.bossId,
        stageIndex: this.stage.index,
        rng: this.rng,
        emitWarningLaser: this.emitWarningLaser,
      });
    }

    // Countdown timer & decaying Spell Card Bonus
    b.timerSec -= dt;
    if (phase.isSpell && !b.spellFailed) {
      const ratio = Math.max(0.25, b.timerSec / Math.max(1, phase.timeLimitSec));
      b.spellBonusCurrent = Math.round(phase.bonusScore * ratio);
    }

    if (b.timerSec <= 0) {
      // Timeout ends phase (counts as spell fail unless survival, here boss phase transitions)
      this.completeCurrentBossPhase(false);
    }
  }

  private stepPlayerBullets(dt: number): void {
    const pb = this.playerBullets;
    let i = 0;
    while (i < pb.count) {
      pb.age[i] += dt;

      // Gentle homing steering for Homing bullets
      if (pb.kind[i] === PlayerBulletKind.Homing) {
        const target = this.findNearestTarget(pb.x[i], pb.y[i]);
        if (target) {
          const desired = Math.atan2(target.y - pb.y[i], target.x - pb.x[i]);
          const cur = Math.atan2(pb.vy[i], pb.vx[i]);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const speed = Math.hypot(pb.vx[i], pb.vy[i]) || 640;
          const nextAng = cur + Math.max(-9.5 * dt, Math.min(9.5 * dt, diff));
          pb.vx[i] = Math.cos(nextAng) * speed;
          pb.vy[i] = Math.sin(nextAng) * speed;
          pb.angle[i] = nextAng;
        }
      }

      pb.x[i] += pb.vx[i] * dt;
      pb.y[i] += pb.vy[i] * dt;

      if (
        pb.y[i] < -40 ||
        pb.y[i] > PLAYFIELD_HEIGHT + 40 ||
        pb.x[i] < -40 ||
        pb.x[i] > PLAYFIELD_WIDTH + 40
      ) {
        pb.removeAt(i);
        continue;
      }

      let consumed = false;

      // Check minion hits
      for (let mIdx = this.minions.length - 1; mIdx >= 0; mIdx--) {
        const m = this.minions[mIdx];
        const hitR = m.radius + pb.radius[i];
        const dx = pb.x[i] - m.x;
        const dy = pb.y[i] - m.y;
        if (dx * dx + dy * dy <= hitR * hitR) {
          m.hp -= pb.damage[i];
          m.hitFlash = 0.06;
          this.addScore(120);
          danmakuAudio.playEnemyHit();
          this.sparks.spawn(
            pb.x[i],
            pb.y[i],
            (this.rng() - 0.5) * 140,
            (this.rng() - 0.5) * 140,
            8,
            0.18,
            pb.color[i],
            SparkKind.Hit,
          );
          if (m.hp <= 0) {
            this.killMinionAt(mIdx);
          }
          if (pb.pierce[i] <= 1) {
            consumed = true;
            break;
          } else {
            pb.pierce[i] -= 1;
          }
        }
      }

      // Check boss hit
      if (!consumed && this.boss && !this.boss.defeated && this.boss.introDone) {
        const b = this.boss;
        const hitR = 40 + pb.radius[i];
        const dx = pb.x[i] - b.x;
        const dy = pb.y[i] - b.y;
        if (dx * dx + dy * dy <= hitR * hitR) {
          const applied = this.applyBossDamage(pb.damage[i]);
          if (applied > 0) {
            b.hitFlash = 0.05;
            this.addScore(180);
          } else {
            this.addScore(30);
          }
          danmakuAudio.playEnemyHit();
          this.sparks.spawn(
            pb.x[i],
            pb.y[i],
            (this.rng() - 0.5) * 160,
            (this.rng() - 0.5) * 160,
            9,
            0.18,
            pb.color[i],
            SparkKind.Hit,
          );
          consumed = true;
          if (b.hp <= 0) {
            this.completeCurrentBossPhase(true);
          }
        }
      }

      if (consumed) {
        pb.removeAt(i);
      } else {
        i += 1;
      }
    }
  }

  private findNearestTarget(x: number, y: number): { x: number; y: number } | null {
    let bestX = 0;
    let bestY = 0;
    let bestD2 = Infinity;

    if (this.boss && !this.boss.defeated && this.boss.introDone) {
      const dx = this.boss.x - x;
      const dy = this.boss.y - y;
      bestD2 = dx * dx + dy * dy;
      bestX = this.boss.x;
      bestY = this.boss.y;
    }

    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.y < 0) continue;
      const dx = m.x - x;
      const dy = m.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestX = m.x;
        bestY = m.y;
      }
    }

    return Number.isFinite(bestD2) ? { x: bestX, y: bestY } : null;
  }

  private emitWarningLaser = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    colorHex: number,
    width = 10,
    durationSec = 1.35,
  ): void => {
    const clampedDur = Math.max(0.45, durationSec);
    if (this.warningLasers.length >= MAX_WARNING_LASERS) {
      this.warningLasers.shift();
    }
    this.warningLasers.push({
      x1,
      y1,
      x2,
      y2,
      colorHex,
      width,
      elapsed: 0,
      duration: clampedDur,
      fired: false,
      grazed: false,
    });
  };

  private stepWarningLasers(dt: number): void {
    const lasers = this.warningLasers;
    if (lasers.length === 0) return;

    const px = this.playerX;
    const py = this.playerY;
    let canHitPlayer =
      this.playerAlive &&
      !this.debugInvincible &&
      this.invulnSec <= 0 &&
      this.deathbombSec <= 0 &&
      !this.bombActive;
    const canGraze = this.playerAlive && !this.bombActive;
    const diffScoreMul = DIFFICULTIES[this.difficulty].scoreMul;

    let i = 0;
    while (i < lasers.length) {
      const laser = lasers[i];
      laser.elapsed += dt;
      if (laser.elapsed >= laser.duration) {
        const last = lasers.length - 1;
        if (i !== last) {
          lasers[i] = lasers[last];
        }
        lasers.pop();
        continue;
      }

      const progress = laser.elapsed / laser.duration;

      // At 0.74 progress, discharge a compact 2-needle pulse along the laser vector (no clutter wall!)
      if (!laser.fired && progress >= 0.74) {
        laser.fired = true;
        const ang = Math.atan2(laser.y2 - laser.y1, laser.x2 - laser.x1);
        const col = mapHexToBulletColor(laser.colorHex);
        const muzzleX = Math.max(4, Math.min(PLAYFIELD_WIDTH - 4, laser.x1));
        const muzzleY = Math.max(4, Math.min(PLAYFIELD_HEIGHT - 4, laser.y1));
        for (let k = 0; k < 2; k++) {
          this.enemyBullets.spawnPolar(
            muzzleX + Math.cos(ang) * (k * 18),
            muzzleY + Math.sin(ang) * (k * 18),
            360 + k * 55,
            ang,
            4.2,
            'needle',
            col,
          );
        }
        this.spawnBurstSparks(muzzleX, muzzleY, 4, col);
      }

      // Shortened lethal beam flash window (0.74..0.88 progress = ~40% shorter area lockdown!)
      if (progress >= 0.74 && progress <= 0.88) {
        const distSq = pointToSegmentDistSq(
          px,
          py,
          laser.x1,
          laser.y1,
          laser.x2,
          laser.y2,
        );
        if (canHitPlayer) {
          const hitR = PLAYER_HITBOX_R + Math.max(2.2, laser.width * 0.24);
          if (distSq <= hitR * hitR) {
            canHitPlayer = false;
            this.onPlayerHit();
          }
        }
        if (canGraze && !laser.grazed) {
          const grazeR = PLAYER_GRAZE_R + Math.max(4, laser.width * 0.45);
          if (distSq <= grazeR * grazeR) {
            laser.grazed = true;
            this.graze += 2;
            this.pointValue += 500;
            this.addScore(Math.round(1000 * diffScoreMul));
            this.addHackCharge(2.5);
            danmakuAudio.playGraze();
            this.spawnBurstSparks(px, py, 4, 'white');
          }
        }
      }

      i += 1;
    }
  }

  private stepEnemyBulletsAndCollisions(dt: number): void {
    const eb = this.enemyBullets;
    const px = this.playerX;
    const py = this.playerY;
    let canHitPlayer =
      this.playerAlive &&
      !this.debugInvincible &&
      this.invulnSec <= 0 &&
      this.deathbombSec <= 0 &&
      !this.bombActive;
    const canGraze = this.playerAlive && !this.bombActive;
    const diffScoreMul = DIFFICULTIES[this.difficulty].scoreMul;

    let i = 0;
    while (i < eb.count) {
      eb.age[i] += dt;

      // 1) Freeze-then-Bloom countdown (Magic-Circle Petals & Refract Pause!)
      if (eb.delay[i] > 0) {
        eb.delay[i] -= dt;
        if (eb.spin[i] !== 0) {
          eb.angle[i] += eb.spin[i] * dt;
        } else {
          eb.angle[i] += 2.2 * dt;
        }
        i += 1;
        continue;
      }

      // 2) Optional Mid-Flight Prism Refraction (Stained Glass & Kaleidoscope patterns!)
      let flags = eb.flags[i];
      if ((flags & BULLET_FLAG_REFRACT) !== 0 && eb.age[i] >= eb.morphAt[i]) {
        flags &= ~BULLET_FLAG_REFRACT;
        eb.flags[i] = flags;
        const deltaAng = eb.morphAngleDelta[i];
        const mul = eb.morphSpeedMul[i] || 1;
        const c = Math.cos(deltaAng);
        const s = Math.sin(deltaAng);
        const ovx = eb.vx[i];
        const ovy = eb.vy[i];
        eb.vx[i] = (ovx * c - ovy * s) * mul;
        eb.vy[i] = (ovx * s + ovy * c) * mul;
        eb.turnRate[i] = eb.morphTurnRate[i];
        if (flags & BULLET_FLAG_ALIGN_VEL) {
          eb.angle[i] = Math.atan2(eb.vy[i], eb.vx[i]);
        }
        // Crisp 0.16s refraction shimmer pause before darting along the new prism vector!
        eb.delay[i] = 0.16;
        i += 1;
        continue;
      }

      // Apply curved angular velocity (turnRate)
      const turn = eb.turnRate[i];
      if (turn !== 0) {
        const cos = Math.cos(turn * dt);
        const sin = Math.sin(turn * dt);
        const ovx = eb.vx[i];
        const ovy = eb.vy[i];
        eb.vx[i] = ovx * cos - ovy * sin;
        eb.vy[i] = ovx * sin + ovy * cos;
      }

      // Linear acceleration
      eb.vx[i] += eb.ax[i] * dt;
      eb.vy[i] += eb.ay[i] * dt;

      // Optional speed clamp
      const maxS = eb.maxSpeed[i];
      if (maxS > 0) {
        const s2 = eb.vx[i] * eb.vx[i] + eb.vy[i] * eb.vy[i];
        if (s2 > maxS * maxS) {
          const inv = maxS / Math.sqrt(s2);
          eb.vx[i] *= inv;
          eb.vy[i] *= inv;
        }
      }

      eb.x[i] += eb.vx[i] * dt;
      eb.y[i] += eb.vy[i] * dt;

      // Optional single wall bounce
      if (flags & BULLET_FLAG_BOUNCE_SIDE) {
        if (eb.x[i] < 10 && eb.vx[i] < 0) {
          eb.x[i] = 10;
          eb.vx[i] = -eb.vx[i];
          eb.flags[i] = flags & ~BULLET_FLAG_BOUNCE_SIDE;
        } else if (eb.x[i] > PLAYFIELD_WIDTH - 10 && eb.vx[i] > 0) {
          eb.x[i] = PLAYFIELD_WIDTH - 10;
          eb.vx[i] = -eb.vx[i];
          eb.flags[i] = flags & ~BULLET_FLAG_BOUNCE_SIDE;
        }
      }
      if (flags & BULLET_FLAG_BOUNCE_TOP && eb.y[i] < 10 && eb.vy[i] < 0) {
        eb.y[i] = 10;
        eb.vy[i] = -eb.vy[i];
        eb.flags[i] = flags & ~BULLET_FLAG_BOUNCE_TOP;
      }

      // Rotation update
      if (eb.spin[i] !== 0) {
        eb.angle[i] += eb.spin[i] * dt;
      } else if (flags & BULLET_FLAG_ALIGN_VEL) {
        eb.angle[i] = Math.atan2(eb.vy[i], eb.vx[i]);
      }

      // Out-of-bounds cull
      if (
        eb.x[i] < -48 ||
        eb.x[i] > PLAYFIELD_WIDTH + 48 ||
        eb.y[i] < -48 ||
        eb.y[i] > PLAYFIELD_HEIGHT + 48
      ) {
        eb.removeAt(i);
        continue;
      }

      // Player hitbox + Graze ring check
      if (canGraze) {
        const dx = eb.x[i] - px;
        const dy = eb.y[i] - py;
        const d2 = dx * dx + dy * dy;
        const effR = eb.radius[i] * 0.65;

        if (canHitPlayer) {
          const hitDist = PLAYER_HITBOX_R + effR;
          if (d2 <= hitDist * hitDist) {
            eb.removeAt(i);
            canHitPlayer = false;
            this.onPlayerHit();
            continue;
          }
        }

        if (eb.grazed[i] === 0) {
          const grazeDist = PLAYER_GRAZE_R + effR;
          if (d2 <= grazeDist * grazeDist) {
            eb.grazed[i] = 1;
            this.graze += 1;
            this.pointValue += 250;
            this.addScore(Math.round(500 * diffScoreMul));
            this.addHackCharge(1.2);
            danmakuAudio.playGraze();
            for (let s = 0; s < 2; s++) {
              const ang = this.rng() * Math.PI * 2;
              const spd = 80 + this.rng() * 110;
              this.sparks.spawn(
                px + dx * 0.45,
                py + dy * 0.45,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd,
                9,
                0.24,
                'white',
                SparkKind.Graze,
              );
            }
          }
        }
      }

      i += 1;
    }
  }

  private addHackCharge(delta: number): void {
    if (delta <= 0 || this.hackBarrierActive) return;
    this.hackCharge = Math.min(100, this.hackCharge + delta);
    if (this.hackCharge >= 100 && !this.hackBarrierActive) {
      this.hackCharge = 100;
      this.hackBarrierActive = true;
      danmakuAudio.playHackReady?.();
      this.spawnBurstSparks(this.playerX, this.playerY, 20, 'cyan');
      this.spawnBurstSparks(this.playerX, this.playerY, 12, 'green');
      this.emitHudNow();
    }
  }

  private onPlayerHit(): void {
    // Signature v4 System: Zero-Day Exploit Barrier intercepts shutdown!
    // Preserves Lives, Bombs & Power, clears all screen bullets & grants 2.2s invuln!
    if (this.hackBarrierActive) {
      this.hackBarrierActive = false;
      this.hackCharge = 0;
      this.deathbombSec = 0;
      this.invulnSec = Math.max(this.invulnSec, 2.2);
      this.warningLasers.length = 0;
      this.cancelBulletsToFaith(this.playerX, this.playerY, 1000, true);
      this.hackWaveActive = true;
      this.hackWaveX = this.playerX;
      this.hackWaveY = this.playerY;
      this.hackWaveElapsed = 0;
      this.hackWaveRadius = 22;
      this.shakeTimer = 0.24;
      this.spawnBurstSparks(this.playerX, this.playerY, 32, 'cyan');
      this.spawnBurstSparks(this.playerX, this.playerY, 18, 'green');
      danmakuAudio.playHackBypass?.();
      this.hackBypassSeq += 1;
      this.hackBypassToast = { seq: this.hackBypassSeq };
      this.hackBypassTimer = 2.6;
      this.emitHudNow();
      return;
    }

    if (this.bombs > 0) {
      // Authentic 8-frame (0.135s) Deathbomb rescue window!
      this.deathbombSec = DEATHBOMB_WINDOW_SEC;
      this.shakeTimer = 0.16;
      this.spawnBurstSparks(this.playerX, this.playerY, 10, 'red');
      this.emitHudNow();
    } else {
      this.executePlayerMiss();
    }
  }

  private executePlayerMiss(): void {
    danmakuAudio.playPlayerDie();
    this.shakeTimer = 0.28;
    this.spawnBurstSparks(this.playerX, this.playerY, 28, 'pink');

    if (this.boss && !this.boss.defeated) {
      this.boss.spellFailed = true;
    }

    // Clear bullets within safety radius so respawn is fair
    this.cancelBulletsToFaith(this.playerX, this.playerY, 260, false);

    // Strictly reset Power to 0.00 (Lv.1 base firepower) on Miss & scatter starter [P] pickups high outward!
    const prevPower = this.power;
    this.power = 0;
    const scatterCount = prevPower >= 100 ? 6 : prevPower > 0 ? 4 : 0;
    if (scatterCount > 0) {
      for (let i = 0; i < scatterCount; i++) {
        const ang = -Math.PI * 0.84 + (i / Math.max(1, scatterCount - 1)) * Math.PI * 0.68;
        const kind = prevPower >= 200 && i === Math.floor(scatterCount * 0.5)
          ? PickupKind.BigPower
          : PickupKind.Power;
        this.pickups.spawn(
          this.playerX + Math.cos(ang) * 28,
          this.playerY - 38,
          kind,
          Math.cos(ang) * 185,
          -240 + Math.sin(ang) * 90,
          false,
        );
      }
    }

    // Practice Mode: Infinite Lives! Never trigger gameover; refill bombs & respawn cleanly (Power still resets to 0.00!).
    if (this.mode === 'practice') {
      this.lives = 99;
      this.bombs = Math.max(3, this.bombs);
      this.invulnSec = 3.0;
      this.playerX = PLAYFIELD_WIDTH * 0.5;
      this.playerY = PLAYFIELD_HEIGHT - 96;
      this.emitHudNow();
      return;
    }

    this.lives -= 1;
    if (this.lives < 0) {
      this.lives = 0;
      this.playerAlive = false;
      this.status = 'gameover';
      this.reportRunEnd('gameover', false);
      this.emitHudNow();
      return;
    }

    // Respawn with refilled bombs & 3.0s invulnerability
    this.bombs = Math.max(3, this.bombs);
    this.invulnSec = 3.0;
    this.playerX = PLAYFIELD_WIDTH * 0.5;
    this.playerY = PLAYFIELD_HEIGHT - 96;
    this.emitHudNow();
  }

  private stepPickups(dt: number): void {
    const pk = this.pickups;
    const pocActive = this.playerAlive && this.playerY <= POC_LINE_Y;
    const magnetR = this.isFocused() ? 115 : 74;
    const magnetR2 = magnetR * magnetR;
    const diffMul = DIFFICULTIES[this.difficulty].scoreMul;

    let i = 0;
    while (i < pk.count) {
      pk.age[i] += dt;

      if (pocActive) {
        pk.magnetized[i] = 1;
      }

      const dx = this.playerX - pk.x[i];
      const dy = this.playerY - pk.y[i];
      const d2 = dx * dx + dy * dy;
      const canMagnetOrCollect = pk.magnetized[i] === 1 || pk.age[i] >= 0.35;

      if (this.playerAlive && canMagnetOrCollect && (pk.magnetized[i] === 1 || d2 <= magnetR2)) {
        pk.magnetized[i] = 1;
        const dist = Math.sqrt(d2) || 1;
        const pullSpeed = 480;
        pk.vx[i] = (dx / dist) * pullSpeed;
        pk.vy[i] = (dy / dist) * pullSpeed;
      } else {
        pk.vx[i] *= Math.max(0, 1 - dt * 2.2);
        pk.vy[i] = Math.min(180, pk.vy[i] + 290 * dt);
      }

      pk.x[i] += pk.vx[i] * dt;
      pk.y[i] += pk.vy[i] * dt;

      // Collect check
      if (this.playerAlive && canMagnetOrCollect && d2 <= 22 * 22) {
        const kind = pk.kind[i] as PickupKind;
        this.collectPickup(kind, diffMul);
        pk.removeAt(i);
        continue;
      }

      if (pk.y[i] > PLAYFIELD_HEIGHT + 36) {
        pk.removeAt(i);
        continue;
      }

      i += 1;
    }
  }

  private collectPickup(kind: PickupKind, diffMul: number): void {
    danmakuAudio.playPickup();
    switch (kind) {
      case PickupKind.Power:
      case PickupKind.BigPower: {
        const gain = kind === PickupKind.BigPower ? 50 : 10;
        if (this.power < 400) {
          const prevTier = Math.floor(this.power / 100);
          this.power = Math.min(400, this.power + gain);
          const nextTier = Math.floor(this.power / 100);
          this.addScore(Math.round((kind === PickupKind.BigPower ? 4000 : 1000) * diffMul));
          if (nextTier > prevTier) {
            const isMax = this.power >= 400;
            danmakuAudio.playPowerUp(isMax);
            this.powerToastSeq += 1;
            this.powerUpToast = {
              seq: this.powerToastSeq,
              level: nextTier + 1,
              isMax,
            };
            this.powerToastTimer = 1.9;
            this.spawnBurstSparks(this.playerX, this.playerY, isMax ? 24 : 14, isMax ? 'gold' : 'red');
            this.emitHudNow();
          }
        } else {
          // Full power converts to bonus score!
          this.addScore(Math.round(this.pointValue * (kind === PickupKind.BigPower ? 1.2 : 0.5) * diffMul));
        }
        break;
      }
      case PickupKind.Point: {
        const heightBonus = this.playerY <= POC_LINE_Y ? 1.0 : 0.65;
        this.addScore(Math.round(this.pointValue * heightBonus * diffMul));
        break;
      }
      case PickupKind.Faith: {
        this.pointValue += 120;
        this.addScore(Math.round(2500 * diffMul));
        break;
      }
      case PickupKind.LifeFrag: {
        this.lifeFrags += 1;
        this.addScore(Math.round(20_000 * diffMul));
        if (this.lifeFrags >= 5) {
          this.lifeFrags -= 5;
          if (this.mode !== 'practice') {
            this.lives = Math.min(8, this.lives + 1);
          }
          danmakuAudio.playExtend();
        }
        break;
      }
      case PickupKind.BombFrag: {
        this.bombFrags += 1;
        this.addScore(Math.round(15_000 * diffMul));
        if (this.bombFrags >= 5) {
          this.bombFrags -= 5;
          this.bombs = Math.min(8, this.bombs + 1);
          danmakuAudio.playExtend();
        }
        break;
      }
      case PickupKind.HackShard: {
        danmakuAudio.playHackShard?.();
        if (!this.hackBarrierActive) {
          this.addHackCharge(12);
          this.addScore(Math.round(4_000 * diffMul));
        } else {
          // Barrier already armed -> bonus cyber exploit score!
          this.addScore(Math.round(12_000 * diffMul));
        }
        break;
      }
    }
  }

  private stepSparks(dt: number): void {
    const sp = this.sparks;
    let i = 0;
    while (i < sp.count) {
      sp.age[i] += dt;
      if (sp.age[i] >= sp.life[i]) {
        sp.removeAt(i);
        continue;
      }
      sp.x[i] += sp.vx[i] * dt;
      sp.y[i] += sp.vy[i] * dt;
      sp.vx[i] *= Math.max(0, 1 - dt * 4.5);
      sp.vy[i] *= Math.max(0, 1 - dt * 4.5);
      i += 1;
    }
  }

  private cancelBulletsToFaith(
    cx: number,
    cy: number,
    radius: number,
    spawnFaith: boolean,
  ): void {
    const eb = this.enemyBullets;
    const r2 = radius * radius;
    let i = 0;
    let faithSpawned = 0;
    while (i < eb.count) {
      const dx = eb.x[i] - cx;
      const dy = eb.y[i] - cy;
      if (dx * dx + dy * dy <= r2) {
        const bx = eb.x[i];
        const by = eb.y[i];
        const col = eb.color[i];
        eb.removeAt(i);
        if (spawnFaith && faithSpawned < 180) {
          this.pickups.spawn(bx, by, PickupKind.Faith, 0, -40, true);
          faithSpawned += 1;
        }
        if (this.sparks.count < this.sparks.capacity - 8) {
          this.sparks.spawn(bx, by, 0, -25, 11, 0.25, col, SparkKind.Cancel);
        }
      } else {
        i += 1;
      }
    }
  }

  private spawnBurstSparks(
    x: number,
    y: number,
    count: number,
    color: keyof typeof COLOR_TO_INDEX,
  ): void {
    const cIdx = COLOR_TO_INDEX[color];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.rng() * 0.3;
      const spd = 65 + this.rng() * 190;
      this.sparks.spawn(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        12,
        0.35 + this.rng() * 0.25,
        cIdx,
        SparkKind.Burst,
      );
    }
  }

  private addScore(points: number): void {
    if (points <= 0) return;
    this.score += points;
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
    }
    while (
      this.nextExtendIdx < EXTEND_SCORE_THRESHOLDS.length &&
      this.score >= EXTEND_SCORE_THRESHOLDS[this.nextExtendIdx]
    ) {
      this.nextExtendIdx += 1;
      if (this.mode !== 'practice') {
        this.lives = Math.min(8, this.lives + 1);
      }
      danmakuAudio.playExtend();
    }
  }

  private emitCutIn(data: Omit<CutInEvent, 'seq'>): void {
    this.cutInSeq += 1;
    this.cutIn = {
      seq: this.cutInSeq,
      ...data,
    };
    this.cutInTimer = 1.45;
  }

  // ---------------------------------------------------------------------------
  // Rendering & HUD Snapshots
  // ---------------------------------------------------------------------------

  private renderFrame(): void {
    const shotProfile = this.character.shots[this.shotType];
    let renderBoss: RenderBossState | null = null;
    if (this.boss) {
      const b = this.boss;
      const phase = this.stage.phases[b.phaseIndex];
      const rb = this.renderBossScratch;
      rb.id = this.stage.bossId;
      rb.spriteKey = this.stage.bossSpriteKey;
      rb.x = b.x;
      rb.y = b.y;
      rb.hp = b.hp;
      rb.maxHp = b.maxHp;
      rb.isSpell = phase?.isSpell ?? false;
      rb.accentColor = phase?.accentColor ?? this.stage.bossAccent;
      rb.bossColor = this.stage.bossColor;
      rb.phaseIndex = b.phaseIndex;
      rb.phaseTotal = this.stage.phases.length;
      rb.hitFlash = b.hitFlash;
      rb.age = b.age;
      rb.defeated = b.defeated;
      renderBoss = rb;
    }

    // Reuse renderWarningLasers slots in-place to avoid per-frame GC churn
    const laserCount = this.warningLasers.length;
    this.renderWarningLasers.length = laserCount;
    for (let i = 0; i < laserCount; i++) {
      const src = this.warningLasers[i];
      const progress = Math.min(1, src.elapsed / Math.max(0.01, src.duration));
      let dst = this.renderWarningLasers[i];
      if (!dst) {
        dst = {
          x1: src.x1,
          y1: src.y1,
          x2: src.x2,
          y2: src.y2,
          colorHex: src.colorHex,
          progress,
          width: src.width,
        };
        this.renderWarningLasers[i] = dst;
      } else {
        dst.x1 = src.x1;
        dst.y1 = src.y1;
        dst.x2 = src.x2;
        dst.y2 = src.y2;
        dst.colorHex = src.colorHex;
        dst.progress = progress;
        dst.width = src.width;
      }
    }

    const rp = this.renderPlayerScratch;
    rp.charId = this.character.id;
    rp.x = this.playerX;
    rp.y = this.playerY;
    rp.vx = this.playerVx;
    rp.focused = this.isFocused();
    rp.power = this.power;
    rp.invulnSec = this.invulnSec;
    rp.deathbombSec = this.deathbombSec;
    rp.hackBarrierActive = this.hackBarrierActive;
    rp.alive = this.playerAlive;
    rp.accentColor = shotProfile.accentColor;
    rp.optionPositions = this.getOptionPositions();

    const rbomb = this.renderBombScratch;
    rbomb.active = this.bombActive;
    rbomb.x = this.bombX;
    rbomb.y = this.bombY;
    rbomb.radius = this.bombRadius;
    rbomb.alpha = Math.max(0, 1 - this.bombElapsed / Math.max(0.01, this.bombDuration));
    rbomb.colorHex = this.bombColorHex;

    const rhw = this.renderHackWaveScratch;
    rhw.active = this.hackWaveActive;
    rhw.x = this.hackWaveX;
    rhw.y = this.hackWaveY;
    rhw.radius = this.hackWaveRadius;
    rhw.alpha = Math.max(0, 1 - this.hackWaveElapsed / Math.max(0.01, this.hackWaveDuration));

    this.renderer.render({
      stage: this.stage,
      elapsed: this.elapsed,
      scrollY: this.scrollY,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      playerBulletAlpha: this.playerBulletAlpha,
      player: rp,
      boss: renderBoss,
      minions: this.minions,
      enemyBullets: this.enemyBullets,
      playerBullets: this.playerBullets,
      pickups: this.pickups,
      sparks: this.sparks,
      bomb: rbomb,
      hackBypassWave: rhw,
      warningLasers: this.renderWarningLasers,
      princessCageBroken: this.princessCageBroken,
    });
  }

  public getHudSnapshot(): DanmakuHudSnapshot {
    let bossHud: BossHudSnapshot | null = null;
    if (this.boss && !this.boss.defeated) {
      const phase = this.stage.phases[this.boss.phaseIndex];
      bossHud = {
        id: this.stage.bossId,
        name: this.stage.bossName,
        title: this.stage.bossTitle,
        hp: Math.max(0, Math.ceil(this.boss.hp)),
        maxHp: Math.max(1, Math.ceil(this.boss.maxHp)),
        phaseIndex: this.boss.phaseIndex,
        phaseTotal: this.stage.phases.length,
        remainingPhases: Math.max(
          0,
          this.stage.phases.length - this.boss.phaseIndex - 1,
        ),
        isSpell: phase?.isSpell ?? false,
        spellName: phase?.isSpell ? phase.name : null,
        spellBonus: this.boss.spellBonusCurrent,
        spellFailed: this.boss.spellFailed,
        timerSec: Math.max(0, Math.ceil(this.boss.timerSec)),
        xNorm: Math.max(0, Math.min(1, this.boss.x / PLAYFIELD_WIDTH)),
      };
    }

    const activeDialogue =
      this.dialogueMode !== 'none'
        ? (this.dialogueQueue[this.dialogueIdx] ?? null)
        : null;

    const bgmId = danmakuAudio.getCurrentBgmId();
    return {
      stageIndex: this.stage.index,
      stageTitle: this.stage.title,
      difficulty: this.difficulty,
      score: this.score,
      hiScore: Math.max(this.hiScore, this.score),
      lives: this.mode === 'practice' ? 99 : this.lives,
      bombs: this.bombs,
      power: this.power,
      graze: this.graze,
      pointValue: this.pointValue,
      hackCharge: Math.round(this.hackCharge),
      hackBarrierActive: this.hackBarrierActive,
      fps: this.fps,
      bulletCount: this.enemyBullets.count,
      backend: this.renderer.backend,
      focused: this.isFocused(),
      boss: bossHud,
      dialogue: activeDialogue,
      cutIn: this.cutIn,
      stageBanner:
        this.stageBannerTimer > 0
          ? { title: this.stage.title, subtitle: this.stage.subtitle }
          : null,
      spellResultToast: this.spellResultToast,
      powerUpToast: this.powerUpToast,
      bombRewardToast: this.bombRewardToast,
      hackBypassToast: this.hackBypassToast,
      bgmTitle: bgmId ? getBgmTrackTitle(bgmId) : null,
      paused: this.paused,
      status: this.status,
    };
  }

  private emitHudNow(): void {
    this.options.onHudUpdate?.(this.getHudSnapshot());
  }

  // ---------------------------------------------------------------------------
  // Keyboard & Pointer Input
  // ---------------------------------------------------------------------------

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    danmakuAudio.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat && this.status === 'playing') {
        this.togglePause();
      }
      return;
    }

    if (this.paused) return;
    if (this.mode === 'replay') return;

    if (this.dialogueMode !== 'none') {
      if (!e.repeat && (code === 'KeyZ' || code === 'Enter' || code === 'Space')) {
        this.pendingAdvancePulse = true;
      }
      return;
    }

    if (!e.repeat && (code === 'KeyX' || code === 'KeyK' || code === 'Space')) {
      this.pendingBombPulse = true;
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.pointerActive = false;
    this.pointerId = null;
  };

  private getPointerTargetEl(): HTMLElement {
    return this.options.touchSurface ?? this.options.container;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, .dk-dialogue-layer')) return;

    danmakuAudio.unlock();
    if (this.mode === 'replay') return;
    if (this.paused || this.status !== 'playing') return;
    // Ignore secondary fingers on playfield so primary movement thumb never jumps
    if (this.pointerActive && this.pointerId !== null) return;

    this.pointerActive = true;
    this.pointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist = 0;
    try {
      this.getPointerTargetEl().setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.mode === 'replay') return;
    if (!this.pointerActive || this.pointerId !== e.pointerId) return;
    if (this.paused || this.status !== 'playing' || !this.playerAlive) return;

    const rect = this.options.container.getBoundingClientRect();
    const scaleX = rect.width > 0 ? PLAYFIELD_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? PLAYFIELD_HEIGHT / rect.height : 1;

    // Silky relative drag: damped precision when Focus slow-mode is active,
    // nimble 1.08x feel for touch so thumbs never cramp or cover the ship hitbox.
    const gain = this.isFocused()
      ? 0.55
      : e.pointerType === 'touch'
        ? 1.08
        : 1.0;

    const dx = (e.clientX - this.lastPointerX) * scaleX * gain;
    const dy = (e.clientY - this.lastPointerY) * scaleY * gain;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist += Math.hypot(dx, dy);

    this.playerX = Math.max(16, Math.min(PLAYFIELD_WIDTH - 16, this.playerX + dx));
    this.playerY = Math.max(24, Math.min(PLAYFIELD_HEIGHT - 24, this.playerY + dy));
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.mode === 'replay') return;
    if (this.pointerId !== e.pointerId) return;
    const wasTap = this.pointerMovedDist < 12;
    this.pointerActive = false;
    this.pointerId = null;
    try {
      this.getPointerTargetEl().releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (wasTap && this.dialogueMode !== 'none') {
      this.advanceDialogue();
    }
  };

  private attachInputListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const el = this.getPointerTargetEl();
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerUp);
  }

  private detachInputListeners(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const el = this.getPointerTargetEl();
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointercancel', this.handlePointerUp);
  }

  // ---------------------------------------------------------------------------
  // ?perf=1 Debug & Stress Test Harness
  // ---------------------------------------------------------------------------

  private attachDebugHandle(): void {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('perf') !== '1') return;

    window.__DANMAKU_DEBUG__ = {
      getState: () => ({
        ...this.getHudSnapshot(),
        stageSec: this.stageSec,
        playerX: this.playerX,
        playerY: this.playerY,
        minionCount: this.minions.length,
        playerBulletCount: this.playerBullets.count,
        pickupCount: this.pickups.count,
      }),
      stressBullets: (count: number) => {
        const target = Math.max(0, Math.min(this.enemyBullets.capacity, Math.floor(count)));
        this.enemyBullets.clear();
        const cx = PLAYFIELD_WIDTH * 0.5;
        const cy = 200;
        for (let i = 0; i < target; i++) {
          const ang = (i * 2.3999632) % (Math.PI * 2);
          const r = 18 + (i / Math.max(1, target)) * 270;
          const bx = Math.max(14, Math.min(PLAYFIELD_WIDTH - 14, cx + Math.cos(ang) * r));
          const by = Math.max(14, Math.min(PLAYFIELD_HEIGHT - 14, cy + Math.sin(ang) * r));
          const spd = 22 + (i % 5) * 10;
          this.enemyBullets.spawnPolar(
            bx,
            by,
            spd,
            ang + Math.PI * 0.5,
            5.5,
            i % 8,
            i % 9,
            {
              turnRate: 0.35,
              flags: BULLET_FLAG_ALIGN_VEL | BULLET_FLAG_BOUNCE_SIDE | BULLET_FLAG_BOUNCE_TOP,
            },
          );
        }
        this.emitHudNow();
        return this.enemyBullets.count;
      },
      skipToBoss: () => {
        if (!this.boss) {
          this.stageSec = this.stage.bossStartSec;
          this.startBossEncounter();
        }
      },
      advanceDialogue: () => {
        this.advanceDialogue();
      },
      getCurrentDialogue: () => ({
        mode: this.dialogueMode,
        characterId: this.character.id,
        bossId: this.stage.bossId,
        index: this.dialogueIdx,
        total: this.dialogueQueue.length,
        line:
          this.dialogueMode !== 'none'
            ? (this.dialogueQueue[this.dialogueIdx] ?? null)
            : null,
        queue: [...this.dialogueQueue],
      }),
      triggerBomb: () => this.triggerBomb(),
      defeatCurrentPhase: () => {
        if (this.dialogueMode !== 'none') {
          this.skipDialogue();
          return;
        }
        if (this.boss && !this.boss.defeated) {
          this.boss.hp = 0;
          this.completeCurrentBossPhase(true);
        }
      },
      jumpStage: (idx: StageNumber) => {
        this.beginStage(idx);
      },
      jumpToPhase: (phaseIdx: number) => {
        if (!this.boss) {
          this.stageSec = this.stage.bossStartSec;
          this.startBossEncounter();
        }
        if (this.dialogueMode !== 'none') {
          this.skipDialogue();
        }
        if (this.boss) {
          const clamped = Math.max(0, Math.min(this.stage.phases.length - 1, Math.floor(phaseIdx)));
          this.enemyBullets.clear();
          this.warningLasers.length = 0;
          this.beginBossPhase(clamped);
        }
      },
      setInvincible: (enabled: boolean) => {
        this.debugInvincible = Boolean(enabled);
      },
      getPhaseCount: () => this.stage.phases.length,
      getBossShowcaseStats: () => this.getBossShowcaseStats(),
      setPower: (val: number) => {
        const prevTier = Math.floor(this.power / 100);
        this.power = Math.max(0, Math.min(400, Math.floor(val)));
        const nextTier = Math.floor(this.power / 100);
        if (nextTier > prevTier) {
          const isMax = this.power >= 400;
          danmakuAudio.playPowerUp(isMax);
          this.powerToastSeq += 1;
          this.powerUpToast = { seq: this.powerToastSeq, level: nextTier + 1, isMax };
          this.powerToastTimer = 1.9;
        }
        this.emitHudNow();
        return this.power;
      },
      spawnPowerPickup: (big = false) => {
        this.pickups.spawn(
          this.playerX,
          this.playerY - 12,
          big ? PickupKind.BigPower : PickupKind.Power,
          0,
          0,
          true,
        );
      },
      setHackCharge: (val: number) => {
        const clamped = Math.max(0, Math.min(100, Number(val) || 0));
        this.hackCharge = clamped;
        this.hackBarrierActive = clamped >= 100;
        this.emitHudNow();
        return {
          hackCharge: Math.round(this.hackCharge),
          hackBarrierActive: this.hackBarrierActive,
        };
      },
      spawnHackShard: () => {
        this.pickups.spawn(
          this.playerX,
          this.playerY - 16,
          PickupKind.HackShard,
          0,
          0,
          true,
        );
      },
      triggerHitForTest: () => {
        this.invulnSec = 0;
        this.deathbombSec = 0;
        this.onPlayerHit();
      },
      triggerMissForTest: () => {
        this.invulnSec = 0;
        this.deathbombSec = 0;
        this.executePlayerMiss();
      },
    };
  }
}
