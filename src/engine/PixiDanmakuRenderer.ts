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
import type {
  BossCeoId,
  DanmakuStageDef,
  PlayableGirlId,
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

export interface RenderMinionState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  kind: 'drone' | 'turret' | 'firewall' | 'crawler' | 'midboss';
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
  focused: boolean;
  power: number;
  invulnSec: number;
  deathbombSec: number;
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
  princessCageBroken: boolean;
}

function parseHexColor(hex: string, fallback = 0x7dd3fc): number {
  const clean = hex.replace('#', '').trim();
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export class PixiDanmakuRenderer {
  public backend: 'webgpu' | 'webgl' | 'canvas2d' = 'webgl';

  private hostEl: HTMLElement;
  private renderer: Renderer | null = null;
  private stageRoot = new Container();
  private worldLayer = new Container();

  // Background layers
  private bgBackdropSprite = new Sprite();
  private bgThemeGraphics = new Graphics();
  private spellVeilGraphics = new Graphics();
  private pocLineGraphics = new Graphics();
  private currentStageId = '';
  private backdropTexture: Texture | null = null;

  // Stage 5 Princess DeepSeek crystal cage
  private cageContainer = new Container();
  private cageSprite = new Sprite();
  private cageGraphics = new Graphics();

  // Boss & Minion layers
  private bossMagicGraphics = new Graphics();
  private minionGraphics = new Graphics();
  private bossContainer = new Container();
  private bossSprite = new Sprite();
  private bossHpRingGraphics = new Graphics();
  private bossMarkerContainer = new Container();
  private bossMarkerGraphics = new Graphics();
  private bossMarkerText: Text | null = null;

  // Bomb FX layer
  private bombGraphics = new Graphics();

  // Player layer (under bullets except hitbox dot)
  private playerContainer = new Container();
  private playerFocusGraphics = new Graphics();
  private playerOptionsGraphics = new Graphics();
  private playerSprite = new Sprite();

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

  // Hitbox overlay (ALWAYS drawn on top of enemy bullets!)
  private hitboxOverlayGraphics = new Graphics();

  // Pre-baked atlases
  private bulletAtlasSource: CanvasSource | null = null;
  private bulletFrames: Texture[][] = []; // [shapeIdx][colorIdx]
  private playerBulletFrames: Texture[] = [];
  private pickupAtlasSource: CanvasSource | null = null;
  private pickupFrames: Texture[] = [];
  private sparkFrames: Texture[] = [];

  // Sprite caches
  private playerTextureCache = new Map<string, Texture>();
  private bossManifest: Record<string, string> | null = null;
  private bossManifestRequested = false;
  private customBossTextures = new Map<string, Texture>();
  private customBossLoading = new Set<string>();
  private proceduralBossTextures = new Map<string, Texture>();
  private deepseekTexture: Texture | null = null;
  private currentPlayerCharId = '';
  private currentBossKey = '';
  private destroyed = false;

  constructor(hostEl: HTMLElement) {
    this.hostEl = hostEl;
  }

  public async init(): Promise<void> {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    try {
      this.renderer = await autoDetectRenderer({
        width: PLAYFIELD_WIDTH,
        height: PLAYFIELD_HEIGHT,
        preference: 'webgpu',
        antialias: true,
        backgroundAlpha: 1,
        backgroundColor: 0x070812,
        resolution: dpr,
        autoDensity: true,
      });
    } catch {
      this.renderer = await autoDetectRenderer({
        width: PLAYFIELD_WIDTH,
        height: PLAYFIELD_HEIGHT,
        preference: 'webgl',
        antialias: true,
        backgroundAlpha: 1,
        backgroundColor: 0x070812,
        resolution: dpr,
        autoDensity: true,
      });
    }

    if (this.destroyed) {
      this.renderer.destroy(true);
      this.renderer = null;
      return;
    }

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

    this.buildBulletAtlas();
    this.buildPickupAndSparkAtlas();
    this.buildSceneGraph();
    this.loadBossManifestOnce();
    this.loadDeepSeekSprite();
  }

  private buildSceneGraph(): void {
    this.stageRoot.addChild(this.worldLayer);

    // 1. Background layers
    this.bgBackdropSprite.width = PLAYFIELD_WIDTH;
    this.bgBackdropSprite.height = PLAYFIELD_HEIGHT;
    this.worldLayer.addChild(this.bgBackdropSprite);
    this.worldLayer.addChild(this.bgThemeGraphics);
    this.worldLayer.addChild(this.spellVeilGraphics);
    this.worldLayer.addChild(this.pocLineGraphics);

    // 2. Stage 5 Princess DeepSeek Crystal Cage (behind boss)
    this.cageSprite.anchor.set(0.5);
    this.cageContainer.addChild(this.cageGraphics);
    this.cageContainer.addChild(this.cageSprite);
    this.cageContainer.visible = false;
    this.worldLayer.addChild(this.cageContainer);

    // 3. Boss magic circle & minions
    this.worldLayer.addChild(this.bossMagicGraphics);
    this.worldLayer.addChild(this.minionGraphics);

    // 4. Player bullets (semi-transparent, below enemy bullets)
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

    // 5. Boss sprite & circular HP ring
    this.bossSprite.anchor.set(0.5);
    this.bossContainer.addChild(this.bossSprite);
    this.bossContainer.addChild(this.bossHpRingGraphics);
    this.bossContainer.visible = false;
    this.worldLayer.addChild(this.bossContainer);

    // 6. Bomb shockwave ring
    this.worldLayer.addChild(this.bombGraphics);

    // 7. Player sprite, focus rune circle, option satellites
    this.playerSprite.anchor.set(0.5);
    this.playerContainer.addChild(this.playerFocusGraphics);
    this.playerContainer.addChild(this.playerOptionsGraphics);
    this.playerContainer.addChild(this.playerSprite);
    this.worldLayer.addChild(this.playerContainer);

    // 8. Pickups ParticleContainer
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

    // 9. Enemy Bullets ParticleContainer (5,500+ at 60 FPS!)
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

    // 10. Sparks ParticleContainer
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

    // 11. Hitbox dot ALWAYS on top of bullets so player never loses sight of core
    this.worldLayer.addChild(this.hitboxOverlayGraphics);

    // 12. Bottom-edge ▼ BOSS indicator (fixed to screen root, outside shake)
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
    this.bossMarkerText.y = PLAYFIELD_HEIGHT - 2;
    this.bossMarkerContainer.addChild(this.bossMarkerGraphics);
    this.bossMarkerContainer.addChild(this.bossMarkerText);
    this.bossMarkerContainer.visible = false;
    this.stageRoot.addChild(this.bossMarkerContainer);
  }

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
            // Iconic Touhou twin-wing butterfly facing +X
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
            // Pointed arrowhead / dragon scale facing +X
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

    // Convenient mappings for player shots (reusing same atlas source!)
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
   * Pre-bakes pickup icons (5 kinds) and colored sparks (9 colors) on a single shared canvas atlas.
   */
  private buildPickupAndSparkAtlas(): void {
    const cell = 36;
    const totalCols = 5 + BULLET_COLORS.length; // 5 pickups + 9 spark colors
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
      shape: 'square' | 'diamond' | 'butterfly' | 'heart' | 'star',
    ) => {
      const cx = col * cell + cell * 0.5;
      const cy = cell * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.shadowColor = border;
      ctx.shadowBlur = 6;

      if (shape === 'square') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-10, -10, 20, 20, 4);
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

    // Sparks (cols 5..13)
    for (let i = 0; i < BULLET_COLORS.length; i++) {
      const col = 5 + i;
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
    for (let i = 0; i < 5; i++) {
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
          frame: new Rectangle((5 + i) * cell, 0, cell, cell),
        }),
      );
    }
  }

  /**
   * Loads ./sprites/bosses/manifest.json ONCE — zero 404s when custom CEO sprites are absent!
   */
  private loadBossManifestOnce(): void {
    if (this.bossManifestRequested) return;
    this.bossManifestRequested = true;
    fetch('./sprites/bosses/manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { sprites?: Record<string, string> } | null) => {
        if (this.destroyed) return;
        this.bossManifest = json?.sprites ?? {};
      })
      .catch(() => {
        this.bossManifest = {};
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
    if (this.currentPlayerCharId === charId) return;
    this.currentPlayerCharId = charId;

    const cached = this.playerTextureCache.get(charId);
    if (cached) {
      this.applyPlayerTexture(cached);
      return;
    }

    // Immediate crisp placeholder while webp decodes
    const fallback = this.createProceduralPlayerFallback(charId);
    this.playerTextureCache.set(charId, fallback);
    this.applyPlayerTexture(fallback);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.destroyed) return;
      const tex = new Texture({ source: new ImageSource({ resource: img }) });
      this.playerTextureCache.set(charId, tex);
      if (this.currentPlayerCharId === charId) {
        this.applyPlayerTexture(tex);
      }
    };
    img.src = `./sprites/${charId}-chibi.webp`;
  }

  private applyPlayerTexture(tex: Texture): void {
    this.playerSprite.texture = tex;
    const w = tex.width || 64;
    const h = tex.height || 64;
    const targetH = 58;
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

    // 1. Custom sprite from manifest.json if listed
    const manifestUrl = this.bossManifest?.[key];
    if (manifestUrl) {
      const custom = this.customBossTextures.get(key);
      if (custom) {
        if (this.currentBossKey !== `custom:${key}`) {
          this.currentBossKey = `custom:${key}`;
          this.applyBossTexture(custom, 88);
        }
        return;
      }
      if (!this.customBossLoading.has(key)) {
        this.customBossLoading.add(key);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this.destroyed) return;
          const tex = new Texture({ source: new ImageSource({ resource: img }) });
          this.customBossTextures.set(key, tex);
          this.customBossLoading.delete(key);
        };
        img.onerror = () => {
          this.customBossLoading.delete(key);
        };
        img.src = manifestUrl;
      }
    }

    // 2. Stylized anime-emblem CEO Boss silhouette fallback (zero 404s!)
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

    // Subtle dark aura medallion behind silhouette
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
        // Black leather jacket V-collar + glowing emerald GPU silicon core crest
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

        // Leather lapels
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

        // Glowing GPU core die in center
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
        // Neon VR Dome + Infinity Meta Visor crest
        ctx.fillStyle = '#0c1b3a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Infinity Meta ribbon
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.bezierCurveTo(-28, -22, -4, -22, 0, 0);
        ctx.bezierCurveTo(4, 22, 28, 22, 28, 0);
        ctx.bezierCurveTo(28, -22, 4, -22, 0, 0);
        ctx.bezierCurveTo(-4, 22, -28, 22, -28, 0);
        ctx.stroke();

        // White glowing visor highlight
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        break;
      }

      case 'elon_musk': {
        // X-Starship Citadel Emblem: twin crimson fins + razor silver X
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

        // Bold glowing X blades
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
        // Glowing white 6-fold geometric Open Knot bloom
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
        // Radiant Terracotta & Champagne-Gold Constitutional Starburst Halo
        ctx.fillStyle = '#241410';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 8-ray Constitutional starburst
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

        // Inner ivory core seal
        ctx.fillStyle = '#fff7ed';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3;
        ctx.stroke();
        break;
      }
    }

    return new Texture({
      source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }),
    });
  }

  private ensureStageBackdrop(stage: DanmakuStageDef): void {
    if (this.currentStageId === stage.id) return;
    this.currentStageId = stage.id;

    if (this.backdropTexture) {
      this.backdropTexture.destroy(true);
      this.backdropTexture = null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = PLAYFIELD_WIDTH;
    canvas.height = PLAYFIELD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
      grad.addColorStop(0, stage.theme.bgTop);
      grad.addColorStop(1, stage.theme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

      // Subtle radial atmospheric glow at top-center
      const glow = ctx.createRadialGradient(
        PLAYFIELD_WIDTH * 0.5,
        150,
        20,
        PLAYFIELD_WIDTH * 0.5,
        150,
        360,
      );
      glow.addColorStop(0, `${stage.theme.accentGlow}33`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

      // Crisp background star/dust specks (baked once)
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 197 + stage.index * 53) % PLAYFIELD_WIDTH);
        const sy = ((i * 311 + stage.index * 91) % PLAYFIELD_HEIGHT);
        const sr = (i % 3 === 0 ? 1.6 : 0.9);
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    this.backdropTexture = new Texture({
      source: new CanvasSource({ resource: canvas }),
    });
    this.bgBackdropSprite.texture = this.backdropTexture;
  }

  public render(frame: DanmakuRenderFrame): void {
    if (!this.renderer || this.destroyed) return;

    this.ensureStageBackdrop(frame.stage);
    this.ensurePlayerTexture(frame.player.charId);

    // Subtle comfort micro-shake (clamped to ±2px, zero rotation!)
    this.worldLayer.x = Math.max(-2, Math.min(2, frame.shakeX));
    this.worldLayer.y = Math.max(-2, Math.min(2, frame.shakeY));

    this.drawScrollingThemeBg(frame);
    this.drawPocLine(frame);
    this.drawPrincessCage(frame);
    this.drawBossAndMagicCircle(frame);
    this.drawMinions(frame);
    this.drawBombEffect(frame);
    this.drawPlayer(frame);

    // High-throughput ParticleContainers
    this.syncPlayerBullets(frame.playerBullets, frame.playerBulletAlpha);
    this.syncPickups(frame.pickups, frame.elapsed);
    this.syncEnemyBullets(frame.enemyBullets);
    this.syncSparks(frame.sparks);

    // Hitbox dot ALWAYS on top of bullets
    this.drawHitboxOverlay(frame);

    this.renderer.render(this.stageRoot);
  }

  private drawScrollingThemeBg(frame: DanmakuRenderFrame): void {
    const g = this.bgThemeGraphics;
    g.clear();

    const style = frame.stage.theme.scrollStyle;
    const gridHex = parseHexColor(frame.stage.theme.gridColor, 0x38bdf8);
    const glowHex = parseHexColor(frame.stage.theme.accentGlow, 0xfde68a);
    const scroll = frame.scrollY;

    if (style === 'foundry') {
      // GPU silicon wafer scrolling circuit grid
      const spacing = 50;
      const offsetY = scroll % spacing;
      g.setStrokeStyle({ width: 1, color: gridHex, alpha: 0.24 });
      for (let x = 0; x <= PLAYFIELD_WIDTH; x += spacing) {
        g.moveTo(x, 0).lineTo(x, PLAYFIELD_HEIGHT);
      }
      for (let y = -spacing + offsetY; y <= PLAYFIELD_HEIGHT + spacing; y += spacing) {
        g.moveTo(0, y).lineTo(PLAYFIELD_WIDTH, y);
      }
      g.stroke();

      // Silicon bus nodes
      const nodeSpace = 100;
      const nodeOff = (scroll * 1.4) % nodeSpace;
      g.setStrokeStyle({ width: 1.5, color: glowHex, alpha: 0.16 });
      for (let y = -nodeSpace + nodeOff; y <= PLAYFIELD_HEIGHT + nodeSpace; y += nodeSpace) {
        g.rect(72, y, 48, 28);
        g.rect(PLAYFIELD_WIDTH - 120, y + 36, 48, 28);
      }
      g.stroke();
    } else if (style === 'metaverse') {
      // Perspective VR horizon grid + floating hexagons
      const cy = PLAYFIELD_HEIGHT * 0.32;
      const cx = PLAYFIELD_WIDTH * 0.5;
      g.setStrokeStyle({ width: 1, color: gridHex, alpha: 0.26 });
      for (let i = -6; i <= 6; i++) {
        g.moveTo(cx + i * 26, 0).lineTo(cx + i * 115, PLAYFIELD_HEIGHT);
      }
      const step = 48;
      const off = scroll % step;
      for (let y = -step + off; y <= PLAYFIELD_HEIGHT + step; y += step) {
        g.moveTo(0, y).lineTo(PLAYFIELD_WIDTH, y);
      }
      g.stroke();

      // Drifting holo-hexagons
      g.setStrokeStyle({ width: 1.4, color: glowHex, alpha: 0.2 });
      const hexStep = 140;
      const hexOff = (scroll * 0.8) % hexStep;
      for (let i = 0; i < 6; i++) {
        const hx = i % 2 === 0 ? 110 : PLAYFIELD_WIDTH - 110;
        const hy = ((i * hexStep + hexOff) % (PLAYFIELD_HEIGHT + 120)) - 60;
        this.strokePolygon(g, hx, hy, 26, 6, frame.elapsed * 0.3 + i);
      }
      g.stroke();
      void cy;
    } else if (style === 'starship') {
      // Launchpad orbital speed lines + twin gantry columns
      const step = 64;
      const off = (scroll * 1.6) % step;
      g.setStrokeStyle({ width: 1.5, color: gridHex, alpha: 0.26 });
      g.moveTo(56, 0).lineTo(56, PLAYFIELD_HEIGHT);
      g.moveTo(PLAYFIELD_WIDTH - 56, 0).lineTo(PLAYFIELD_WIDTH - 56, PLAYFIELD_HEIGHT);
      for (let y = -step + off; y <= PLAYFIELD_HEIGHT + step; y += step) {
        g.moveTo(20, y).lineTo(56, y + 24);
        g.moveTo(PLAYFIELD_WIDTH - 20, y).lineTo(PLAYFIELD_WIDTH - 56, y + 24);
      }
      g.stroke();

      // Parallax warp stars
      const starOff = (scroll * 2.2) % PLAYFIELD_HEIGHT;
      g.setStrokeStyle({ width: 1.2, color: glowHex, alpha: 0.3 });
      for (let i = 0; i < 24; i++) {
        const sx = (i * 89 + 41) % (PLAYFIELD_WIDTH - 140) + 70;
        const sy = ((i * 137 + starOff) % PLAYFIELD_HEIGHT);
        g.moveTo(sx, sy).lineTo(sx, sy + 16);
      }
      g.stroke();
    } else if (style === 'tower') {
      // Open Knot Tower concentric geometric portals & rising light beams
      const cx = PLAYFIELD_WIDTH * 0.5;
      const off = (scroll * 0.9) % 120;
      g.setStrokeStyle({ width: 1.2, color: gridHex, alpha: 0.22 });
      for (let r = 80; r <= 340; r += 65) {
        g.circle(cx, 260, r + Math.sin(frame.elapsed * 0.6 + r) * 6);
      }
      for (let y = -120 + off; y <= PLAYFIELD_HEIGHT + 120; y += 120) {
        g.moveTo(0, y).lineTo(PLAYFIELD_WIDTH, y);
      }
      g.stroke();
    } else {
      // Stage 5 Constitutional Sanctuary: cathedral gothic arches + golden motes
      const archStep = 136;
      const off = (scroll * 0.75) % archStep;
      g.setStrokeStyle({ width: 1.4, color: gridHex, alpha: 0.28 });
      for (let y = -archStep + off; y <= PLAYFIELD_HEIGHT + archStep; y += archStep) {
        g.moveTo(40, y).quadraticCurveTo(PLAYFIELD_WIDTH * 0.5, y - 55, PLAYFIELD_WIDTH - 40, y);
      }
      g.moveTo(88, 0).lineTo(88, PLAYFIELD_HEIGHT);
      g.moveTo(PLAYFIELD_WIDTH - 88, 0).lineTo(PLAYFIELD_WIDTH - 88, PLAYFIELD_HEIGHT);
      g.stroke();

      // Drifting sanctuary gold dust
      g.fillStyle = { color: glowHex, alpha: 0.25 };
      for (let i = 0; i < 18; i++) {
        const mx = (i * 73 + Math.sin(frame.elapsed + i) * 18 + PLAYFIELD_WIDTH) % PLAYFIELD_WIDTH;
        const my = (i * 97 + scroll * 0.6) % PLAYFIELD_HEIGHT;
        g.circle(mx, my, 2.2);
      }
      g.fill();
    }

    // Spell Card dark contrast veil so bullets POP with crystal clarity
    const veil = this.spellVeilGraphics;
    veil.clear();
    if (frame.boss && frame.boss.isSpell) {
      const accent = parseHexColor(frame.boss.accentColor, 0xfde68a);
      veil.rect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT).fill({
        color: 0x050510,
        alpha: 0.36,
      });
      veil.setStrokeStyle({ width: 1.2, color: accent, alpha: 0.14 });
      this.strokePolygon(
        veil,
        PLAYFIELD_WIDTH * 0.5,
        PLAYFIELD_HEIGHT * 0.45,
        245,
        6,
        frame.elapsed * 0.18,
      );
      this.strokePolygon(
        veil,
        PLAYFIELD_WIDTH * 0.5,
        PLAYFIELD_HEIGHT * 0.45,
        245,
        6,
        -frame.elapsed * 0.18 + Math.PI / 6,
      );
      veil.stroke();
    }
  }

  private drawPocLine(frame: DanmakuRenderFrame): void {
    const g = this.pocLineGraphics;
    g.clear();
    const nearTop = frame.player.y < 235;
    const alpha = nearTop ? 0.38 : 0.14;
    g.setStrokeStyle({ width: 1, color: 0xfde68a, alpha });
    for (let x = 14; x < PLAYFIELD_WIDTH - 14; x += 22) {
      g.moveTo(x, 170).lineTo(x + 10, 170);
    }
    g.stroke();
  }

  private drawPrincessCage(frame: DanmakuRenderFrame): void {
    const show = frame.stage.index === 5 && !frame.princessCageBroken;
    this.cageContainer.visible = show;
    if (!show) return;

    const cx = PLAYFIELD_WIDTH * 0.5;
    const cy = 62 + Math.sin(frame.elapsed * 2.1) * 5;
    this.cageContainer.x = cx;
    this.cageContainer.y = cy;

    const g = this.cageGraphics;
    g.clear();
    // Translucent cyan-gold crystal prison dome
    g.circle(0, 0, 36).fill({ color: 0x38bdf8, alpha: 0.16 });
    g.setStrokeStyle({ width: 2, color: 0x67e8f9, alpha: 0.85 });
    this.strokePolygon(g, 0, 0, 38, 6, frame.elapsed * 0.4);
    g.stroke();

    g.setStrokeStyle({ width: 1.4, color: 0xfde68a, alpha: 0.65 });
    this.strokePolygon(g, 0, 0, 44, 6, -frame.elapsed * 0.25);
    g.stroke();
  }

  private drawBossAndMagicCircle(frame: DanmakuRenderFrame): void {
    const magic = this.bossMagicGraphics;
    const ring = this.bossHpRingGraphics;
    const markerG = this.bossMarkerGraphics;
    magic.clear();
    ring.clear();
    markerG.clear();

    const boss = frame.boss;
    if (!boss || boss.defeated) {
      this.bossContainer.visible = false;
      this.bossMarkerContainer.visible = false;
      return;
    }

    this.ensureBossTexture(boss);
    this.bossContainer.visible = true;
    this.bossContainer.x = boss.x;
    this.bossContainer.y = boss.y + Math.sin(frame.elapsed * 3.1) * 3.5;
    this.bossSprite.tint = boss.hitFlash > 0 ? 0xffd1d1 : 0xffffff;

    // Rotating glowing Boss Spell Card magic circle
    const accentHex = parseHexColor(boss.accentColor, 0xfde68a);
    const magicR = boss.isSpell ? 76 + Math.sin(frame.elapsed * 4) * 4 : 58;
    const magicAlpha = boss.isSpell ? 0.62 : 0.34;
    magic.setStrokeStyle({ width: 2, color: accentHex, alpha: magicAlpha });
    magic.circle(boss.x, boss.y, magicR);
    magic.circle(boss.x, boss.y, magicR * 0.78);
    this.strokePolygon(magic, boss.x, boss.y, magicR * 0.92, 6, frame.elapsed * 0.85);
    this.strokePolygon(magic, boss.x, boss.y, magicR * 0.92, 6, -frame.elapsed * 0.65 + Math.PI / 6);
    magic.stroke();

    // Circular Boss HP Ring directly around the boss!
    const hpRatio = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
    const ringR = 52;
    ring.setStrokeStyle({ width: 5, color: 0x0f172a, alpha: 0.68 });
    ring.circle(0, 0, ringR);
    ring.stroke();

    if (hpRatio > 0) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * hpRatio;
      const ringColor = boss.isSpell ? 0xfbbf24 : 0x38bdf8;
      ring.setStrokeStyle({ width: 3.8, color: ringColor, alpha: 0.95 });
      ring.arc(0, 0, ringR, startAngle, endAngle);
      ring.stroke();
    }

    // Bottom-edge ▼ BOSS indicator
    this.bossMarkerContainer.visible = true;
    const clampedX = Math.max(26, Math.min(PLAYFIELD_WIDTH - 26, boss.x));
    if (this.bossMarkerText) {
      this.bossMarkerText.x = clampedX;
    }
    markerG.roundRect(clampedX - 28, PLAYFIELD_HEIGHT - 16, 56, 15, 4).fill({
      color: 0x1c1917,
      alpha: 0.78,
    });
    markerG
      .roundRect(clampedX - 28, PLAYFIELD_HEIGHT - 16, 56, 15, 4)
      .stroke({ width: 1, color: accentHex, alpha: 0.75 });
  }

  private drawMinions(frame: DanmakuRenderFrame): void {
    const g = this.minionGraphics;
    g.clear();
    const list = frame.minions;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const col = m.hitFlash > 0 ? 0xffffff : m.colorHex;
      const r = m.radius;

      // Subtle glowing halo
      g.circle(m.x, m.y, r + 5).fill({ color: m.colorHex, alpha: 0.22 });

      if (m.kind === 'midboss') {
        this.fillPolygon(g, m.x, m.y, r, 6, m.age * 1.4, col, 0.95);
        g.setStrokeStyle({ width: 2.5, color: 0xfef08a, alpha: 0.95 });
        this.strokePolygon(g, m.x, m.y, r + 4, 6, -m.age * 1.1);
        g.stroke();
      } else if (m.kind === 'firewall') {
        g.roundRect(m.x - r, m.y - r * 0.75, r * 2, r * 1.5, 5).fill({
          color: col,
          alpha: 0.92,
        });
        g.roundRect(m.x - r, m.y - r * 0.75, r * 2, r * 1.5, 5).stroke({
          width: 2,
          color: 0xffffff,
          alpha: 0.85,
        });
      } else if (m.kind === 'turret') {
        this.fillPolygon(g, m.x, m.y, r, 4, Math.PI * 0.25 + m.age * 0.8, col, 0.94);
        g.circle(m.x, m.y, r * 0.42).fill({ color: 0xffffff, alpha: 0.95 });
      } else {
        // drone / crawler
        this.fillPolygon(g, m.x, m.y, r, 3, Math.PI * 0.5, col, 0.94);
        g.circle(m.x, m.y - 1, r * 0.38).fill({ color: 0xffffff, alpha: 0.95 });
      }

      // Tiny HP bar for tough minions / midboss
      if (m.maxHp >= 60 && m.hp < m.maxHp) {
        const bw = r * 2.2;
        const ratio = Math.max(0, m.hp / m.maxHp);
        g.rect(m.x - bw * 0.5, m.y - r - 9, bw, 3.5).fill({
          color: 0x09090b,
          alpha: 0.75,
        });
        g.rect(m.x - bw * 0.5, m.y - r - 9, bw * ratio, 3.5).fill({
          color: 0xfbbf24,
          alpha: 0.95,
        });
      }
    }
  }

  private drawBombEffect(frame: DanmakuRenderFrame): void {
    const g = this.bombGraphics;
    g.clear();
    if (!frame.bomb.active) return;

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

  private drawPlayer(frame: DanmakuRenderFrame): void {
    const p = frame.player;
    const focusG = this.playerFocusGraphics;
    const optG = this.playerOptionsGraphics;
    focusG.clear();
    optG.clear();

    this.playerContainer.visible = p.alive;
    if (!p.alive) return;

    this.playerContainer.x = p.x;
    this.playerContainer.y = p.y;

    // Invulnerability flicker
    const blink =
      p.invulnSec > 0 && Math.floor(frame.elapsed * 20) % 2 === 0 ? 0.45 : 1.0;
    this.playerSprite.alpha = blink;

    const accentHex = parseHexColor(p.accentColor, 0xa78bfa);

    // Focus rotating rune circle around player
    if (p.focused) {
      focusG.setStrokeStyle({ width: 1.6, color: accentHex, alpha: 0.75 });
      focusG.circle(0, 0, 26);
      this.strokePolygon(focusG, 0, 0, 26, 6, frame.elapsed * 2.1);
      focusG.stroke();
      focusG.setStrokeStyle({ width: 1.1, color: 0xffffff, alpha: 0.55 });
      this.strokePolygon(focusG, 0, 0, 20, 6, -frame.elapsed * 2.6);
      focusG.stroke();
    }

    // Deathbomb warning pulse ring
    if (p.deathbombSec > 0) {
      focusG.setStrokeStyle({ width: 3, color: 0xff3b5c, alpha: 0.95 });
      focusG.circle(0, 0, 34);
      focusG.stroke();
    }

    // Orbiting Option Satellites
    for (let i = 0; i < p.optionPositions.length; i++) {
      const opt = p.optionPositions[i];
      const ox = opt.x - p.x;
      const oy = opt.y - p.y;
      optG.circle(ox, oy, 8.5).fill({ color: accentHex, alpha: 0.32 });
      optG.circle(ox, oy, 5.2).fill({ color: accentHex, alpha: 0.92 });
      optG.circle(ox, oy, 2.6).fill({ color: 0xffffff, alpha: 1 });
    }
  }

  private drawHitboxOverlay(frame: DanmakuRenderFrame): void {
    const g = this.hitboxOverlayGraphics;
    g.clear();
    const p = frame.player;
    if (!p.alive) return;

    // Always draw subtle core indicator; full crisp 2.5px hitbox dot + halo when focused
    if (p.focused) {
      g.circle(p.x, p.y, 6.2).fill({ color: 0xff2d55, alpha: 0.42 });
      g.circle(p.x, p.y, 4.2).fill({ color: 0xff2d55, alpha: 0.95 });
      g.circle(p.x, p.y, 2.5).fill({ color: 0xffffff, alpha: 1 });
    } else {
      g.circle(p.x, p.y, 3.0).fill({ color: 0xff2d55, alpha: 0.55 });
      g.circle(p.x, p.y, 1.8).fill({ color: 0xffffff, alpha: 0.85 });
    }
  }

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
      pt.texture = this.bulletFrames[pool.shape[i]][pool.color[i]];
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

  private fillPolygon(
    g: Graphics,
    cx: number,
    cy: number,
    r: number,
    sides: number,
    rotation: number,
    color: number,
    alpha: number,
  ): void {
    const pts: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.poly(pts, true).fill({ color, alpha });
  }

  public destroy(): void {
    this.destroyed = true;
    this.backdropTexture?.destroy(true);
    this.backdropTexture = null;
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
    if (this.renderer) {
      this.renderer.destroy(true);
      this.renderer = null;
    }
  }
}
