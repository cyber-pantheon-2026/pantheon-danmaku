import React, { useEffect, useState } from 'react';
import type {
  DifficultyId,
  PlayableCharacterDef,
  PlayableGirlId,
  ShotTypeId,
} from '../types/danmaku';
import { DANMAKU_STAGES, DIFFICULTIES, DIFFICULTY_ORDER } from '../data/stages';
import { useI18n } from '../i18n/I18nContext';

export interface PracticeModalProps {
  characters: PlayableCharacterDef[];
  highestStageReached: 1 | 2 | 3 | 4 | 5;
  initialCharacterId: PlayableGirlId;
  initialShotType: ShotTypeId;
  initialDifficulty: DifficultyId;
  onLaunchPractice: (config: {
    stage: 1 | 2 | 3 | 4 | 5;
    characterId: PlayableGirlId;
    shotType: ShotTypeId;
    difficulty: DifficultyId;
  }) => void;
  onClose: () => void;
  onUiClick?: () => void;
}

export const PracticeModal: React.FC<PracticeModalProps> = ({
  characters,
  highestStageReached,
  initialCharacterId,
  initialShotType,
  initialDifficulty,
  onLaunchPractice,
  onClose,
  onUiClick,
}) => {
  const { pick } = useI18n();
  const [selectedStage, setSelectedStage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [characterId, setCharacterId] = useState<PlayableGirlId>(initialCharacterId);
  const [shotType, setShotType] = useState<ShotTypeId>(initialShotType);
  const [difficulty, setDifficulty] = useState<DifficultyId>(initialDifficulty);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onUiClick?.();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onUiClick]);

  const activeChar =
    characters.find((c) => c.id === characterId) ?? characters[0];

  const handleLaunch = () => {
    onUiClick?.();
    onLaunchPractice({
      stage: selectedStage,
      characterId,
      shotType,
      difficulty,
    });
  };

  return (
    <div
      className="dk-modal-backdrop"
      onClick={() => {
        onUiClick?.();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Stage Practice"
    >
      <div
        className="dk-ornate-card dk-modal-card dk-modal-card--xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dk-modal-head">
          <div className="dk-modal-head__group">
            <h2 className="dk-modal-title">
              {pick({
                'zh-TW': '✦ 關卡訓練模式 · STAGE PRACTICE',
                en: '✦ STAGE PRACTICE',
                ja: '✦ ステージプラクティス',
              })}
            </h2>
            <span className="dk-practice-inf-badge">
              ∞{' '}
              {pick({
                'zh-TW': '無限殘機 · Infinite Lives',
                en: 'Infinite Lives',
                ja: '無限残機 · Infinite Lives',
              })}
            </span>
          </div>
          <button
            type="button"
            className="dk-modal-close"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <p className="dk-modal-lead">
          {pick({
            'zh-TW':
              '自由選擇已解鎖關卡反覆練習彈幕與頭目符卡！訓練模式擁有無限殘機（被彈自動補充炸彈），擊破該關 CEO 頭目即通關。',
            en: 'Practice any reached stage & CEO Spell Cards freely! Infinite lives active (auto-refills bombs on hit); defeat the stage Boss to clear.',
            ja: '到達済みステージとボス符カードを何度でも練習可能！無限残機（被弾時にボム自動補充）で、その面のボス撃破でクリアとなります。',
          })}
        </p>

        {/* Stage 1-5 Unlock Grid */}
        <div className="dk-modal-section">
          <div className="dk-modal-section__label">
            <span>
              {pick({
                'zh-TW': '1. 選擇訓練關卡',
                en: '1. SELECT STAGE',
                ja: '1. ステージ選択',
              })}
            </span>
            <span className="dk-modal-section__meta">
              {pick({
                'zh-TW': `已解鎖 ${highestStageReached} / 5 關`,
                en: `${highestStageReached} / 5 Unlocked`,
                ja: `${highestStageReached} / 5 解放済`,
              })}
            </span>
          </div>

          <div className="dk-practice-stage-list">
            {DANMAKU_STAGES.filter((s) => !s.isExStage).map((stage) => {
              const stageIdx = stage.index as 1 | 2 | 3 | 4 | 5;
              const unlocked = stageIdx <= highestStageReached;
              const active = selectedStage === stageIdx;
              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!unlocked}
                  className={`dk-practice-stage-row ${
                    active ? 'dk-practice-stage-row--active' : ''
                  } ${!unlocked ? 'dk-practice-stage-row--locked' : ''}`}
                  onClick={() => {
                    if (!unlocked) return;
                    onUiClick?.();
                    setSelectedStage(stageIdx);
                  }}
                >
                  <div className="dk-practice-stage-row__num">
                    ST {stage.index}
                  </div>
                  <div className="dk-practice-stage-row__info">
                    <div className="dk-practice-stage-row__title">
                      {pick(stage.title)}
                    </div>
                    <div className="dk-practice-stage-row__sub">
                      {unlocked
                        ? `BOSS: ${pick(stage.bossName)} · ${pick(stage.location)}`
                        : pick({
                            'zh-TW': `🔒 到達 Stage ${stage.index} 解鎖`,
                            en: `🔒 Reach Stage ${stage.index} to unlock`,
                            ja: `🔒 Stage ${stage.index} 到達で解放`,
                          })}
                    </div>
                  </div>
                  <div className="dk-practice-stage-row__badge">
                    {unlocked ? (active ? '✦' : '▶') : '🔒'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Character + Shot Type + Difficulty Compact Pickers */}
        <div className="dk-practice-config-grid">
          {/* Character */}
          <div className="dk-modal-section">
            <div className="dk-modal-section__label">
              {pick({
                'zh-TW': '2. 少女角色',
                en: '2. CHARACTER',
                ja: '2. 自機キャラ',
              })}
            </div>
            <div className="dk-compact-char-row">
              {characters.map((ch) => {
                const selected = ch.id === characterId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`dk-compact-char ${
                      selected ? 'dk-compact-char--active' : ''
                    }`}
                    style={
                      { '--char-primary': ch.primaryColor } as React.CSSProperties
                    }
                    onClick={() => {
                      onUiClick?.();
                      setCharacterId(ch.id);
                    }}
                  >
                    <img
                      src={ch.portraitUrl}
                      alt={pick(ch.name)}
                      draggable={false}
                    />
                    <span>{pick(ch.name)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shot Type */}
          <div className="dk-modal-section">
            <div className="dk-modal-section__label">
              {pick({
                'zh-TW': '3. 裝備型態',
                en: '3. SHOT TYPE',
                ja: '3. 装備タイプ',
              })}
            </div>
            <div className="dk-compact-shot-row">
              {(['A', 'B'] as ShotTypeId[]).map((st) => {
                const profile = activeChar.shots[st];
                const selected = shotType === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`dk-compact-shot ${
                      selected ? 'dk-compact-shot--active' : ''
                    }`}
                    style={
                      { '--shot-accent': profile.accentColor } as React.CSSProperties
                    }
                    onClick={() => {
                      onUiClick?.();
                      setShotType(st);
                    }}
                  >
                    <span className="dk-shot-badge">TYPE {st}</span>
                    <span className="dk-compact-shot__name">
                      {pick(profile.name)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Difficulty */}
        <div className="dk-modal-section">
          <div className="dk-modal-section__label">
            {pick({
              'zh-TW': '4. 難度',
              en: '4. DIFFICULTY',
              ja: '4. 難易度',
            })}
          </div>
          <div className="dk-compact-diff-row">
            {DIFFICULTY_ORDER.map((diffId) => {
              const def = DIFFICULTIES[diffId];
              const selected = difficulty === diffId;
              return (
                <button
                  key={diffId}
                  type="button"
                  className={`dk-compact-diff ${
                    selected ? 'dk-compact-diff--active' : ''
                  }`}
                  style={
                    { '--dk-diff-color': def.accentColor } as React.CSSProperties
                  }
                  onClick={() => {
                    onUiClick?.();
                    setDifficulty(diffId);
                  }}
                >
                  {pick(def.name)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="dk-modal-actions dk-modal-actions--row">
          <button
            type="button"
            className="dk-btn"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
          >
            {pick({ 'zh-TW': '返回', en: 'Cancel', ja: '戻る' })}
          </button>
          <button
            type="button"
            className="dk-btn dk-btn--primary"
            onClick={handleLaunch}
          >
            ∞{' '}
            {pick({
              'zh-TW': `開始訓練 · STAGE ${selectedStage}`,
              en: `START PRACTICE · STAGE ${selectedStage}`,
              ja: `プラクティス開始 · STAGE ${selectedStage}`,
            })}
          </button>
        </div>
      </div>
    </div>
  );
};
