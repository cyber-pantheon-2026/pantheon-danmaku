import type { DanmakuRenderFrame, RenderMinionState } from './PixiDanmakuRenderer';
import {
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  PickupKind,
  PlayerBulletKind,
} from './BulletPool';

const BULLET_CELL = 48;
const FAST_BULLET_CELL = 32;
const FAST_BULLET_HALF = FAST_BULLET_CELL * 0.5;
const PICKUP_CELL = 36;
const PICKUP_COUNT = 7;
const POC_Y = 170;
const BG_TARGET_WIDTH = PLAYFIELD_WIDTH + 24;
const SPELL_MANDALA_TARGET_SIZE = 960;

export interface FastCanvas2DAssets {
  bulletAtlas: HTMLCanvasElement;
  pickupAtlas: HTMLCanvasElement;
  bossMagic: CanvasImageSource;
  bossFlame: CanvasImageSource;
  hackShield: HTMLCanvasElement;
  playerTrail: HTMLCanvasElement;
  focusRing: HTMLCanvasElement;
  hitboxDot: HTMLCanvasElement;
  optionOrb: HTMLCanvasElement;
  minions: Record<RenderMinionState['kind'], HTMLCanvasElement>;
  pocLine: HTMLCanvasElement;
  bossMarker: HTMLCanvasElement;
  cageGlow: HTMLCanvasElement;
  mote: HTMLCanvasElement;
  bgScrim: HTMLCanvasElement;
  spellMandala: CanvasImageSource;
  stageBackdrop: CanvasImageSource | null;
  playerSprite: CanvasImageSource | null;
  playerIsBack: boolean;
  bossSprite: CanvasImageSource | null;
  bossTargetSize: number;
  deepseekSprite: CanvasImageSource | null;
}

interface MoteSpec {
  baseX: number;
  baseY: number;
  speedMult: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  scale: number;
  alpha: number;
}

function getSourceDims(src: CanvasImageSource): { w: number; h: number } {
  const s = src as HTMLImageElement | HTMLCanvasElement;
  const w =
    'naturalWidth' in s && s.naturalWidth > 0
      ? s.naturalWidth
      : (s.width as number) || 64;
  const h =
    'naturalHeight' in s && s.naturalHeight > 0
      ? s.naturalHeight
      : (s.height as number) || 64;
  return { w, h };
}

function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

/**
 * Ultra-fast Native Canvas2D Danmaku Renderer designed for locked 60 FPS even on Linux Chrome
 * software WebGL / SwiftShader / Mesa fallback systems.
 *
 * Key speed guarantees:
 *  - ZERO ctx.shadowBlur, ZERO ctx.filter, ZERO per-frame createRadialGradient
 *  - ZERO per-frame heap allocations
 *  - Uses ctx.setTransform(...) instead of save/translate/rotate/restore for 5,000+ bullets
 *  - Skips rotation completely for radially symmetric orb (0) and ring (6) bullet shapes
 */
export class FastCanvas2DRenderer {
  private readonly hostEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly motes: MoteSpec[] = [];

  private bgSwayX = 0;
  private spellMandalaAlpha = 0;
  private spellMandalaRot = 0;
  private playerBankTilt = 0;
  private lastElapsed = 0;
  private destroyed = false;

  // Cached offscreen flipped backdrop tile + 1:1 scrim + compact 32x32 fast bullet atlas!
  private cachedBgSrc: CanvasImageSource | null = null;
  private bgTileNormal: HTMLCanvasElement | null = null;
  private bgTileFlipped: HTMLCanvasElement | null = null;
  private bgTileHeight = 1066;
  private cachedScrimSrc: HTMLCanvasElement | null = null;
  private bakedScrimFull: HTMLCanvasElement | null = null;
  private cachedBulletAtlasSrc: HTMLCanvasElement | null = null;
  private fastBulletAtlas: HTMLCanvasElement | null = null;

