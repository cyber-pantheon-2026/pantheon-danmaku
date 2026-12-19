import React, { useEffect, useState } from 'react';
import type { DanmakuSaveData } from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';
import {
  DEFAULT_GOOGLE_CLIENT_ID,
  downloadSaveFromDrive,
  mergeDanmakuSaves,
  requestDriveToken,
  revokeDriveToken,
  syncSaveWithDrive,
  uploadSaveToDrive,
} from '../systems/save';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../data/stages';

export interface CloudSaveModalProps {
  save: DanmakuSaveData;
  accessToken: string | null;
  lastSyncedAt: number | null;
  onAccessTokenChange: (token: string | null) => void;
  onSyncedAt: (timestamp: number) => void;
  onUpdateSave: (nextSave: DanmakuSaveData) => void;
  onClose: () => void;
}

const GoogleMarkSvg: React.FC = () => (
  <svg
    width="17"
    height="17"
    viewBox="0 0 24 24"
    aria-hidden="true"
    style={{ flexShrink: 0, verticalAlign: 'middle' }}
  >
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.08H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.3-2.56c-.91.61-2.08.98-3.32.98-2.56 0-4.73-1.73-5.51-4.05l-3.41 2.63C4.73 19.79 8.1 22 12 22z"
    />
    <path
      fill="#4A90E2"
      d="M6.49 13.95A5.99 5.99 0 0 1 6.18 12c0-.68.12-1.34.31-1.95L3.08 7.42A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.08 4.58l3.41-2.63z"
    />
    <path
      fill="#FBBC05"
      d="M12 6c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2 8.1 2 4.73 4.21 3.08 7.42l3.41 2.63C7.27 7.73 9.44 6 12 6z"
    />
  </svg>
);

