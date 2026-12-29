export type Locale = 'zh-TW' | 'en' | 'ja';

export interface LocalizedText {
  'zh-TW': string;
  en: string;
  ja: string;
}

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'lunatic';
export type DanmakuRunMode = 'arcade' | 'practice' | 'replay' | 'extra';
export type PlayableGirlId = 'gemini' | 'chatgpt' | 'claude';
export type ShotTypeId = 'A' | 'B';
export type StageNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type BossCeoId =
  | 'jensen_huang'
  | 'mark_zuckerberg'
  | 'elon_musk'
  | 'sam_altman'
  | 'dario_amodei'
  | 'dark_deepseek';

export type BulletShapeId =
  | 'orb'
  | 'rice'
  | 'kunai'
  | 'star'
  | 'butterfly'
  | 'scale'
  | 'ring'
  | 'needle';

export type BulletColorId =
  | 'red'
  | 'orange'
  | 'gold'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'white';

export interface CharacterShotProfile {
  type: ShotTypeId;
  name: LocalizedText;
  summary: LocalizedText;
  unfocusedDesc: LocalizedText;
  focusedDesc: LocalizedText;
  bombName: LocalizedText;
  bombSub: LocalizedText;
  unfocusedSpeed: number;
  focusedSpeed: number;
  bombDurationSec: number;
  accentColor: string;
}

export interface PlayableCharacterDef {
  id: PlayableGirlId;
  name: LocalizedText;
  epithet: LocalizedText;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  portraitUrl: string;
  chibiUrl: string;
  shots: Record<ShotTypeId, CharacterShotProfile>;
}

export interface DialogueLine {
  speaker: 'player' | 'boss' | 'princess';
  name: LocalizedText;
  portraitSide: 'left' | 'right';
  text: LocalizedText;
}

export interface SpellCardDef {
  id: string;
  name: LocalizedText;
  isSpell: boolean;
  patternId: string;
  hp: number;
  timeLimitSec: number;
  bonusScore: number;
  accentColor: string;
  bgTint: string;
}

export interface StageWaveDef {
  atSec: number;
  formation:
    | 'line_left'
    | 'line_right'
    | 'v_formation'
    | 'ring_drop'
    | 'turret_pair'
    | 'cross_strafe'
    | 'spiral_turret'
    | 'sniper_squad'
    | 'chain_bloom'
    | 'side_sweep'
    | 'midboss';
  enemyKind:
    | 'drone'
    | 'turret'
    | 'firewall'
    | 'crawler'
    | 'sniper'
    | 'spiraler'
    | 'bloomer'
    | 'midboss';
  count: number;
  hp: number;
  bulletColor: BulletColorId;
  bulletShape: BulletShapeId;
}

export interface DanmakuStageDef {
  index: StageNumber;
  id: string;
  isExStage?: boolean;
  title: LocalizedText;
  subtitle: LocalizedText;
  location: LocalizedText;
  bossId: BossCeoId;
  bossName: LocalizedText;
  bossTitle: LocalizedText;
  bossSpriteKey: string;
  bossColor: string;
  bossAccent: string;
  theme: {
    bgTop: string;
    bgBottom: string;
    gridColor: string;
    accentGlow: string;
    scrollStyle: 'foundry' | 'metaverse' | 'starship' | 'tower' | 'sanctuary' | 'abyss_ex';
  };
  bgmStageId: string;
  bgmBossId: string;
  waves: StageWaveDef[];
  bossStartSec: number;
  introDialogue: DialogueLine[];
  outroDialogue: DialogueLine[];
  phases: SpellCardDef[];
}

export interface BossHudSnapshot {
  id: BossCeoId;
  name: LocalizedText;
  title: LocalizedText;
  hp: number;
  maxHp: number;
  phaseIndex: number;
  phaseTotal: number;
  remainingPhases: number;
  isSpell: boolean;
  spellName: LocalizedText | null;
  spellBonus: number;
  spellFailed: boolean;
  timerSec: number;
  xNorm: number; // 0..1 position across playfield for bottom boss marker!
}

export interface CutInEvent {
  seq: number;
  side: 'player' | 'boss';
  name: LocalizedText;
  title: LocalizedText;
  color: string;
  accent: string;
  portraitUrl: string;
}

export interface DanmakuHudSnapshot {
  stageIndex: number;
  stageTitle: LocalizedText;
  difficulty: DifficultyId;
  score: number;
  hiScore: number;
  lives: number;
  bombs: number;
  power: number; // 0..400 (displayed as 0.00..4.00, Lv.1..MAX)
  graze: number;
  pointValue: number;
  /** Zero-Day Hacking research progress (0..100). At 100, Zero-Day Exploit Barrier activates! */
  hackCharge: number;
  hackBarrierActive: boolean;
  fps: number;
  bulletCount: number;
  backend: 'webgpu' | 'webgl' | 'canvas2d';
  focused: boolean;
  boss: BossHudSnapshot | null;
  dialogue: DialogueLine | null;
  cutIn: CutInEvent | null;
  stageBanner: { title: LocalizedText; subtitle: LocalizedText } | null;
  spellResultToast: { seq: number; captured: boolean; bonus: number } | null;
  powerUpToast?: { seq: number; level: number; isMax: boolean } | null;
  bombRewardToast?: { seq: number; bombs: number } | null;
  hackBypassToast?: { seq: number } | null;
  bgmTitle: LocalizedText | null;
  paused: boolean;
  status: 'playing' | 'stage_clear' | 'victory' | 'gameover';
}

export interface RenderWarningLaser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  colorHex: number;
  /** 0..0.72 = pulsing warning telegraph line, 0.72..1.0 = active beam flash */
  progress: number;
  width: number;
}

export interface ReplayInputEvent {
  /** Simulation frame index (60Hz tick) when the input bitmask changed. */
  f: number;
  /** Bitmask: 1=Up, 2=Down, 4=Left, 8=Right, 16=Shoot, 32=Focus, 64=Bomb, 128=AdvanceDialogue */
  mask: number;
}

export interface DanmakuReplayRecord {
  id: string;
  savedAt: number;
  characterId: PlayableGirlId;
  shotType: ShotTypeId;
  difficulty: DifficultyId;
  stageStart: 1 | 2 | 3 | 4 | 5;
  stageReached: 1 | 2 | 3 | 4 | 5;
  score: number;
  cleared: boolean;
  seed: number;
  durationFrames: number;
  events: ReplayInputEvent[];
}

export interface DanmakuSaveData {
  version: number;
  updatedAt: number;
  hiScores: Partial<Record<DifficultyId, number>>;
  clears: Partial<Record<DifficultyId, number>>;
  capturedSpells: Record<string, number>;
  /** Highest stage reached (1..5) — unlocks Practice stages, Replay, and OST tracks. */
  highestStageReached?: 1 | 2 | 3 | 4 | 5;
  /** Highest stage cleared (0..5) — 5 unlocks full clear / victory OST & EX Level. */
  highestStageCleared?: 0 | 1 | 2 | 3 | 4 | 5;
  /** Number of times the secret EX Level (Dark DeepSeek) has been cleared. */
  exCleared?: number;
  /** Lightweight deterministic input replays (capped to latest/best 12). */
  replays?: DanmakuReplayRecord[];
  settings: {
    locale: Locale;
    muted: boolean;
    volume: number;
    bgmMuted: boolean;
    bgmVolume: number;
    autoFire: boolean;
    playerBulletAlpha: number;
  };
}
