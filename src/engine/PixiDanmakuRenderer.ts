import {
  autoDetectRenderer,
  CanvasSource,
  Container,
  Graphics,
  ImageSource,
  Particle,
  ParticleContainer,
  Rectangle,
  RendererType,
  Sprite,
  Text,
  Texture,
  type Renderer,
} from 'pixi.js';
import {
  FastCanvas2DRenderer,
  type FastCanvas2DAssets,
} from './FastCanvas2DRenderer';
import type {
  BossCeoId,
  DanmakuStageDef,
  PlayableGirlId,
  RenderWarningLaser,
  StageWaveDef,
} from '../types/danmaku';
import {
  BULLET_COLOR_HEX,
  BULLET_COLORS,
  BULLET_SHAPES,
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

const BULLET_CELL = 48;
const BULLET_PARTICLE_CAP = 5500;
const PLAYER_BULLET_PARTICLE_CAP = 512;
const PICKUP_PARTICLE_CAP = 512;
const SPARK_PARTICLE_CAP = 512;

const POC_Y = 170;
const OPTION_ORB_CAP = 6;
const MINION_SPRITE_CAP = 64;
const MINION_HP_BAR_CAP = 32;
const LASER_SPRITE_CAP = 36;
const PARALLAX_MOTE_COUNT = 28;
const BG_TARGET_WIDTH = PLAYFIELD_WIDTH + 24; // Extra ±12px margin for ±10px horizontal parallax sway
const SPELL_MANDALA_TARGET_SIZE = 960; // ~1.15× playfield diagonal so corners never show while rotating

export interface RenderMinionState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  kind: StageWaveDef['enemyKind'];
  age: number;
  hitFlash: number;
  colorHex: number;
}

export interface RenderBossState {
  id: BossCeoId;
  spriteKey: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  isSpell: boolean;
  accentColor: string;
  bossColor: string;
  phaseIndex: number;
  phaseTotal: number;
  hitFlash: number;
  age: number;
  defeated: boolean;
}

export interface RenderPlayerState {
  charId: PlayableGirlId;
  x: number;
  y: number;
  vx: number;
  focused: boolean;
  power: number;
  invulnSec: number;
  deathbombSec: number;
  hackBarrierActive: boolean;
  alive: boolean;
  accentColor: string;
  optionPositions: Array<{ x: number; y: number }>;
}

export interface RenderBombState {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  alpha: number;
  colorHex: number;
}

export interface RenderHackBypassWave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface DanmakuRenderFrame {
  stage: DanmakuStageDef;
  elapsed: number;
  scrollY: number;
  shakeX: number;
  shakeY: number;
  playerBulletAlpha: number;
  player: RenderPlayerState;
  boss: RenderBossState | null;
  minions: readonly RenderMinionState[];
  enemyBullets: EnemyBulletPool;
  playerBullets: PlayerBulletPool;
  pickups: PickupPool;
  sparks: SparkPool;
  bomb: RenderBombState;
  hackBypassWave?: RenderHackBypassWave;
  warningLasers?: readonly RenderWarningLaser[];
  princessCageBroken: boolean;
}

interface BackgroundManifest {
  stages?: Record<string, string>;
  spellcard?: string;
}

interface ParallaxMoteSpec {
  sprite: Sprite;
  baseX: number;
  baseY: number;
  speedMult: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  baseAlpha: number;
}

interface MinionHpBarSlot {
  bg: Sprite;
  fill: Sprite;
}

function parseHexColor(hex: string, fallback = 0x7dd3fc): number {
  const clean = hex.replace('#', '').trim();
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

/**
 * Probes whether the browser has a true hardware-accelerated WebGL context.
 * Returns true when running on software rasterizers (SwiftShader / llvmpipe / Mesa Offscreen)
 * or when failIfMajorPerformanceCaveat rejects WebGL, so we can immediately use FastCanvas2DRenderer
 * for locked 60 FPS instead of 6 FPS software-emulated WebGL shaders!
 */
function isSoftwareOrSlowWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) as
        | WebGL2RenderingContext
        | null) ||
      (probe.getContext('webgl', { failIfMajorPerformanceCaveat: true }) as
        | WebGLRenderingContext
        | null);
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
      if (/swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen|angle.*swiftshader/i.test(name)) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return false;
  } catch {
    return true;
  }
}

export class PixiDanmakuRenderer {
  public backend: 'webgpu' | 'webgl' | 'canvas2d' = 'webgl';

  private hostEl: HTMLElement;
  private renderer: Renderer | null = null;
  private fastCanvas2D: FastCanvas2DRenderer | null = null;
  private backendForced = false;
  private slowFrameCount = 0;
  private slowFrameMsSum = 0;
  private lastRenderWallMs = 0;
  private stageRoot = new Container();
  private worldLayer = new Container();

  // Layer 1: Dual-tile mirrored vertical parallax stage backdrop + readability vignette scrim
  private bgTileA = new Sprite();
  private bgTileB = new Sprite();
  private bgScrimSprite = new Sprite();
  private bgTileHeight = 1066;
  private bgSwayX = 0;

  // Layer 2: Atmospheric foreground parallax motes
  private moteLayer = new Container();
  private motes: ParallaxMoteSpec[] = [];

  // Boss Spell Card rotating mandala (spellcard_bg.webp) + dark contrast scrim
  private spellMandalaSprite = new Sprite();
  private spellContrastScrimSprite = new Sprite(Texture.WHITE);
  private spellMandalaAlpha = 0;

  // Static Point-of-Collection dashed line sprite
  private pocLineSprite = new Sprite();

  // Stage 5 Princess DeepSeek crystal cage (pre-baked aura sprite + chibi sprite)
  private cageContainer = new Container();
  private cageGlowSprite = new Sprite();
  private cageSprite = new Sprite();

  // Boss dual-layer Aura (rotating magic circle + character-tinted rising spirit flame) & Minion Pool
  private bossMagicSprite = new Sprite();
  private bossFlameSprite = new Sprite();
  private minionLayer = new Container();
  private minionSprites: Sprite[] = [];
  private minionHpBars: MinionHpBarSlot[] = [];

  // Boss sprite container
  private bossContainer = new Container();
  private bossSprite = new Sprite();

  // SINGLE lightweight dynamic vector overlay (Boss HP arc + Bomb ring + Hack Glitch Wave)
  private overlayGfx = new Graphics();
  // Pooled Warning Laser Sprite beams (replaces 1,080/frame Graphics line tessellations!)
  private laserLayer = new Container();
  private laserOuterSprites: Sprite[] = [];
  private laserCoreSprites: Sprite[] = [];

  // Bottom-edge ▼ BOSS indicator (pre-baked pill sprite + cached text, outside shake)
  private bossMarkerContainer = new Container();
  private bossMarkerBgSprite = new Sprite();
  private bossMarkerText: Text | null = null;

  // Player layer (under bullets except hitbox dot)
  private playerContainer = new Container();
  private playerTrailSprite = new Sprite();
  private hackShieldSprite = new Sprite();
  private focusRingSprite = new Sprite();
  private optionOrbSprites: Sprite[] = [];
  private playerSprite = new Sprite();
  private playerBankTilt = 0;

  // High-throughput ParticleContainers
  private playerBulletContainer: ParticleContainer | null = null;
  private playerBulletSlots: Particle[] = [];
  private playerBulletHighWater = 0;

  private pickupContainer: ParticleContainer | null = null;
  private pickupSlots: Particle[] = [];
  private pickupHighWater = 0;

  private enemyBulletContainer: ParticleContainer | null = null;
  private enemyBulletSlots: Particle[] = [];
  private enemyBulletHighWater = 0;

  private sparkContainer: ParticleContainer | null = null;
  private sparkSlots: Particle[] = [];
  private sparkHighWater = 0;

  // Hitbox dot Sprite ALWAYS on top of enemy bullets
  private hitboxDotSprite = new Sprite();

  // Pre-baked static UI/FX GPU textures (created ONCE in init())
  private prebakedTextures: Texture[] = [];
  private bossMagicTex: Texture = Texture.EMPTY;
  private bossFlameTex: Texture = Texture.EMPTY;
  private hackShieldTex: Texture = Texture.EMPTY;
  private playerTrailTex: Texture = Texture.EMPTY;
  private focusRingTex: Texture = Texture.EMPTY;
  private hitboxDotTex: Texture = Texture.EMPTY;
  private optionOrbTex: Texture = Texture.EMPTY;
  private minionTextures: Record<RenderMinionState['kind'], Texture> = {
    drone: Texture.EMPTY,
    turret: Texture.EMPTY,
    firewall: Texture.EMPTY,
    crawler: Texture.EMPTY,
    sniper: Texture.EMPTY,
    spiraler: Texture.EMPTY,
    bloomer: Texture.EMPTY,
    midboss: Texture.EMPTY,
  };
  private pocLineTex: Texture = Texture.EMPTY;
  private bossMarkerTex: Texture = Texture.EMPTY;
  private cageGlowTex: Texture = Texture.EMPTY;
  private moteTex: Texture = Texture.EMPTY;
  private bgScrimTex: Texture = Texture.EMPTY;
  private spellMandalaFallbackTex: Texture = Texture.EMPTY;

  // Pre-baked atlases
  private bulletAtlasSource: CanvasSource | null = null;
  private bulletFrames: Texture[][] = []; // [shapeIdx][colorIdx]
  private playerBulletFrames: Texture[] = [];
  private pickupAtlasSource: CanvasSource | null = null;
  private pickupFrames: Texture[] = [];
  private sparkFrames: Texture[] = [];

  // Stage & Spellcard background manifest + WebP caches
  private bgManifest: BackgroundManifest | null = null;
  private bgManifestRequested = false;
  private stageWebpTextures = new Map<number, Texture>();
  private stageWebpLoading = new Set<number>();
  private stageProceduralTextures = new Map<string, Texture>();
  private spellMandalaWebpTexture: Texture | null = null;
  private spellMandalaLoading = false;
  private currentStageId = '';
  private currentStageIndex = 0;
  private appliedBgKey = '';

  // Sprite caches
  private playerTextureCache = new Map<string, Texture>();
  private bossManifest: Record<string, string> | null = null;
  private v4FullBossManifest: Record<string, string> | null = null;
  private v4PlayerBackManifest: Record<string, string> | null = null;
  private bossManifestRequested = false;
  private customBossTextures = new Map<string, Texture>();
  private customBossLoading = new Set<string>();
  private customBossIsFullBody = new Set<string>();
  private proceduralBossTextures = new Map<string, Texture>();
  private customAuraTextures: Texture[] = [];
  private deepseekTexture: Texture | null = null;
  private currentPlayerCharId = '';
  private currentPlayerIsBack = false;
  private currentBossKey = '';
  private currentBossTargetSize = 96;
  private lastElapsed = 0;
  private destroyed = false;

  // Reusable asset view passed to FastCanvas2DRenderer with ZERO per-frame allocations
  private canvas2dAssets: FastCanvas2DAssets | null = null;

  constructor(hostEl: HTMLElement) {
    this.hostEl = hostEl;
  }

  public async init(): Promise<void> {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    const backendParam = params.get('backend')?.toLowerCase();
    this.backendForced =
      backendParam === 'webgl' ||
      backendParam === 'webgpu' ||
      backendParam === 'canvas2d';

    const useFastCanvas2D =
      backendParam === 'canvas2d' ||
      (!this.backendForced && isSoftwareOrSlowWebGL());

    if (useFastCanvas2D) {
      this.fastCanvas2D = new FastCanvas2DRenderer(this.hostEl);
      this.backend = 'canvas2d';
    } else {
      // Default to mature hardware WebGL2 (opt-in ?backend=webgpu) to avoid experimental WebGPU stalls
      const preferredBackend: 'webgpu' | 'webgl' =
        backendParam === 'webgpu' ? 'webgpu' : 'webgl';
      const fallbackBackend: 'webgpu' | 'webgl' =
        preferredBackend === 'webgpu' ? 'webgl' : 'webgpu';

      try {
        this.renderer = await autoDetectRenderer({
          width: PLAYFIELD_WIDTH,
          height: PLAYFIELD_HEIGHT,
          preference: preferredBackend,
          antialias: false,
          backgroundAlpha: 1,
          backgroundColor: 0x070812,
          resolution: dpr,
          autoDensity: true,
        });
      } catch {
        try {
          this.renderer = await autoDetectRenderer({
            width: PLAYFIELD_WIDTH,
            height: PLAYFIELD_HEIGHT,
            preference: fallbackBackend,
            antialias: false,
            backgroundAlpha: 1,
            backgroundColor: 0x070812,
            resolution: dpr,
            autoDensity: true,
          });
        } catch {
          this.fastCanvas2D = new FastCanvas2DRenderer(this.hostEl);
          this.backend = 'canvas2d';
        }
      }

      if (this.destroyed) {
        this.renderer?.destroy(true);
        this.renderer = null;
        this.fastCanvas2D?.destroy();
        this.fastCanvas2D = null;
        return;
      }

      if (this.renderer) {
        if (this.renderer.type === RendererType.WEBGPU) {
          this.backend = 'webgpu';
        } else if (this.renderer.type === RendererType.WEBGL) {
          this.backend = 'webgl';
        } else {
          this.backend = 'canvas2d';
        }

        const canvas = this.renderer.canvas as HTMLCanvasElement;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        canvas.style.touchAction = 'none';
        this.hostEl.innerHTML = '';
        this.hostEl.appendChild(canvas);
      }
    }

    this.buildBulletAtlas();
    this.buildPickupAndSparkAtlas();
    this.buildPrebakedTextures();
    this.buildSceneGraph();
    this.initCanvas2DAssetsView();
    this.loadBackgroundManifestOnce();
    this.loadBossManifestOnce();
    this.loadDeepSeekSprite();
  }