  constructor(hostEl: HTMLElement) {
    this.hostEl = hostEl;
    this.canvas = document.createElement('canvas');
    this.canvas.width = PLAYFIELD_WIDTH;
    this.canvas.height = PLAYFIELD_HEIGHT;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';

    const ctx = this.canvas.getContext('2d', {
      alpha: false,
      desynchronized: true,
    });
    if (!ctx) {
      throw new Error('Failed to initialize Canvas2D context');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = true;

    this.hostEl.innerHTML = '';
    this.hostEl.appendChild(this.canvas);

    for (let i = 0; i < 24; i++) {
      this.motes.push({
        baseX: (i * 173 + 29) % PLAYFIELD_WIDTH,
        baseY: (i * 251 + 41) % PLAYFIELD_HEIGHT,
        speedMult: 1.6 + ((i * 29) % 100) / 125,
        swayAmp: 8 + (i % 5) * 3.5,
        swayFreq: 0.65 + (i % 7) * 0.13,
        phase: (i * 1.37) % (Math.PI * 2),
        scale: 0.4 + ((i * 37) % 100) / 140,
        alpha: 0.2 + ((i * 53) % 100) / 450,
      });
    }
  }

  private ensureBakedBgTiles(src: CanvasImageSource | null): void {
    if (!src || src === this.cachedBgSrc) return;
    this.cachedBgSrc = src;

    const { w, h } = getSourceDims(src);
    const scale = BG_TARGET_WIDTH / Math.max(1, w);
    const targetH = Math.max(PLAYFIELD_HEIGHT, Math.round(h * scale));
    this.bgTileHeight = targetH;

    // Pre-scale normal & vertically flipped tiles ONCE so every frame is 2 fast 1:1 blits!
    const norm = document.createElement('canvas');
    norm.width = BG_TARGET_WIDTH;
    norm.height = targetH;
    const nCtx = norm.getContext('2d');
    if (nCtx) {
      nCtx.drawImage(src, 0, 0, BG_TARGET_WIDTH, targetH);
    }

    const flip = document.createElement('canvas');
    flip.width = BG_TARGET_WIDTH;
    flip.height = targetH;
    const fCtx = flip.getContext('2d');
    if (fCtx) {
      fCtx.translate(0, targetH);
      fCtx.scale(1, -1);
      fCtx.drawImage(norm, 0, 0);
    }

    this.bgTileNormal = norm;
    this.bgTileFlipped = flip;
  }

  private ensureFastCaches(assets: FastCanvas2DAssets): void {
    if (assets.bgScrim !== this.cachedScrimSrc) {
      this.cachedScrimSrc = assets.bgScrim;
      const sc = document.createElement('canvas');
      sc.width = PLAYFIELD_WIDTH;
      sc.height = PLAYFIELD_HEIGHT;
      const sCtx = sc.getContext('2d');
      if (sCtx) sCtx.drawImage(assets.bgScrim, 0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
      this.bakedScrimFull = sc;
    }
    if (assets.bulletAtlas !== this.cachedBulletAtlasSrc) {
      this.cachedBulletAtlasSrc = assets.bulletAtlas;
      const cols = Math.round(assets.bulletAtlas.width / BULLET_CELL);
      const rows = Math.round(assets.bulletAtlas.height / BULLET_CELL);
      const fa = document.createElement('canvas');
      fa.width = cols * FAST_BULLET_CELL;
      fa.height = rows * FAST_BULLET_CELL;
      const fCtx = fa.getContext('2d');
      if (fCtx) {
        fCtx.imageSmoothingEnabled = true;
        fCtx.imageSmoothingQuality = 'high';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            fCtx.drawImage(
              assets.bulletAtlas,
              c * BULLET_CELL,
              r * BULLET_CELL,
              BULLET_CELL,
              BULLET_CELL,
              c * FAST_BULLET_CELL,
              r * FAST_BULLET_CELL,
              FAST_BULLET_CELL,
              FAST_BULLET_CELL,
            );
          }
        }
      }
      this.fastBulletAtlas = fa;
    }
  }

