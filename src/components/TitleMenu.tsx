import React, { useCallback, useEffect, useState } from 'react';
import type {
  DanmakuReplayRecord,
  DanmakuSaveData,
  DifficultyId,
  Locale,
  LocalizedText,
  PlayableCharacterDef,
  PlayableGirlId,
  ShotTypeId,
} from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../data/stages';
import { PRINCESS_DEEPSEEK } from '../data/characters';
import { isExStageUnlocked } from '../systems/save';
import { PracticeModal } from './PracticeModal';
import { ReplayModal } from './ReplayModal';
import {
  MusicRoomModal,
  OST_TRACK_CATALOG,
  countUnlockedOstTracks,
} from './MusicRoomModal';
import { OptionsModal } from './OptionsModal';
import {
  CharacterMandalaBg,
  DifficultyCardMandalaBg,
  DifficultyPanelMandalaBg,
  ShotCardCrestBg,
  ShotPanelMandalaBg,
} from './OrnateMandalaBg';

type TitleFlowStep = 'menu' | 'select_char' | 'select_shot' | 'select_diff';
type TitleModalId = null | 'practice' | 'replay' | 'music' | 'options';
type MenuItemId = 'start' | 'extra' | 'practice' | 'replay' | 'music' | 'options';

const LOCALE_OPTIONS: Array<{ id: Locale; label: string }> = [
  { id: 'zh-TW', label: '繁中' },
  { id: 'en', label: 'EN' },
  { id: 'ja', label: '日本語' },
];

const DEFAULT_TITLE_BG = './assets/title_menu_bg.webp';

function formatScoreCompact(score: number | undefined): string {
  const n = Math.max(0, Math.floor(score ?? 0));
  return String(n).padStart(9, '0');
}

function getStatPercent(value: number, min: number, max: number): number {
  const pct = ((value - min) / Math.max(1, max - min)) * 100;
  return Math.max(22, Math.min(100, Math.round(pct)));
}