  private initCanvas2DAssetsView(): void {
    const bulletAtlas = (this.bulletAtlasSource?.resource as HTMLCanvasElement) ?? document.createElement('canvas');
    const pickupAtlas = (this.pickupAtlasSource?.resource as HTMLCanvasElement) ?? document.createElement('canvas');
    this.canvas2dAssets = {
      bulletAtlas,
      pickupAtlas,
      bossMagic: this.bossMagicTex.source.resource as CanvasImageSource,
      bossFlame: this.bossFlameTex.source.resource as CanvasImageSource,
      hackShield: this.hackShieldTex.source.resource as HTMLCanvasElement,
      playerTrail: this.playerTrailTex.source.resource as HTMLCanvasElement,
      focusRing: this.focusRingTex.source.resource as HTMLCanvasElement,
      hitboxDot: this.hitboxDotTex.source.resource as HTMLCanvasElement,
      optionOrb: this.optionOrbTex.source.resource as HTMLCanvasElement,
      minions: {
        drone: this.minionTextures.drone.source.resource as HTMLCanvasElement,
        turret: this.minionTextures.turret.source.resource as HTMLCanvasElement,
        firewall: this.minionTextures.firewall.source.resource as HTMLCanvasElement,
        crawler: this.minionTextures.crawler.source.resource as HTMLCanvasElement,
        sniper: this.minionTextures.sniper.source.resource as HTMLCanvasElement,
        spiraler: this.minionTextures.spiraler.source.resource as HTMLCanvasElement,
        bloomer: this.minionTextures.bloomer.source.resource as HTMLCanvasElement,
        midboss: this.minionTextures.midboss.source.resource as HTMLCanvasElement,
      },
      pocLine: this.pocLineTex.source.resource as HTMLCanvasElement,
      bossMarker: this.bossMarkerTex.source.resource as HTMLCanvasElement,
      cageGlow: this.cageGlowTex.source.resource as HTMLCanvasElement,
      mote: this.moteTex.source.resource as HTMLCanvasElement,
      bgScrim: this.bgScrimTex.source.resource as HTMLCanvasElement,
      spellMandala: this.spellMandalaFallbackTex.source.resource as CanvasImageSource,
      stageBackdrop: null,
      playerSprite: null,
      playerIsBack: false,
      bossSprite: null,
      bossTargetSize: 96,
      deepseekSprite: null,
    };
  }

  private hotSwapToFastCanvas2D(): void {
    if (this.destroyed || this.fastCanvas2D) return;
    if (this.renderer) {
      this.renderer.destroy(true);
      this.renderer = null;
    }
    this.fastCanvas2D = new FastCanvas2DRenderer(this.hostEl);
    this.backend = 'canvas2d';
  }

  // ---------------------------------------------------------------------------
  // Pre-Baked Static Canvas -> GPU Textures (Built ONCE in init(), ZERO rebuilds)
  // ---------------------------------------------------------------------------