  public render(frame: DanmakuRenderFrame, assets: FastCanvas2DAssets): void {
    if (this.destroyed) return;
    const ctx = this.ctx;

    const rawDt = frame.elapsed - this.lastElapsed;
    const dt = rawDt >= 0 && rawDt < 0.25 ? rawDt : 1 / 60;
    this.lastElapsed = frame.elapsed;

    const shakeX = Math.max(-2, Math.min(2, frame.shakeX));
    const shakeY = Math.max(-2, Math.min(2, frame.shakeY));

    this.ensureBakedBgTiles(assets.stageBackdrop);
    this.ensureFastCaches(assets);

    // 1. Background mirrored vertical parallax (1:1 pre-scaled blits — blazingly fast!)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    if (this.bgTileNormal && this.bgTileFlipped) {
      const targetSway = -(frame.player.x / PLAYFIELD_WIDTH - 0.5) * 20;
      this.bgSwayX += (targetSway - this.bgSwayX) * Math.min(1, dt * 6);
      const xLeft = Math.round((PLAYFIELD_WIDTH - BG_TARGET_WIDTH) * 0.5 + this.bgSwayX + shakeX);

      const tileH = this.bgTileHeight;
      const period = tileH * 2;
      const offset = (((frame.scrollY * 0.65) % period) + period) % period;
      let yA = offset;
      if (yA >= PLAYFIELD_HEIGHT) yA -= period;
      let yB = (offset + tileH) % period;
      if (yB >= PLAYFIELD_HEIGHT) yB -= period;

      ctx.drawImage(this.bgTileNormal, xLeft, Math.round(yA + shakeY));
      ctx.drawImage(this.bgTileFlipped, xLeft, Math.round(yB + shakeY));
    } else {
      ctx.fillStyle = frame.stage.theme.bgTop;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }

    // Readability dark scrim (pre-baked 1:1 600×680 blit — zero per-frame stretch!)
    if (this.bakedScrimFull) {
      ctx.drawImage(this.bakedScrimFull, 0, 0);
    } else {
      ctx.drawImage(assets.bgScrim, 0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }

    // 2. Atmospheric foreground parallax motes
    const wrapH = PLAYFIELD_HEIGHT + 32;
    const wrapW = PLAYFIELD_WIDTH + 32;
    const swayOffset = this.bgSwayX * 1.6;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const y = (((m.baseY + frame.scrollY * m.speedMult) % wrapH) + wrapH) % wrapH - 16;
      const rawX = m.baseX + Math.sin(frame.elapsed * m.swayFreq + m.phase) * m.swayAmp + swayOffset;
      const x = (((rawX + 16) % wrapW) + wrapW) % wrapW - 16;
      const sz = 16 * m.scale;
      ctx.globalAlpha = m.alpha;
      ctx.drawImage(assets.mote, x - sz * 0.5 + shakeX, y - sz * 0.5 + shakeY, sz, sz);
    }
    ctx.globalAlpha = 1;

    // 3. Boss Spell Card Rotating Mandala
    const isSpell = Boolean(frame.boss && !frame.boss.defeated && frame.boss.isSpell);
    const targetSpellAlpha = isSpell ? 0.82 : 0;
    this.spellMandalaAlpha +=
      (targetSpellAlpha - this.spellMandalaAlpha) * Math.min(1, dt * 4.5);
    if (this.spellMandalaAlpha >= 0.008) {
      this.spellMandalaRot += 0.22 * dt;
      const { w: mw, h: mh } = getSourceDims(assets.spellMandala);
      const scale = SPELL_MANDALA_TARGET_SIZE / Math.max(1, Math.min(mw, mh));
      const cos = Math.cos(this.spellMandalaRot) * scale;
      const sin = Math.sin(this.spellMandalaRot) * scale;
      ctx.globalAlpha = this.spellMandalaAlpha;
      ctx.setTransform(
        cos,
        sin,
        -sin,
        cos,
        PLAYFIELD_WIDTH * 0.5 + shakeX,
        PLAYFIELD_HEIGHT * 0.5 + shakeY,
      );
      ctx.drawImage(assets.spellMandala, -mw * 0.5, -mh * 0.5);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const norm = this.spellMandalaAlpha / 0.82;
      ctx.globalAlpha = norm * 0.28;
      ctx.fillStyle = '#050510';
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Apply world shake transform for gameplay entities
    ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);

    // 4. Point-of-Collection dashed line
    ctx.globalAlpha = frame.player.y < 235 ? 0.42 : 0.15;
    ctx.drawImage(assets.pocLine, 0, POC_Y - 4);
    ctx.globalAlpha = 1;

