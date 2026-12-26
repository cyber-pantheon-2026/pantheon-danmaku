import { memo, useEffect, useState } from 'react';
import type {
  DanmakuHudSnapshot,
  DanmakuRunMode,
  PlayableCharacterDef,
  ShotTypeId,
} from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';

function formatArcadeScore(val: number): string {
  const clamped = Math.max(0, Math.floor(val));
  return String(clamped).padStart(9, '0');
}

function formatPower(powerInt: number): string {
  const clamped = Math.max(0, Math.min(400, Math.floor(powerInt)));
  return (clamped / 100).toFixed(2);
}

export interface ArcadeHudProps {
  hud: DanmakuHudSnapshot;
  character: PlayableCharacterDef;
  shotType: ShotTypeId;
  mode?: DanmakuRunMode;
  autoFire: boolean;
  muted: boolean;
  showPerf: boolean;
  onTogglePause: () => void;
  onToggleAutoFire: () => void;
  onToggleMute: () => void;
}

const MAX_DISPLAY_PIPS = 8;

/**
 * Memoized static bottom dock (Controls Legend + Cyber Pantheon Emblem SVG)
 * so 8Hz HUD score/graze updates never re-diff the inline SVG astrolabe!
 */
const HudBottomDock = memo(function HudBottomDock() {
  const { pick } = useI18n();
  return (
    <div className="dk-hud-bottom-dock">
      <div className="dk-controls-legend">
        <div className="dk-controls-legend__title">
          {pick({
            'zh-TW': '操作指南',
            en: 'CONTROLS',
            ja: '操作方法',
          })}
        </div>
        <div className="dk-controls-grid">
          <div className="dk-control-item">
            <span className="dk-kbd">WASD / ↑↓←→</span>
            <span>{pick({ 'zh-TW': '移動', en: 'Move', ja: '移動' })}</span>
          </div>
          <div className="dk-control-item">
            <span className="dk-kbd">Shift</span>
            <span>{pick({ 'zh-TW': '低速判定', en: 'Focus', ja: '低速移動' })}</span>
          </div>
          <div className="dk-control-item">
            <span className="dk-kbd">Z</span>
            <span>{pick({ 'zh-TW': '射擊 / 對話', en: 'Shot / Talk', ja: 'ショット' })}</span>
          </div>
          <div className="dk-control-item">
            <span className="dk-kbd">X / Space</span>
            <span>{pick({ 'zh-TW': '符卡炸彈', en: 'Spell Bomb', ja: 'ボム発動' })}</span>
          </div>
          <div className="dk-control-item">
            <span className="dk-kbd">Esc</span>
            <span>{pick({ 'zh-TW': '暫停選單', en: 'Pause', ja: 'ポーズ' })}</span>
          </div>
          <div className="dk-control-item">
            <span className="dk-kbd">Drag</span>
            <span>{pick({ 'zh-TW': '觸控拖曳', en: 'Touch Drag', ja: 'ドラッグ移動' })}</span>
          </div>
        </div>
      </div>

      {/* Right-Bottom Vertical Touhou-Style Cyber Pantheon Emblem Seal */}
      <div
        className="dk-hud-emblem"
        aria-label="Cyber Pantheon Temple Emblem"
      >
        <svg
          className="dk-hud-emblem__astrolabe"
          viewBox="0 0 140 140"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="70"
            cy="70"
            r="62"
            stroke="rgba(250, 227, 170, 0.34)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle
            cx="70"
            cy="70"
            r="52"
            stroke="rgba(226, 194, 125, 0.48)"
            strokeWidth="1.2"
          />
          <circle
            cx="70"
            cy="70"
            r="38"
            stroke="rgba(94, 234, 212, 0.25)"
            strokeWidth="0.9"
            strokeDasharray="6 3"
          />
          <polygon
            points="70,10 74,26 70,22 66,26"
            fill="rgba(250, 227, 170, 0.72)"
          />
          <polygon
            points="70,130 74,114 70,118 66,114"
            fill="rgba(250, 227, 170, 0.72)"
          />
          <polygon
            points="10,70 26,66 22,70 26,74"
            fill="rgba(250, 227, 170, 0.72)"
          />
          <polygon
            points="130,70 114,66 118,70 114,74"
            fill="rgba(250, 227, 170, 0.72)"
          />
          <path
            d="M27 27 L113 113 M113 27 L27 113"
            stroke="rgba(226, 194, 125, 0.16)"
            strokeWidth="0.8"
          />
        </svg>

        <div className="dk-hud-emblem__inner">
          <span className="dk-hud-emblem__kanji">
            {pick({
              'zh-TW': '東方電腦神殿',
              en: '東方電腦神殿',
              ja: '東方電脳神殿',
            })}
          </span>
          <div className="dk-hud-emblem__meta">
            <span className="dk-hud-emblem__latin">CYBER PANTHEON</span>
            <span className="dk-hud-emblem__seal" aria-hidden="true">
              神殿
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export const ArcadeHud = memo(function ArcadeHud({
  hud,
  character,
  shotType,
  mode = 'arcade',
  autoFire,
  muted,
  showPerf,
  onTogglePause,
  onToggleAutoFire,
  onToggleMute,
}: ArcadeHudProps) {
  const { pick } = useI18n();
  const [marbleBgUrl, setMarbleBgUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('./assets/title_manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { hudMarbleBg?: string } | null) => {
        if (!active || !json?.hudMarbleBg) return;
        setMarbleBgUrl(json.hudMarbleBg);
        document.documentElement.style.setProperty(
          '--dk-marble-bg-image',
          `url('${json.hudMarbleBg}')`,
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const shotProfile = character.shots[shotType];
  const powerPct = Math.max(0, Math.min(100, (hud.power / 400) * 100));

  const isInfiniteLives = mode === 'practice' || hud.lives >= 90;
  const livesCount = Math.max(0, Math.min(MAX_DISPLAY_PIPS, hud.lives));
  const bombsCount = Math.max(0, Math.min(MAX_DISPLAY_PIPS, hud.bombs));

  const diffLabels: Record<DanmakuHudSnapshot['difficulty'], string> = {
    easy: 'EASY',
    normal: 'NORMAL',
    hard: 'HARD',
    lunatic: 'LUNATIC',
  };

  return (
    <aside className="dk-ornate-card dk-side-hud" aria-label="Arcade HUD">
      {/* Ornate Temple Marble Background Layer (loaded via manifest — zero 404s when pending) */}
      <div
        className="dk-side-hud__marble-art"
        style={marbleBgUrl ? { backgroundImage: `url('${marbleBgUrl}')` } : undefined}
        aria-hidden="true"
      />
      <div className="dk-side-hud__starfield" aria-hidden="true" />
      <span className="dk-hud-corner dk-hud-corner--tl" aria-hidden="true" />
      <span className="dk-hud-corner dk-hud-corner--tr" aria-hidden="true" />
      <span className="dk-hud-corner dk-hud-corner--bl" aria-hidden="true" />
      <span className="dk-hud-corner dk-hud-corner--br" aria-hidden="true" />

      {/* Header + Difficulty Badge */}
      <div className="dk-hud-header">
        <div className="dk-hud-logo">
          <span className="dk-hud-logo__title">
            {pick({
              'zh-TW': '星界萬神殿',
              en: 'PANTHEON DANMAKU',
              ja: '星界万神殿',
            })}
          </span>
          <span className="dk-hud-logo__sub">
            {pick({
              'zh-TW': '拯救 DeepSeek 公主！',
              en: 'RESCUE PRINCESS DEEPSEEK',
              ja: 'DeepSeek姫を救え！',
            })}
          </span>
        </div>
        <div className="dk-hud-pills">
          {mode === 'replay' && (
            <span className="dk-mode-pill dk-mode-pill--replay">▶ REPLAY</span>
          )}
          {mode === 'practice' && (
            <span className="dk-mode-pill dk-mode-pill--practice">
              ∞ PRACTICE
            </span>
          )}
          <span className={`dk-diff-pill dk-diff-pill--${hud.difficulty}`}>
            {diffLabels[hud.difficulty]}
          </span>
        </div>
      </div>

      {/* 9-Digit Zero-Padded Arcade Hi-Score & Score */}
      <div className="dk-score-box">
        <div className="dk-score-row">
          <span className="dk-score-label">HI-SCORE</span>
          <span className="dk-score-value dk-score-value--hi dk-tabular">
            {formatArcadeScore(Math.max(hud.hiScore, hud.score))}
          </span>
        </div>
        <div className="dk-score-row">
          <span className="dk-score-label">SCORE</span>
          <span className="dk-score-value dk-tabular">
            {formatArcadeScore(hud.score)}
          </span>
        </div>
      </div>

      {/* Player Lives, Spell Bombs, Power, Graze & Point Value */}
      <div className="dk-resources-box">
        <div className="dk-res-row">
          <span className="dk-res-label">
            {pick({ 'zh-TW': '殘機 PLAYER', en: 'PLAYER', ja: '残機 PLAYER' })}
          </span>
          {isInfiniteLives ? (
            <span className="dk-lives-infinite" aria-label="Infinite Lives">
              ∞
            </span>
          ) : (
            <span className="dk-pips" aria-label={`${livesCount}`}>
              {Array.from({ length: Math.max(5, livesCount) }).map((_, i) => (
                <span
                  key={i}
                  className={i < livesCount ? 'dk-pip-life' : 'dk-pip-empty'}
                >
                  ★
                </span>
              ))}
            </span>
          )}
        </div>

        <div className="dk-res-row">
          <span className="dk-res-label">
            {pick({ 'zh-TW': '符卡 SPELL', en: 'SPELL', ja: 'ボム SPELL' })}
          </span>
          <span className="dk-pips" aria-label={`${bombsCount}`}>
            {Array.from({ length: Math.max(5, bombsCount) }).map((_, i) => (
              <span
                key={i}
                className={i < bombsCount ? 'dk-pip-bomb' : 'dk-pip-empty'}
              >
                ✦
              </span>
            ))}
          </span>
        </div>

        <div className="dk-power-row">
          <div className="dk-power-head">
            <span className="dk-res-label">
              {pick({ 'zh-TW': '靈力 POWER', en: 'POWER', ja: '霊力 POWER' })}
            </span>
            <span className="dk-power-num dk-tabular">
              <span
                className={`dk-power-lv ${hud.power >= 400 ? 'dk-power-lv--max' : ''}`}
              >
                {hud.power >= 400
                  ? 'MAX'
                  : `Lv.${Math.min(4, Math.floor(hud.power / 100) + 1)}`}
              </span>{' '}
              {formatPower(hud.power)} / 4.00
            </span>
          </div>
          <div className="dk-power-bar">
            <div className="dk-power-fill" style={{ width: `${powerPct}%` }} />
          </div>
        </div>

        <div className="dk-mini-stats">
          <div className="dk-mini-stat">
            <span className="dk-mini-stat__label">GRAZE</span>
            <span className="dk-mini-stat__val dk-tabular">{hud.graze}</span>
          </div>
          <div className="dk-mini-stat">
            <span className="dk-mini-stat__label">
              {pick({ 'zh-TW': '點數值', en: 'PT VALUE', ja: '最大得点' })}
            </span>
            <span className="dk-mini-stat__val dk-tabular">
              {hud.pointValue.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Stage, Pilot & BGM Track Readout */}
      <div className="dk-stage-info">
        <div className="dk-hud-avatar">
          <img
            src={character.portraitUrl}
            alt={pick(character.name)}
            draggable={false}
          />
        </div>
        <div className="dk-stage-info__text">
          <div className="dk-stage-info__stage">
            {pick(hud.stageTitle)}
          </div>
          <div className="dk-stage-info__shot">
            {pick(character.name)} · [{shotType}] {pick(shotProfile.name)}
          </div>
          <div className="dk-stage-info__bgm">
            ♪{' '}
            {hud.bgmTitle
              ? pick(hud.bgmTitle).replace(/^♪\s*/, '')
              : pick({
                  'zh-TW': '星界彈幕交響曲',
                  en: 'Astral Danmaku Symphony',
                  ja: '星界弾幕シンフォニー',
                })}
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="dk-hud-quickbar">
        <button
          type="button"
          className="dk-btn dk-hud-qbtn"
          onClick={onTogglePause}
        >
          {hud.paused
            ? pick({ 'zh-TW': '▶ 繼續', en: '▶ Resume', ja: '▶ 再開' })
            : pick({ 'zh-TW': '⏸ 暫停', en: '⏸ Pause', ja: '⏸ 一時停止' })}
        </button>

        <button
          type="button"
          className={`dk-btn dk-hud-qbtn ${autoFire ? 'dk-btn--active' : ''}`}
          onClick={onToggleAutoFire}
        >
          {autoFire
            ? pick({ 'zh-TW': '自動射擊 ON', en: 'Auto-Fire ON', ja: '自動射撃 ON' })
            : pick({ 'zh-TW': '自動射擊 OFF', en: 'Auto-Fire OFF', ja: '自動射撃 OFF' })}
        </button>

        <button
          type="button"
          className={`dk-btn dk-hud-qbtn ${muted ? 'dk-btn--danger' : ''}`}
          onClick={onToggleMute}
        >
          {muted
            ? pick({ 'zh-TW': '🔇 靜音中', en: '🔇 Muted', ja: '🔇 ミュート' })
            : pick({ 'zh-TW': '🔊 音效開', en: '🔊 Audio ON', ja: '🔊 音声 ON' })}
        </button>
      </div>

      {/* Performance Telemetry Strip (?perf=1) */}
      {showPerf && (
        <div className="dk-perf-strip dk-tabular">
          <span>FPS {Math.round(hud.fps)}</span>
          <span>BULLETS {hud.bulletCount}</span>
          <span>{hud.backend.toUpperCase()}</span>
        </div>
      )}

      {/* Bottom Dock: Memoized Controls Legend + Vertical Cyber Pantheon Emblem Seal */}
      <HudBottomDock />
    </aside>
  );
});
