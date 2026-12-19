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
  DanmakuStageDef,
  DialogueLine,
  DifficultyId,
  PlayableCharacterDef,
  PlayableGirlId,
  RenderWarningLaser,
  ShotTypeId,
  StageWaveDef,
} from '../types/danmaku';
import {
  BULLET_COLOR_HEX,
  BULLET_FLAG_ALIGN_VEL,
  BULLET_FLAG_BOUNCE_SIDE,
  BULLET_FLAG_BOUNCE_TOP,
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
}

export interface DanmakuEngineOptions {
  container: HTMLElement;
  characterId: PlayableGirlId;
  shotType: ShotTypeId;
  difficulty: DifficultyId;
  hiScore?: number;
  autoFire?: boolean;
  playerBulletAlpha?: number;
  onHudUpdate?: (snapshot: DanmakuHudSnapshot) => void;
  onRunEnd?: (result: DanmakuRunEndResult) => void;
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
  jumpStage: (idx: 1 | 2 | 3 | 4 | 5) => void;
  setInvincible: (enabled: boolean) => void;
  getPhaseCount: () => number;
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
  private readonly renderer: PixiDanmakuRenderer;

  // SoA Pools
  private readonly enemyBullets = new EnemyBulletPool();
  private readonly playerBullets = new PlayerBulletPool();
  private readonly pickups = new PickupPool();
  private readonly sparks = new SparkPool();

  // PRNG
  private rng = mulberry32(0x50a1_7e01);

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

  // Player state
  private playerX = PLAYFIELD_WIDTH * 0.5;
  private playerY = PLAYFIELD_HEIGHT - 110;
  private playerAlive = true;
  private lives = 3;
  private bombs = 3;
  private lifeFrags = 0;
  private bombFrags = 0;
  private power = 150; // 1.50 start for punchy arcade feel (100..400)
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

  // Subtle comfort micro-shake (<= 2px, zero rotation!)
  private shakeTimer = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Settings
  private autoFire = true;
  private playerBulletAlpha = 0.42;

  // Input state
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMovedDist = 0;