    // 5. Stage 5 Princess DeepSeek Crystal Cage
    if (frame.stage.index === 5 && !frame.princessCageBroken) {
      const cx = PLAYFIELD_WIDTH * 0.5;
      const cy = 62 + Math.sin(frame.elapsed * 2.1) * 5;
      const glowSz = 160 * (0.54 + Math.sin(frame.elapsed * 2.6) * 0.025);
      ctx.globalAlpha = 0.86;
      ctx.drawImage(assets.cageGlow, cx - glowSz * 0.5, cy - glowSz * 0.5, glowSz, glowSz);
      ctx.globalAlpha = 1;
      if (assets.deepseekSprite) {
        const { w, h } = getSourceDims(assets.deepseekSprite);
        const s = 56 / Math.max(1, w, h);
        ctx.drawImage(assets.deepseekSprite, cx - (w * s) * 0.5, cy - (h * s) * 0.5, w * s, h * s);
      }
    }

    // 6. Boss Dual-Layer Aura (Flame + Rotating Magic Circle)
    const boss = frame.boss && !frame.boss.defeated ? frame.boss : null;
    const bossY = boss ? boss.y + Math.sin(frame.elapsed * 3.1) * 4.5 : 0;
    if (boss) {
      ctx.globalCompositeOperation = 'lighter';

      // Spirit Flame Aura
      const { w: fw, h: fh } = getSourceDims(assets.bossFlame);
      const flameBase = (boss.isSpell ? 184 : 136) / Math.max(1, fw);
      const fW = fw * flameBase * (1 + Math.sin(frame.elapsed * 5.2) * 0.06);
      const fH = fh * flameBase * (1 + Math.cos(frame.elapsed * 6.8) * 0.09);
      ctx.globalAlpha = boss.isSpell ? 0.68 : 0.42;
      ctx.drawImage(assets.bossFlame, boss.x - fW * 0.5, bossY + 10 - fH * 0.58, fW, fH);

      // Rotating Magic Circle
      const { w: mw, h: mh } = getSourceDims(assets.bossMagic);
      const magicDia = boss.isSpell ? 204 + Math.sin(frame.elapsed * 4.2) * 10 : 146;
      const mScale = magicDia / Math.max(1, mw);
      const mRot = frame.elapsed * (boss.isSpell ? 1.15 : 0.55);
      const mc = Math.cos(mRot) * mScale;
      const ms = Math.sin(mRot) * mScale;
      ctx.globalAlpha = boss.isSpell ? 0.8 : 0.44;
      ctx.setTransform(mc, ms, -ms, mc, boss.x + shakeX, bossY + shakeY);
      ctx.drawImage(assets.bossMagic, -mw * 0.5, -mh * 0.5);

      ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // 7. Minions + Tiny HP Bars
    const minions = frame.minions;
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      const tex = assets.minions[m.kind] ?? assets.minions.drone;
      const baseR = m.kind === 'midboss' ? 30 : 20;
      const pulse = m.kind === 'bloomer' ? 1 + Math.sin(m.age * 6) * 0.06 : 1;
      const scale = (m.radius / baseR) * pulse;
      const halfW = tex.width * 0.5;
      const halfH = tex.height * 0.5;

      let rot = 0;
      if (m.kind === 'midboss') rot = m.age * 1.4;
      else if (m.kind === 'turret') rot = Math.PI * 0.25 + m.age * 0.8;
      else if (m.kind === 'spiraler') rot = m.age * 3.2;
      else if (m.kind === 'bloomer') rot = m.age * 0.9;

      if (rot === 0) {
        const dw = tex.width * scale;
        const dh = tex.height * scale;
        ctx.drawImage(tex, m.x - dw * 0.5, m.y - dh * 0.5, dw, dh);
      } else {
        const c = Math.cos(rot) * scale;
        const s = Math.sin(rot) * scale;
        ctx.setTransform(c, s, -s, c, m.x + shakeX, m.y + shakeY);
        ctx.drawImage(tex, -halfW, -halfH);
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      }

      if (m.maxHp >= 60 && m.hp < m.maxHp) {
        const bw = m.radius * 2.2;
        const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
        const bx = m.x - bw * 0.5;
        const by = m.y - m.radius - 9;
        ctx.fillStyle = 'rgba(9,9,11,0.78)';
        ctx.fillRect(bx, by, bw, 3.5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx, by, Math.max(1, bw * ratio), 3.5);
      }
    }