export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  save,
  accessToken,
  lastSyncedAt,
  onAccessTokenChange,
  onSyncedAt,
  onUpdateSave,
  onClose,
}) => {
  const { locale, pick } = useI18n();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const localeTag =
    locale === 'zh-TW' ? 'zh-TW' : locale === 'ja' ? 'ja-JP' : 'en-US';
  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString(localeTag)
    : null;

  const totalClears = DIFFICULTY_ORDER.reduce(
    (sum, d) => sum + (save.clears[d] ?? 0),
    0,
  );
  const capturedSpellTypes = Object.keys(save.capturedSpells).length;

  const handleSignIn = async () => {
    setBusy(true);
    setFeedback({
      kind: 'info',
      text: pick({
        'zh-TW': '正在開啟 Google 登入視窗...',
        en: 'Opening Google sign-in window...',
        ja: 'Google ログインウィンドウを開いています...',
      }),
    });

    try {
      const token = await requestDriveToken(DEFAULT_GOOGLE_CLIENT_ID, {
        prompt: accessToken ? 'select_account' : '',
      });
      onAccessTokenChange(token);
      setFeedback({
        kind: 'ok',
        text: pick({
          'zh-TW':
            '已使用 Google 帳號登入！現在可以一鍵智慧同步、上傳或下載合併您的彈幕戰績。',
          en: 'Signed in with Google! You can now Smart Sync, upload, or download & merge your danmaku records.',
          ja: 'Google アカウントでログインしました！スマート同期・アップロード・ダウンロード統合が可能です。',
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        kind: 'error',
        text: `${pick({
          'zh-TW': '登入失敗：',
          en: 'Sign-in failed: ',
          ja: 'ログイン失敗：',
        })}${msg}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!accessToken) return;
    setBusy(true);
    try {
      await revokeDriveToken(accessToken);
    } finally {
      onAccessTokenChange(null);
      setBusy(false);
      setFeedback({
        kind: 'info',
        text: pick({
          'zh-TW': '已登出 Google 雲端同步（本機最高分與通關紀錄不受影響）。',
          en: 'Signed out of Google Cloud Sync (your local scores & clears remain intact).',
          ja: 'Google クラウド同期からログアウトしました（ローカル記録は保持されます）。',
        }),
      });
    }
  };

  const handleSmartSync = async () => {
    if (!accessToken) {
      await handleSignIn();
      return;
    }
    setBusy(true);
    try {
      const res = await syncSaveWithDrive(accessToken, save);
      onUpdateSave(res.save);
      onSyncedAt(res.syncedAt);
      const timeStr = new Date(res.syncedAt).toLocaleTimeString(localeTag);
      setFeedback({
        kind: 'ok',
        text: pick({
          'zh-TW': res.hadRemote
            ? `智慧雙向同步完成！已合併最高分與收符紀錄並備份至雲端（${timeStr}）。`
            : `已建立首份 Google Drive 雲端存檔（${timeStr}）。`,
          en: res.hadRemote
            ? `Smart Sync complete! Merged best scores & Spell captures to Drive (${timeStr}).`
            : `Created your first Google Drive cloud save (${timeStr}).`,
          ja: res.hadRemote
            ? `スマート同期完了！ハイスコアとスペル取得履歴を統合保存しました（${timeStr}）。`
            : `初回の Google Drive クラウドセーブを作成しました（${timeStr}）。`,
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('401') || msg.toLowerCase().includes('expired')) {
        onAccessTokenChange(null);
      }
      setFeedback({
        kind: 'error',
        text: `${pick({
          'zh-TW': '同步失敗：',
          en: 'Sync failed: ',
          ja: '同期失敗：',
        })}${msg}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async () => {
    if (!accessToken) return;
    setBusy(true);
    try {
      const res = await uploadSaveToDrive(accessToken, save);
      onSyncedAt(res.syncedAt);
      const timeStr = new Date(res.syncedAt).toLocaleTimeString(localeTag);
      setFeedback({
        kind: 'ok',
        text: pick({
          'zh-TW': `本機紀錄已上傳至 Google Drive AppData（${timeStr}）。`,
          en: `Local records uploaded to Google Drive AppData (${timeStr}).`,
          ja: `ローカル記録を Google Drive AppData へアップロードしました（${timeStr}）。`,
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('401') || msg.toLowerCase().includes('expired')) {
        onAccessTokenChange(null);
      }
      setFeedback({
        kind: 'error',
        text: `${pick({
          'zh-TW': '上傳失敗：',
          en: 'Upload failed: ',
          ja: 'アップロード失敗：',
        })}${msg}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadMerge = async () => {
    if (!accessToken) return;
    setBusy(true);
    try {
      const res = await downloadSaveFromDrive(accessToken);
      if (!res.save) {
        setFeedback({
          kind: 'info',
          text: pick({
            'zh-TW': 'Google Drive 雲端尚無存檔，請先點擊「上傳至雲端」或「智慧同步」。',
            en: 'No cloud save found on Google Drive yet. Use Smart Sync or Upload first.',
            ja: 'Google Drive にまだセーブデータがありません。先にスマート同期またはアップロードしてください。',
          }),
        });
        return;
      }
      const merged = mergeDanmakuSaves(save, res.save);
      onUpdateSave(merged);
      onSyncedAt(Date.now());
      setFeedback({
        kind: 'ok',
        text: pick({
          'zh-TW': '已從 Google Drive 下載並合併雲端最高紀錄！',
          en: 'Downloaded and merged your highest records from Google Drive!',
          ja: 'Google Drive からダウンロードし、最高記録を統合しました！',
        }),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('401') || msg.toLowerCase().includes('expired')) {
        onAccessTokenChange(null);
      }
      setFeedback({
        kind: 'error',
        text: `${pick({
          'zh-TW': '下載失敗：',
          en: 'Download failed: ',
          ja: 'ダウンロード失敗：',
        })}${msg}`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dk-modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="dk-ornate-card dk-modal-card dk-modal-card--wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dk-modal-head">
          <h2 className="dk-modal-title">
            {pick({
              'zh-TW': '☁ Google Drive 雲端存檔',
              en: '☁ Google Drive Cloud Save',
              ja: '☁ Google Drive クラウドセーブ',
            })}
          </h2>
          <button
            type="button"
            className="dk-modal-close"
            onClick={onClose}
            aria-label={pick({
              'zh-TW': '關閉',
              en: 'Close',
              ja: '閉じる',
            })}
          >
            ✕
          </button>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '0.84rem',
            lineHeight: 1.5,
            color: 'var(--dk-parchment-muted)',
          }}
        >
          {pick({
            'zh-TW':
              '存檔安全保存於您 Google Drive 專屬的隱私 AppData 空間（僅本遊戲可存取），支援跨裝置同步各難度最高分、公主救援次數與收符紀錄。',
            en: 'Saves are stored privately in your Google Drive AppData folder (accessible only by this game), syncing difficulty Hi-Scores, Princess Rescues, and Spell Card captures across devices.',
            ja: 'セーブデータは Google Drive 専用の非公開 AppData 領域に安全に保存され、各難易度のハイスコア・姫救出回数・スペル取得記録を端末間で同期できます。',
          })}
        </p>

        {/* Local Record Summary */}
        <div className="dk-cloud-status-box">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <span style={{ fontWeight: 700, color: 'var(--dk-gold-bright)' }}>
              {accessToken
                ? pick({
                    'zh-TW': '● 已連線至 Google Drive',
                    en: '● Connected to Google Drive',
                    ja: '● Google Drive 接続中',
                  })
                : pick({
                    'zh-TW': '○ 尚未登入 Google',
                    en: '○ Not signed in',
                    ja: '○ Google 未ログイン',
                  })}
            </span>
            {formattedLastSync && (
              <span style={{ fontSize: '0.76rem', color: 'var(--dk-cyan)' }}>
                {pick({
                  'zh-TW': `上次同步：${formattedLastSync}`,
                  en: `Last synced: ${formattedLastSync}`,
                  ja: `前回同期：${formattedLastSync}`,
                })}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '4px 12px',
              fontSize: '0.78rem',
              color: 'var(--dk-parchment-muted)',
            }}
          >
            {DIFFICULTY_ORDER.map((d) => (
              <div
                key={d}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>{pick(DIFFICULTIES[d].name)}</span>
                <span className="dk-tabular" style={{ color: 'var(--dk-gold)' }}>
                  {String(save.hiScores[d] ?? 0).padStart(9, '0')}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              borderTop: '1px solid rgba(255,255,255,0.08)',
              paddingTop: 6,
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.76rem',
              color: 'var(--dk-parchment-dim)',
            }}
          >
            <span>
              {pick({
                'zh-TW': `救援通關：${totalClears} 次`,
                en: `Princess Rescues: ${totalClears}`,
                ja: `姫救出クリア：${totalClears} 回`,
              })}
            </span>
            <span>
              {pick({
                'zh-TW': `已收符卡：${capturedSpellTypes} 種`,
                en: `Spells Captured: ${capturedSpellTypes}`,
                ja: `取得スペル：${capturedSpellTypes} 種`,
              })}
            </span>
          </div>
        </div>

        {feedback && (
          <div className={`dk-cloud-feedback dk-cloud-feedback--${feedback.kind}`}>
            {feedback.text}
          </div>
        )}

        {/* Primary 1-Click Actions */}
        {!accessToken ? (
          <div className="dk-modal-actions">
            <button
              type="button"
              className="dk-btn dk-google-btn"
              disabled={busy}
              onClick={handleSignIn}
            >
              <GoogleMarkSvg />
              <span>
                {pick({
                  'zh-TW': '使用 Google 登入',
                  en: 'Sign in with Google',
                  ja: 'Googleでログイン',
                })}
              </span>
            </button>
          </div>
        ) : (
          <div className="dk-modal-actions">
            <button
              type="button"
              className="dk-btn dk-btn--primary"
              disabled={busy}
              onClick={handleSmartSync}
            >
              {pick({
                'zh-TW': '✦ 一鍵智慧雙向同步（推薦）',
                en: '✦ Smart Sync (Merge & Backup)',
                ja: '✦ スマート双方向同期（推奨）',
              })}
            </button>

            <div className="dk-modal-actions dk-modal-actions--row">
              <button
                type="button"
                className="dk-btn"
                disabled={busy}
                onClick={handleUpload}
              >
                {pick({
                  'zh-TW': '↑ 上傳本機存檔',
                  en: '↑ Upload Local',
                  ja: '↑ クラウドへ送信',
                })}
              </button>
              <button
                type="button"
                className="dk-btn"
                disabled={busy}
                onClick={handleDownloadMerge}
              >
                {pick({
                  'zh-TW': '↓ 下載並合併',
                  en: '↓ Download & Merge',
                  ja: '↓ 取得して統合',
                })}
              </button>
            </div>

            <div className="dk-modal-actions dk-modal-actions--row">
              <button
                type="button"
                className="dk-btn"
                disabled={busy}
                onClick={handleSignIn}
              >
                <GoogleMarkSvg />
                <span>
                  {pick({
                    'zh-TW': '切換 Google 帳號',
                    en: 'Switch Account',
                    ja: 'アカウント切替',
                  })}
                </span>
              </button>
              <button
                type="button"
                className="dk-btn dk-btn--danger"
                disabled={busy}
                onClick={handleSignOut}
              >
                {pick({
                  'zh-TW': '登出雲端',
                  en: 'Sign Out',
                  ja: 'ログアウト',
                })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
