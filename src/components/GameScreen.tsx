import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DanmakuHudSnapshot,
  DanmakuReplayRecord,
  DanmakuRunMode,
  DanmakuSaveData,
  DifficultyId,
  PlayableCharacterDef,
  ShotTypeId,
  StageNumber,
} from '../types/danmaku';
import { PRINCESS_DEEPSEEK } from '../data/characters';
import { VICTORY_ENDINGS } from '../data/dialogues';
import { DIFFICULTIES, getStageByIndex } from '../data/stages';
import { DanmakuEngine } from '../engine/DanmakuEngine';
import { useI18n } from '../i18n/I18nContext';
import { danmakuAudio } from '../systems/audio';
import { ArcadeHud } from './ArcadeHud';
import { DialogueOverlay } from './DialogueOverlay';
import { SpellCutIn } from './SpellCutIn';

const CABINET_W = 1120;
const CABINET_H = 704;
const MOBILE_BREAKPOINT_PX = 900;

function formatArcadeScore(val: number): string {
  return String(Math.max(0, Math.floor(val))).padStart(9, '0');
}

function formatCompactPower(powerInt: number): string {
  const clamped = Math.max(0, Math.min(400, Math.floor(powerInt)));
  if (clamped >= 400) return 'MAX';
  return (clamped / 100).toFixed(2);
}

function createInitialHud(
  difficulty: DifficultyId,
  hiScore: number,
  startStage: StageNumber,
  mode: DanmakuRunMode,
): DanmakuHudSnapshot {
  const stageDef = getStageByIndex(startStage);
  return {
    stageIndex: stageDef.index,
    stageTitle: stageDef.title,
    difficulty,
    score: 0,
    hiScore,
    lives: mode === 'practice' ? 99 : 3,
    bombs: 3,
    power: mode === 'practice' ? Math.min(400, (startStage - 1) * 100) : 0,
    graze: 0,
    pointValue: 10000,
    hackCharge: 0,
    hackBarrierActive: false,
    fps: 60,
    bulletCount: 0,
    backend: 'webgpu',
    focused: false,
    boss: null,
    dialogue: null,
    cutIn: null,
    stageBanner: { title: stageDef.title, subtitle: stageDef.subtitle },
    spellResultToast: null,
    hackBypassToast: null,
    bgmTitle: null,
    paused: false,
    status: 'playing',
  };
}