  constructor(options: DanmakuEngineOptions) {
    this.options = options;
    this.character = CHARACTER_MAP[options.characterId] ?? CHARACTER_MAP.gemini;
    this.shotType = options.shotType;
    this.difficulty = options.difficulty;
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
    this.beginStage(1);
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

  public getCapturedSpells(): string[] {
    return Array.from(this.capturedSpells);
  }

  public continueRun(): void {
    if (this.status !== 'gameover') return;
    this.status = 'playing';
    this.runEndReported = false;
    this.lives = 3;
    this.bombs = 3;
    this.power = Math.max(200, this.power);
    this.score = 0;
    this.playerAlive = true;
    this.playerX = PLAYFIELD_WIDTH * 0.5;
    this.playerY = PLAYFIELD_HEIGHT - 110;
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
    if (this.dialogueMode === 'none') return;
    danmakuAudio.playUiClick();
    this.finishDialogue();
  }

  public triggerBomb(): boolean {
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

  private beginStage(stageIndex: 1 | 2 | 3 | 4 | 5): void {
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
    this.rng = mulberry32(0x1337_0000 + stageIndex * 7919);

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
      if (this.stage.index < 5) {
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

    if (phase.isSpell) {
      danmakuAudio.playSpellDeclare();
      this.emitCutIn({
        side: 'boss',
        name: phase.name,
        title: this.stage.bossName,
        color: this.stage.bossColor,
        accent: phase.accentColor,
        portraitUrl: `./sprites/bosses/${this.stage.bossSpriteKey}_portrait.webp`,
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

    // Celebratory shower of auto-collecting Power / Point / Faith pickups on phase break
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const ringR = 24 + (i % 2) * 16;
      const kind =
        i % 4 === 0
          ? PickupKind.Power
          : i % 4 === 3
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

    // Drop celebratory Life & Bomb fragments on Boss defeat
    this.pickups.spawn(bx - 24, by, PickupKind.LifeFrag, -45, -135, true);
    this.pickups.spawn(bx + 24, by, PickupKind.BombFrag, 45, -135, true);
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

    const outroLines = getMatchupOutro(this.character.id, this.stage.bossId);
    if (outroLines.length > 0) {
      this.startDialogue('outro', outroLines);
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
    this.addScore(
      Math.round(
        (this.lives * 500_000 + this.bombs * 200_000 + 1_000_000) *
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

    if (this.status !== 'playing') {
      this.stepSparks(dt);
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
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  private stepPlayerMovement(dt: number): void {
    if (!this.playerAlive) return;

    let dx = 0;
    let dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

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
  }

  private getOptionPositions(): Array<{ x: number; y: number }> {
    const count = Math.max(1, Math.min(4, Math.floor(this.power / 100)));
    const focused = this.isFocused();
    const out: Array<{ x: number; y: number }> = [];
    const spreadX = focused ? 18 : 38;
    const baseY = focused ? -24 : 8;

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const ox = this.playerX + t * spreadX * (count >= 3 ? 1.15 : 0.85);
      const oy =
        this.playerY +
        baseY +
        Math.abs(t) * (focused ? 6 : 12) +
        Math.sin(this.elapsed * 5 + i * 1.4) * 2.5;
      out.push({ x: ox, y: oy });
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
    const shooting =
      this.autoFire ||
      this.keys.has('KeyZ') ||
      this.keys.has('KeyJ') ||
      this.pointerActive;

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
    const powerTier = Math.max(1, Math.min(4, Math.floor(this.power / 100)));
    const options = this.getOptionPositions();
    const charId = this.character.id;

    // Main central paired shots (all girls)
    const mainColor =
      charId === 'gemini' ? 'purple' : charId === 'chatgpt' ? 'cyan' : 'gold';
    this.playerBullets.spawn(px - 8, py - 14, 0, -860, 7, 14, PlayerBulletKind.Normal, mainColor, 1);
    this.playerBullets.spawn(px + 8, py - 14, 0, -860, 7, 14, PlayerBulletKind.Normal, mainColor, 1);

    if (powerTier >= 3) {
      const sideVx = focused ? 38 : 115;
      this.playerBullets.spawn(px - 14, py - 10, -sideVx, -840, 6.5, 11, PlayerBulletKind.Normal, mainColor, 1);
      this.playerBullets.spawn(px + 14, py - 10, sideVx, -840, 6.5, 11, PlayerBulletKind.Normal, mainColor, 1);
    }

    // Character × ShotType Option Fire
    if (charId === 'gemini' && this.shotType === 'A') {
      // Homing Twin-Star
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const fanVx = focused ? (i - (options.length - 1) * 0.5) * 45 : (i - (options.length - 1) * 0.5) * 140;
        this.playerBullets.spawn(
          opt.x,
          opt.y - 6,
          fanVx,
          -620,
          8,
          13,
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
          17,
          PlayerBulletKind.LaserNeedle,
          focused ? 'gold' : 'cyan',
          2,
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
          14.5,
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
          19,
          PlayerBulletKind.LaserNeedle,
          'white',
          2,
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
          15.5,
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
          18.5,
          PlayerBulletKind.CrescentLance,
          'gold',
          2,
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
        this.boss.hp -= dmgThisTick;
        this.boss.hitFlash = 0.08;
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
    const diff = DIFFICULTIES[this.difficulty];
    const scaledHp = Math.round(wave.hp * (0.85 + diff.bossHpMul * 0.25));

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
          : wave.enemyKind === 'turret' || wave.enemyKind === 'firewall'
            ? 18
            : 14;
      const fireInterval =
        wave.enemyKind === 'midboss'
          ? 0.95
          : wave.enemyKind === 'turret'
            ? 1.25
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
        fireCooldown: 0.55 + i * 0.14,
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

      if (m.kind === 'midboss' || m.kind === 'turret' || m.kind === 'firewall') {
        if (m.y < m.targetY) {
          m.y += m.vy * dt;
        } else {
          m.x += Math.sin(m.age * 1.35 * m.driftSign) * (m.kind === 'midboss' ? 85 : 34) * dt;
          if (m.age > (m.kind === 'midboss' ? 9.5 : 7.5)) {
            m.y -= 130 * dt;
          }
        }
      } else {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.formation === 'v_formation' || m.formation === 'ring_drop') {
          m.x += Math.sin(m.age * 2.2) * 32 * dt;
        }
      }

      // Emit minion pattern while inside playfield
      if (m.y > 24 && m.y < PLAYFIELD_HEIGHT - 160 && m.x > 16 && m.x < PLAYFIELD_WIDTH - 16) {
        m.fireCooldown -= dt;
        if (m.fireCooldown <= 0) {
          m.fireCooldown = m.fireInterval;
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

      if (
        m.y > PLAYFIELD_HEIGHT + 60 ||
        m.y < -120 ||
        m.x < -90 ||
        m.x > PLAYFIELD_WIDTH + 90
      ) {
        this.minions.splice(i, 1);
      }
    }
  }

  private killMinionAt(idx: number): void {
    const m = this.minions[idx];
    this.minions.splice(idx, 1);

    danmakuAudio.playEnemyDie();
    this.spawnBurstSparks(m.x, m.y, m.kind === 'midboss' ? 20 : 9, m.bulletColor);
    const diff = DIFFICULTIES[this.difficulty];
    this.addScore(Math.round((m.kind === 'midboss' ? 65_000 : 8_000) * diff.scoreMul));

    // Drop Power / Point pickups
    const dropCount = m.kind === 'midboss' ? 8 : m.kind === 'turret' ? 3 : 2;
    for (let i = 0; i < dropCount; i++) {
      const kind =
        this.power < 400 && i % 2 === 0 ? PickupKind.Power : PickupKind.Point;
      this.pickups.spawn(
        m.x + (this.rng() - 0.5) * 26,
        m.y + (this.rng() - 0.5) * 18,
        kind,
        (this.rng() - 0.5) * 70,
        -115 - this.rng() * 45,
        false,
      );
    }
    if (m.kind === 'midboss') {
      this.pickups.spawn(m.x, m.y - 10, PickupKind.BombFrag, 0, -140, false);
    }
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
          // Slight opening damage reduction during first 0.5s of phase
          const dmgMul = b.phaseElapsed < 0.5 ? 0.25 : 1.0;
          b.hp -= pb.damage[i] * dmgMul;
          b.hitFlash = 0.05;
          this.addScore(180);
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

      // At 0.72 progress, discharge a crisp high-speed needle volley along the laser vector
      if (!laser.fired && progress >= 0.72) {
        laser.fired = true;
        const ang = Math.atan2(laser.y2 - laser.y1, laser.x2 - laser.x1);
        const col = mapHexToBulletColor(laser.colorHex);
        const muzzleX = Math.max(4, Math.min(PLAYFIELD_WIDTH - 4, laser.x1));
        const muzzleY = Math.max(4, Math.min(PLAYFIELD_HEIGHT - 4, laser.y1));
        for (let k = 0; k < 4; k++) {
          this.enemyBullets.spawnPolar(
            muzzleX + Math.cos(ang) * (k * 14),
            muzzleY + Math.sin(ang) * (k * 14),
            440 + k * 55,
            ang,
            4.6,
            'needle',
            col,
          );
        }
        this.spawnBurstSparks(muzzleX, muzzleY, 5, col);
      }

      // Active lethal beam flash check during 0.72..0.95 progress
      if (progress >= 0.72 && progress <= 0.95) {
        const distSq = pointToSegmentDistSq(
          px,
          py,
          laser.x1,
          laser.y1,
          laser.x2,
          laser.y2,
        );
        if (canHitPlayer) {
          const hitR = PLAYER_HITBOX_R + Math.max(3, laser.width * 0.34);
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
      const flags = eb.flags[i];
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

  private onPlayerHit(): void {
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
    const droppedPower = Math.min(50, Math.max(0, this.power - 100));
    this.power = Math.max(100, this.power - droppedPower);
    if (droppedPower >= 15) {
      for (let i = 0; i < 4; i++) {
        const ang = -Math.PI * 0.8 + (i / 3) * Math.PI * 0.6;
        this.pickups.spawn(
          this.playerX,
          this.playerY - 12,
          PickupKind.Power,
          Math.cos(ang) * 90,
          Math.sin(ang) * 140,
          false,
        );
      }
    }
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

      if (this.playerAlive && (pk.magnetized[i] === 1 || d2 <= magnetR2)) {
        pk.magnetized[i] = 1;
        const dist = Math.sqrt(d2) || 1;
        const pullSpeed = 480;
        pk.vx[i] = (dx / dist) * pullSpeed;
        pk.vy[i] = (dy / dist) * pullSpeed;
      } else {
        pk.vx[i] *= Math.max(0, 1 - dt * 3.5);
        pk.vy[i] = Math.min(180, pk.vy[i] + 290 * dt);
      }

      pk.x[i] += pk.vx[i] * dt;
      pk.y[i] += pk.vy[i] * dt;

      // Collect check
      if (this.playerAlive && d2 <= 22 * 22) {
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
      case PickupKind.Power: {
        if (this.power < 400) {
          this.power = Math.min(400, this.power + 10);
          this.addScore(Math.round(1000 * diffMul));
        } else {
          // Full power converts to bonus score!
          this.addScore(Math.round(this.pointValue * 0.5 * diffMul));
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
          this.lives = Math.min(8, this.lives + 1);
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
      this.lives = Math.min(8, this.lives + 1);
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
    const renderBoss: RenderBossState | null = this.boss
      ? {
          id: this.stage.bossId,
          spriteKey: this.stage.bossSpriteKey,
          x: this.boss.x,
          y: this.boss.y,
          hp: this.boss.hp,
          maxHp: this.boss.maxHp,
          isSpell: this.stage.phases[this.boss.phaseIndex]?.isSpell ?? false,
          accentColor:
            this.stage.phases[this.boss.phaseIndex]?.accentColor ??
            this.stage.bossAccent,
          bossColor: this.stage.bossColor,
          phaseIndex: this.boss.phaseIndex,
          phaseTotal: this.stage.phases.length,
          hitFlash: this.boss.hitFlash,
          age: this.boss.age,
          defeated: this.boss.defeated,
        }
      : null;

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

    this.renderer.render({
      stage: this.stage,
      elapsed: this.elapsed,
      scrollY: this.scrollY,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      playerBulletAlpha: this.playerBulletAlpha,
      player: {
        charId: this.character.id,
        x: this.playerX,
        y: this.playerY,
        focused: this.isFocused(),
        power: this.power,
        invulnSec: this.invulnSec,
        deathbombSec: this.deathbombSec,
        alive: this.playerAlive,
        accentColor: shotProfile.accentColor,
        optionPositions: this.getOptionPositions(),
      },
      boss: renderBoss,
      minions: this.minions,
      enemyBullets: this.enemyBullets,
      playerBullets: this.playerBullets,
      pickups: this.pickups,
      sparks: this.sparks,
      bomb: {
        active: this.bombActive,
        x: this.bombX,
        y: this.bombY,
        radius: this.bombRadius,
        alpha: Math.max(0, 1 - this.bombElapsed / Math.max(0.01, this.bombDuration)),
        colorHex: this.bombColorHex,
      },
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
      lives: this.lives,
      bombs: this.bombs,
      power: this.power,
      graze: this.graze,
      pointValue: this.pointValue,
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

    if (this.dialogueMode !== 'none') {
      if (!e.repeat && (code === 'KeyZ' || code === 'Enter' || code === 'Space')) {
        this.advanceDialogue();
      }
      return;
    }

    if (!e.repeat && (code === 'KeyX' || code === 'KeyK' || code === 'Space')) {
      this.triggerBomb();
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

  private handlePointerDown = (e: PointerEvent): void => {
    danmakuAudio.unlock();
    if (this.paused || this.status !== 'playing') return;
    this.pointerActive = true;
    this.pointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist = 0;
    try {
      this.options.container.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.pointerActive || this.pointerId !== e.pointerId) return;
    if (this.paused || this.status !== 'playing' || !this.playerAlive) return;

    const rect = this.options.container.getBoundingClientRect();
    const scaleX = rect.width > 0 ? PLAYFIELD_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? PLAYFIELD_HEIGHT / rect.height : 1;

    const dx = (e.clientX - this.lastPointerX) * scaleX;
    const dy = (e.clientY - this.lastPointerY) * scaleY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist += Math.hypot(dx, dy);

    this.playerX = Math.max(16, Math.min(PLAYFIELD_WIDTH - 16, this.playerX + dx));
    this.playerY = Math.max(24, Math.min(PLAYFIELD_HEIGHT - 24, this.playerY + dy));
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const wasTap = this.pointerMovedDist < 10;
    this.pointerActive = false;
    this.pointerId = null;
    if (wasTap && this.dialogueMode !== 'none') {
      this.advanceDialogue();
    }
  };

  private attachInputListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const el = this.options.container;
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerUp);
  }

  private detachInputListeners(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const el = this.options.container;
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
      jumpStage: (idx: 1 | 2 | 3 | 4 | 5) => {
        this.beginStage(idx);
      },
      setInvincible: (enabled: boolean) => {
        this.debugInvincible = Boolean(enabled);
      },
      getPhaseCount: () => this.stage.phases.length,
    };
  }
}