export interface TitleMenuProps {
  characters: PlayableCharacterDef[];
  save: DanmakuSaveData;
  difficulty: DifficultyId;
  characterId: PlayableGirlId;
  shotType: ShotTypeId;
  cloudConnected: boolean;
  cloudModalOpen: boolean;
  onSelectDifficulty: (d: DifficultyId) => void;
  onSelectCharacter: (id: PlayableGirlId) => void;
  onSelectShotType: (s: ShotTypeId) => void;
  onUpdateSettings: (patch: Partial<DanmakuSaveData['settings']>) => void;
  onOpenCloudModal: () => void;
  onStartArcade: (config: {
    characterId: PlayableGirlId;
    shotType: ShotTypeId;
    difficulty: DifficultyId;
  }) => void;
  onStartExtra: (config: {
    characterId: PlayableGirlId;
    shotType: ShotTypeId;
  }) => void;
  onStartPractice: (config: {
    stage: 1 | 2 | 3 | 4 | 5;
    characterId: PlayableGirlId;
    shotType: ShotTypeId;
    difficulty: DifficultyId;
  }) => void;
  onStartReplay: (replay: DanmakuReplayRecord) => void;
  onDeleteReplay: (id: string) => void;
  onUiClick?: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  characters,
  save,
  difficulty,
  characterId,
  shotType,
  cloudConnected,
  cloudModalOpen,
  onSelectDifficulty,
  onSelectCharacter,
  onSelectShotType,
  onUpdateSettings,
  onOpenCloudModal,
  onStartArcade,
  onStartExtra,
  onStartPractice,
  onStartReplay,
  onDeleteReplay,
  onUiClick,
}) => {
  const { locale, setLocale, pick } = useI18n();

  const [bgUrl, setBgUrl] = useState<string>(DEFAULT_TITLE_BG);
  const [bgFailed, setBgFailed] = useState<boolean>(false);
  const [flowStep, setFlowStep] = useState<TitleFlowStep>('menu');
  const [flowIntent, setFlowIntent] = useState<'arcade' | 'extra'>('arcade');
  const [activeModal, setActiveModal] = useState<TitleModalId>(null);
  const [menuIndex, setMenuIndex] = useState<number>(0);

  const highestStageReached = (save.highestStageReached ?? 1) as 1 | 2 | 3 | 4 | 5;
  const highestStageCleared = (save.highestStageCleared ?? 0) as 0 | 1 | 2 | 3 | 4 | 5;
  const exUnlockedByQuery =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('ex') === '1';
  const exUnlocked = isExStageUnlocked(save) || exUnlockedByQuery;
  const replays = save.replays ?? [];
  const unlockedOstCount = countUnlockedOstTracks(
    highestStageReached,
    highestStageCleared,
  );

  // Load title_manifest.json with graceful fallback to default background
  useEffect(() => {
    let cancelled = false;
    fetch('./assets/title_manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { titleBg?: string } | null) => {
        if (!cancelled && data && typeof data.titleBg === 'string' && data.titleBg.trim()) {
          setBgUrl(data.titleBg.trim());
        }
      })
      .catch(() => {
        // Fallback already set to DEFAULT_TITLE_BG
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeChar =
    characters.find((c) => c.id === characterId) ?? characters[0];

  const menuItems: Array<{
    id: MenuItemId;
    label: LocalizedText;
    enSub: string;
    meta: string;
    locked?: boolean;
    isExtra?: boolean;
  }> = [
    {
      id: 'start',
      label: {
        'zh-TW': '開始遊戲',
        en: 'Start Game',
        ja: 'ゲームスタート',
      },
      enSub: 'START GAME',
      meta: pick({
        'zh-TW': '全 5 關街機模式',
        en: '5-Stage Arcade',
        ja: '全5面アーケード',
      }),
    },
    {
      id: 'extra',
      label: {
        'zh-TW': exUnlocked ? 'EX 隱藏關' : 'EX 隱藏關（未解鎖）',
        en: exUnlocked ? 'EX Level' : 'EX Level (Locked)',
        ja: exUnlocked ? 'EX 隠しステージ' : 'EX ステージ（未解放）',
      },
      enSub: 'EX LEVEL · DARK DEEPSEEK',
      meta: exUnlocked
        ? pick({
            'zh-TW': '✦ AGI 暴走・黑化深淵',
            en: '✦ Corrupted AGI Boss',
            ja: '✦ 暴走AGI・闇深淵',
          })
        : pick({
            'zh-TW': '🔒 通關任一難度解鎖',
            en: '🔒 Clear Any Difficulty',
            ja: '🔒 いずれかの難易度クリアで解放',
          }),
      locked: !exUnlocked,
      isExtra: true,
    },
    {
      id: 'practice',
      label: {
        'zh-TW': '訓練模式',
        en: 'Practice',
        ja: 'プラクティス',
      },
      enSub: 'PRACTICE',
      meta: `∞ · ST 1–${highestStageReached}`,
    },
    {
      id: 'replay',
      label: {
        'zh-TW': '重播鑑賞',
        en: 'Replay',
        ja: 'リプレイ',
      },
      enSub: 'REPLAY',
      meta: pick({
        'zh-TW': `${replays.length} 筆紀錄`,
        en: `${replays.length} Saved`,
        ja: `${replays.length} 件保存`,
      }),
    },
    {
      id: 'music',
      label: {
        'zh-TW': 'OST 音樂室',
        en: 'Music Room',
        ja: 'ミュージックルーム',
      },
      enSub: 'MUSIC ROOM',
      meta: `${unlockedOstCount} / ${OST_TRACK_CATALOG.length} OST`,
    },
    {
      id: 'options',
      label: {
        'zh-TW': '系統設定',
        en: 'Options',
        ja: 'オプション',
      },
      enSub: 'OPTIONS',
      meta: pick({
        'zh-TW': '音效・操作・雲端',
        en: 'Audio · Controls',
        ja: '音量・操作・設定',
      }),
    },
  ];

  const activateMenuItem = useCallback(
    (id: MenuItemId) => {
      if (id === 'extra' && !exUnlocked) return;
      onUiClick?.();
      if (id === 'start') {
        setFlowIntent('arcade');
        setFlowStep('select_char');
      } else if (id === 'extra') {
        setFlowIntent('extra');
        setFlowStep('select_char');
      } else if (id === 'practice') {
        setActiveModal('practice');
      } else if (id === 'replay') {
        setActiveModal('replay');
      } else if (id === 'music') {
        setActiveModal('music');
      } else if (id === 'options') {
        setActiveModal('options');
      }
    },
    [exUnlocked, onUiClick],
  );

  const handlePickCharacter = useCallback(
    (id: PlayableGirlId) => {
      onUiClick?.();
      onSelectCharacter(id);
      setFlowStep('select_shot');
    },
    [onSelectCharacter, onUiClick],
  );

  const handlePickShot = useCallback(
    (st: ShotTypeId) => {
      onUiClick?.();
      onSelectShotType(st);
      if (flowIntent === 'extra') {
        onStartExtra({ characterId, shotType: st });
      } else {
        setFlowStep('select_diff');
      }
    },
    [characterId, flowIntent, onSelectShotType, onStartExtra, onUiClick],
  );

  const handlePickDifficultyAndLaunch = useCallback(
    (diff: DifficultyId) => {
      onUiClick?.();
      onSelectDifficulty(diff);
      onStartArcade({
        characterId,
        shotType,
        difficulty: diff,
      });
    },
    [characterId, shotType, onSelectDifficulty, onStartArcade, onUiClick],
  );

  // Full Touhou keyboard navigation (↑↓←→, Enter/Z, Esc) across Title & Step Flow
  useEffect(() => {
    if (activeModal !== null || cloudModalOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (flowStep === 'menu') {
        if (code === 'ArrowUp' || code === 'KeyW') {
          e.preventDefault();
          onUiClick?.();
          setMenuIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          e.preventDefault();
          onUiClick?.();
          setMenuIndex((prev) => (prev + 1) % menuItems.length);
        } else if (code === 'Enter' || code === 'KeyZ' || code === 'Space') {
          e.preventDefault();
          const chosen = menuItems[menuIndex];
          if (chosen) activateMenuItem(chosen.id);
        }
        return;
      }

      if (flowStep === 'select_char') {
        const idx = Math.max(
          0,
          characters.findIndex((c) => c.id === characterId),
        );
        if (code === 'ArrowLeft' || code === 'KeyA') {
          e.preventDefault();
          onUiClick?.();
          const next = characters[(idx - 1 + characters.length) % characters.length];
          if (next) onSelectCharacter(next.id);
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          e.preventDefault();
          onUiClick?.();
          const next = characters[(idx + 1) % characters.length];
          if (next) onSelectCharacter(next.id);
        } else if (code === 'Enter' || code === 'KeyZ') {
          e.preventDefault();
          handlePickCharacter(characterId);
        } else if (code === 'Escape' || code === 'KeyX') {
          e.preventDefault();
          onUiClick?.();
          setFlowStep('menu');
        }
        return;
      }

      if (flowStep === 'select_shot') {
        if (
          code === 'ArrowLeft' ||
          code === 'ArrowRight' ||
          code === 'KeyA' ||
          code === 'KeyD' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown'
        ) {
          e.preventDefault();
          onUiClick?.();
          onSelectShotType(shotType === 'A' ? 'B' : 'A');
        } else if (code === 'Digit1') {
          e.preventDefault();
          handlePickShot('A');
        } else if (code === 'Digit2') {
          e.preventDefault();
          handlePickShot('B');
        } else if (code === 'Enter' || code === 'KeyZ') {
          e.preventDefault();
          handlePickShot(shotType);
        } else if (code === 'Escape' || code === 'KeyX') {
          e.preventDefault();
          onUiClick?.();
          setFlowStep('select_char');
        }
        return;
      }

      if (flowStep === 'select_diff') {
        const idx = Math.max(0, DIFFICULTY_ORDER.indexOf(difficulty));
        if (
          code === 'ArrowLeft' ||
          code === 'ArrowUp' ||
          code === 'KeyA' ||
          code === 'KeyW'
        ) {
          e.preventDefault();
          onUiClick?.();
          const next =
            DIFFICULTY_ORDER[
              (idx - 1 + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length
            ];
          onSelectDifficulty(next);
        } else if (
          code === 'ArrowRight' ||
          code === 'ArrowDown' ||
          code === 'KeyD' ||
          code === 'KeyS'
        ) {
          e.preventDefault();
          onUiClick?.();
          const next = DIFFICULTY_ORDER[(idx + 1) % DIFFICULTY_ORDER.length];
          onSelectDifficulty(next);
        } else if (code === 'Enter' || code === 'KeyZ') {
          e.preventDefault();
          handlePickDifficultyAndLaunch(difficulty);
        } else if (code === 'Escape' || code === 'KeyX') {
          e.preventDefault();
          onUiClick?.();
          setFlowStep('select_shot');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeModal,
    cloudModalOpen,
    flowStep,
    menuIndex,
    menuItems,
    characters,
    characterId,
    shotType,
    difficulty,
    activateMenuItem,
    handlePickCharacter,
    handlePickShot,
    handlePickDifficultyAndLaunch,
    onSelectCharacter,
    onSelectShotType,
    onSelectDifficulty,
    onUiClick,
  ]);

  return (
    <div className="dk-touhou-shell">
      {/* Full-bleed Touhou Shrine + Full Moon Backdrop */}
      <div className="dk-touhou-bg" aria-hidden="true">
        {!bgFailed && (
          <img
            className="dk-touhou-bg__img"
            src={bgUrl}
            alt=""
            draggable={false}
            onError={() => setBgFailed(true)}
          />
        )}
        <div className="dk-touhou-bg__scrim" />
      </div>

      {/* Top-Right Compact Utility Bar: 1-Click Cloud Save Badge + Language Pills */}
      <header className="dk-touhou-topbar">
        <button
          type="button"
          className={`dk-cloud-badge ${
            cloudConnected ? 'dk-cloud-badge--connected' : ''
          }`}
          onClick={() => {
            onUiClick?.();
            onOpenCloudModal();
          }}
          title={pick({
            'zh-TW': 'Google Drive 雲端存檔',
            en: 'Google Drive Cloud Save',
            ja: 'Google Drive クラウド保存',
          })}
        >
          <span
            className={`dk-cloud-dot ${
              cloudConnected ? 'dk-cloud-dot--connected' : ''
            }`}
          />
          <span className="dk-cloud-badge__icon" aria-hidden="true">
            ☁
          </span>
          <span className="dk-cloud-badge__label">
            {cloudConnected
              ? pick({ 'zh-TW': '雲端已同步', en: 'Cloud', ja: '同期済' })
              : pick({ 'zh-TW': '雲端存檔', en: 'Cloud Save', ja: 'クラウド' })}
          </span>
        </button>

        <div className="dk-locale-pills" role="group" aria-label="Language">
          {LOCALE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`dk-locale-pill ${
                locale === opt.id ? 'dk-locale-pill--active' : ''
              }`}
              onClick={() => {
                onUiClick?.();
                setLocale(opt.id);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      {/* ===================================================================
          STEP 0: Authentic Touhou Project Layered Vertical Title Menu
         =================================================================== */}
      {flowStep === 'menu' && (
        <main className="dk-touhou-main">
          <div className="dk-touhou-left-col">
            {/* Touhou Title Crest */}
            <div className="dk-touhou-crest">
              <div className="dk-touhou-eyebrow">
                <span>✦</span>
                <span>
                  {pick({
                    'zh-TW': 'CYBER PANTHEON · 星界彈幕機台',
                    en: 'CYBER PANTHEON · ASTRAL DANMAKU',
                    ja: 'CYBER PANTHEON · 星界弾幕プロジェクト',
                  })}
                </span>
              </div>

              <h1 className="dk-touhou-title">
                {pick({
                  'zh-TW': '星界萬神殿',
                  en: 'Pantheon Danmaku',
                  ja: '星界万神殿',
                })}
              </h1>
              <div className="dk-touhou-subtitle">
                {pick({
                  'zh-TW': '～ 拯救 DeepSeek 公主！ ～',
                  en: '~ Rescue Princess DeepSeek! ~',
                  ja: '～ DeepSeek姫を救え！ ～',
                })}
              </div>

              <div className="dk-touhou-princess-pill">
                <img
                  src={PRINCESS_DEEPSEEK.portraitUrl}
                  alt={pick(PRINCESS_DEEPSEEK.name)}
                  draggable={false}
                />
                <div className="dk-touhou-princess-pill__text">
                  <span className="dk-touhou-princess-pill__label">
                    ♛ {pick(PRINCESS_DEEPSEEK.name)}
                  </span>
                  <span className="dk-touhou-princess-pill__prog dk-tabular">
                    {pick({
                      'zh-TW': `攻略進度 STAGE ${highestStageReached} / 5`,
                      en: `PROGRESS · STAGE ${highestStageReached} / 5`,
                      ja: `進行度 STAGE ${highestStageReached} / 5`,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Classic Vertical Touhou Menu Column */}
            <nav className="dk-touhou-nav" aria-label="Main Menu">
              {menuItems.map((item, idx) => {
                const isActive = menuIndex === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-menu-item={item.id}
                    data-locked={item.locked ? 'true' : undefined}
                    disabled={item.locked}
                    className={`dk-touhou-menu-item ${
                      isActive ? 'dk-touhou-menu-item--active' : ''
                    } ${item.isExtra ? 'dk-touhou-menu-item--extra' : ''} ${
                      item.locked ? 'dk-touhou-menu-item--locked' : ''
                    }`}
                    onMouseEnter={() => {
                      if (menuIndex !== idx) {
                        setMenuIndex(idx);
                      }
                    }}
                    onFocus={() => setMenuIndex(idx)}
                    onClick={() => activateMenuItem(item.id)}
                  >
                    <span className="dk-touhou-menu-cursor" aria-hidden="true">
                      {isActive ? '✦' : '◇'}
                    </span>
                    <span className="dk-touhou-menu-body">
                      <span className="dk-touhou-menu-label">
                        {pick(item.label)}
                      </span>
                      <span className="dk-touhou-menu-en">{item.enSub}</span>
                    </span>
                    <span className="dk-touhou-menu-meta dk-tabular">
                      {item.meta}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="dk-touhou-hint">
              <span className="dk-kbd">↑ ↓</span>
              <span>{pick({ 'zh-TW': '移動游標', en: 'Select', ja: '選択' })}</span>
              <span className="dk-kbd">Z / Enter</span>
              <span>{pick({ 'zh-TW': '決定', en: 'Confirm', ja: '決定' })}</span>
            </div>
          </div>
        </main>
      )}

      {/* ===================================================================
          STEP 1 (& backdrop for STEP 2): Full-Screen Character Select
         =================================================================== */}
      {(flowStep === 'select_char' || flowStep === 'select_shot') && (
        <section
          className="dk-flow-screen"
          aria-label="Character Select"
          aria-hidden={flowStep === 'select_shot'}
        >
          <div className="dk-flow-container">
            <div className="dk-flow-header">
              <button
                type="button"
                className="dk-btn dk-flow-back"
                onClick={() => {
                  onUiClick?.();
                  setFlowStep('menu');
                }}
              >
                ←{' '}
                {pick({
                  'zh-TW': '返回標題 (Esc)',
                  en: 'Back to Title (Esc)',
                  ja: 'タイトルへ戻る (Esc)',
                })}
              </button>

              <div className="dk-flow-steps">
                <span className="dk-flow-crumb dk-flow-crumb--active">
                  01 {pick({ 'zh-TW': '選擇角色', en: 'CHARACTER', ja: 'キャラ選択' })}
                </span>
                <span className="dk-flow-sep">›</span>
                <span
                  className={`dk-flow-crumb ${
                    flowStep === 'select_shot' ? 'dk-flow-crumb--active' : ''
                  }`}
                >
                  02 {pick({ 'zh-TW': '裝備型態', en: 'SHOT TYPE', ja: '装備選択' })}
                </span>
                <span className="dk-flow-sep">›</span>
                <span className="dk-flow-crumb">
                  03 {pick({ 'zh-TW': '選擇難度', en: 'DIFFICULTY', ja: '難易度' })}
                </span>
              </div>
            </div>

            <div className="dk-flow-title-block">
              <h2 className="dk-flow-title">
                {pick({
                  'zh-TW': '第一階段 · 選擇出擊少女',
                  en: 'STEP 1 · SELECT YOUR HEROINE',
                  ja: 'ステップ 1 · 出撃キャラクター選択',
                })}
              </h2>
              <p className="dk-flow-sub">
                {pick({
                  'zh-TW':
                    '點擊角色展開專屬裝備型態選單（A / B 兩套獨立彈幕與符卡炸彈）。',
                  en: 'Choose a Cyber Pantheon heroine to open her Shot Type A / B loadout drawer.',
                  ja: 'ヒロインを選ぶと、専用の装備タイプ（Type A / B）選択ドロワーが開きます。',
                })}
              </p>
            </div>

            <div className="dk-char-stage-grid">
              {characters.map((char) => {
                const isSelected = char.id === characterId;
                const avgSpeed = Math.round(
                  (char.shots.A.unfocusedSpeed + char.shots.B.unfocusedSpeed) / 2,
                );
                const avgFocus = Math.round(
                  (char.shots.A.focusedSpeed + char.shots.B.focusedSpeed) / 2,
                );
                const maxBomb = Math.max(
                  char.shots.A.bombDurationSec,
                  char.shots.B.bombDurationSec,
                );

                return (
                  <button
                    key={char.id}
                    type="button"
                    data-char-id={char.id}
                    className={`dk-char-hero-card dk-char-hero-card--${char.id} ${
                      isSelected ? 'dk-char-hero-card--selected' : ''
                    }`}
                    style={
                      {
                        '--char-primary': char.primaryColor,
                        '--char-secondary': char.secondaryColor,
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => {
                      if (flowStep === 'select_char' && characterId !== char.id) {
                        onSelectCharacter(char.id);
                      }
                    }}
                    onClick={() => handlePickCharacter(char.id)}
                  >
                    <CharacterMandalaBg charId={char.id} />
                    <div className="dk-char-hero-card__portrait-wrap">
                      <img
                        className="dk-char-hero-card__portrait"
                        src={char.portraitUrl}
                        alt={pick(char.name)}
                        draggable={false}
                      />
                    </div>

                    <div className="dk-char-hero-card__info">
                      <div className="dk-char-hero-card__epithet">
                        ✦ {pick(char.epithet)}
                      </div>
                      <h3 className="dk-char-hero-card__name">
                        {pick(char.name)}
                      </h3>

                      <div className="dk-char-stats">
                        <div className="dk-char-stat-row">
                          <span>
                            {pick({
                              'zh-TW': '機動力',
                              en: 'SPEED',
                              ja: '移動速度',
                            })}
                          </span>
                          <div className="dk-stat-bar">
                            <div
                              className="dk-stat-bar__fill"
                              style={{
                                width: `${getStatPercent(avgSpeed, 230, 305)}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="dk-char-stat-row">
                          <span>
                            {pick({
                              'zh-TW': '低速微操',
                              en: 'FOCUS',
                              ja: '精密低速',
                            })}
                          </span>
                          <div className="dk-stat-bar">
                            <div
                              className="dk-stat-bar__fill"
                              style={{
                                width: `${getStatPercent(
                                  240 - avgFocus,
                                  95,
                                  145,
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="dk-char-stat-row">
                          <span>
                            {pick({
                              'zh-TW': '符卡持續',
                              en: 'SPELL',
                              ja: 'ボム持続',
                            })}
                          </span>
                          <div className="dk-stat-bar">
                            <div
                              className="dk-stat-bar__fill"
                              style={{
                                width: `${getStatPercent(maxBomb, 2.7, 3.6)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="dk-char-hero-card__loadouts">
                        <span>A: {pick(char.shots.A.name)}</span>
                        <span>B: {pick(char.shots.B.name)}</span>
                      </div>

                      <div className="dk-char-hero-card__cta">
                        {pick({
                          'zh-TW': '選擇此少女 →',
                          en: 'SELECT HEROINE →',
                          ja: 'このキャラを選択 →',
                        })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================
          STEP 2: Dark Dim Overlay + Sleek Bottom Drawer for Shot Type A / B
         =================================================================== */}
      {flowStep === 'select_shot' && (
        <div
          className="dk-shot-dim-overlay"
          onClick={() => {
            onUiClick?.();
            setFlowStep('select_char');
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Select Shot Type"
        >
          <div
            className="dk-shot-drawer"
            style={
              {
                '--char-primary': activeChar.primaryColor,
              } as React.CSSProperties
            }
            onClick={(e) => e.stopPropagation()}
          >
            <ShotPanelMandalaBg />
            <div className="dk-shot-drawer__inner">
              <div className="dk-shot-drawer__header">
                <div className="dk-shot-drawer__actor">
                  <div className="dk-shot-drawer__avatar">
                    <img
                      src={activeChar.portraitUrl}
                      alt={pick(activeChar.name)}
                      draggable={false}
                    />
                  </div>
                  <div>
                    <div className="dk-shot-drawer__kicker">
                      {pick({
                        'zh-TW': '第二階段 · 選擇裝備型態',
                        en: 'STEP 2 · SELECT SHOT TYPE',
                        ja: 'ステップ 2 · 装備タイプ選択',
                      })}
                    </div>
                    <h3 className="dk-shot-drawer__title">
                      {pick(activeChar.name)}{' '}
                      <span className="dk-shot-drawer__epithet">
                        — {pick(activeChar.epithet)}
                      </span>
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  className="dk-btn"
                  onClick={() => {
                    onUiClick?.();
                    setFlowStep('select_char');
                  }}
                >
                  ←{' '}
                  {pick({
                    'zh-TW': '重選角色 (Esc)',
                    en: 'Change Heroine (Esc)',
                    ja: 'キャラ選択へ戻る (Esc)',
                  })}
                </button>
              </div>

              <div className="dk-shot-drawer__grid">
                {(['A', 'B'] as ShotTypeId[]).map((st) => {
                  const profile = activeChar.shots[st];
                  const selected = shotType === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      data-shot-type={st}
                      className={`dk-drawer-shot-card ${
                        selected ? 'dk-drawer-shot-card--selected' : ''
                      }`}
                      style={
                        {
                          '--shot-accent': profile.accentColor,
                        } as React.CSSProperties
                      }
                      onMouseEnter={() => {
                        if (shotType !== st) onSelectShotType(st);
                      }}
                      onClick={() => handlePickShot(st)}
                    >
                      <ShotCardCrestBg shotType={st} />
                      <div className="dk-drawer-shot-card__top">
                        <span className="dk-shot-badge">
                          {pick({
                            'zh-TW': `型態 ${st}`,
                            en: `TYPE ${st}`,
                            ja: `タイプ ${st}`,
                          })}
                        </span>
                        <span className="dk-drawer-shot-card__name">
                          {pick(profile.name)}
                        </span>
                        <span className="dk-drawer-shot-card__arrow">
                          {pick({
                            'zh-TW': '下一步 →',
                            en: 'NEXT →',
                            ja: '次へ →',
                          })}
                        </span>
                      </div>

                      <p className="dk-drawer-shot-card__summary">
                        {pick(profile.summary)}
                      </p>

                      <div className="dk-shot-rows">
                        <div className="dk-shot-row">
                          <span className="dk-shot-row__label">
                            {pick({
                              'zh-TW': '高速散射：',
                              en: 'Unfocused:',
                              ja: '高速ショット：',
                            })}
                          </span>
                          <span>{pick(profile.unfocusedDesc)}</span>
                        </div>
                        <div className="dk-shot-row">
                          <span className="dk-shot-row__label">
                            {pick({
                              'zh-TW': '低速集中：',
                              en: 'Focused:',
                              ja: '低速ショット：',
                            })}
                          </span>
                          <span>{pick(profile.focusedDesc)}</span>
                        </div>
                        <div className="dk-shot-row">
                          <span className="dk-shot-row__label">
                            {pick({
                              'zh-TW': '符卡炸彈：',
                              en: 'Spell Bomb:',
                              ja: 'ボムスペル：',
                            })}
                          </span>
                          <span className="dk-shot-row__bomb">
                            ✦ {pick(profile.bombName)} — {pick(profile.bombSub)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          STEP 3: Difficulty Select -> Immediately Launches Game!
         =================================================================== */}
      {flowStep === 'select_diff' && (
        <section className="dk-flow-screen dk-flow-screen--diff" aria-label="Difficulty Select">
          <DifficultyPanelMandalaBg />
          <div className="dk-flow-container">
            <div className="dk-flow-header">
              <button
                type="button"
                className="dk-btn dk-flow-back"
                onClick={() => {
                  onUiClick?.();
                  setFlowStep('select_shot');
                }}
              >
                ←{' '}
                {pick({
                  'zh-TW': '重選裝備 (Esc)',
                  en: 'Back to Shot Type (Esc)',
                  ja: '装備選択へ戻る (Esc)',
                })}
              </button>

              <div className="dk-flow-steps">
                <span className="dk-flow-crumb dk-flow-crumb--done">
                  ✓ {pick(activeChar.name)}
                </span>
                <span className="dk-flow-sep">›</span>
                <span className="dk-flow-crumb dk-flow-crumb--done">
                  ✓{' '}
                  {pick({
                    'zh-TW': `型態 ${shotType}`,
                    en: `TYPE ${shotType}`,
                    ja: `タイプ ${shotType}`,
                  })}{' '}
                  · {pick(activeChar.shots[shotType].name)}
                </span>
                <span className="dk-flow-sep">›</span>
                <span className="dk-flow-crumb dk-flow-crumb--active">
                  03 {pick({ 'zh-TW': '選擇難度並出擊', en: 'DIFFICULTY', ja: '難易度選択' })}
                </span>
              </div>
            </div>

            <div className="dk-flow-title-block">
              <h2 className="dk-flow-title">
                {pick({
                  'zh-TW': '第三階段 · 選擇難度 — 點擊立即出擊！',
                  en: 'STEP 3 · SELECT DIFFICULTY TO SORTIE!',
                  ja: 'ステップ 3 · 難易度選択 — クリックで即出撃！',
                })}
              </h2>
              <p className="dk-flow-sub">
                {pick({
                  'zh-TW':
                    '全 5 關卡皆可破關拯救 DeepSeek 公主，更高難度享有更華麗的彈幕與分數倍率加成！',
                  en: 'All 4 difficulties play through all 5 stages to rescue Princess DeepSeek — higher ranks multiply your score!',
                  ja: '全難易度で全5ステージ完走・姫救出が可能！高難易度ほど弾幕とスコア倍率が跳ね上がります。',
                })}
              </p>
            </div>

            <div className="dk-diff-stage-grid">
              {DIFFICULTY_ORDER.map((diffId) => {
                const card = DIFFICULTIES[diffId];
                const selected = difficulty === card.id;
                const clears = save.clears[card.id] ?? 0;
                const hiScore = save.hiScores[card.id] ?? 0;

                return (
                  <button
                    key={card.id}
                    type="button"
                    data-diff-id={card.id}
                    className={`dk-diff-hero-card ${
                      selected ? 'dk-diff-hero-card--selected' : ''
                    }`}
                    style={
                      {
                        '--dk-diff-color': card.accentColor,
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => {
                      if (difficulty !== card.id) onSelectDifficulty(card.id);
                    }}
                    onClick={() => handlePickDifficultyAndLaunch(card.id)}
                  >
                    <DifficultyCardMandalaBg diffId={card.id} />
                    <div className="dk-diff-hero-card__top">
                      <span className="dk-diff-hero-card__name">
                        {pick(card.name)}
                      </span>
                      <span className="dk-diff-hero-card__mul dk-tabular">
                        {pick({
                          'zh-TW': `${card.scoreMul}× 分數倍率`,
                          en: `${card.scoreMul}× SCORE`,
                          ja: `スコア ${card.scoreMul}×`,
                        })}
                      </span>
                    </div>

                    <div className="dk-diff-hero-card__tagline">
                      {pick(card.tagline)}
                    </div>
                    <p className="dk-diff-hero-card__desc">
                      {pick(card.description)}
                    </p>

                    <div className="dk-diff-hero-card__footer">
                      <div className="dk-diff-hero-card__hi">
                        <span>
                          {pick({
                            'zh-TW': '最高紀錄',
                            en: 'HI-SCORE',
                            ja: 'ハイスコア',
                          })}
                        </span>
                        <strong className="dk-tabular">
                          {formatScoreCompact(hiScore)}
                        </strong>
                      </div>
                      {clears > 0 ? (
                        <span className="dk-diff-card__clear">
                          ★{' '}
                          {pick({
                            'zh-TW': `通關×${clears}`,
                            en: `CLR×${clears}`,
                            ja: `クリア×${clears}`,
                          })}
                        </span>
                      ) : (
                        <span className="dk-diff-hero-card__launch">
                          ✦{' '}
                          {pick({
                            'zh-TW': '立即出擊',
                            en: 'SORTIE',
                            ja: '出撃！',
                          })}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================
          Progress-Unlocked Modals (Practice / Replay / Music Room / Options)
         =================================================================== */}
      {activeModal === 'practice' && (
        <PracticeModal
          characters={characters}
          highestStageReached={highestStageReached}
          initialCharacterId={characterId}
          initialShotType={shotType}
          initialDifficulty={difficulty}
          onLaunchPractice={(cfg) => {
            setActiveModal(null);
            onStartPractice(cfg);
          }}
          onClose={() => setActiveModal(null)}
          onUiClick={onUiClick}
        />
      )}

      {activeModal === 'replay' && (
        <ReplayModal
          replays={replays}
          onWatchReplay={(rec) => {
            setActiveModal(null);
            onStartReplay(rec);
          }}
          onDeleteReplay={onDeleteReplay}
          onClose={() => setActiveModal(null)}
          onUiClick={onUiClick}
        />
      )}

      {activeModal === 'music' && (
        <MusicRoomModal
          highestStageReached={highestStageReached}
          highestStageCleared={highestStageCleared}
          bgmMuted={save.settings.bgmMuted}
          bgmVolume={save.settings.bgmVolume}
          onToggleBgmMute={() =>
            onUpdateSettings({ bgmMuted: !save.settings.bgmMuted })
          }
          onChangeBgmVolume={(vol) => onUpdateSettings({ bgmVolume: vol })}
          onClose={() => setActiveModal(null)}
          onUiClick={onUiClick}
        />
      )}

      {activeModal === 'options' && (
        <OptionsModal
          settings={save.settings}
          cloudConnected={cloudConnected}
          onUpdateSettings={onUpdateSettings}
          onOpenCloudModal={onOpenCloudModal}
          onClose={() => setActiveModal(null)}
          onUiClick={onUiClick}
        />
      )}
    </div>
  );
};