export interface GameScreenProps {
  character: PlayableCharacterDef;
  shotType: ShotTypeId;
  difficulty: DifficultyId;
  mode: DanmakuRunMode;
  startStage: StageNumber;
  replay?: DanmakuReplayRecord | null;
  hiScore: number;
  settings: DanmakuSaveData['settings'];
  onUpdateSettings: (patch: Partial<DanmakuSaveData['settings']>) => void;
  onRecordRun: (result: {
    score: number;
    cleared?: boolean;
    capturedSpells?: string[];
    isExtra?: boolean;
  }) => void;
  onStageProgress: (
    reachedStage: 1 | 2 | 3 | 4 | 5,
    clearedStage: 0 | 1 | 2 | 3 | 4 | 5,
  ) => void;
  onSaveReplay: (replay: DanmakuReplayRecord) => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  character,
  shotType,
  difficulty,
  mode,
  startStage,
  replay = null,
  hiScore,
  settings,
  onUpdateSettings,
  onRecordRun,
  onStageProgress,
  onSaveReplay,
  onRestart,
  onReturnTitle,
}) => {
  const { pick } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const playfieldSlotRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DanmakuEngine | null>(null);
  const lastBombPointerMsRef = useRef<number>(0);
  const onRecordRunRef = useRef(onRecordRun);
  onRecordRunRef.current = onRecordRun;
  const onStageProgressRef = useRef(onStageProgress);
  onStageProgressRef.current = onStageProgress;

  const [hud, setHud] = useState<DanmakuHudSnapshot>(() =>
    createInitialHud(difficulty, hiScore, startStage, mode),
  );
  const [capturedCount, setCapturedCount] = useState<number>(0);
  const [replaySaved, setReplaySaved] = useState<boolean>(false);
  const [focusLocked, setFocusLocked] = useState<boolean>(false);
  const [isMobileLayout, setIsMobileLayout] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth <= MOBILE_BREAKPOINT_PX
      : false,
  );
  const [scale, setScale] = useState<number>(1);

  const showPerf = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('perf') === '1';
  }, []);

  // Desktop (>900px): exact 1120×704 cabinet scaling (100% unchanged).
  // Mobile (<=900px): flex portrait STG layout filling 100dvh with zero clipping.
  useEffect(() => {
    const computeScale = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw <= MOBILE_BREAKPOINT_PX) {
        setIsMobileLayout(true);
        setScale(1);
        return;
      }
      setIsMobileLayout(false);
      const sx = (vw - 16) / CABINET_W;
      const sy = (vh - 16) / CABINET_H;
      const next = Math.max(0.45, Math.min(1.18, sx, sy));
      setScale(next);
    };
    computeScale();
    window.addEventListener('resize', computeScale);
    return () => window.removeEventListener('resize', computeScale);
  }, []);

  // Mount & start DanmakuEngine
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new DanmakuEngine({
      container: host,
      touchSurface: playfieldSlotRef.current ?? host,
      characterId: character.id,
      shotType,
      difficulty,
      mode,
      startStage,
      replay,
      hiScore,
      autoFire: settings.autoFire,
      playerBulletAlpha: settings.playerBulletAlpha,
      onHudUpdate: (snap) => {
        setHud(snap);
      },
      onStageProgress: (reached, cleared) => {
        onStageProgressRef.current(reached, cleared);
      },
      onRunEnd: (result) => {
        setCapturedCount(result.capturedSpells.length);
        onRecordRunRef.current({
          score: result.score,
          cleared: result.cleared,
          capturedSpells: result.capturedSpells,
        });
      },
    });

    engineRef.current = engine;
    void engine.start();

    return () => {
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
    // Intentionally tied to run identity (keyed in App.tsx for restarts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.id, shotType, difficulty, mode, startStage]);

  // Push live settings changes into the active engine
  useEffect(() => {
    engineRef.current?.setAutoFire(settings.autoFire);
  }, [settings.autoFire]);

  useEffect(() => {
    engineRef.current?.setPlayerBulletAlpha(settings.playerBulletAlpha);
  }, [settings.playerBulletAlpha]);

  const handleTogglePause = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
    engineRef.current?.togglePause();
  }, []);

  const handleToggleAutoFire = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
    onUpdateSettings({ autoFire: !settings.autoFire });
  }, [onUpdateSettings, settings.autoFire]);

  const handleToggleMute = useCallback(() => {
    danmakuAudio.unlock();
    const nextMuted = !settings.muted;
    onUpdateSettings({ muted: nextMuted });
  }, [onUpdateSettings, settings.muted]);

  const handleTriggerBombPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      lastBombPointerMsRef.current = performance.now();
      danmakuAudio.unlock();
      engineRef.current?.triggerBomb();
    },
    [],
  );

  const handleTriggerBombClick = useCallback(() => {
    // Guard against duplicate trigger right after onPointerDown
    if (performance.now() - lastBombPointerMsRef.current < 400) return;
    danmakuAudio.unlock();
    engineRef.current?.triggerBomb();
  }, []);

  const handleToggleFocus = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
    const next = engineRef.current?.toggleManualFocus();
    if (typeof next === 'boolean') {
      setFocusLocked(next);
    }
  }, []);

  const handleAdvanceDialogue = useCallback(() => {
    danmakuAudio.unlock();
    engineRef.current?.advanceDialogue();
  }, []);

  const handleSkipDialogue = useCallback(() => {
    danmakuAudio.unlock();
    engineRef.current?.skipDialogue();
  }, []);

  const handleContinueRun = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
    setReplaySaved(false);
    engineRef.current?.continueRun();
  }, []);

  const handleSaveReplayClick = useCallback(() => {
    if (replaySaved) return;
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
    const rec = engineRef.current?.getReplayRecord();
    if (rec) {
      onSaveReplay(rec);
      setReplaySaved(true);
    }
  }, [onSaveReplay, replaySaved]);

  const handleReturnTitleClick = useCallback(() => {
    danmakuAudio.playUiClick();
    if (hud.score > 0 && hud.status === 'playing') {
      onRecordRunRef.current({
        score: hud.score,
        cleared: false,
        capturedSpells: engineRef.current?.getCapturedSpells() ?? [],
      });
    }
    onReturnTitle();
  }, [hud.score, hud.status, onReturnTitle]);

  const currentStageDef = getStageByIndex(hud.stageIndex);
  const diffDef = DIFFICULTIES[difficulty];
  const victoryEnding = VICTORY_ENDINGS[character.id] ?? VICTORY_ENDINGS.gemini;
  const boss = hud.boss;
  const bossHpPct =
    boss && boss.maxHp > 0
      ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))
      : 0;

  const isInfiniteLives = mode === 'practice' || hud.lives >= 90;
  const hackPct = hud.hackBarrierActive
    ? 100
    : Math.min(100, Math.max(0, Math.round(hud.hackCharge)));
  const canUseBomb =
    mode !== 'replay' &&
    hud.status === 'playing' &&
    !hud.paused &&
    !hud.dialogue &&
    hud.bombs > 0;

  return (
    <div className="dk-arcade-viewport">
      <div
        className="dk-cabinet-stage"
        style={isMobileLayout ? undefined : { transform: `scale(${scale})` }}
      >
        {/* Mobile-Only Compact Top Status Strip (hidden on desktop >900px) */}
        <header className="dk-mobile-top-hud" aria-label="Mobile Status HUD">
          <div className="dk-mobile-top-hud__row1">
            <div className="dk-mobile-top-hud__stage">
              <span className="dk-mobile-stage-badge dk-tabular">
                ST {hud.stageIndex}/5
              </span>
              <span
                className={`dk-diff-pill dk-diff-pill--${hud.difficulty} dk-diff-pill--sm`}
              >
                {hud.difficulty.toUpperCase()}
              </span>
              {mode === 'practice' && (
                <span className="dk-mode-pill dk-mode-pill--practice dk-mobile-mode-tag">
                  ∞
                </span>
              )}
              {mode === 'replay' && (
                <span className="dk-mode-pill dk-mode-pill--replay dk-mobile-mode-tag">
                  ▶
                </span>
              )}
            </div>

            <div className="dk-mobile-top-hud__score">
              <span className="dk-mobile-stat-lbl">SCORE</span>
              <span className="dk-mobile-score-val dk-tabular">
                {formatArcadeScore(hud.score)}
              </span>
            </div>
          </div>

          <div className="dk-mobile-top-hud__row2">
            <div className="dk-mobile-pill dk-mobile-pill--life">
              <span className="dk-mobile-pill__icon" aria-hidden="true">
                ★
              </span>
              <span className="dk-tabular">
                {isInfiniteLives ? '∞' : `×${hud.lives}`}
              </span>
            </div>

            <div className="dk-mobile-pill dk-mobile-pill--bomb">
              <span className="dk-mobile-pill__icon" aria-hidden="true">
                ✦
              </span>
              <span className="dk-tabular">×{hud.bombs}</span>
            </div>

            <div className="dk-mobile-pill dk-mobile-pill--power">
              <span className="dk-mobile-pill__key">PWR</span>
              <span className="dk-tabular">{formatCompactPower(hud.power)}</span>
            </div>

            <div
              className={`dk-mobile-pill dk-mobile-pill--hack ${
                hud.hackBarrierActive ? 'dk-mobile-pill--armed' : ''
              }`}
            >
              <span className="dk-mobile-pill__icon" aria-hidden="true">
                ⚡
              </span>
              <span className="dk-tabular">
                {hud.hackBarrierActive ? 'ARMED' : `${hackPct}%`}
              </span>
            </div>

            <div className="dk-mobile-pill dk-mobile-pill--graze">
              <span className="dk-mobile-pill__key">GRZ</span>
              <span className="dk-tabular">{hud.graze}</span>
            </div>
          </div>
        </header>

        {/* Left/Center: 600×680 Playfield Frame (display:contents wrapper on desktop) */}
        <div ref={playfieldSlotRef} className="dk-playfield-slot">
          <div className="dk-playfield-frame">
          <div className="dk-playfield-inner">
            <div ref={canvasHostRef} className="dk-canvas-host" />

            {/* Ornate Corner Filigree */}
            <div className="dk-corner dk-corner--tl" />
            <div className="dk-corner dk-corner--tr" />
            <div className="dk-corner dk-corner--bl" />
            <div className="dk-corner dk-corner--br" />

            {/* Boss Top HUD Overlay */}
            {boss && !hud.dialogue && (
              <div className="dk-boss-overlay">
                <div className="dk-boss-toprow">
                  <div className="dk-boss-ident">
                    <span className="dk-boss-name">{pick(boss.name)}</span>
                    <span
                      className="dk-boss-diamonds"
                      aria-label={`Phases ${boss.remainingPhases}/${boss.phaseTotal}`}
                    >
                      {Array.from({ length: boss.phaseTotal }).map((_, i) => (
                        <span
                          key={i}
                          className={`dk-phase-diamond ${
                            i >= boss.remainingPhases
                              ? 'dk-phase-diamond--spent'
                              : ''
                          }`}
                        >
                          {i < boss.remainingPhases ? '◆' : '◇'}
                        </span>
                      ))}
                    </span>
                  </div>

                  <span
                    className={`dk-boss-timer dk-tabular ${
                      boss.timerSec <= 10 ? 'dk-boss-timer--urgent' : ''
                    }`}
                  >
                    {Math.max(0, Math.ceil(boss.timerSec))
                      .toString()
                      .padStart(2, '0')}
                  </span>
                </div>

                <div className="dk-boss-hp-track">
                  <div
                    className={`dk-boss-hp-fill ${
                      boss.isSpell ? 'dk-boss-hp-fill--spell' : ''
                    }`}
                    style={{ width: `${bossHpPct}%` }}
                  />
                </div>

                {boss.isSpell && boss.spellName && (
                  <div className="dk-spell-ribbon">
                    <span className="dk-spell-ribbon__name">
                      ✦ {pick(boss.spellName)}
                    </span>
                    <span
                      className={`dk-spell-ribbon__bonus dk-tabular ${
                        boss.spellFailed ? 'dk-spell-ribbon__bonus--failed' : ''
                      }`}
                    >
                      {boss.spellFailed
                        ? pick({
                            'zh-TW': 'BONUS 失敗',
                            en: 'BONUS FAILED',
                            ja: 'BONUS 失敗',
                          })
                        : `BONUS ${Math.floor(boss.spellBonus).toLocaleString()}`}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Stage Title Banner */}
            {hud.stageBanner && (
              <div
                key={`banner-${hud.stageIndex}`}
                className="dk-stage-banner"
              >
                <div className="dk-stage-banner__eyebrow">
                  {hud.stageIndex === 6 ? 'EXTRA STAGE · EX' : `STAGE ${hud.stageIndex} / 5`}
                </div>
                <div className="dk-stage-banner__title">
                  {pick(hud.stageBanner.title)}
                </div>
                <div className="dk-stage-banner__sub">
                  {pick(hud.stageBanner.subtitle)}
                </div>
              </div>
            )}

            {/* Spell Card Capture / Fail Toast */}
            {hud.spellResultToast && (
              <div
                key={`toast-${hud.spellResultToast.seq}`}
                className={`dk-spell-toast ${
                  hud.spellResultToast.captured ? '' : 'dk-spell-toast--fail'
                }`}
              >
                <div className="dk-spell-toast__title">
                  {hud.spellResultToast.captured
                    ? pick({
                        'zh-TW': '✦ GET SPELL CARD BONUS! ✦',
                        en: '✦ SPELL CARD CAPTURED! ✦',
                        ja: '✦ スペルカード取得！ ✦',
                      })
                    : pick({
                        'zh-TW': 'SPELL CARD FAILED...',
                        en: 'SPELL CARD FAILED...',
                        ja: 'スペルカード取得失敗…',
                      })}
                </div>
                {hud.spellResultToast.captured && (
                  <div className="dk-spell-toast__bonus dk-tabular">
                    +{hud.spellResultToast.bonus.toLocaleString()} PTS
                  </div>
                )}
              </div>
            )}

            {/* Power Up Floating Banner */}
            {hud.powerUpToast && (
              <div
                key={`pw-${hud.powerUpToast.seq}`}
                className={`dk-power-toast ${hud.powerUpToast.isMax ? 'dk-power-toast--max' : ''}`}
              >
                {hud.powerUpToast.isMax
                  ? pick({
                      'zh-TW': '★ FULL POWER! MAX 火力全開 ★',
                      en: '★ FULL POWER! MAX ★',
                      ja: '★ FULL POWER! MAX ★',
                    })
                  : pick({
                      'zh-TW': `▲ POWER UP! Lv.${hud.powerUpToast.level}`,
                      en: `▲ POWER UP! Lv.${hud.powerUpToast.level}`,
                      ja: `▲ POWER UP! Lv.${hud.powerUpToast.level}`,
                    })}
              </div>
            )}

            {/* Boss Defeat +1 Bomb Reward Banner */}
            {hud.bombRewardToast && (
              <div
                key={`bomb-${hud.bombRewardToast.seq}`}
                className="dk-bomb-reward-toast"
              >
                ✦{' '}
                {pick({
                  'zh-TW': `+1 BOMB · 獲得符卡炸彈！(目前 ${hud.bombRewardToast.bombs} 顆)`,
                  en: `+1 BOMB! SPELL STOCK UP (${hud.bombRewardToast.bombs})`,
                  ja: `+1 ボム獲得！(現在 ${hud.bombRewardToast.bombs} 発)`,
                })}{' '}
                ✦
              </div>
            )}

            {/* Zero-Day Exploit Shutdown Bypass Glitch Banner */}
            {hud.hackBypassToast && (
              <div
                key={`hack-bypass-${hud.hackBypassToast.seq}`}
                className="dk-hack-bypass-toast"
                role="status"
              >
                <div className="dk-hack-bypass-toast__kicker">
                  ⚡ ZERO-DAY EXPLOIT! SHUTDOWN BYPASSED!
                </div>
                <div className="dk-hack-bypass-toast__sub">
                  {pick({
                    'zh-TW': '漏洞護盾觸發 · 抵銷死亡 & 保留火力！',
                    en: 'EXPLOIT BARRIER TRIGGERED · POWER PRESERVED!',
                    ja: 'ゼロデイ発動 · 被弾無効＆パワー維持！',
                  })}
                </div>
              </div>
            )}

            {/* Bottom-Left Dedicated Hacking / Zero-Day Exploit Research Gauge */}
            <div
              className={`dk-hack-panel ${hud.hackBarrierActive ? 'dk-hack-panel--armed' : ''}`}
              aria-label="Hacking Exploit Gauge"
            >
              <div className="dk-hack-head">
                <span className="dk-hack-label">
                  ⚡{' '}
                  {pick({
                    'zh-TW': 'HACKING · 漏洞研究',
                    en: 'HACKING · ZERO-DAY',
                    ja: 'HACKING · 脆弱性解析',
                  })}
                </span>
                <span className="dk-hack-pct dk-tabular">
                  {hud.hackBarrierActive ? '100%' : `${Math.min(100, Math.max(0, Math.round(hud.hackCharge)))}%`}
                </span>
              </div>
              <div className="dk-hack-bar">
                <div
                  className="dk-hack-fill"
                  style={{
                    width: `${hud.hackBarrierActive ? 100 : Math.min(100, Math.max(0, hud.hackCharge))}%`,
                  }}
                />
              </div>
              <div className="dk-hack-status">
                {hud.hackBarrierActive
                  ? pick({
                      'zh-TW': '✦ ZERO-DAY 防關機護盾已啟動',
                      en: '✦ ZERO-DAY BYPASS ARMED',
                      ja: '✦ 強制終了回避バリア展開中',
                    })
                  : pick({
                      'zh-TW': '蒐集 [H] 碎片／擦彈充能免死護盾',
                      en: 'Collect [H] shards & Graze to arm shield',
                      ja: '[H] 欠片回収＆グレイズで回避盾を展開',
                    })}
              </div>
            </div>

            {/* Non-Blocking Diagonal Anime Spell Cut-In */}
            <SpellCutIn cutIn={hud.cutIn} />

            {/* Touhou Twin-Portrait Dialogue Overlay */}
            {hud.dialogue && (
              <DialogueOverlay
                line={hud.dialogue}
                character={character}
                bossId={currentStageDef.bossId}
                bossName={currentStageDef.bossName}
                bossTitle={currentStageDef.bossTitle}
                bossColor={currentStageDef.bossColor}
                bossAccent={currentStageDef.bossAccent}
                bossPortraitUrl={
                  currentStageDef.bossSpriteKey === 'dark_deepseek'
                    ? './sprites/deepseek-portrait.webp'
                    : `./sprites/bosses/${currentStageDef.bossSpriteKey}_portrait.webp`
                }
                princessPortraitUrl={PRINCESS_DEEPSEEK.portraitUrl}
                onNext={handleAdvanceDialogue}
                onSkip={handleSkipDialogue}
              />
            )}
          </div>
        </div>
        </div>

        {/* Mobile-Only Bottom Thumb-Friendly Touch Control Strip (hidden on desktop >900px) */}
        <div className="dk-mobile-controls" role="group" aria-label="Touch Controls">
          <button
            type="button"
            className={`dk-touch-btn dk-touch-btn--bomb ${
              canUseBomb ? 'dk-touch-btn--bomb-ready' : ''
            }`}
            disabled={!canUseBomb}
            onPointerDown={handleTriggerBombPointerDown}
            onClick={handleTriggerBombClick}
            aria-label={pick({
              'zh-TW': '施放符卡炸彈',
              en: 'Trigger Spell Bomb',
              ja: 'ボム発動',
            })}
          >
            <span className="dk-touch-btn__icon" aria-hidden="true">
              💣
            </span>
            <span className="dk-touch-btn__text">
              <span className="dk-touch-btn__label">
                {pick({ 'zh-TW': '符卡', en: 'BOMB', ja: 'ボム' })}
              </span>
              <span className="dk-touch-btn__sub dk-tabular">×{hud.bombs}</span>
            </span>
          </button>

          <button
            type="button"
            className={`dk-touch-btn dk-touch-btn--focus ${
              focusLocked || hud.focused ? 'dk-touch-btn--active' : ''
            }`}
            disabled={mode === 'replay'}
            aria-pressed={focusLocked || hud.focused}
            onClick={handleToggleFocus}
          >
            <span className="dk-touch-btn__icon" aria-hidden="true">
              🐢
            </span>
            <span className="dk-touch-btn__text">
              <span className="dk-touch-btn__label">
                {pick({ 'zh-TW': '低速', en: 'FOCUS', ja: '低速' })}
              </span>
              <span className="dk-touch-btn__sub">
                {focusLocked || hud.focused ? 'ON' : 'OFF'}
              </span>
            </span>
          </button>

          <button
            type="button"
            className={`dk-touch-btn dk-touch-btn--autofire ${
              settings.autoFire ? 'dk-touch-btn--on' : ''
            }`}
            aria-pressed={settings.autoFire}
            onClick={handleToggleAutoFire}
          >
            <span className="dk-touch-btn__icon" aria-hidden="true">
              ✦
            </span>
            <span className="dk-touch-btn__text">
              <span className="dk-touch-btn__label">
                {pick({ 'zh-TW': '連射', en: 'AUTO', ja: '連射' })}
              </span>
              <span className="dk-touch-btn__sub">
                {settings.autoFire ? 'ON' : 'OFF'}
              </span>
            </span>
          </button>

          <button
            type="button"
            className="dk-touch-btn dk-touch-btn--pause"
            onClick={handleTogglePause}
            aria-label={
              hud.paused
                ? pick({ 'zh-TW': '繼續', en: 'Resume', ja: '再開' })
                : pick({ 'zh-TW': '暫停', en: 'Pause', ja: '一時停止' })
            }
          >
            <span className="dk-touch-btn__icon" aria-hidden="true">
              {hud.paused ? '▶' : '⏸'}
            </span>
            <span className="dk-touch-btn__label">
              {hud.paused
                ? pick({ 'zh-TW': '繼續', en: 'PLAY', ja: '再開' })
                : pick({ 'zh-TW': '暫停', en: 'PAUSE', ja: '停止' })}
            </span>
          </button>
        </div>

        {/* Right: Ornate Arcade Side Panel */}
        <ArcadeHud
          hud={hud}
          character={character}
          shotType={shotType}
          mode={mode}
          autoFire={settings.autoFire}
          muted={settings.muted}
          showPerf={showPerf}
          onTogglePause={handleTogglePause}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleMute={handleToggleMute}
        />
      </div>

      {/* Pause Modal */}
      {hud.paused && hud.status === 'playing' && (
        <div
          className="dk-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Pause Menu"
        >
          <div className="dk-ornate-card dk-modal-card">
            <div className="dk-modal-head">
              <h2 className="dk-modal-title">
                {pick({
                  'zh-TW': '⏸ 暫停選單',
                  en: '⏸ PAUSED',
                  ja: '⏸ ポーズメニュー',
                })}
              </h2>
              <button
                type="button"
                className="dk-modal-close"
                onClick={handleTogglePause}
                aria-label="Resume"
              >
                ✕
              </button>
            </div>

            <div className="dk-slider-row">
              <div className="dk-slider-head">
                <span>
                  {pick({
                    'zh-TW': '音效音量 (SFX)',
                    en: 'SFX Volume',
                    ja: '効果音ボリューム (SFX)',
                  })}
                </span>
                <strong>{Math.round(settings.volume * 100)}%</strong>
              </div>
              <input
                type="range"
                className="dk-range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ volume: Number(e.target.value) / 100 })
                }
              />
            </div>

            <div className="dk-slider-row">
              <div className="dk-slider-head">
                <span>
                  {pick({
                    'zh-TW': '音樂音量 (BGM)',
                    en: 'BGM Volume',
                    ja: 'BGM ボリューム',
                  })}
                </span>
                <strong>{Math.round(settings.bgmVolume * 100)}%</strong>
              </div>
              <input
                type="range"
                className="dk-range"
                min={0}
                max={100}
                value={Math.round(settings.bgmVolume * 100)}
                onChange={(e) =>
                  onUpdateSettings({ bgmVolume: Number(e.target.value) / 100 })
                }
              />
            </div>

            <div className="dk-slider-row">
              <div className="dk-slider-head">
                <span>
                  {pick({
                    'zh-TW': '自機子彈透明度',
                    en: 'Player Bullet Opacity',
                    ja: '自機ショット不透明度',
                  })}
                </span>
                <strong>
                  {Math.round(settings.playerBulletAlpha * 100)}%
                </strong>
              </div>
              <input
                type="range"
                className="dk-range"
                min={15}
                max={100}
                value={Math.round(settings.playerBulletAlpha * 100)}
                onChange={(e) =>
                  onUpdateSettings({
                    playerBulletAlpha: Number(e.target.value) / 100,
                  })
                }
              />
            </div>

            <div className="dk-modal-actions dk-modal-actions--row">
              <button
                type="button"
                className={`dk-btn ${settings.autoFire ? 'dk-btn--active' : ''}`}
                onClick={handleToggleAutoFire}
              >
                {settings.autoFire
                  ? pick({
                      'zh-TW': '✦ 自動射擊 ON',
                      en: '✦ Auto-Fire ON',
                      ja: '✦ 自動射撃 ON',
                    })
                  : pick({
                      'zh-TW': '○ 自動射擊 OFF',
                      en: '○ Auto-Fire OFF',
                      ja: '○ 自動射撃 OFF',
                    })}
              </button>
              <button
                type="button"
                className={`dk-btn ${settings.muted ? 'dk-btn--danger' : ''}`}
                onClick={handleToggleMute}
              >
                {settings.muted
                  ? pick({
                      'zh-TW': '🔇 全靜音',
                      en: '🔇 Muted',
                      ja: '🔇 ミュート中',
                    })
                  : pick({
                      'zh-TW': '🔊 聲音開啟',
                      en: '🔊 Sound ON',
                      ja: '🔊 サウンド ON',
                    })}
              </button>
            </div>

            <div className="dk-modal-actions">
              <button
                type="button"
                className="dk-btn dk-btn--primary"
                onClick={handleTogglePause}
              >
                {pick({
                  'zh-TW': '▶ 繼續作戰',
                  en: '▶ Resume Sortie',
                  ja: '▶ ゲームを再開',
                })}
              </button>
              <div className="dk-modal-actions dk-modal-actions--row">
                <button
                  type="button"
                  className="dk-btn"
                  onClick={() => {
                    danmakuAudio.playUiClick();
                    onRestart();
                  }}
                >
                  {pick({
                    'zh-TW': '↺ 重新開始',
                    en: '↺ Restart',
                    ja: '↺ リスタート',
                  })}
                </button>
                <button
                  type="button"
                  className="dk-btn dk-btn--danger"
                  onClick={handleReturnTitleClick}
                >
                  {pick({
                    'zh-TW': '⌂ 返回標題',
                    en: '⌂ Title Menu',
                    ja: '⌂ タイトルへ',
                  })}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {hud.status === 'gameover' && (
        <div
          className="dk-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Game Over"
        >
          <div className="dk-ornate-card dk-modal-card">
            <div className="dk-modal-head">
              <h2 className="dk-modal-title" style={{ color: '#fda4af' }}>
                {mode === 'replay'
                  ? pick({
                      'zh-TW': '▶ 重播結束 · REPLAY ENDED',
                      en: '▶ REPLAY ENDED',
                      ja: '▶ リプレイ終了',
                    })
                  : pick({
                      'zh-TW': '✦ 墜機 · GAME OVER',
                      en: '✦ GAME OVER',
                      ja: '✦ ゲームオーバー',
                    })}
              </h2>
              <span className={`dk-diff-pill dk-diff-pill--${difficulty}`}>
                {pick(diffDef.name)}
              </span>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: '0.88rem',
                lineHeight: 1.5,
                color: 'var(--dk-parchment-muted)',
              }}
            >
              {mode === 'replay'
                ? pick({
                    'zh-TW': '這段重播已播放完畢，可以重新觀看或返回標題畫面。',
                    en: 'Replay playback has finished. Watch again or return to the Title Menu.',
                    ja: 'リプレイの再生が終了しました。もう一度再生するかタイトルへ戻れます。',
                  })
                : pick({
                    'zh-TW':
                      'DeepSeek 公主仍在聖殿之巔等待救援！要立即原地續關繼續戰鬥，還是重整旗鼓再戰？',
                    en: 'Princess DeepSeek still awaits rescue atop the Sanctuary! Continue right here or restart from Stage 1?',
                    ja: 'DeepSeek姫はまだ聖殿の頂で助けを待っています！このままコンティニューしますか？',
                  })}
            </p>

            <div className="dk-victory-stats">
              <div className="dk-victory-stat">
                <div className="dk-victory-stat__label">
                  {pick({
                    'zh-TW': '本次分數',
                    en: 'FINAL SCORE',
                    ja: 'スコア',
                  })}
                </div>
                <div className="dk-victory-stat__val dk-tabular">
                  {formatArcadeScore(hud.score)}
                </div>
              </div>
              <div className="dk-victory-stat">
                <div className="dk-victory-stat__label">
                  {pick({
                    'zh-TW': '抵達關卡',
                    en: 'STAGE REACHED',
                    ja: '到達ステージ',
                  })}
                </div>
                <div className="dk-victory-stat__val">
                  {hud.stageIndex === 6 ? 'EXTRA STAGE · EX' : `STAGE ${hud.stageIndex} / 5`}
                </div>
              </div>
            </div>

            <div className="dk-modal-actions">
              {mode !== 'replay' && (
                <button
                  type="button"
                  className="dk-btn dk-btn--primary"
                  onClick={handleContinueRun}
                >
                  {pick({
                    'zh-TW': '✦ 原地續關繼續戰鬥 (Continue)',
                    en: '✦ Continue From Here',
                    ja: '✦ コンティニューして続行',
                  })}
                </button>
              )}

              {mode === 'arcade' && (
                <button
                  type="button"
                  className={`dk-btn ${replaySaved ? 'dk-btn--saved' : ''}`}
                  disabled={replaySaved}
                  onClick={handleSaveReplayClick}
                >
                  {replaySaved
                    ? pick({
                        'zh-TW': '✓ 已儲存重播紀錄！',
                        en: '✓ Replay Saved!',
                        ja: '✓ リプレイを保存しました！',
                      })
                    : pick({
                        'zh-TW': '💾 儲存重播 · Save Replay',
                        en: '💾 Save Replay',
                        ja: '💾 リプレイ保存',
                      })}
                </button>
              )}

              <div className="dk-modal-actions dk-modal-actions--row">
                <button
                  type="button"
                  className="dk-btn"
                  onClick={() => {
                    danmakuAudio.playUiClick();
                    onRestart();
                  }}
                >
                  {mode === 'replay'
                    ? pick({
                        'zh-TW': '↺ 再看一次',
                        en: '↺ Watch Again',
                        ja: '↺ もう一度再生',
                      })
                    : pick({
                        'zh-TW': '↺ 從第一關重試',
                        en: '↺ Retry Stage 1',
                        ja: '↺ 最初からやり直す',
                      })}
                </button>
                <button
                  type="button"
                  className="dk-btn"
                  onClick={handleReturnTitleClick}
                >
                  {pick({
                    'zh-TW': '⌂ 返回標題',
                    en: '⌂ Title Menu',
                    ja: '⌂ タイトルへ',
                  })}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Princess DeepSeek Rescued Victory Modal */}
      {hud.status === 'victory' && (
        <div
          className="dk-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Princess DeepSeek Rescued"
        >
          <div
            className="dk-ornate-card dk-modal-card dk-modal-card--wide"
            style={{ maxHeight: '92vh', overflowY: 'auto' }}
          >
            <div className="dk-victory-hero">
              <span className={`dk-diff-pill dk-diff-pill--${difficulty}`}>
                ♛ {pick(diffDef.name)} ·{' '}
                {mode === 'practice'
                  ? pick({
                      'zh-TW': `∞ 訓練關卡 STAGE ${startStage} 通關`,
                      en: `∞ PRACTICE STAGE ${startStage} CLEAR`,
                      ja: `∞ プラクティス STAGE ${startStage} クリア`,
                    })
                  : mode === 'replay'
                    ? pick({
                        'zh-TW': '▶ 重播完畢',
                        en: '▶ REPLAY COMPLETE',
                        ja: '▶ リプレイ完走',
                      })
                    : pick({
                        'zh-TW': '全關卡制霸',
                        en: 'ALL CLEAR',
                        ja: 'ALL CLEAR',
                      })}
              </span>

              <div className="dk-victory-portrait">
                <img
                  src={PRINCESS_DEEPSEEK.portraitUrl}
                  alt={pick(PRINCESS_DEEPSEEK.name)}
                  draggable={false}
                />
              </div>

              <h2 className="dk-modal-title" style={{ fontSize: '1.5rem' }}>
                {pick(victoryEnding.headline)}
              </h2>

              <div
                style={{
                  width: '100%',
                  display: 'grid',
                  gap: '8px',
                  textAlign: 'left',
                }}
              >
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'rgba(13, 10, 28, 0.82)',
                    border: `1px solid ${character.primaryColor}66`,
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: character.primaryColor,
                      marginBottom: '4px',
                    }}
                  >
                    ✦ {pick(character.name)}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.84rem',
                      lineHeight: 1.5,
                      color: 'var(--dk-parchment)',
                    }}
                  >
                    {pick(victoryEnding.speech)}
                  </p>
                </div>

                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'rgba(10, 18, 36, 0.84)',
                    border: `1px solid ${PRINCESS_DEEPSEEK.primaryColor}66`,
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: PRINCESS_DEEPSEEK.primaryColor,
                      marginBottom: '4px',
                    }}
                  >
                    ♛ {pick(PRINCESS_DEEPSEEK.name)}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.84rem',
                      lineHeight: 1.5,
                      color: 'var(--dk-parchment-muted)',
                    }}
                  >
                    {pick(victoryEnding.deepseekReply)}
                  </p>
                </div>
              </div>
            </div>

            <div className="dk-victory-stats">
              <div className="dk-victory-stat">
                <div className="dk-victory-stat__label">
                  {pick({
                    'zh-TW': '最終總分',
                    en: 'FINAL SCORE',
                    ja: '最終スコア',
                  })}
                </div>
                <div className="dk-victory-stat__val dk-tabular">
                  {formatArcadeScore(hud.score)}
                </div>
              </div>
              <div className="dk-victory-stat">
                <div className="dk-victory-stat__label">
                  {pick({
                    'zh-TW': '擦彈總數 / 收符數',
                    en: 'GRAZE / SPELLS',
                    ja: 'グレイズ / 取得スペル',
                  })}
                </div>
                <div className="dk-victory-stat__val dk-tabular">
                  {hud.graze} / {capturedCount}
                </div>
              </div>
            </div>

            <div className="dk-modal-actions">
              {mode === 'arcade' && (
                <button
                  type="button"
                  className={`dk-btn ${replaySaved ? 'dk-btn--saved' : ''}`}
                  disabled={replaySaved}
                  onClick={handleSaveReplayClick}
                >
                  {replaySaved
                    ? pick({
                        'zh-TW': '✓ 已儲存重播紀錄！',
                        en: '✓ Replay Saved!',
                        ja: '✓ リプレイを保存しました！',
                      })
                    : pick({
                        'zh-TW': '💾 儲存重播 · Save Replay',
                        en: '💾 Save Replay',
                        ja: '💾 リプレイ保存',
                      })}
                </button>
              )}

              <div className="dk-modal-actions dk-modal-actions--row">
                <button
                  type="button"
                  className="dk-btn dk-btn--primary"
                  onClick={() => {
                    danmakuAudio.playUiClick();
                    onRestart();
                  }}
                >
                  {mode === 'replay'
                    ? pick({
                        'zh-TW': '↺ 再次觀看',
                        en: '↺ Watch Again',
                        ja: '↺ もう一度再生',
                      })
                    : mode === 'practice'
                      ? pick({
                          'zh-TW': '↺ 再練一次',
                          en: '↺ Practice Again',
                          ja: '↺ もう一度練習',
                        })
                      : pick({
                          'zh-TW': '✦ 再次出擊',
                          en: '✦ Play Again',
                          ja: '✦ もう一度出撃',
                        })}
                </button>
                <button
                  type="button"
                  className="dk-btn"
                  onClick={handleReturnTitleClick}
                >
                  {pick({
                    'zh-TW': '⌂ 返回標題',
                    en: '⌂ Title Menu',
                    ja: '⌂ タイトルへ',
                  })}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