  private registerCanvasTexture(canvas: HTMLCanvasElement): Texture {
    const tex = new Texture({
      source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }),
    });
    this.prebakedTextures.push(tex);
    return tex;
  }

  private buildPrebakedTextures(): void {
    this.bossMagicTex = this.bakeBossMagicTexture();
    this.bossFlameTex = this.bakeBossFlameTexture();
    this.hackShieldTex = this.bakeHackShieldTexture();
    this.playerTrailTex = this.bakePlayerTrailTexture();
    this.focusRingTex = this.bakeFocusRingTexture();
    this.hitboxDotTex = this.bakeHitboxDotTexture();
    this.optionOrbTex = this.bakeOptionOrbTexture();
    this.minionTextures = {
      drone: this.bakeMinionTexture('drone'),
      turret: this.bakeMinionTexture('turret'),
      firewall: this.bakeMinionTexture('firewall'),
      crawler: this.bakeMinionTexture('crawler'),
      sniper: this.bakeMinionTexture('sniper'),
      spiraler: this.bakeMinionTexture('spiraler'),
      bloomer: this.bakeMinionTexture('bloomer'),
      midboss: this.bakeMinionTexture('midboss'),
    };
    this.pocLineTex = this.bakePocLineTexture();
    this.bossMarkerTex = this.bakeBossMarkerTexture();
    this.cageGlowTex = this.bakeCageGlowTexture();
    this.moteTex = this.bakeMoteTexture();
    this.bgScrimTex = this.bakeBgScrimTexture();
    this.spellMandalaFallbackTex = this.bakeSpellMandalaFallbackTexture();
  }

  /** 256×256 crisp glowing arcane magic circle with hexagram/star runes (tintable white). */
  private bakeBossMagicTexture(): Texture {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(size * 0.5, size * 0.5);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Soft arcane radial bloom
    const glow = ctx.createRadialGradient(0, 0, 26, 0, 0, 122);
    glow.addColorStop(0, 'rgba(255,255,255,0.16)');
    glow.addColorStop(0.65, 'rgba(255,255,255,0.08)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 122, 0, Math.PI * 2);
    ctx.fill();

    // Outer & inner concentric rings
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();

    // 24 rune tick marks in the outer band
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const r0 = i % 2 === 0 ? 102 : 105;
      const r1 = 112;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // Interlaced hexagram (two equilateral triangles)
    const drawPoly = (sides: number, radius: number, rot: number) => {
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = rot + (i * Math.PI * 2) / sides;
        const x = Math.cos(a) * radius;
        const y = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.4;
    drawPoly(3, 100, -Math.PI * 0.5);
    drawPoly(3, 100, Math.PI * 0.5);

    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 1.6;
    drawPoly(6, 82, 0);
    drawPoly(6, 56, Math.PI / 6);

    // 6 luminous star nodes at hexagram vertices
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 100, Math.sin(a) * 100, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.registerCanvasTexture(c);
  }

  /** 256×256 lush rising wispy spirit-flame aura behind Boss (tintable white, additive). */
  private bakeBossFlameTexture(): Texture {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(size * 0.5, size * 0.56);

    // Core radiant spirit aura
    const core = ctx.createRadialGradient(0, 0, 12, 0, -10, 110);
    core.addColorStop(0, 'rgba(255,255,255,0.72)');
    core.addColorStop(0.38, 'rgba(255,255,255,0.34)');
    core.addColorStop(0.75, 'rgba(255,255,255,0.1)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, -8, 110, 0, Math.PI * 2);
    ctx.fill();

    // 10 sweeping upward spirit-flame tongues
    for (let i = 0; i < 10; i++) {
      const t = (i / 9) * 2 - 1;
      const baseX = t * 52;
      const h = 88 + (1 - Math.abs(t)) * 42 + (i % 2 === 0 ? 12 : -6);
      const sway = Math.sin(i * 1.9) * 18;
      const w = 18 + (1 - Math.abs(t)) * 12;

      const grad = ctx.createLinearGradient(baseX, 34, baseX + sway, -h);
      grad.addColorStop(0, 'rgba(255,255,255,0.52)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX - w * 0.55, 32);
      ctx.quadraticCurveTo(baseX - w * 0.85 + sway * 0.4, -h * 0.45, baseX + sway, -h);
      ctx.quadraticCurveTo(baseX + w * 0.85 + sway * 0.4, -h * 0.45, baseX + w * 0.55, 32);
      ctx.closePath();
      ctx.fill();
    }

    return this.registerCanvasTexture(c);
  }

  /** 128×128 emerald-cyan cyber hexagonal Zero-Day Exploit Shield halo around player. */
  private bakeHackShieldTexture(): Texture {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(size * 0.5, size * 0.5);

    const glow = ctx.createRadialGradient(0, 0, 24, 0, 0, 62);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.04)');
    glow.addColorStop(0.66, 'rgba(45, 212, 191, 0.24)');
    glow.addColorStop(0.88, 'rgba(56, 189, 248, 0.38)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();

    const drawHex = (r: number, rot: number, stroke: string, lw: number) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i * Math.PI) / 3;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };

    drawHex(52, 0, 'rgba(94, 234, 212, 0.95)', 2.4);
    drawHex(45, Math.PI / 6, 'rgba(167, 243, 208, 0.72)', 1.5);

    // 6 luminous circuit nodes at hex vertices
    ctx.fillStyle = '#ecfeff';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 52, Math.sin(a) * 52, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle segmented outer arc ticks
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3 + 0.14;
      const a1 = a0 + 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, 57, a0, a1);
      ctx.stroke();
    }

    return this.registerCanvasTexture(c);
  }

  /** 48×72 soft luminous rear stardust flight trail behind top-down flying protagonist. */
  private bakePlayerTrailTexture(): Texture {
    const w = 48;
    const h = 72;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    const grad = ctx.createLinearGradient(w * 0.5, 4, w * 0.5, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.42, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 12, 6);
    ctx.quadraticCurveTo(w * 0.5 - 16, h * 0.55, w * 0.5, h);
    ctx.quadraticCurveTo(w * 0.5 + 16, h * 0.55, w * 0.5 + 12, 6);
    ctx.closePath();
    ctx.fill();

    return this.registerCanvasTexture(c);
  }
  /** 96×96 rotating focus aura ring (tintable white). */
  private bakeFocusRingTexture(): Texture {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(size * 0.5, size * 0.5);

    const glow = ctx.createRadialGradient(0, 0, 14, 0, 0, 44);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 37, 0, Math.PI * 2);
    ctx.stroke();

    const drawHex = (r: number, rot: number, alpha: number, lw: number) => {
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i * Math.PI) / 3;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };

    drawHex(36, 0, 0.85, 1.8);
    drawHex(28, Math.PI / 6, 0.65, 1.5);

    return this.registerCanvasTexture(c);
  }

  /** 24×24 crisp white core + crimson rim hitbox dot. */
  private bakeHitboxDotTexture(): Texture {
    const size = 24;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(12, 12);

    const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 11);
    halo.addColorStop(0, 'rgba(255,45,85,0.85)');
    halo.addColorStop(0.6, 'rgba(255,45,85,0.38)');
    halo.addColorStop(1, 'rgba(255,45,85,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.1, 0, Math.PI * 2);
    ctx.fill();

    return this.registerCanvasTexture(c);
  }

  /** 32×32 glowing satellite option orb (tintable white). */
  private bakeOptionOrbTexture(): Texture {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(16, 16);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.45, 'rgba(255,255,255,0.52)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    // Subtle 4-point star flare so rotation reads cleanly
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();

    return this.registerCanvasTexture(c);
  }

  /** Pre-bakes a tintable sprite texture for each minion archetype. */
  private bakeMinionTexture(kind: RenderMinionState['kind']): Texture {
    const isMidboss = kind === 'midboss';
    const size = isMidboss ? 96 : 64;
    const baseR = isMidboss ? 30 : 20;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(size * 0.5, size * 0.5);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer luminous halo (tints to m.colorHex)
    const halo = ctx.createRadialGradient(0, 0, baseR * 0.4, 0, 0, baseR + 11);
    halo.addColorStop(0, 'rgba(255,255,255,0.42)');
    halo.addColorStop(0.65, 'rgba(255,255,255,0.18)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, baseR + 11, 0, Math.PI * 2);
    ctx.fill();

    const tracePoly = (sides: number, r: number, rot: number) => {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = rot + (i * Math.PI * 2) / sides;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    if (kind === 'midboss') {
      // Double arcane hexagram crystal core
      tracePoly(6, baseR, 0);
      ctx.fillStyle = 'rgba(245,245,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      tracePoly(6, baseR + 6, Math.PI / 6);
      ctx.strokeStyle = 'rgba(254,240,138,0.92)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner dark bezel + radiant core
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'firewall') {
      ctx.beginPath();
      ctx.roundRect(-baseR, -baseR * 0.75, baseR * 2, baseR * 1.5, 6);
      ctx.fillStyle = 'rgba(245,245,255,0.92)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Shield visor bars
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.fillRect(-baseR * 0.68, -baseR * 0.28, baseR * 1.36, baseR * 0.56);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-baseR * 0.45, -2.2, baseR * 0.9, 4.4);
    } else if (kind === 'turret') {
      tracePoly(4, baseR, 0);
      ctx.fillStyle = 'rgba(245,245,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.36, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'crawler') {
      // Swept-wing crescent crawler facing downward
      ctx.beginPath();
      ctx.moveTo(0, baseR);
      ctx.lineTo(baseR * 0.96, -baseR * 0.48);
      ctx.lineTo(0, -baseR * 0.14);
      ctx.lineTo(-baseR * 0.96, -baseR * 0.48);
      ctx.closePath();
      ctx.fillStyle = 'rgba(245,245,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 1, baseR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'sniper') {
      // Sleek elongated needle-diamond fairy with twin targeting fins
      ctx.beginPath();
      ctx.moveTo(0, baseR * 1.18);
      ctx.lineTo(baseR * 0.54, 0);
      ctx.lineTo(0, -baseR * 1.05);
      ctx.lineTo(-baseR * 0.54, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(248,250,255,0.95)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Twin swept stabilizer wings
      ctx.beginPath();
      ctx.moveTo(-baseR * 0.42, -baseR * 0.12);
      ctx.lineTo(-baseR * 1.04, -baseR * 0.55);
      ctx.lineTo(-baseR * 0.62, baseR * 0.25);
      ctx.closePath();
      ctx.moveTo(baseR * 0.42, -baseR * 0.12);
      ctx.lineTo(baseR * 1.04, -baseR * 0.55);
      ctx.lineTo(baseR * 0.62, baseR * 0.25);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fill();

      // Sniper reticle core
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'spiraler') {
      // Rotating 4-blade arcane spiral turbine
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -baseR * 0.2);
        ctx.quadraticCurveTo(baseR * 0.72, -baseR * 0.72, baseR * 1.05, -baseR * 0.15);
        ctx.quadraticCurveTo(baseR * 0.52, baseR * 0.18, 0, baseR * 0.18);
        ctx.closePath();
        ctx.fillStyle = 'rgba(245,245,255,0.94)';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bloomer') {
      // 6-petal luminous crystalline lotus bloomer
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(baseR * 0.44, -baseR * 0.62, 0, -baseR * 1.06);
        ctx.quadraticCurveTo(-baseR * 0.44, -baseR * 0.62, 0, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,245,255,0.9)';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 'drone' — downward-pointing delta fighter
      tracePoly(3, baseR, Math.PI * 0.5);
      ctx.fillStyle = 'rgba(245,245,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -1, baseR * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.registerCanvasTexture(c);
  }

  /** 600×8 subtle gold dashed Point-of-Collection line. */
  private bakePocLineTexture(): Texture {
    const c = document.createElement('canvas');
    c.width = PLAYFIELD_WIDTH;
    c.height = 8;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#fde68a';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    for (let x = 14; x < PLAYFIELD_WIDTH - 14; x += 22) {
      ctx.moveTo(x, 4);
      ctx.lineTo(x + 10, 4);
    }
    ctx.stroke();

    return this.registerCanvasTexture(c);
  }

  /** 64×20 crisp bottom boss indicator pill (tintable border). */
  private bakeBossMarkerTexture(): Texture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 20;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.beginPath();
    ctx.roundRect(4, 2, 56, 16, 5);
    ctx.fillStyle = 'rgba(24, 18, 34, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    return this.registerCanvasTexture(c);
  }

  /** 180×220 amethyst crystal cage aura behind Princess DeepSeek (Stage 5). */
  private bakeCageGlowTexture(): Texture {
    const w = 180;
    const h = 220;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    ctx.translate(w * 0.5, h * 0.5);

    // Amethyst + astral cyan ambient aura
    const aura = ctx.createRadialGradient(0, 0, 14, 0, 0, 96);
    aura.addColorStop(0, 'rgba(167, 139, 250, 0.36)');
    aura.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 98, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elongated crystal prism silhouette
    const drawPrism = (rx: number, ry: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(rx, -ry * 0.42);
      ctx.lineTo(rx, ry * 0.42);
      ctx.lineTo(0, ry);
      ctx.lineTo(-rx, ry * 0.42);
      ctx.lineTo(-rx, -ry * 0.42);
      ctx.closePath();
    };

    drawPrism(64, 86);
    ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Inner gold-laced crystal facets
    drawPrism(52, 70);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Facet ribs
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.lineTo(0, 86);
    ctx.moveTo(-64, -36);
    ctx.lineTo(64, -36);
    ctx.moveTo(-64, 36);
    ctx.lineTo(64, 36);
    ctx.stroke();

    return this.registerCanvasTexture(c);
  }

  /** 16×16 soft glowing atmospheric ember/petal mote (tintable white). */
  private bakeMoteTexture(): Texture {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 7.5);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(8, 8, 7.5, 0, Math.PI * 2);
    ctx.fill();

    return this.registerCanvasTexture(c);
  }

  /** Lightweight 32×680 top/bottom dark vignette scrim stretched to 600×680 for bullet contrast. */
  private bakeBgScrimTexture(): Texture {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = PLAYFIELD_HEIGHT;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, 'rgba(5, 4, 14, 0.56)');
    grad.addColorStop(0.22, 'rgba(5, 4, 14, 0.24)');
    grad.addColorStop(0.76, 'rgba(5, 4, 14, 0.24)');
    grad.addColorStop(1, 'rgba(5, 4, 14, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, PLAYFIELD_HEIGHT);

    return this.registerCanvasTexture(c);
  }

  /** 512×512 procedural brass astrolabe mandala fallback while spellcard_bg.webp decodes. */
  private bakeSpellMandalaFallbackTexture(): Texture {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return Texture.EMPTY;

    const cx = size * 0.5;
    const cy = size * 0.5;
    const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.5);
    bg.addColorStop(0, '#2a1647');
    bg.addColorStop(0.55, '#140b2a');
    bg.addColorStop(1, '#070412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(226, 194, 125, 0.55)';
    ctx.lineWidth = 2.5;
    for (const r of [90, 148, 198, 236]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(250, 227, 170, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
      ctx.lineTo(Math.cos(a) * 236, Math.sin(a) * 236);
      ctx.stroke();
    }

    return this.registerCanvasTexture(c);
  }

  // ---------------------------------------------------------------------------
  // Scene Graph Construction
  // ---------------------------------------------------------------------------

  private buildSceneGraph(): void {
    this.stageRoot.addChild(this.worldLayer);

    // 1. Layer 1: Mirrored vertical parallax stage backdrop (2 sprites) + dark vignette scrim
    this.bgTileA.anchor.set(0.5);
    this.bgTileB.anchor.set(0.5);
    this.bgTileA.x = PLAYFIELD_WIDTH * 0.5;
    this.bgTileB.x = PLAYFIELD_WIDTH * 0.5;
    this.worldLayer.addChild(this.bgTileA);
    this.worldLayer.addChild(this.bgTileB);

    this.bgScrimSprite.texture = this.bgScrimTex;
    this.bgScrimSprite.width = PLAYFIELD_WIDTH;
    this.bgScrimSprite.height = PLAYFIELD_HEIGHT;
    this.worldLayer.addChild(this.bgScrimSprite);

    // 2. Layer 2: Atmospheric foreground parallax motes (~28 pre-allocated sprites)
    this.motes = [];
    for (let i = 0; i < PARALLAX_MOTE_COUNT; i++) {
      const sp = new Sprite(this.moteTex);
      sp.anchor.set(0.5);
      const scale = 0.35 + ((i * 37) % 100) / 140;
      const baseAlpha = 0.18 + ((i * 53) % 100) / 450; // 0.18..0.40
      sp.scale.set(scale);
      sp.alpha = baseAlpha;
      this.moteLayer.addChild(sp);
      this.motes.push({
        sprite: sp,
        baseX: ((i * 173 + 29) % PLAYFIELD_WIDTH),
        baseY: ((i * 251 + 41) % PLAYFIELD_HEIGHT),
        speedMult: 1.6 + ((i * 29) % 100) / 125, // 1.6×..2.4×
        swayAmp: 8 + (i % 5) * 3.5,
        swayFreq: 0.65 + (i % 7) * 0.13,
        phase: (i * 1.37) % (Math.PI * 2),
        baseAlpha,
      });
    }
    this.worldLayer.addChild(this.moteLayer);

    // 3. Boss Spell Card Rotating Mandala + pulsing dark contrast scrim
    this.spellMandalaSprite.anchor.set(0.5);
    this.spellMandalaSprite.x = PLAYFIELD_WIDTH * 0.5;
    this.spellMandalaSprite.y = PLAYFIELD_HEIGHT * 0.5;
    this.applySpellMandalaTexture(this.spellMandalaFallbackTex);
    this.spellMandalaSprite.visible = false;
    this.worldLayer.addChild(this.spellMandalaSprite);

    this.spellContrastScrimSprite.tint = 0x050510;
    this.spellContrastScrimSprite.width = PLAYFIELD_WIDTH;
    this.spellContrastScrimSprite.height = PLAYFIELD_HEIGHT;
    this.spellContrastScrimSprite.alpha = 0;
    this.spellContrastScrimSprite.visible = false;
    this.worldLayer.addChild(this.spellContrastScrimSprite);

    // 4. Static Point-of-Collection dashed line sprite
    this.pocLineSprite.texture = this.pocLineTex;
    this.pocLineSprite.x = 0;
    this.pocLineSprite.y = POC_Y - 4;
    this.pocLineSprite.alpha = 0.15;
    this.worldLayer.addChild(this.pocLineSprite);

    // 5. Stage 5 Princess DeepSeek Crystal Cage (behind boss)
    this.cageGlowSprite.texture = this.cageGlowTex;
    this.cageGlowSprite.anchor.set(0.5);
    this.cageGlowSprite.scale.set(0.54);
    this.cageSprite.anchor.set(0.5);
    this.cageContainer.addChild(this.cageGlowSprite);
    this.cageContainer.addChild(this.cageSprite);
    this.cageContainer.visible = false;
    this.worldLayer.addChild(this.cageContainer);

    // 6. Boss Dual-Layer Aura (rotating magic circle + rising spirit flame) & Minion Sprite Pool
    this.bossFlameSprite.texture = this.bossFlameTex;
    this.bossFlameSprite.anchor.set(0.5, 0.58);
    this.bossFlameSprite.blendMode = 'add';
    this.bossFlameSprite.visible = false;
    this.worldLayer.addChild(this.bossFlameSprite);

    this.bossMagicSprite.texture = this.bossMagicTex;
    this.bossMagicSprite.anchor.set(0.5);
    this.bossMagicSprite.blendMode = 'add';
    this.bossMagicSprite.visible = false;
    this.worldLayer.addChild(this.bossMagicSprite);

    this.minionSprites = new Array(MINION_SPRITE_CAP);
    for (let i = 0; i < MINION_SPRITE_CAP; i++) {
      const sp = new Sprite(this.minionTextures.drone);
      sp.anchor.set(0.5);
      sp.visible = false;
      this.minionSprites[i] = sp;
      this.minionLayer.addChild(sp);
    }
    this.minionHpBars = new Array(MINION_HP_BAR_CAP);
    for (let i = 0; i < MINION_HP_BAR_CAP; i++) {
      const bg = new Sprite(Texture.WHITE);
      bg.tint = 0x09090b;
      bg.alpha = 0.78;
      bg.visible = false;
      const fill = new Sprite(Texture.WHITE);
      fill.tint = 0xfbbf24;
      fill.alpha = 0.95;
      fill.visible = false;
      this.minionLayer.addChild(bg);
      this.minionLayer.addChild(fill);
      this.minionHpBars[i] = { bg, fill };
    }
    this.worldLayer.addChild(this.minionLayer);

    // 7. Player bullets (semi-transparent, below enemy bullets)
    if (this.bulletAtlasSource) {
      const defaultBulletTex = this.bulletFrames[0][0];
      this.playerBulletContainer = new ParticleContainer({
        texture: defaultBulletTex,
        dynamicProperties: {
          position: true,
          rotation: true,
          vertex: true,
          uvs: true,
          color: false,
        },
      });
      this.playerBulletContainer.alpha = 0.42;
      this.playerBulletSlots = new Array(PLAYER_BULLET_PARTICLE_CAP);
      for (let i = 0; i < PLAYER_BULLET_PARTICLE_CAP; i++) {
        this.playerBulletSlots[i] = new Particle({
          texture: defaultBulletTex,
          anchorX: 0.5,
          anchorY: 0.5,
        });
      }
      this.worldLayer.addChild(this.playerBulletContainer);
    }

    // 8. Boss sprite container
    this.bossSprite.anchor.set(0.5);
    this.bossContainer.addChild(this.bossSprite);
    this.bossContainer.visible = false;
    this.worldLayer.addChild(this.bossContainer);

    // 9. SINGLE lightweight dynamic overlayGfx (Boss HP ring + Bomb/Hack shockwave) + Pooled Laser Sprites!
    this.overlayGfx.visible = false;
    this.worldLayer.addChild(this.overlayGfx);

    this.laserOuterSprites = new Array(LASER_SPRITE_CAP);
    this.laserCoreSprites = new Array(LASER_SPRITE_CAP);
    for (let i = 0; i < LASER_SPRITE_CAP; i++) {
      const outer = new Sprite(Texture.WHITE);
      outer.anchor.set(0, 0.5);
      outer.visible = false;
      const core = new Sprite(Texture.WHITE);
      core.anchor.set(0, 0.5);
      core.tint = 0xffffff;
      core.visible = false;
      this.laserOuterSprites[i] = outer;
      this.laserCoreSprites[i] = core;
      this.laserLayer.addChild(outer);
      this.laserLayer.addChild(core);
    }
    this.worldLayer.addChild(this.laserLayer);

    // 10. Player sprite, flight trail, Zero-Day Hex Shield, focus ring & option orbs
    this.playerTrailSprite.texture = this.playerTrailTex;
    this.playerTrailSprite.anchor.set(0.5, 0.08);
    this.playerTrailSprite.blendMode = 'add';
    this.playerTrailSprite.y = 14;
    this.playerTrailSprite.alpha = 0.6;
    this.playerContainer.addChild(this.playerTrailSprite);

    this.hackShieldSprite.texture = this.hackShieldTex;
    this.hackShieldSprite.anchor.set(0.5);
    this.hackShieldSprite.blendMode = 'add';
    this.hackShieldSprite.visible = false;
    this.playerContainer.addChild(this.hackShieldSprite);

    this.focusRingSprite.texture = this.focusRingTex;
    this.focusRingSprite.anchor.set(0.5);
    this.focusRingSprite.visible = false;
    this.playerContainer.addChild(this.focusRingSprite);

    this.optionOrbSprites = new Array(OPTION_ORB_CAP);
    for (let i = 0; i < OPTION_ORB_CAP; i++) {
      const orb = new Sprite(this.optionOrbTex);
      orb.anchor.set(0.5);
      orb.visible = false;
      this.optionOrbSprites[i] = orb;
      this.playerContainer.addChild(orb);
    }

    this.playerSprite.anchor.set(0.5);
    this.playerContainer.addChild(this.playerSprite);
    this.worldLayer.addChild(this.playerContainer);

    // 11. Pickups ParticleContainer
    if (this.pickupAtlasSource && this.pickupFrames.length > 0) {
      const defPickupTex = this.pickupFrames[0];
      this.pickupContainer = new ParticleContainer({
        texture: defPickupTex,
        dynamicProperties: {
          position: true,
          rotation: true,
          vertex: true,
          uvs: true,
          color: false,
        },
      });
      this.pickupSlots = new Array(PICKUP_PARTICLE_CAP);
      for (let i = 0; i < PICKUP_PARTICLE_CAP; i++) {
        this.pickupSlots[i] = new Particle({
          texture: defPickupTex,
          anchorX: 0.5,
          anchorY: 0.5,
        });
      }
      this.worldLayer.addChild(this.pickupContainer);
    }

    // 12. Enemy Bullets ParticleContainer (5,500+ at 60 FPS!)
    if (this.bulletAtlasSource) {
      const defBulletTex = this.bulletFrames[0][0];
      this.enemyBulletContainer = new ParticleContainer({
        texture: defBulletTex,
        dynamicProperties: {
          position: true,
          rotation: true,
          vertex: true,
          uvs: true,
          color: false,
        },
      });
      this.enemyBulletSlots = new Array(BULLET_PARTICLE_CAP);
      for (let i = 0; i < BULLET_PARTICLE_CAP; i++) {
        this.enemyBulletSlots[i] = new Particle({
          texture: defBulletTex,
          anchorX: 0.5,
          anchorY: 0.5,
        });
      }
      this.worldLayer.addChild(this.enemyBulletContainer);
    }

    // 13. Sparks ParticleContainer
    if (this.pickupAtlasSource && this.sparkFrames.length > 0) {
      const defSparkTex = this.sparkFrames[0];
      this.sparkContainer = new ParticleContainer({
        texture: defSparkTex,
        dynamicProperties: {
          position: true,
          rotation: true,
          vertex: true,
          uvs: true,
          color: false,
        },
      });
      this.sparkSlots = new Array(SPARK_PARTICLE_CAP);
      for (let i = 0; i < SPARK_PARTICLE_CAP; i++) {
        this.sparkSlots[i] = new Particle({
          texture: defSparkTex,
          anchorX: 0.5,
          anchorY: 0.5,
        });
      }
      this.worldLayer.addChild(this.sparkContainer);
    }

    // 14. Hitbox dot Sprite ALWAYS on top of enemy bullets
    this.hitboxDotSprite.texture = this.hitboxDotTex;
    this.hitboxDotSprite.anchor.set(0.5);
    this.hitboxDotSprite.visible = false;
    this.worldLayer.addChild(this.hitboxDotSprite);

    // 15. Bottom-edge ▼ BOSS indicator (fixed to screen root, outside shake)
    this.bossMarkerBgSprite.texture = this.bossMarkerTex;
    this.bossMarkerBgSprite.anchor.set(0.5, 1);
    this.bossMarkerBgSprite.x = 0;
    this.bossMarkerBgSprite.y = PLAYFIELD_HEIGHT - 1;

    this.bossMarkerText = new Text({
      text: '▼ BOSS',
      style: {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 10,
        fontWeight: '800',
        fill: 0xfde68a,
        letterSpacing: 1,
        dropShadow: {
          color: 0x000000,
          blur: 3,
          distance: 1,
          alpha: 0.9,
        },
      },
    });
    this.bossMarkerText.anchor.set(0.5, 1);
    this.bossMarkerText.x = 0;
    this.bossMarkerText.y = PLAYFIELD_HEIGHT - 3;

    this.bossMarkerContainer.addChild(this.bossMarkerBgSprite);
    this.bossMarkerContainer.addChild(this.bossMarkerText);
    this.bossMarkerContainer.visible = false;
    this.stageRoot.addChild(this.bossMarkerContainer);
  }

  // ---------------------------------------------------------------------------
  // Pre-Baked Bullet, Pickup & Spark Atlases
  // ---------------------------------------------------------------------------

  /**
   * Pre-bakes an 8 shapes × 9 colors high-contrast bullet atlas.
   * Every bullet features a pure white core + vivid glowing rim.
   */
  private buildBulletAtlas(): void {
    const cols = BULLET_SHAPES.length; // 8
    const rows = BULLET_COLORS.length; // 9
    const canvas = document.createElement('canvas');
    canvas.width = cols * BULLET_CELL;
    canvas.height = rows * BULLET_CELL;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    for (let r = 0; r < rows; r++) {
      const hex = BULLET_COLOR_HEX[r];
      const css = hexToCss(hex);
      const red = (hex >> 16) & 255;
      const green = (hex >> 8) & 255;
      const blue = hex & 255;

      for (let c = 0; c < cols; c++) {
        const cx = c * BULLET_CELL + BULLET_CELL * 0.5;
        const cy = r * BULLET_CELL + BULLET_CELL * 0.5;
        ctx.save();
        ctx.translate(cx, cy);

        // Soft outer aura
        const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, 21);
        aura.addColorStop(0, `rgba(${red},${green},${blue},0.85)`);
        aura.addColorStop(0.55, `rgba(${red},${green},${blue},0.32)`);
        aura.addColorStop(1, `rgba(${red},${green},${blue},0)`);
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();

        const shape = BULLET_SHAPES[c];
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        switch (shape) {
          case 'orb': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'rice': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(0.5, 0, 11.5, 4.4, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'kunai': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.moveTo(17, 0);
            ctx.lineTo(-2, -9.5);
            ctx.lineTo(-14, 0);
            ctx.lineTo(-2, 9.5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(12, 0);
            ctx.lineTo(-1, -5.2);
            ctx.lineTo(-9, 0);
            ctx.lineTo(-1, 5.2);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'star': {
            this.traceStar(ctx, 5, 15.5, 6.8);
            ctx.fillStyle = css;
            ctx.fill();
            this.traceStar(ctx, 5, 9.8, 4.4);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            break;
          }
          case 'butterfly': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.ellipse(3, -7.5, 10, 6.5, -0.45, 0, Math.PI * 2);
            ctx.ellipse(3, 7.5, 10, 6.5, 0.45, 0, Math.PI * 2);
            ctx.ellipse(-6, -5, 6.5, 4.2, 0.3, 0, Math.PI * 2);
            ctx.ellipse(-6, 5, 6.5, 4.2, -0.3, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(3, -6.5, 5.5, 3.2, -0.45, 0, Math.PI * 2);
            ctx.ellipse(3, 6.5, 5.5, 3.2, 0.45, 0, Math.PI * 2);
            ctx.ellipse(0, 0, 8, 2.6, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'scale': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.moveTo(16, 0);
            ctx.quadraticCurveTo(2, -13, -13, -9);
            ctx.lineTo(-7, 0);
            ctx.lineTo(-13, 9);
            ctx.quadraticCurveTo(2, 13, 16, 0);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(10.5, 0);
            ctx.quadraticCurveTo(1, -7, -8, -4.5);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-8, 4.5);
            ctx.quadraticCurveTo(1, 7, 10.5, 0);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'ring': {
            ctx.strokeStyle = css;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.stroke();
            break;
          }
          case 'needle': {
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.moveTo(20, 0);
            ctx.lineTo(-16, -4.5);
            ctx.lineTo(-19, 0);
            ctx.lineTo(-16, 4.5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(17, 0);
            ctx.lineTo(-13, -2.1);
            ctx.lineTo(-15, 0);
            ctx.lineTo(-13, 2.1);
            ctx.closePath();
            ctx.fill();
            break;
          }
        }

        ctx.restore();
      }
    }

    this.bulletAtlasSource = new CanvasSource({
      resource: canvas,
      scaleMode: 'linear',
    });

    this.bulletFrames = [];
    for (let c = 0; c < cols; c++) {
      const colFrames: Texture[] = [];
      for (let r = 0; r < rows; r++) {
        colFrames.push(
          new Texture({
            source: this.bulletAtlasSource,
            frame: new Rectangle(
              c * BULLET_CELL,
              r * BULLET_CELL,
              BULLET_CELL,
              BULLET_CELL,
            ),
          }),
        );
      }
      this.bulletFrames.push(colFrames);
    }

    this.playerBulletFrames = [
      this.bulletFrames[1][4], // Normal -> cyan rice
      this.bulletFrames[3][7], // Homing -> pink star
      this.bulletFrames[7][4], // LaserNeedle -> cyan needle
      this.bulletFrames[5][2], // CrescentLance -> gold scale
    ];
  }

  private traceStar(
    ctx: CanvasRenderingContext2D,
    points: number,
    outerR: number,
    innerR: number,
  ): void {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / points - Math.PI * 0.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /**
   * Pre-bakes pickup icons (7 kinds: Small P, Point, Faith, Life, Bomb, Big P, [H] Zero-Day Hack Shard)
   * and colored sparks (9 colors) on a single shared canvas atlas.
   */
  private buildPickupAndSparkAtlas(): void {
    const cell = 36;
    const pickupCount = 7;
    const totalCols = pickupCount + BULLET_COLORS.length;
    const canvas = document.createElement('canvas');
    canvas.width = totalCols * cell;
    canvas.height = cell;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawBox = (
      col: number,
      fill: string,
      border: string,
      label: string,
      shape: 'square' | 'big_square' | 'diamond' | 'butterfly' | 'heart' | 'star' | 'hex',
    ) => {
      const cx = col * cell + cell * 0.5;
      const cy = cell * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = border;
      ctx.shadowBlur = shape === 'big_square' || shape === 'hex' ? 9 : 6;

      if (shape === 'square') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-10, -10, 20, 20, 4);
        ctx.fill();
        ctx.stroke();
      } else if (shape === 'big_square') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-13.5, -13.5, 27, 27, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-10.5, -10.5, 21, 21, 3.5);
        ctx.stroke();
      } else if (shape === 'hex') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          const px = Math.cos(a) * 12.5;
          const py = Math.sin(a) * 12.5;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (shape === 'diamond') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 12);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (shape === 'butterfly') {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(-5, -4, 6, 4.5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(5, -4, 6, 4.5, 0.4, 0, Math.PI * 2);
        ctx.ellipse(-4, 4, 4.5, 3.5, 0.3, 0, Math.PI * 2);
        ctx.ellipse(4, 4, 4.5, 3.5, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'heart') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.bezierCurveTo(-14, 1, -12, -11, 0, -5);
        ctx.bezierCurveTo(12, -11, 14, 1, 0, 10);
        ctx.fill();
        ctx.stroke();
      } else {
        this.traceStar(ctx, 5, 12, 5.5);
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
      }

      if (label) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 0.5);
      }
      ctx.restore();
    };

    drawBox(PickupKind.Power, '#dc2626', '#fca5a5', 'P', 'square');
    drawBox(PickupKind.Point, '#2563eb', '#93c5fd', '點', 'diamond');
    drawBox(PickupKind.Faith, '#f59e0b', '#fef08a', '', 'butterfly');
    drawBox(PickupKind.LifeFrag, '#ec4899', '#fbcfe8', '♥', 'heart');
    drawBox(PickupKind.BombFrag, '#10b981', '#a7f3d0', 'B', 'star');
    drawBox(PickupKind.BigPower, '#b91c1c', '#fde047', 'P', 'big_square');
    drawBox(PickupKind.HackShard, '#0f766e', '#5eead4', 'H', 'hex');

    for (let i = 0; i < BULLET_COLORS.length; i++) {
      const col = pickupCount + i;
      const cx = col * cell + cell * 0.5;
      const cy = cell * 0.5;
      const hex = BULLET_COLOR_HEX[i];
      const r = (hex >> 16) & 255;
      const g = (hex >> 8) & 255;
      const b = hex & 255;
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, `rgba(${r},${g},${b},0.95)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    this.pickupAtlasSource = new CanvasSource({
      resource: canvas,
      scaleMode: 'linear',
    });

    this.pickupFrames = [];
    for (let i = 0; i < pickupCount; i++) {
      this.pickupFrames.push(
        new Texture({
          source: this.pickupAtlasSource,
          frame: new Rectangle(i * cell, 0, cell, cell),
        }),
      );
    }

    this.sparkFrames = [];
    for (let i = 0; i < BULLET_COLORS.length; i++) {
      this.sparkFrames.push(
        new Texture({
          source: this.pickupAtlasSource,
          frame: new Rectangle((pickupCount + i) * cell, 0, cell, cell),
        }),
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Zero-404 Manifest Loaders (Stage Backgrounds, Spellcard Mandala, Bosses)
  // ---------------------------------------------------------------------------

  /**
   * Loads ./backgrounds/manifest.json ONCE — zero 404s; keeps procedural fallback until WebP decodes.
   */
  private loadBackgroundManifestOnce(): void {
    if (this.bgManifestRequested) return;
    this.bgManifestRequested = true;
    fetch('./backgrounds/manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: BackgroundManifest | null) => {
        if (this.destroyed) return;
        this.bgManifest = json ?? {};
        if (this.bgManifest.spellcard) {
          this.loadSpellMandalaWebp(this.bgManifest.spellcard);
        }
        if (this.currentStageIndex > 0) {
          this.requestStageWebp(this.currentStageIndex);
        }
      })
      .catch(() => {
        this.bgManifest = {};
      });
  }

  private loadSpellMandalaWebp(url: string): void {
    if (this.spellMandalaLoading || this.spellMandalaWebpTexture) return;
    this.spellMandalaLoading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const tex = new Texture({
        source: new ImageSource({ resource: img, scaleMode: 'linear' }),
      });
      this.spellMandalaWebpTexture = tex;
      this.spellMandalaLoading = false;
      this.applySpellMandalaTexture(tex);
    };
    img.onerror = () => {
      this.spellMandalaLoading = false;
    };
    img.src = url;
  }

  private applySpellMandalaTexture(tex: Texture): void {
    this.spellMandalaSprite.texture = tex;
    const minDim = Math.max(1, Math.min(tex.width, tex.height));
    const scale = SPELL_MANDALA_TARGET_SIZE / minDim;
    this.spellMandalaSprite.scale.set(scale);
  }

  private requestStageWebp(stageIndex: number): void {
    if (
      this.stageWebpTextures.has(stageIndex) ||
      this.stageWebpLoading.has(stageIndex)
    ) {
      return;
    }
    const url = this.bgManifest?.stages?.[String(stageIndex)];
    if (!url) return;

    this.stageWebpLoading.add(stageIndex);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const tex = new Texture({
        source: new ImageSource({ resource: img, scaleMode: 'linear' }),
      });
      this.stageWebpTextures.set(stageIndex, tex);
      this.stageWebpLoading.delete(stageIndex);
      if (this.currentStageIndex === stageIndex) {
        this.applyStageBackdropTexture(tex, `webp:${stageIndex}`);
      }
    };
    img.onerror = () => {
      this.stageWebpLoading.delete(stageIndex);
    };
    img.src = url;
  }

  private applyStageBackdropTexture(tex: Texture, key: string): void {
    if (this.appliedBgKey === key) return;
    this.appliedBgKey = key;

    const w = Math.max(1, tex.width);
    const h = Math.max(1, tex.height);
    const scale = BG_TARGET_WIDTH / w;
    // Slight 0.1% vertical pad prevents bilinear hairline seams between mirrored tiles
    const scaleY = scale * 1.001;
    this.bgTileHeight = Math.max(PLAYFIELD_HEIGHT, h * scale);

    this.bgTileA.texture = tex;
    this.bgTileB.texture = tex;
    this.bgTileA.scale.set(scale, scaleY);
    this.bgTileB.scale.set(scale, -scaleY);
  }

  /**
   * Ensures the current stage has a seamlessly mirrorable backdrop texture
   * (procedural fallback immediately, upgraded seamlessly when stage WebP finishes loading).
   */
  private ensureStageBackdrop(stage: DanmakuStageDef): void {
    if (this.currentStageId !== stage.id) {
      this.currentStageId = stage.id;
      this.currentStageIndex = stage.index;

      // Tint Layer 2 atmospheric parallax motes to stage accent glow
      const glowHex = parseHexColor(stage.theme.accentGlow, 0xfde68a);
      for (let i = 0; i < this.motes.length; i++) {
        this.motes[i].sprite.tint = glowHex;
      }

      // Immediately apply cached WebP if ready, otherwise procedural fallback + async load
      const cachedWebp = this.stageWebpTextures.get(stage.index);
      if (cachedWebp) {
        this.applyStageBackdropTexture(cachedWebp, `webp:${stage.index}`);
      } else {
        let fallback = this.stageProceduralTextures.get(stage.id);
        if (!fallback) {
          fallback = this.bakeProceduralStageFallback(stage);
          this.stageProceduralTextures.set(stage.id, fallback);
        }
        this.applyStageBackdropTexture(fallback, `proc:${stage.id}`);
        if (stage.index <= 5) {
          this.requestStageWebp(stage.index);
        }
      }
    } else if (
      this.appliedBgKey !== `webp:${stage.index}` &&
      this.stageWebpTextures.has(stage.index)
    ) {
      const webp = this.stageWebpTextures.get(stage.index);
      if (webp) {
        this.applyStageBackdropTexture(webp, `webp:${stage.index}`);
      }
    }
  }

  /**
   * Pre-bakes a crisp 624×1066 vertical-symmetric stage fallback texture ONCE per stage
   * so mirrored vertical parallax works cleanly before the WebP decodes.
   */
  private bakeProceduralStageFallback(stage: DanmakuStageDef): Texture {
    const w = BG_TARGET_WIDTH;
    const h = 1066;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Vertically symmetric gradient so mirrored top/bottom seams match seamlessly
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, stage.theme.bgTop);
      grad.addColorStop(0.5, stage.theme.bgBottom);
      grad.addColorStop(1, stage.theme.bgTop);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle central vertical corridor glow
      const cx = w * 0.5;
      const corridor = ctx.createLinearGradient(0, 0, w, 0);
      corridor.addColorStop(0, 'rgba(0,0,0,0.28)');
      corridor.addColorStop(0.5, `${stage.theme.accentGlow}22`);
      corridor.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = corridor;
      ctx.fillRect(0, 0, w, h);

      // Crisp baked architectural guide grid
      ctx.strokeStyle = `${stage.theme.gridColor}40`;
      ctx.lineWidth = 1;
      for (let x = 44; x < w; x += 54) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 54) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Baked star/dust specks
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      for (let i = 0; i < 80; i++) {
        const sx = (i * 197 + stage.index * 53) % w;
        const sy = (i * 311 + stage.index * 91) % h;
        const sr = i % 3 === 0 ? 1.6 : 0.9;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      void cx;
    }

    return new Texture({
      source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }),
    });
  }

  /**
   * Loads ./sprites/bosses/manifest.json ONCE — zero 404s when v4 custom art assets are pending!
   * Supports v4 keys: `fullSprites` (2D full-body Bosses), `playerBack` (top-down rear-facing players),
   * `auraCircle`, `auraFlame`, and `hackShard`.
   */
  private loadBossManifestOnce(): void {
    if (this.bossManifestRequested) return;
    this.bossManifestRequested = true;
    fetch('./sprites/bosses/manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            sprites?: Record<string, string>;
            fullSprites?: Record<string, string>;
            playerBack?: Record<string, string>;
            auraCircle?: string;
            auraFlame?: string;
            hackShard?: string;
          } | null,
        ) => {
          if (this.destroyed) return;
          this.bossManifest = json?.sprites ?? {};
          this.v4FullBossManifest = json?.fullSprites ?? {};
          this.v4PlayerBackManifest = json?.playerBack ?? {};

          // Upgrade player texture immediately if rear-facing sprite is declared
          if (this.currentPlayerCharId && !this.currentPlayerIsBack) {
            const backUrl = this.v4PlayerBackManifest[this.currentPlayerCharId];
            if (backUrl) {
              this.loadPlayerSpriteUrl(
                this.currentPlayerCharId as PlayableGirlId,
                backUrl,
                true,
              );
            }
          }

          // Upgrade Boss Magic Circle Aura texture if provided by Game Artist
          if (json?.auraCircle) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (this.destroyed) return;
              const tex = new Texture({
                source: new ImageSource({ resource: img, scaleMode: 'linear' }),
              });
              this.customAuraTextures.push(tex);
              this.bossMagicTex = tex;
              this.bossMagicSprite.texture = tex;
            };
            img.src = json.auraCircle;
          }

          // Upgrade Boss Spirit Flame Aura texture if provided by Game Artist
          if (json?.auraFlame) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (this.destroyed) return;
              const tex = new Texture({
                source: new ImageSource({ resource: img, scaleMode: 'linear' }),
              });
              this.customAuraTextures.push(tex);
              this.bossFlameTex = tex;
              this.bossFlameSprite.texture = tex;
            };
            img.src = json.auraFlame;
          }

          // Upgrade [H] Hack Shard pickup icon inside pickupAtlas if provided
          if (json?.hackShard && this.pickupAtlasSource) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (this.destroyed || !this.pickupAtlasSource) return;
              const canvas = this.pickupAtlasSource.resource as HTMLCanvasElement;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                const cell = 36;
                const x0 = PickupKind.HackShard * cell;
                ctx.clearRect(x0, 0, cell, cell);
                ctx.drawImage(img, x0 + 2, 2, cell - 4, cell - 4);
                this.pickupAtlasSource.update();
              }
            };
            img.src = json.hackShard;
          }
        },
      )
      .catch(() => {
        this.bossManifest = {};
        this.v4FullBossManifest = {};
        this.v4PlayerBackManifest = {};
      });
  }

  private loadDeepSeekSprite(): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const src = new ImageSource({ resource: img });
      this.deepseekTexture = new Texture({ source: src });
      this.cageSprite.texture = this.deepseekTexture;
      const maxDim = Math.max(img.width, img.height) || 1;
      const scale = 56 / maxDim;
      this.cageSprite.scale.set(scale);
    };
    img.src = './sprites/deepseek-chibi.webp';
  }

  private ensurePlayerTexture(charId: PlayableGirlId): void {
    const backUrl = this.v4PlayerBackManifest?.[charId];
    if (this.currentPlayerCharId === charId && (!backUrl || this.currentPlayerIsBack)) {
      return;
    }
    this.currentPlayerCharId = charId;

    const cacheKey = backUrl ? `back:${charId}` : charId;
    const cached = this.playerTextureCache.get(cacheKey);
    if (cached) {
      this.currentPlayerIsBack = Boolean(backUrl);
      this.applyPlayerTexture(cached, Boolean(backUrl));
      return;
    }

    if (!this.playerTextureCache.has(charId)) {
      const fallback = this.createProceduralPlayerFallback(charId);
      this.playerTextureCache.set(charId, fallback);
      this.applyPlayerTexture(fallback, false);
    }

    if (backUrl) {
      this.loadPlayerSpriteUrl(charId, backUrl, true);
    } else {
      this.loadPlayerSpriteUrl(charId, `./sprites/${charId}-chibi.webp`, false);
    }
  }

  private loadPlayerSpriteUrl(
    charId: PlayableGirlId,
    url: string,
    isBack: boolean,
  ): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const tex = new Texture({ source: new ImageSource({ resource: img }) });
      const key = isBack ? `back:${charId}` : charId;
      this.playerTextureCache.set(key, tex);
      if (this.currentPlayerCharId === charId) {
        this.currentPlayerIsBack = isBack;
        this.applyPlayerTexture(tex, isBack);
      }
    };
    img.onerror = () => {
      if (isBack && !this.destroyed) {
        this.loadPlayerSpriteUrl(charId, `./sprites/${charId}-chibi.webp`, false);
      }
    };
    img.src = url;
  }

  private applyPlayerTexture(tex: Texture, isBackView = false): void {
    this.playerSprite.texture = tex;
    const w = tex.width || 64;
    const h = tex.height || 64;
    const targetH = isBackView ? 64 : 58;
    const scale = targetH / Math.max(w, h);
    this.playerSprite.scale.set(scale);
  }

  private createProceduralPlayerFallback(charId: PlayableGirlId): Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const color =
        charId === 'gemini'
          ? '#a78bfa'
          : charId === 'chatgpt'
            ? '#e2e8f0'
            : '#f59e0b';
      ctx.translate(48, 48);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    return new Texture({ source: new CanvasSource({ resource: canvas }) });
  }

  private ensureBossTexture(boss: RenderBossState): void {
    const key = boss.spriteKey || boss.id;

    // Prefer v4 2D full-body floating Boss sprite (`fullSprites`) over legacy medallion (`sprites`)
    const fullUrl = this.v4FullBossManifest?.[key];
    const manifestUrl = fullUrl || this.bossManifest?.[key];
    const cacheKey = fullUrl ? `full:${key}` : `legacy:${key}`;
    if (manifestUrl) {
      const custom = this.customBossTextures.get(cacheKey);
      if (custom) {
        if (this.currentBossKey !== cacheKey) {
          this.currentBossKey = cacheKey;
          const isFull = this.customBossIsFullBody.has(cacheKey);
          this.applyBossTexture(custom, isFull ? 116 : 92);
        }
        return;
      }
      if (!this.customBossLoading.has(cacheKey)) {
        this.customBossLoading.add(cacheKey);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this.destroyed) return;
          const tex = new Texture({ source: new ImageSource({ resource: img }) });
          this.customBossTextures.set(cacheKey, tex);
          if (fullUrl) this.customBossIsFullBody.add(cacheKey);
          this.customBossLoading.delete(cacheKey);
        };
        img.onerror = () => {
          this.customBossLoading.delete(cacheKey);
        };
        img.src = manifestUrl;
      }
    }

    const procKey = `proc:${boss.id}`;
    if (this.currentBossKey === procKey) return;
    this.currentBossKey = procKey;

    let tex = this.proceduralBossTextures.get(boss.id);
    if (!tex) {
      tex = this.createCeoBossEmblemTexture(boss.id, boss.bossColor, boss.accentColor);
      this.proceduralBossTextures.set(boss.id, tex);
    }
    this.applyBossTexture(tex, 96);
  }

  private applyBossTexture(tex: Texture, targetSize: number): void {
    this.currentBossTargetSize = targetSize;
    this.bossSprite.texture = tex;
    const maxDim = Math.max(tex.width, tex.height) || targetSize;
    const scale = targetSize / maxDim;
    this.bossSprite.scale.set(scale);
  }

  /**
   * Renders unmistakable stylized anime-emblem CEO boss silhouettes per CEO.
   */
  private createCeoBossEmblemTexture(
    bossId: BossCeoId,
    primaryCss: string,
    accentCss: string,
  ): Texture {
    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return Texture.EMPTY;
    }

    ctx.translate(size * 0.5, size * 0.5);

    const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 74);
    halo.addColorStop(0, `${accentCss}88`);
    halo.addColorStop(0.65, `${primaryCss}44`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (bossId) {
      case 'jensen_huang': {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(44, -18);
        ctx.lineTo(36, 44);
        ctx.lineTo(0, 56);
        ctx.lineTo(-36, 44);
        ctx.lineTo(-44, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(-36, -14);
        ctx.lineTo(-8, 12);
        ctx.lineTo(-28, 34);
        ctx.closePath();
        ctx.moveTo(36, -14);
        ctx.lineTo(8, 12);
        ctx.lineTo(28, 34);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-16, -16, 32, 32);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-16, -16, 32, 32);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'mark_zuckerberg': {
        ctx.fillStyle = '#0c1b3a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.bezierCurveTo(-28, -22, -4, -22, 0, 0);
        ctx.bezierCurveTo(4, 22, 28, 22, 28, 0);
        ctx.bezierCurveTo(28, -22, 4, -22, 0, 0);
        ctx.bezierCurveTo(-4, 22, -28, 22, -28, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        break;
      }

      case 'elon_musk': {
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(24, -10);
        ctx.lineTo(44, 34);
        ctx.lineTo(14, 24);
        ctx.lineTo(0, 50);
        ctx.lineTo(-14, 24);
        ctx.lineTo(-44, 34);
        ctx.lineTo(-24, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-26, -24);
        ctx.lineTo(26, 26);
        ctx.moveTo(26, -24);
        ctx.lineTo(-26, 26);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        break;
      }

      case 'sam_altman': {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#67e8f9';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-12, -36, 24, 32, 11);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'dario_amodei': {
        ctx.fillStyle = '#241410';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 4.5;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rIn = 12;
          const rOut = i % 2 === 0 ? 44 : 33;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
          ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
          ctx.stroke();
        }

        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3;
        ctx.stroke();
        break;
      }

      case 'dark_deepseek': {
        // AGI-Corrupted Dark DeepSeek Abyssal Singularity Emblem (crimson-obsidian whale sigil)
        ctx.fillStyle = '#120312';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Corrupted rotating crimson-cyan binary data arcs
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 42, -0.4, 2.3);
        ctx.stroke();
        ctx.strokeStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(0, 0, 42, Math.PI - 0.4, Math.PI + 2.3);
        ctx.stroke();

        // Stylized Dark Abyssal Whale silhouette inside the sigil
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-26, 2);
        ctx.quadraticCurveTo(-4, -26, 26, -2);
        ctx.quadraticCurveTo(2, 24, -26, 8);
        ctx.lineTo(-40, 18);
        ctx.lineTo(-33, 4);
        ctx.lineTo(-40, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Piercing crimson corrupted AGI eye
        ctx.fillStyle = '#ff1e56';
        ctx.beginPath();
        ctx.arc(10, -3, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(10, -3, 2.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    return new Texture({
      source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }),
    });
  }

  // ---------------------------------------------------------------------------
  // Per-Frame Render Loop (ZERO per-frame Graphics rebuilds except single overlayGfx)
  // ---------------------------------------------------------------------------

  public render(frame: DanmakuRenderFrame): void {
    if (this.destroyed) return;

    this.ensureStageBackdrop(frame.stage);
    this.ensurePlayerTexture(frame.player.charId);
    if (frame.boss && !frame.boss.defeated) {
      this.ensureBossTexture(frame.boss);
    }

    // Ultra-fast Native Canvas2D Backend (locked 60 FPS on Linux Chrome / SwiftShader / software GPU!)
    if (this.fastCanvas2D && this.canvas2dAssets) {
      const a = this.canvas2dAssets;
      a.bossMagic = this.bossMagicTex.source.resource as CanvasImageSource;
      a.bossFlame = this.bossFlameTex.source.resource as CanvasImageSource;
      a.spellMandala = this.spellMandalaSprite.texture.source.resource as CanvasImageSource;
      a.stageBackdrop =
        this.bgTileA.texture !== Texture.EMPTY
          ? (this.bgTileA.texture.source.resource as CanvasImageSource)
          : null;
      a.playerSprite =
        this.playerSprite.texture !== Texture.EMPTY
          ? (this.playerSprite.texture.source.resource as CanvasImageSource)
          : null;
      a.playerIsBack = this.currentPlayerIsBack;
      a.bossSprite =
        this.bossSprite.texture !== Texture.EMPTY
          ? (this.bossSprite.texture.source.resource as CanvasImageSource)
          : null;
      a.bossTargetSize = this.currentBossTargetSize;
      a.deepseekSprite = this.deepseekTexture
        ? (this.deepseekTexture.source.resource as CanvasImageSource)
        : null;
      this.fastCanvas2D.render(frame, a);
      return;
    }

    if (!this.renderer) return;

    // Adaptive slow-GPU watchdog: if WebGL/WebGPU runs <24 FPS for 45 consecutive frames (not forced),
    // hot-swap seamlessly to FastCanvas2DRenderer!
    const nowWall = performance.now();
    if (!this.backendForced && this.lastRenderWallMs > 0) {
      const wallDt = nowWall - this.lastRenderWallMs;
      if (wallDt > 42 && wallDt < 600) {
        this.slowFrameCount += 1;
        this.slowFrameMsSum += wallDt;
        if (this.slowFrameCount >= 45 && this.slowFrameMsSum / this.slowFrameCount > 42) {
          this.hotSwapToFastCanvas2D();
          if (this.fastCanvas2D && this.canvas2dAssets) {
            this.render(frame);
            return;
          }
        }
      } else if (wallDt <= 30) {
        this.slowFrameCount = 0;
        this.slowFrameMsSum = 0;
      }
    }
    this.lastRenderWallMs = nowWall;

    const rawDt = frame.elapsed - this.lastElapsed;
    const dt = rawDt >= 0 && rawDt < 0.25 ? rawDt : 1 / 60;
    this.lastElapsed = frame.elapsed;

    // Subtle comfort micro-shake (clamped to ±2px, zero rotation!)
    this.worldLayer.x = Math.max(-2, Math.min(2, frame.shakeX));
    this.worldLayer.y = Math.max(-2, Math.min(2, frame.shakeY));

    this.updateParallaxBackground(frame, dt);
    this.updateSpellCardMandala(frame, dt);
    this.updatePocLine(frame);
    this.updatePrincessCage(frame);
    const bossY = this.updateBossAndMagicCircle(frame);
    this.updateMinions(frame);
    this.updateDynamicOverlay(frame, bossY);
    this.updateWarningLaserSprites(frame);
    this.updatePlayer(frame);

    // High-throughput ParticleContainers
    this.syncPlayerBullets(frame.playerBullets, frame.playerBulletAlpha);
    this.syncPickups(frame.pickups, frame.elapsed);
    this.syncEnemyBullets(frame.enemyBullets);
    this.syncSparks(frame.sparks);

    // Hitbox dot ALWAYS on top of bullets
    this.updateHitboxSprite(frame);

    this.renderer.render(this.stageRoot);
  }

  /**
   * Layer 1 (mirrored vertical parallax stage backdrop + ±10px horizontal sway)
   * & Layer 2 (28 fast-drifting atmospheric parallax motes).
   */
  private updateParallaxBackground(frame: DanmakuRenderFrame, dt: number): void {
    // Subtle ±10px horizontal parallax sway tracking player X
    const targetSway = -((frame.player.x / PLAYFIELD_WIDTH) - 0.5) * 20;
    this.bgSwayX += (targetSway - this.bgSwayX) * Math.min(1, dt * 6);
    const centerX = PLAYFIELD_WIDTH * 0.5 + this.bgSwayX;

    // Seamless mirrored vertical scroll (period = 2 * tileH; A normal, B vertically flipped)
    const tileH = this.bgTileHeight;
    const period = tileH * 2;
    const offset = (((frame.scrollY * 0.65) % period) + period) % period;

    let yATop = offset;
    if (yATop >= PLAYFIELD_HEIGHT) yATop -= period;

    let yBTop = (offset + tileH) % period;
    if (yBTop >= PLAYFIELD_HEIGHT) yBTop -= period;

    this.bgTileA.x = centerX;
    this.bgTileA.y = yATop + tileH * 0.5;
    this.bgTileB.x = centerX;
    this.bgTileB.y = yBTop + tileH * 0.5;

    // Layer 2: Atmospheric foreground parallax motes (1.6×–2.4× faster drift)
    const wrapH = PLAYFIELD_HEIGHT + 32;
    const wrapW = PLAYFIELD_WIDTH + 32;
    const scrollY = frame.scrollY;
    const elapsed = frame.elapsed;
    const swayOffset = this.bgSwayX * 1.6;

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const y = (((m.baseY + scrollY * m.speedMult) % wrapH) + wrapH) % wrapH - 16;
      const rawX =
        m.baseX + Math.sin(elapsed * m.swayFreq + m.phase) * m.swayAmp + swayOffset;
      const x = (((rawX + 16) % wrapW) + wrapW) % wrapW - 16;
      m.sprite.x = x;
      m.sprite.y = y;
    }
  }

  /**
   * Boss Spell Card rotating brass astrolabe mandala (spellcard_bg.webp) + dark contrast scrim.
   */
  private updateSpellCardMandala(frame: DanmakuRenderFrame, dt: number): void {
    const isSpell = Boolean(frame.boss && !frame.boss.defeated && frame.boss.isSpell);
    const targetAlpha = isSpell ? 0.84 : 0;

    this.spellMandalaAlpha +=
      (targetAlpha - this.spellMandalaAlpha) * Math.min(1, dt * 4.5);

    if (this.spellMandalaAlpha < 0.005 && targetAlpha === 0) {
      this.spellMandalaAlpha = 0;
      this.spellMandalaSprite.visible = false;
      this.spellContrastScrimSprite.visible = false;
      return;
    }

    this.spellMandalaSprite.visible = true;
    this.spellMandalaSprite.alpha = this.spellMandalaAlpha;
    this.spellMandalaSprite.rotation += 0.22 * dt;

    this.spellContrastScrimSprite.visible = true;
    const norm = this.spellMandalaAlpha / 0.84;
    this.spellContrastScrimSprite.alpha =
      norm * (0.28 + Math.sin(frame.elapsed * 2.4) * 0.035);
  }

  private updatePocLine(frame: DanmakuRenderFrame): void {
    this.pocLineSprite.alpha = frame.player.y < 235 ? 0.42 : 0.15;
  }

  private updatePrincessCage(frame: DanmakuRenderFrame): void {
    const show = frame.stage.index === 5 && !frame.princessCageBroken;
    this.cageContainer.visible = show;
    if (!show) return;

    this.cageContainer.x = PLAYFIELD_WIDTH * 0.5;
    this.cageContainer.y = 62 + Math.sin(frame.elapsed * 2.1) * 5;
    const pulseScale = 0.54 + Math.sin(frame.elapsed * 2.6) * 0.025;
    this.cageGlowSprite.scale.set(pulseScale);
    this.cageGlowSprite.alpha = 0.84 + Math.sin(frame.elapsed * 3.4) * 0.12;
    this.cageGlowSprite.rotation = Math.sin(frame.elapsed * 1.1) * 0.05;
  }

  private updateBossAndMagicCircle(frame: DanmakuRenderFrame): number {
    const boss = frame.boss;
    if (!boss || boss.defeated) {
      this.bossContainer.visible = false;
      this.bossMagicSprite.visible = false;
      this.bossFlameSprite.visible = false;
      this.bossMarkerContainer.visible = false;
      return 0;
    }

    this.ensureBossTexture(boss);
    const bossY = boss.y + Math.sin(frame.elapsed * 3.1) * 4.5;

    this.bossContainer.visible = true;
    this.bossContainer.x = boss.x;
    this.bossContainer.y = bossY;
    this.bossSprite.rotation = Math.sin(frame.elapsed * 1.9) * 0.035;
    this.bossSprite.tint = boss.hitFlash > 0 ? 0xffd1d1 : 0xffffff;

    // Dual-Layer Dynamic Boss Aura:
    // 1) Character-tinted rising spirit flame aura behind Boss (flares intensely during Spell Cards!)
    const bossHex = parseHexColor(boss.bossColor, 0x38bdf8);
    const accentHex = parseHexColor(boss.accentColor, 0xfde68a);
    const flameTexDim = Math.max(1, this.bossFlameSprite.texture.width || 256);
    const flameBase = (boss.isSpell ? 184 : 136) / flameTexDim;
    const flameBreathX = 1 + Math.sin(frame.elapsed * 5.2) * 0.06;
    const flameBreathY = 1 + Math.cos(frame.elapsed * 6.8) * 0.09;
    this.bossFlameSprite.visible = true;
    this.bossFlameSprite.x = boss.x;
    this.bossFlameSprite.y = bossY + 10;
    this.bossFlameSprite.scale.set(flameBase * flameBreathX, flameBase * flameBreathY);
    this.bossFlameSprite.tint = boss.isSpell ? accentHex : bossHex;
    this.bossFlameSprite.alpha = boss.isSpell
      ? 0.72 + Math.sin(frame.elapsed * 7.5) * 0.1
      : 0.44 + Math.sin(frame.elapsed * 4.4) * 0.07;

    // 2) Rotating luminous Magic Circle behind Boss (expands & accelerates during Spell Cards!)
    const magicTexDim = Math.max(1, this.bossMagicSprite.texture.width || 256);
    const magicDiameter = boss.isSpell
      ? 204 + Math.sin(frame.elapsed * 4.2) * 10
      : 146;
    this.bossMagicSprite.visible = true;
    this.bossMagicSprite.x = boss.x;
    this.bossMagicSprite.y = bossY;
    this.bossMagicSprite.rotation = frame.elapsed * (boss.isSpell ? 1.15 : 0.55);
    this.bossMagicSprite.scale.set(magicDiameter / magicTexDim);
    this.bossMagicSprite.tint = accentHex;
    this.bossMagicSprite.alpha = boss.isSpell ? 0.84 : 0.46;

    // Bottom-edge ▼ BOSS indicator pill — single pre-baked Sprite + cached Text
    this.bossMarkerContainer.visible = true;
    this.bossMarkerContainer.x = Math.max(
      34,
      Math.min(PLAYFIELD_WIDTH - 34, boss.x),
    );
    this.bossMarkerBgSprite.tint = accentHex;

    return bossY;
  }

  /**
   * Renders up to 64 active minions using pre-allocated Sprites & pre-baked kind textures.
   * ZERO Graphics.clear() calls!
   */
  private updateMinions(frame: DanmakuRenderFrame): void {
    const list = frame.minions;
    const count = Math.min(list.length, MINION_SPRITE_CAP);
    let hpBarIdx = 0;

    for (let i = 0; i < count; i++) {
      const m = list[i];
      const sp = this.minionSprites[i];
      sp.visible = true;
      sp.x = m.x;
      sp.y = m.y;

      const targetTex = this.minionTextures[m.kind] ?? this.minionTextures.drone;
      if (sp.texture !== targetTex) {
        sp.texture = targetTex;
      }

      const baseR = m.kind === 'midboss' ? 30 : 20;
      const pulse =
        m.kind === 'bloomer' ? 1 + Math.sin(m.age * 6) * 0.06 : 1;
      sp.scale.set((m.radius / baseR) * pulse);
      sp.tint = m.hitFlash > 0 ? 0xffffff : m.colorHex;

      if (m.kind === 'midboss') {
        sp.rotation = m.age * 1.4;
      } else if (m.kind === 'turret') {
        sp.rotation = Math.PI * 0.25 + m.age * 0.8;
      } else if (m.kind === 'spiraler') {
        sp.rotation = m.age * 3.2;
      } else if (m.kind === 'bloomer') {
        sp.rotation = m.age * 0.9;
      } else if (m.kind === 'sniper') {
        sp.rotation = Math.sin(m.age * 3) * 0.08;
      } else if (m.kind === 'crawler') {
        sp.rotation = Math.sin(m.age * 4) * 0.18;
      } else {
        sp.rotation = 0;
      }

      // Tiny HP bar for tough minions / midboss using pre-allocated Texture.WHITE sprites
      if (m.maxHp >= 60 && m.hp < m.maxHp && hpBarIdx < MINION_HP_BAR_CAP) {
        const slot = this.minionHpBars[hpBarIdx++];
        const bw = m.radius * 2.2;
        const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
        const bx = m.x - bw * 0.5;
        const by = m.y - m.radius - 9;

        slot.bg.visible = true;
        slot.bg.x = bx;
        slot.bg.y = by;
        slot.bg.width = bw;
        slot.bg.height = 3.5;

        slot.fill.visible = true;
        slot.fill.x = bx;
        slot.fill.y = by;
        slot.fill.width = Math.max(1, bw * ratio);
        slot.fill.height = 3.5;
      }
    }

    for (let i = count; i < MINION_SPRITE_CAP; i++) {
      this.minionSprites[i].visible = false;
    }
    for (let i = hpBarIdx; i < MINION_HP_BAR_CAP; i++) {
      this.minionHpBars[i].bg.visible = false;
      this.minionHpBars[i].fill.visible = false;
    }
  }

  /**
   * The ONLY PIXI.Graphics object redrawn on demand (Boss HP arc + Bomb / Hack shockwaves).
   * Warning Lasers are rendered via pooled Sprites in updateWarningLaserSprites() — ZERO tessellation!
   */
  private updateDynamicOverlay(frame: DanmakuRenderFrame, bossY: number): void {
    const boss = frame.boss && !frame.boss.defeated ? frame.boss : null;
    const bombActive = frame.bomb.active;
    const hackWave = frame.hackBypassWave && frame.hackBypassWave.active ? frame.hackBypassWave : null;

    if (!boss && !bombActive && !hackWave) {
      this.overlayGfx.visible = false;
      return;
    }

    const g = this.overlayGfx;
    g.visible = true;
    g.clear();

    // 1. Boss circular HP arc
    if (boss) {
      const hpRatio =
        boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
      const ringR = 58;
      g.setStrokeStyle({ width: 5, color: 0x0f172a, alpha: 0.68 });
      g.circle(boss.x, bossY, ringR);
      g.stroke();

      if (hpRatio > 0) {
        const startAngle = -Math.PI * 0.5;
        const endAngle = startAngle + Math.PI * 2 * hpRatio;
        const ringColor = boss.isSpell ? 0xfbbf24 : 0x38bdf8;
        g.setStrokeStyle({ width: 3.8, color: ringColor, alpha: 0.95 });
        g.moveTo(
          boss.x + Math.cos(startAngle) * ringR,
          bossY + Math.sin(startAngle) * ringR,
        );
        g.arc(boss.x, bossY, ringR, startAngle, endAngle);
        g.stroke();
      }
    }

    // 2. Active Bomb expanding shockwave ring
    if (bombActive) {
      const { x, y, radius, alpha, colorHex } = frame.bomb;
      g.circle(x, y, radius).fill({ color: colorHex, alpha: alpha * 0.16 });
      g.setStrokeStyle({ width: 5, color: colorHex, alpha: alpha * 0.9 });
      g.circle(x, y, radius);
      g.stroke();

      g.setStrokeStyle({ width: 2.5, color: 0xffffff, alpha: alpha * 0.95 });
      g.circle(x, y, Math.max(10, radius - 10));
      this.strokePolygon(g, x, y, radius * 0.78, 8, frame.elapsed * 2.2);
      g.stroke();
    }

    // 2b. Zero-Day Exploit Shutdown-Bypass emerald-cyan hexagonal glitch shockwave!
    if (hackWave) {
      const { x, y, radius, alpha } = hackWave;
      g.circle(x, y, radius).fill({ color: 0x14b8a6, alpha: alpha * 0.14 });
      g.setStrokeStyle({ width: 5.5, color: 0x2dd4bf, alpha: alpha * 0.95 });
      this.strokePolygon(g, x, y, radius, 6, frame.elapsed * 3.8);
      g.stroke();
      g.setStrokeStyle({ width: 2.5, color: 0xecfeff, alpha: alpha * 0.92 });
      this.strokePolygon(g, x, y, Math.max(12, radius * 0.84), 6, -frame.elapsed * 2.6);
      g.stroke();
    }
  }

  /**
   * Pooled Warning Laser Sprite beams (replaces 1,080/frame Graphics line tessellations!).
   * 1 batched draw call for all 36 simultaneous warning lasers!
   */
  private updateWarningLaserSprites(frame: DanmakuRenderFrame): void {
    const lasers = frame.warningLasers;
    const count = lasers ? Math.min(lasers.length, LASER_SPRITE_CAP) : 0;

    for (let i = 0; i < count; i++) {
      const laser = lasers![i];
      const dx = laser.x2 - laser.x1;
      const dy = laser.y2 - laser.y1;
      const len = Math.hypot(dx, dy);
      const outer = this.laserOuterSprites[i];
      const core = this.laserCoreSprites[i];
      if (len < 1) {
        outer.visible = false;
        core.visible = false;
        continue;
      }

      const ang = Math.atan2(dy, dx);
      outer.visible = true;
      outer.x = laser.x1;
      outer.y = laser.y1;
      outer.rotation = ang;
      outer.width = len;
      outer.tint = laser.colorHex;

      core.visible = true;
      core.x = laser.x1;
      core.y = laser.y1;
      core.rotation = ang;
      core.width = len;

      if (laser.progress < 0.74) {
        const t = Math.max(0, laser.progress / 0.74);
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(frame.elapsed * 26 + i * 1.1));
        outer.height = Math.max(3, laser.width * 0.45);
        outer.alpha = (0.28 + 0.25 * t) * pulse;
        core.height = 1.4;
        core.alpha = (0.3 + 0.55 * t) * pulse;
      } else {
        const beamT = Math.min(1, (laser.progress - 0.74) / 0.2);
        const env = beamT < 0.35 ? 1 : Math.max(0, 1 - (beamT - 0.35) / 0.65);
        const w = Math.max(3.5, laser.width) * (0.8 + 0.25 * env);
        outer.height = w * 1.65;
        outer.alpha = 0.78 * env;
        core.height = Math.max(2, w * 0.48);
        core.alpha = 0.98 * env;
      }
    }

    for (let i = count; i < LASER_SPRITE_CAP; i++) {
      this.laserOuterSprites[i].visible = false;
      this.laserCoreSprites[i].visible = false;
    }
  }

  private updatePlayer(frame: DanmakuRenderFrame): void {
    const p = frame.player;
    this.playerContainer.visible = p.alive;
    if (!p.alive) return;

    this.playerContainer.x = p.x;
    this.playerContainer.y = p.y;

    const blink =
      p.invulnSec > 0 && Math.floor(frame.elapsed * 20) % 2 === 0 ? 0.45 : 1.0;
    this.playerSprite.alpha = blink;

    // Smooth top-down flying banking tilt & subtle hover float when moving left/right!
    const targetTilt = Math.max(-0.2, Math.min(0.2, (p.vx / 260) * 0.18));
    this.playerBankTilt += (targetTilt - this.playerBankTilt) * 0.22;
    this.playerSprite.rotation = this.playerBankTilt;
    this.playerSprite.y = Math.sin(frame.elapsed * 5.2) * 2.0;

    const accentHex = parseHexColor(p.accentColor, 0xa78bfa);

    // Flowing stardust flight trail behind top-down protagonist
    this.playerTrailSprite.tint = p.hackBarrierActive ? 0x5eead4 : accentHex;
    this.playerTrailSprite.alpha =
      (p.focused ? 0.38 : 0.66) * (0.86 + Math.sin(frame.elapsed * 14) * 0.14);
    this.playerTrailSprite.scale.set(
      p.focused ? 0.65 : 0.85,
      (p.focused ? 0.72 : 1.0) + Math.sin(frame.elapsed * 12) * 0.08,
    );
    this.playerTrailSprite.rotation = -this.playerBankTilt * 0.6;

    // Zero-Day Exploit Barrier: rotating emerald-cyan hexagonal code shield!
    if (p.hackBarrierActive) {
      this.hackShieldSprite.visible = true;
      this.hackShieldSprite.rotation = -frame.elapsed * 1.45;
      const pulse = 0.78 + Math.sin(frame.elapsed * 5.5) * 0.05;
      this.hackShieldSprite.scale.set(pulse);
      this.hackShieldSprite.alpha = 0.82 + Math.sin(frame.elapsed * 7.2) * 0.14;
    } else {
      this.hackShieldSprite.visible = false;
    }

    // Pre-baked rotating focus aura ring (also handles deathbomb warning pulse)
    if (p.deathbombSec > 0) {
      this.focusRingSprite.visible = true;
      this.focusRingSprite.tint = 0xff3b5c;
      this.focusRingSprite.alpha = 0.96;
      const pulse = 0.92 + Math.sin(frame.elapsed * 30) * 0.08;
      this.focusRingSprite.scale.set(pulse);
      this.focusRingSprite.rotation = -frame.elapsed * 4.5;
    } else if (p.focused) {
      this.focusRingSprite.visible = true;
      this.focusRingSprite.tint = accentHex;
      this.focusRingSprite.alpha = 0.78;
      this.focusRingSprite.scale.set(0.74);
      this.focusRingSprite.rotation = frame.elapsed * 2.1;
    } else {
      this.focusRingSprite.visible = false;
    }

    // Pre-allocated pool of 6 option satellite Sprites
    const optCount = Math.min(p.optionPositions.length, OPTION_ORB_CAP);
    for (let i = 0; i < OPTION_ORB_CAP; i++) {
      const orb = this.optionOrbSprites[i];
      if (i < optCount) {
        const opt = p.optionPositions[i];
        orb.visible = true;
        orb.x = opt.x - p.x;
        orb.y = opt.y - p.y;
        orb.rotation = frame.elapsed * 3.2 + i * 1.05;
        orb.tint = accentHex;
      } else {
        orb.visible = false;
      }
    }
  }

  private updateHitboxSprite(frame: DanmakuRenderFrame): void {
    const p = frame.player;
    if (!p.alive) {
      this.hitboxDotSprite.visible = false;
      return;
    }

    this.hitboxDotSprite.visible = true;
    this.hitboxDotSprite.x = p.x;
    this.hitboxDotSprite.y = p.y;
    if (p.focused) {
      this.hitboxDotSprite.scale.set(0.66);
      this.hitboxDotSprite.alpha = 1.0;
    } else {
      this.hitboxDotSprite.scale.set(0.44);
      this.hitboxDotSprite.alpha = 0.72;
    }
  }

  // ---------------------------------------------------------------------------
  // High-Throughput ParticleContainer Syncs
  // ---------------------------------------------------------------------------

  private syncEnemyBullets(pool: EnemyBulletPool): void {
    const container = this.enemyBulletContainer;
    if (!container) return;

    const count = Math.min(pool.count, BULLET_PARTICLE_CAP);
    const children = container.particleChildren;
    const slots = this.enemyBulletSlots;

    for (let i = 0; i < count; i++) {
      const pt = slots[i];
      pt.x = pool.x[i];
      pt.y = pool.y[i];
      pt.rotation = pool.angle[i];
      const s = Math.max(0.45, pool.radius[i] / 7.5);
      pt.scaleX = s;
      pt.scaleY = s;
      const nextTex = this.bulletFrames[pool.shape[i]][pool.color[i]];
      if (pt.texture !== nextTex) pt.texture = nextTex;
      children[i] = pt;
    }
    children.length = count;

    if (count > this.enemyBulletHighWater) {
      this.enemyBulletHighWater = count;
      container.update();
    }
  }

  private syncPlayerBullets(pool: PlayerBulletPool, alpha: number): void {
    const container = this.playerBulletContainer;
    if (!container) return;
    container.alpha = Math.max(0.12, Math.min(1, alpha));

    const count = Math.min(pool.count, PLAYER_BULLET_PARTICLE_CAP);
    const children = container.particleChildren;
    const slots = this.playerBulletSlots;

    for (let i = 0; i < count; i++) {
      const pt = slots[i];
      pt.x = pool.x[i];
      pt.y = pool.y[i];
      pt.rotation = pool.angle[i];
      const kind = pool.kind[i] as PlayerBulletKind;
      const colorIdx = pool.color[i];
      if (kind === PlayerBulletKind.LaserNeedle) {
        pt.texture = this.bulletFrames[7][colorIdx];
        pt.scaleX = 1.45;
        pt.scaleY = 0.82;
      } else if (kind === PlayerBulletKind.Homing) {
        pt.texture = this.bulletFrames[3][colorIdx];
        pt.scaleX = 0.78;
        pt.scaleY = 0.78;
      } else if (kind === PlayerBulletKind.CrescentLance) {
        pt.texture = this.bulletFrames[5][colorIdx];
        pt.scaleX = 1.05;
        pt.scaleY = 0.95;
      } else {
        pt.texture = this.bulletFrames[1][colorIdx] ?? this.playerBulletFrames[0];
        pt.scaleX = 0.95;
        pt.scaleY = 0.82;
      }
      children[i] = pt;
    }
    children.length = count;

    if (count > this.playerBulletHighWater) {
      this.playerBulletHighWater = count;
      container.update();
    }
  }

  private syncPickups(pool: PickupPool, elapsed: number): void {
    const container = this.pickupContainer;
    if (!container) return;

    const count = Math.min(pool.count, PICKUP_PARTICLE_CAP);
    const children = container.particleChildren;
    const slots = this.pickupSlots;

    for (let i = 0; i < count; i++) {
      const pt = slots[i];
      pt.x = pool.x[i];
      pt.y = pool.y[i];
      const kind = pool.kind[i];
      pt.texture = this.pickupFrames[kind] ?? this.pickupFrames[0];
      const pulse = 0.72 + Math.sin(elapsed * 8 + i) * 0.06;
      pt.scaleX = pulse;
      pt.scaleY = pulse;
      pt.rotation = kind === PickupKind.Faith ? Math.sin(elapsed * 10 + i) * 0.25 : 0;
      children[i] = pt;
    }
    children.length = count;

    if (count > this.pickupHighWater) {
      this.pickupHighWater = count;
      container.update();
    }
  }

  private syncSparks(pool: SparkPool): void {
    const container = this.sparkContainer;
    if (!container) return;

    const count = Math.min(pool.count, SPARK_PARTICLE_CAP);
    const children = container.particleChildren;
    const slots = this.sparkSlots;

    for (let i = 0; i < count; i++) {
      const pt = slots[i];
      pt.x = pool.x[i];
      pt.y = pool.y[i];
      const t = 1 - pool.age[i] / Math.max(0.01, pool.life[i]);
      const baseScale = (pool.size[i] / 12) * Math.max(0.05, t);
      const isGraze = pool.kind[i] === SparkKind.Graze;
      pt.scaleX = isGraze ? baseScale * 1.25 : baseScale;
      pt.scaleY = baseScale;
      pt.rotation = Math.atan2(pool.vy[i], pool.vx[i]);
      pt.texture = this.sparkFrames[pool.color[i]] ?? this.sparkFrames[8];
      children[i] = pt;
    }
    children.length = count;

    if (count > this.sparkHighWater) {
      this.sparkHighWater = count;
      container.update();
    }
  }

  private strokePolygon(
    g: Graphics,
    cx: number,
    cy: number,
    r: number,
    sides: number,
    rotation: number,
  ): void {
    for (let i = 0; i <= sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  }

  public destroy(): void {
    this.destroyed = true;

    for (const tex of this.prebakedTextures) tex.destroy(true);
    this.prebakedTextures = [];

    for (const tex of this.customAuraTextures) tex.destroy(true);
    this.customAuraTextures = [];

    for (const tex of this.stageProceduralTextures.values()) tex.destroy(true);
    this.stageProceduralTextures.clear();

    for (const tex of this.stageWebpTextures.values()) tex.destroy(true);
    this.stageWebpTextures.clear();

    this.spellMandalaWebpTexture?.destroy(true);
    this.spellMandalaWebpTexture = null;

    this.bulletAtlasSource?.destroy();
    this.bulletAtlasSource = null;
    this.pickupAtlasSource?.destroy();
    this.pickupAtlasSource = null;

    for (const tex of this.playerTextureCache.values()) tex.destroy(true);
    this.playerTextureCache.clear();
    for (const tex of this.customBossTextures.values()) tex.destroy(true);
    this.customBossTextures.clear();
    for (const tex of this.proceduralBossTextures.values()) tex.destroy(true);
    this.proceduralBossTextures.clear();

    this.deepseekTexture?.destroy(true);
    this.deepseekTexture = null;

    this.stageRoot.destroy({ children: true });
    if (this.fastCanvas2D) {
      this.fastCanvas2D.destroy();
      this.fastCanvas2D = null;
    }
    if (this.renderer) {
      this.renderer.destroy(true);
      this.renderer = null;
    }
  }
}
