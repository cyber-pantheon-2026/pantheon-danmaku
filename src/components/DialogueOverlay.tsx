import React, { memo, useState } from 'react';
import type {
  BossCeoId,
  DialogueLine,
  LocalizedText,
  PlayableCharacterDef,
} from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';

const BOSS_GLYPHS: Record<BossCeoId, string> = {
  jensen_huang: '❖',
  mark_zuckerberg: '∞',
  elon_musk: '✕',
  sam_altman: '◎',
  dario_amodei: '⚖',
  dark_deepseek: '🐋',
};

export interface DialogueOverlayProps {
  line: DialogueLine;
  character: PlayableCharacterDef;
  bossId: BossCeoId;
  bossName: LocalizedText;
  bossTitle: LocalizedText;
  bossColor: string;
  bossAccent: string;
  bossPortraitUrl?: string | null;
  princessPortraitUrl?: string;
  onNext: () => void;
  onSkip: () => void;
}

export const DialogueOverlay = memo(function DialogueOverlay({
  line,
  character,
  bossId,
  bossName,
  bossTitle,
  bossColor,
  bossAccent,
  bossPortraitUrl,
  princessPortraitUrl = './sprites/deepseek-portrait.webp',
  onNext,
  onSkip,
}: DialogueOverlayProps) {
  const { pick } = useI18n();
  const [bossImgFailed, setBossImgFailed] = useState(false);

  const leftActive = line.portraitSide === 'left';
  const rightActive = line.portraitSide === 'right';
  const isPrincess = line.speaker === 'princess';
  const showBossImg = Boolean(bossPortraitUrl) && !bossImgFailed && !isPrincess;

  const speakerClass =
    line.speaker === 'boss'
      ? 'dk-dialogue-speaker dk-dialogue-speaker--boss'
      : line.speaker === 'princess'
        ? 'dk-dialogue-speaker dk-dialogue-speaker--princess'
        : 'dk-dialogue-speaker';

  return (
    <div
      className="dk-dialogue-layer"
      onClick={onNext}
      role="dialog"
      aria-label={pick({
        'zh-TW': '劇情對話',
        en: 'Stage Dialogue',
        ja: 'ステージ会話',
      })}
    >
      <div className="dk-dialogue-portraits">
        {/* Left Actor: Selected Playable AI Girl */}
        <div
          className={`dk-dialogue-actor ${
            leftActive ? 'dk-dialogue-actor--active' : 'dk-dialogue-actor--dim'
          }`}
        >
          <img
            src={character.portraitUrl}
            alt={pick(character.name)}
            draggable={false}
          />
        </div>

        {/* Right Actor: CEO Boss or Princess DeepSeek */}
        <div
          className={`dk-dialogue-actor ${
            rightActive ? 'dk-dialogue-actor--active' : 'dk-dialogue-actor--dim'
          } ${bossId === 'dark_deepseek' && !isPrincess ? 'dk-dialogue-actor--corrupted' : ''}`}
          style={
            {
              '--boss-color': bossColor,
              '--boss-accent': bossAccent,
            } as React.CSSProperties
          }
        >
          {isPrincess ? (
            <img
              src={princessPortraitUrl}
              alt={pick(line.name)}
              draggable={false}
            />
          ) : showBossImg && bossPortraitUrl ? (
            <img
              src={bossPortraitUrl}
              alt={pick(bossName)}
              draggable={false}
              onError={() => setBossImgFailed(true)}
            />
          ) : (
            <div className="dk-boss-emblem">
              <span className="dk-boss-emblem__glyph">
                {BOSS_GLYPHS[bossId] ?? '❖'}
              </span>
              <span className="dk-boss-emblem__tag">CEO BOSS</span>
              <span className="dk-boss-emblem__name">{pick(bossName)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="dk-dialogue-box">
        <div className="dk-dialogue-header">
          <span className={speakerClass}>
            <span>{line.speaker === 'princess' ? '♛' : line.speaker === 'boss' ? '❖' : '✦'}</span>
            <span>{pick(line.name)}</span>
            {line.speaker === 'boss' && (
              <span style={{ opacity: 0.72, fontWeight: 600 }}>
                · {pick(bossTitle)}
              </span>
            )}
          </span>

          <button
            type="button"
            className="dk-dialogue-skip"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
          >
            {pick({
              'zh-TW': '略過 [Skip]',
              en: 'Skip',
              ja: 'スキップ',
            })}
          </button>
        </div>

        <p className="dk-dialogue-text">{pick(line.text)}</p>

        <div className="dk-dialogue-footer">
          {pick({
            'zh-TW': '[Z] / 點擊 繼續 ▸',
            en: '[Z] / Click to Continue ▸',
            ja: '[Z] / クリックで次へ ▸',
          })}
        </div>
      </div>
    </div>
  );
});