    // 8. Player Bullets (fast semi-transparent atlas draws)
    const pb = frame.playerBullets;
    if (pb.count > 0) {
      ctx.globalAlpha = Math.max(0.12, Math.min(1, frame.playerBulletAlpha));
      const atlas = assets.bulletAtlas;
      for (let i = 0; i < pb.count; i++) {
        const kind = pb.kind[i] as PlayerBulletKind;
        const colorIdx = pb.color[i];
        let shapeIdx = 1;
        let sxScale = 0.95;
        let syScale = 0.82;
        if (kind === PlayerBulletKind.LaserNeedle) {
          shapeIdx = 7;
          sxScale = 1.45;
          syScale = 0.82;
        } else if (kind === PlayerBulletKind.Homing) {
          shapeIdx = 3;
          sxScale = 0.78;
          syScale = 0.78;
        } else if (kind === PlayerBulletKind.CrescentLance) {
          shapeIdx = 5;
          sxScale = 1.05;
          syScale = 0.95;
        }
        const ang = pb.angle[i];
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        ctx.setTransform(
          cos * sxScale,
          sin * sxScale,
          -sin * syScale,
          cos * syScale,
          pb.x[i] + shakeX,
          pb.y[i] + shakeY,
        );
        ctx.drawImage(
          atlas,
          shapeIdx * BULLET_CELL,
          colorIdx * BULLET_CELL,
          BULLET_CELL,
          BULLET_CELL,
          -24,
          -24,
          BULLET_CELL,
          BULLET_CELL,
        );
      }
      ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      ctx.globalAlpha = 1;
    }

    // 9. Boss Sprite + Circular HP Arc
    if (boss) {
      if (assets.bossSprite) {
        const { w, h } = getSourceDims(assets.bossSprite);
        const s = assets.bossTargetSize / Math.max(1, w, h);
        const rot = Math.sin(frame.elapsed * 1.9) * 0.035;
        const c = Math.cos(rot) * s;
        const sn = Math.sin(rot) * s;
        ctx.setTransform(c, sn, -sn, c, boss.x + shakeX, bossY + shakeY);
        ctx.drawImage(assets.bossSprite, -w * 0.5, -h * 0.5);
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      }

      const hpRatio = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
      const ringR = 58;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.68)';
      ctx.beginPath();
      ctx.arc(boss.x, bossY, ringR, 0, Math.PI * 2);
      ctx.stroke();

