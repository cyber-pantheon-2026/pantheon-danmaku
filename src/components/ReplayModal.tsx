import React, { useEffect } from 'react';
import type { DanmakuReplayRecord } from '../types/danmaku';
import { CHARACTER_MAP } from '../data/characters';
import { DIFFICULTIES } from '../data/stages';
import { useI18n } from '../i18n/I18nContext';
import { MAX_SAVED_REPLAYS } from '../systems/save';

export interface ReplayModalProps {
  replays: DanmakuReplayRecord[];
  onWatchReplay: (replay: DanmakuReplayRecord) => void;
  onDeleteReplay: (id: string) => void;
  onClose: () => void;
  onUiClick?: () => void;
}

function formatScore(score: number): string {
  return String(Math.max(0, Math.floor(score))).padStart(9, '0');
}

function formatDuration(frames: number): string {
  const totalSec = Math.max(0, Math.floor(frames / 60));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const ReplayModal: React.FC<ReplayModalProps> = ({
  replays,
  onWatchReplay,
  onDeleteReplay,
  onClose,
  onUiClick,
}) => {
  const { locale, pick } = useI18n();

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

  const localeTag =
    locale === 'zh-TW' ? 'zh-TW' : locale === 'ja' ? 'ja-JP' : 'en-US';

  return (
    <div
      className="dk-modal-backdrop"
      onClick={() => {
        onUiClick?.();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Replay Viewer"
    >
      <div
        className="dk-ornate-card dk-modal-card dk-modal-card--xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dk-modal-head">
          <div className="dk-modal-head__group">
            <h2 className="dk-modal-title">
              {pick({
                'zh-TW': '▶ 重播鑑賞 · REPLAY ARCHIVE',
                en: '▶ REPLAY ARCHIVE',
                ja: '▶ リプレイ鑑賞',
              })}
            </h2>
            <span className="dk-modal-count-pill dk-tabular">
              {replays.length} / {MAX_SAVED_REPLAYS}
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

        {replays.length === 0 ? (
          <div className="dk-replay-empty">
            <div className="dk-replay-empty__icon">🎞</div>
            <div className="dk-replay-empty__title">
              {pick({
                'zh-TW': '尚未儲存任何重播紀錄',
                en: 'No Saved Replays Yet',
                ja: '保存されたリプレイはまだありません',
              })}
            </div>
            <p className="dk-replay-empty__desc">
              {pick({
                'zh-TW':
                  '在正式街機模式（Start Game）通關或結束時，點擊結算畫面中的「💾 儲存重播」按鈕即可錄製並永久珍藏您的精彩閃彈飛行！',
                en: 'Finish an Arcade run (Victory or Game Over) and click "💾 Save Replay" on the results screen to archive and rewatch your best runs!',
                ja: 'アーケードモード（Start Game）のクリア・ゲームオーバー画面で「💾 リプレイ保存」を押すと、華麗な弾幕回避を記録して何度でも再生できます！',
              })}
            </p>
          </div>
        ) : (
          <div className="dk-replay-list">
            {replays.map((rec) => {
              const charDef = CHARACTER_MAP[rec.characterId];
              const diffDef = DIFFICULTIES[rec.difficulty];
              const dateLabel = new Date(rec.savedAt).toLocaleString(localeTag, {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div key={rec.id} className="dk-replay-row">
                  <div className="dk-replay-row__avatar">
                    <img
                      src={charDef.portraitUrl}
                      alt={pick(charDef.name)}
                      draggable={false}
                    />
                  </div>

                  <div className="dk-replay-row__body">
                    <div className="dk-replay-row__top">
                      <span className="dk-replay-row__char">
                        {pick(charDef.name)}
                      </span>
                      <span className="dk-replay-chip">
                        TYPE {rec.shotType}
                      </span>
                      <span
                        className={`dk-diff-pill dk-diff-pill--${rec.difficulty} dk-diff-pill--sm`}
                      >
                        {pick(diffDef.name)}
                      </span>
                      {rec.cleared && (
                        <span className="dk-replay-clear-pill">★ ALL CLEAR</span>
                      )}
                    </div>

                    <div className="dk-replay-row__meta dk-tabular">
                      <span className="dk-replay-row__score">
                        {formatScore(rec.score)}
                      </span>
                      <span>
                        STAGE {rec.stageReached}/5
                      </span>
                      <span>⏱ {formatDuration(rec.durationFrames)}</span>
                      <span className="dk-replay-row__date">{dateLabel}</span>
                    </div>
                  </div>

                  <div className="dk-replay-row__actions">
                    <button
                      type="button"
                      className="dk-btn dk-btn--primary dk-btn--sm"
                      onClick={() => {
                        onUiClick?.();
                        onWatchReplay(rec);
                      }}
                    >
                      ▶{' '}
                      {pick({
                        'zh-TW': '觀看',
                        en: 'Watch',
                        ja: '再生',
                      })}
                    </button>
                    <button
                      type="button"
                      className="dk-btn dk-btn--danger dk-btn--sm"
                      onClick={() => {
                        onUiClick?.();
                        onDeleteReplay(rec.id);
                      }}
                      aria-label={pick({
                        'zh-TW': '刪除重播',
                        en: 'Delete Replay',
                        ja: 'リプレイ削除',
                      })}
                    >
                      🗑
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="dk-modal-actions dk-modal-actions--row">
          <button
            type="button"
            className="dk-btn"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
          >
            {pick({ 'zh-TW': '關閉', en: 'Close', ja: '閉じる' })}
          </button>
        </div>
      </div>
    </div>
  );
};
