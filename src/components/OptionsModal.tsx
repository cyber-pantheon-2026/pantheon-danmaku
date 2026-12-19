import React, { useEffect } from 'react';
import type { DanmakuSaveData, Locale } from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';

const LOCALE_OPTIONS: Array<{ id: Locale; label: string }> = [
  { id: 'zh-TW', label: '繁中' },
  { id: 'en', label: 'EN' },
  { id: 'ja', label: '日本語' },
];

export interface OptionsModalProps {
  settings: DanmakuSaveData['settings'];
  cloudConnected: boolean;
  onUpdateSettings: (patch: Partial<DanmakuSaveData['settings']>) => void;
  onOpenCloudModal: () => void;
  onClose: () => void;
  onUiClick?: () => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({
  settings,
  cloudConnected,
  onUpdateSettings,
  onOpenCloudModal,
  onClose,
  onUiClick,
}) => {
  const { locale, setLocale, pick } = useI18n();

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

  return (
    <div
      className="dk-modal-backdrop"
      onClick={() => {
        onUiClick?.();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="System Options"
    >
      <div
        className="dk-ornate-card dk-modal-card dk-modal-card--wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dk-modal-head">
          <h2 className="dk-modal-title">
            {pick({
              'zh-TW': '⚙ 系統設定 · OPTIONS',
              en: '⚙ OPTIONS',
              ja: '⚙ オプション',
            })}
          </h2>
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

        {/* BGM Volume & Mute */}
        <div className="dk-opt-block">
          <div className="dk-opt-block__top">
            <span className="dk-opt-label">
              {pick({
                'zh-TW': '音樂音量 (BGM)',
                en: 'BGM Volume',
                ja: 'BGM 音量',
              })}
            </span>
            <div className="dk-opt-inline">
              <strong className="dk-opt-val dk-tabular">
                {Math.round(settings.bgmVolume * 100)}%
              </strong>
              <button
                type="button"
                className={`dk-btn dk-btn--sm ${
                  settings.bgmMuted ? 'dk-btn--danger' : 'dk-btn--active'
                }`}
                onClick={() => {
                  onUiClick?.();
                  onUpdateSettings({ bgmMuted: !settings.bgmMuted });
                }}
              >
                {settings.bgmMuted
                  ? pick({ 'zh-TW': '🔕 靜音', en: '🔕 Muted', ja: '🔕 ミュート' })
                  : pick({ 'zh-TW': '♪ 開啟', en: '♪ ON', ja: '♪ ON' })}
              </button>
            </div>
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

        {/* SFX Volume & Mute */}
        <div className="dk-opt-block">
          <div className="dk-opt-block__top">
            <span className="dk-opt-label">
              {pick({
                'zh-TW': '音效音量 (SFX)',
                en: 'SFX Volume',
                ja: '効果音音量 (SFX)',
              })}
            </span>
            <div className="dk-opt-inline">
              <strong className="dk-opt-val dk-tabular">
                {Math.round(settings.volume * 100)}%
              </strong>
              <button
                type="button"
                className={`dk-btn dk-btn--sm ${
                  settings.muted ? 'dk-btn--danger' : 'dk-btn--active'
                }`}
                onClick={() => {
                  onUiClick?.();
                  onUpdateSettings({ muted: !settings.muted });
                }}
              >
                {settings.muted
                  ? pick({ 'zh-TW': '🔇 靜音', en: '🔇 Muted', ja: '🔇 ミュート' })
                  : pick({ 'zh-TW': '🔊 開啟', en: '🔊 ON', ja: '🔊 ON' })}
              </button>
            </div>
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

        {/* Auto-Fire & Player Bullet Alpha */}
        <div className="dk-opt-block">
          <div className="dk-opt-block__top">
            <span className="dk-opt-label">
              {pick({
                'zh-TW': '自動連射 (Auto-Fire)',
                en: 'Auto-Fire',
                ja: '自動連射 (Auto-Fire)',
              })}
            </span>
            <button
              type="button"
              className={`dk-btn dk-btn--sm ${
                settings.autoFire ? 'dk-btn--active' : ''
              }`}
              onClick={() => {
                onUiClick?.();
                onUpdateSettings({ autoFire: !settings.autoFire });
              }}
            >
              {settings.autoFire
                ? pick({ 'zh-TW': '✦ 已開啟 ON', en: '✦ ON', ja: '✦ ON' })
                : pick({ 'zh-TW': '○ 已關閉 OFF', en: '○ OFF', ja: '○ OFF' })}
            </button>
          </div>
        </div>

        <div className="dk-opt-block">
          <div className="dk-opt-block__top">
            <span className="dk-opt-label">
              {pick({
                'zh-TW': '自機子彈透明度',
                en: 'Player Bullet Alpha',
                ja: '自機ショット不透明度',
              })}
            </span>
            <strong className="dk-opt-val dk-tabular">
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

        {/* Language */}
        <div className="dk-opt-block">
          <div className="dk-opt-block__top">
            <span className="dk-opt-label">
              {pick({
                'zh-TW': '顯示語言 · Language',
                en: 'Language',
                ja: '表示言語 · Language',
              })}
            </span>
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
          </div>
        </div>

        {/* Google Drive Cloud Save */}
        <div className="dk-modal-actions">
          <button
            type="button"
            className="dk-btn dk-cloud-wide-btn"
            onClick={() => {
              onUiClick?.();
              onOpenCloudModal();
            }}
          >
            <span
              className={`dk-cloud-dot ${
                cloudConnected ? 'dk-cloud-dot--connected' : ''
              }`}
            />
            <span>
              {cloudConnected
                ? pick({
                    'zh-TW': '☁ Google Drive 雲端存檔（已連線 · 管理同步）',
                    en: '☁ Google Drive Cloud Save (Connected · Sync)',
                    ja: '☁ Google Drive クラウドセーブ（接続済・同期）',
                  })
                : pick({
                    'zh-TW': '☁ Google Drive 雲端存檔（一鍵登入同步）',
                    en: '☁ Google Drive Cloud Save (Sign In & Sync)',
                    ja: '☁ Google Drive クラウドセーブ（ログイン同期）',
                  })}
            </span>
          </button>

          <button
            type="button"
            className="dk-btn dk-btn--primary"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
          >
            {pick({ 'zh-TW': '完成並返回', en: 'Done', ja: '完了して戻る' })}
          </button>
        </div>
      </div>
    </div>
  );
};