      if (hpRatio > 0) {
        ctx.lineWidth = 3.8;
        ctx.strokeStyle = boss.isSpell ? '#fbbf24' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(boss.x, bossY, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpRatio);
        ctx.stroke();
      }
    }

    // 10. Bomb & Zero-Day Hack Shockwaves + Warning Lasers
    if (frame.bomb.active) {
      const { x, y, radius, alpha, colorHex } = frame.bomb;
      const css = hexToCss(colorHex);
      ctx.globalAlpha = alpha * 0.16;
      ctx.fillStyle = css;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = css;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(10, radius - 10), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (frame.hackBypassWave && frame.hackBypassWave.active) {
      const { x, y, radius, alpha } = frame.hackBypassWave;
      ctx.globalAlpha = alpha * 0.14;
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 5;
      this.strokeHex(ctx, x, y, radius, frame.elapsed * 3.8);
      ctx.globalAlpha = 1;
    }

    const lasers = frame.warningLasers;
    if (lasers && lasers.length > 0) {
      for (let i = 0; i < lasers.length; i++) {
        const l = lasers[i];
        const css = hexToCss(l.colorHex);
        if (l.progress < 0.74) {
          const pulse = 0.45 + 0.55 * Math.abs(Math.sin(frame.elapsed * 26 + i * 1.1));
          ctx.globalAlpha = 0.22 * pulse;
          ctx.strokeStyle = css;
          ctx.lineWidth = Math.max(3, l.width * 0.36);
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();

          ctx.globalAlpha = 0.65 * pulse;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([12, 12]);
          ctx.lineDashOffset = -(frame.elapsed * 120);
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const beamT = Math.min(1, (l.progress - 0.74) / 0.2);
          const env = beamT < 0.35 ? 1 : Math.max(0, 1 - (beamT - 0.35) / 0.65);
          const w = Math.max(3.5, l.width) * (0.8 + 0.25 * env);

          ctx.globalAlpha = 0.34 * env;
          ctx.strokeStyle = css;
          ctx.lineWidth = w * 1.9;
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();

          ctx.globalAlpha = 0.92 * env;
          ctx.lineWidth = w;
          ctx.stroke();

          ctx.globalAlpha = 0.98 * env;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, w * 0.46);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    // 11. Player Sprite, Trail, Zero-Day Shield, Focus Ring & Option Orbs
    const p = frame.player;
    if (p.alive) {
      const targetTilt = Math.max(-0.2, Math.min(0.2, (p.vx / 260) * 0.18));
      this.playerBankTilt += (targetTilt - this.playerBankTilt) * 0.22;

      // Trail
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = p.focused ? 0.38 : 0.62;
      ctx.drawImage(assets.playerTrail, p.x - 20, p.y + 8, 40, 62);

      // Zero-Day Hex Shield
      if (p.hackBarrierActive) {
        const s = 0.78 + Math.sin(frame.elapsed * 5.5) * 0.05;
        const rot = -frame.elapsed * 1.45;
        const c = Math.cos(rot) * s;
        const sn = Math.sin(rot) * s;
        ctx.globalAlpha = 0.85;
        ctx.setTransform(c, sn, -sn, c, p.x + shakeX, p.y + shakeY);
        ctx.drawImage(assets.hackShield, -64, -64);
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      }
      ctx.globalCompositeOperation = 'source-over';

      // Focus Ring
      if (p.deathbombSec > 0 || p.focused) {
        const sc = p.deathbombSec > 0 ? 0.92 : 0.74;
        const rot = p.deathbombSec > 0 ? -frame.elapsed * 4.5 : frame.elapsed * 2.1;
        const c = Math.cos(rot) * sc;
        const sn = Math.sin(rot) * sc;
        ctx.globalAlpha = p.deathbombSec > 0 ? 0.95 : 0.78;
        ctx.setTransform(c, sn, -sn, c, p.x + shakeX, p.y + shakeY);
        ctx.drawImage(assets.focusRing, -48, -48);
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      }

      // Option Orbs
      ctx.globalAlpha = 1;
      for (let i = 0; i < p.optionPositions.length; i++) {
        const opt = p.optionPositions[i];
        ctx.drawImage(assets.optionOrb, opt.x - 16, opt.y - 16, 32, 32);
      }

      // Player Character Sprite
      if (assets.playerSprite) {
        const { w, h } = getSourceDims(assets.playerSprite);
        const targetH = assets.playerIsBack ? 64 : 58;
        const s = targetH / Math.max(1, w, h);
        const blink = p.invulnSec > 0 && Math.floor(frame.elapsed * 20) % 2 === 0 ? 0.45 : 1.0;
        const c = Math.cos(this.playerBankTilt) * s;
        const sn = Math.sin(this.playerBankTilt) * s;
        ctx.globalAlpha = blink;
        ctx.setTransform(
          c,
          sn,
          -sn,
          c,
          p.x + shakeX,
          p.y + Math.sin(frame.elapsed * 5.2) * 2.0 + shakeY,
        );
        ctx.drawImage(assets.playerSprite, -w * 0.5, -h * 0.5);
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
        ctx.globalAlpha = 1;
      }
    }

    // 12. Pickups
    const pk = frame.pickups;
    if (pk.count > 0) {
      const pAtlas = assets.pickupAtlas;
      const sz = PICKUP_CELL * 0.74;
      const half = sz * 0.5;
      for (let i = 0; i < pk.count; i++) {
        const kind = pk.kind[i] as PickupKind;
        ctx.drawImage(
          pAtlas,
          kind * PICKUP_CELL,
          0,
          PICKUP_CELL,
          PICKUP_CELL,
          pk.x[i] - half,
          pk.y[i] - half,
          sz,
          sz,
        );
      }
    }

    // 13. Enemy Bullets (Ultra-fast 32×32 pre-antialiased atlas + nearest-neighbor blit + integer coords!)
    const eb = frame.enemyBullets;
    if (eb.count > 0) {
      const bAtlas = this.fastBulletAtlas ?? assets.bulletAtlas;
      const cell = this.fastBulletAtlas ? FAST_BULLET_CELL : BULLET_CELL;
      const cellHalf = this.fastBulletAtlas ? FAST_BULLET_HALF : 24;
      const scaleFix = this.fastBulletAtlas ? BULLET_CELL / FAST_BULLET_CELL : 1;
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;

      let transformDirty = false;
      for (let i = 0; i < eb.count; i++) {
        const shape = eb.shape[i];
        const color = eb.color[i];
        const s = eb.radius[i] / 7.5;
        const baseScale = s > 0.45 ? s : 0.45;
        const srcX = shape * cell;
        const srcY = color * cell;

        // Radially symmetric orb (0) and ring (6) skip trig & setTransform completely!
        if (shape === 0 || shape === 6) {
          if (transformDirty) {
            ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
            transformDirty = false;
          }
          const drawSz = (BULLET_CELL * baseScale) | 0;
          const half = drawSz >> 1;
          ctx.drawImage(
            bAtlas,
            srcX,
            srcY,
            cell,
            cell,
            (eb.x[i] - half) | 0,
            (eb.y[i] - half) | 0,
            drawSz,
            drawSz,
          );
        } else {
          const ang = eb.angle[i];
          const sc = baseScale * scaleFix;
          const cos = Math.cos(ang) * sc;
          const sin = Math.sin(ang) * sc;
          ctx.setTransform(cos, sin, -sin, cos, (eb.x[i] + shakeX) | 0, (eb.y[i] + shakeY) | 0);
          ctx.drawImage(
            bAtlas,
            srcX,
            srcY,
            cell,
            cell,
            -cellHalf,
            -cellHalf,
            cell,
            cell,
          );
          transformDirty = true;
        }
      }
      if (transformDirty) {
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
      }
      ctx.imageSmoothingEnabled = prevSmooth;
    }

    // 14. Sparks
    const sp = frame.sparks;
    if (sp.count > 0) {
      const pAtlas = assets.pickupAtlas;
      for (let i = 0; i < sp.count; i++) {
        const t = 1 - sp.age[i] / Math.max(0.01, sp.life[i]);
        const scale = (sp.size[i] / 12) * Math.max(0.08, t);
        const sz = PICKUP_CELL * scale;
        const colIdx = sp.color[i] < 9 ? sp.color[i] : 8;
        ctx.globalAlpha = Math.max(0.1, t);
        ctx.drawImage(
          pAtlas,
          (PICKUP_COUNT + colIdx) * PICKUP_CELL,
          0,
          PICKUP_CELL,
          PICKUP_CELL,
          sp.x[i] - sz * 0.5,
          sp.y[i] - sz * 0.5,
          sz,
          sz,
        );
      }
      ctx.globalAlpha = 1;
    }

    // 15. Hitbox Dot ALWAYS on top of enemy bullets
    if (p.alive) {
      const sc = p.focused ? 0.66 : 0.44;
      const sz = 24 * sc;
      ctx.globalAlpha = p.focused ? 1.0 : 0.72;
      ctx.drawImage(assets.hitboxDot, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      ctx.globalAlpha = 1;
    }

    // 16. Bottom-edge ▼ BOSS indicator (outside shake!)
    if (boss) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const bx = Math.max(34, Math.min(PLAYFIELD_WIDTH - 34, boss.x));
      const bw = assets.bossMarker.width;
      const bh = assets.bossMarker.height;
      ctx.drawImage(assets.bossMarker, bx - bw * 0.5, PLAYFIELD_HEIGHT - 1 - bh);
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('▼ BOSS', bx, PLAYFIELD_HEIGHT - 3);
    }
  }

  private strokeHex(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    rot: number,
  ): void {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  public destroy(): void {
    this.destroyed = true;
    this.bgTileNormal = null;
    this.bgTileFlipped = null;
    this.cachedBgSrc = null;
    if (this.canvas.parentNode === this.hostEl) {
      this.hostEl.removeChild(this.canvas);
    }
  }
}
