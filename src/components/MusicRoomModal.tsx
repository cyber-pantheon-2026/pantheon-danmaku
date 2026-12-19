import React, { useCallback, useEffect, useState } from 'react';
import type { LocalizedText } from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';
import { danmakuAudio } from '../systems/audio';

export interface MusicRoomTrackEntry {
  id: string;
  trackNumber: string;
  title: LocalizedText;
  stageTag: LocalizedText;
  bpm: number;
  keySig: string;
  styleNote: LocalizedText;
  unlockHint: LocalizedText;
  isUnlocked: (reached: number, cleared: number) => boolean;
}

export const OST_TRACK_CATALOG: MusicRoomTrackEntry[] = [
  {
    id: 'title',
    trackNumber: '01',
    title: {
      'zh-TW': '星界萬神殿序曲 ～ 公主的求救訊號',
      en: 'Title & Rescue Theme ~ Princess SOS',
      ja: '星界万神殿序曲 ～ 姫君の救難信号',
    },
    stageTag: {
      'zh-TW': '標題與大廳主題曲',
      en: 'Title & Rescue Theme',
      ja: 'タイトル＆ロビー曲',
    },
    bpm: 138,
    keySig: 'Eb minor',
    styleNote: {
      'zh-TW': '懷舊星界管弦與鐘琴前奏，拉開拯救 DeepSeek 公主的華麗序幕。',
      en: 'Nostalgic astral orchestration heralding the sortie to rescue Princess DeepSeek.',
      ja: '懐かしくも壮大な星界オーケストラが、DeepSeek姫救出の幕開けを告げる。',
    },
    unlockHint: {
      'zh-TW': '預設解鎖',
      en: 'Always unlocked',
      ja: '初期解放',
    },
    isUnlocked: () => true,
  },
  {
    id: 'stage1_stage',
    trackNumber: '02',
    title: {
      'zh-TW': '翠綠晶圓的脈動 ～ Silicon Clouds',
      en: 'Stage 1 Silicon Clouds ~ GPU Foundry',
      ja: '翠緑シリコンの鼓動 ～ Silicon Clouds',
    },
    stageTag: {
      'zh-TW': 'Stage 1 道中曲',
      en: 'Stage 1 Theme',
      ja: 'Stage 1 道中曲',
    },
    bpm: 158,
    keySig: 'D minor',
    styleNote: {
      'zh-TW': '疾走感滿載的街機搖滾，穿梭在散發翠綠算力微光的矽晶雲海。',
      en: 'High-energy arcade rock soaring through emerald GPU silicon clouds.',
      ja: '疾走感あふれるアーケードロック。翠緑のシリコン雲海を駆け抜ける。',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 1 解鎖',
      en: 'Unlocked at Stage 1',
      ja: 'Stage 1 到達で解放',
    },
    isUnlocked: (reached) => reached >= 1,
  },
  {
    id: 'stage1_boss',
    trackNumber: '03',
    title: {
      'zh-TW': '巨頭對決 ～ CEO Boss Showdown',
      en: 'CEO Boss Showdown ~ RTX Overclocked',
      ja: '巨頭決戦 ～ CEO Boss Showdown',
    },
    stageTag: {
      'zh-TW': 'Stage 1–4 CEO 頭目戰',
      en: 'Stage 1–4 Boss Theme',
      ja: 'Stage 1–4 ボス戦曲',
    },
    bpm: 174,
    keySig: 'F# minor',
    styleNote: {
      'zh-TW': '熾烈交響搖滾與急促小號齊鳴，迎戰科技巨頭的華麗符卡彈幕！',
      en: 'Intense symphonic rock & blazing brass for high-stakes CEO Spell Card duels.',
      ja: '熾烈なシンフォニックロックが鳴り響く、テックCEOたちとのスペルカード決戦曲。',
    },
    unlockHint: {
      'zh-TW': '突破 Stage 1（到達 Stage 2）解鎖',
      en: 'Clear Stage 1 / Reach Stage 2 to unlock',
      ja: 'Stage 1 クリア（Stage 2 到達）で解放',
    },
    isUnlocked: (reached, cleared) => reached >= 2 || cleared >= 1,
  },
  {
    id: 'stage2_stage',
    trackNumber: '04',
    title: {
      'zh-TW': '霓虹神社與星艦軌道 ～ Neon Shrine',
      en: 'Stage 2–3 Neon Shrine ~ Llama & Starship',
      ja: 'ネオン神社と軌道宙域 ～ Neon Shrine',
    },
    stageTag: {
      'zh-TW': 'Stage 2–3 道中曲',
      en: 'Stage 2–3 Theme',
      ja: 'Stage 2–3 道中曲',
    },
    bpm: 166,
    keySig: 'G minor',
    styleNote: {
      'zh-TW': '東方風疾走 Eurobeat 搖滾，點燃元宇宙穹頂與軌道星艦的星際飛馳。',
      en: 'Frantic Touhou-infused eurobeat rock racing across neon domes and orbital skies.',
      ja: '疾走感全開のユーロビートロックが、電脳神社と軌道宙域の戦場を彩る。',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 2 解鎖',
      en: 'Reach Stage 2 to unlock',
      ja: 'Stage 2 到達で解放',
    },
    isUnlocked: (reached) => reached >= 2,
  },
  {
    id: 'stage5_stage',
    trackNumber: '05',
    title: {
      'zh-TW': '緋紅尖塔與大聖堂 ～ Crimson Tower',
      en: 'Stage 4–5 Crimson Tower ~ Constitutional Hall',
      ja: '緋紅の尖塔と大聖堂 ～ Crimson Tower',
    },
    stageTag: {
      'zh-TW': 'Stage 4–5 最終前哨曲',
      en: 'Stage 4–5 Theme',
      ja: 'Stage 4–5 道中曲',
    },
    bpm: 168,
    keySig: 'C minor',
    styleNote: {
      'zh-TW': '莊嚴而急迫的戲劇交響搖滾，直衝囚禁公主的緋紅大聖堂頂端！',
      en: 'Dramatic symphonic rock ascending the crimson spire toward the final sanctum.',
      ja: '荘厳かつ切迫したドラマチック・ロック。姫が囚われた緋紅の聖堂の頂へ！',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 4 解鎖',
      en: 'Reach Stage 4 to unlock',
      ja: 'Stage 4 到達で解放',
    },
    isUnlocked: (reached) => reached >= 4,
  },
  {
    id: 'stage5_boss',
    trackNumber: '06',
    title: {
      'zh-TW': '黎明前的最終聖約 ～ Final Boss Emperor',
      en: 'Final Boss Emperor ~ Last Covenant',
      ja: '夜明け前の最終聖約 ～ Final Boss Emperor',
    },
    stageTag: {
      'zh-TW': 'Stage 5 最終頭目決戰曲',
      en: 'Final Boss Theme',
      ja: '最終ボス決戦曲',
    },
    bpm: 182,
    keySig: 'E minor',
    styleNote: {
      'zh-TW': '182 BPM 史詩終極交響搖滾，在紫晶彈幕風暴中解放 DeepSeek 公主！',
      en: '182 BPM epic symphonic finale for the climactic Last Word showdown!',
      ja: '182 BPMの壮絶な終極シンフォニックロック。ラストワードの嵐を突破せよ！',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 5 解鎖',
      en: 'Reach Stage 5 to unlock',
      ja: 'Stage 5 到達で解放',
    },
    isUnlocked: (reached) => reached >= 5,
  },
];

export function countUnlockedOstTracks(
  highestStageReached: number,
  highestStageCleared: number,
): number {
  return OST_TRACK_CATALOG.filter((t) =>
    t.isUnlocked(highestStageReached, highestStageCleared),
  ).length;
}

export interface MusicRoomModalProps {
  highestStageReached: 1 | 2 | 3 | 4 | 5;
  highestStageCleared: 0 | 1 | 2 | 3 | 4 | 5;
  bgmMuted: boolean;
  bgmVolume: number;
  onToggleBgmMute: () => void;
  onChangeBgmVolume: (vol: number) => void;
  onClose: () => void;
  onUiClick?: () => void;
}

export const MusicRoomModal: React.FC<MusicRoomModalProps> = ({
  highestStageReached,
  highestStageCleared,
  bgmMuted,
  bgmVolume,
  onToggleBgmMute,
  onChangeBgmVolume,
  onClose,
  onUiClick,
}) => {
  const { pick } = useI18n();
  const [playingId, setPlayingId] = useState<string>(
    () => danmakuAudio.getCurrentBgmId() || 'title',
  );

  const handleClose = useCallback(() => {
    onUiClick?.();
    void danmakuAudio.playBgm('title');
    onClose();
  }, [onClose, onUiClick]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleClose]);

  const unlockedCount = countUnlockedOstTracks(
    highestStageReached,
    highestStageCleared,
  );
  const currentTrack =
    OST_TRACK_CATALOG.find((t) => t.id === playingId) ?? OST_TRACK_CATALOG[0];

  const handleSelectTrack = (track: MusicRoomTrackEntry) => {
    if (!track.isUnlocked(highestStageReached, highestStageCleared)) return;
    danmakuAudio.unlock();
    if (bgmMuted) {
      onToggleBgmMute();
    }
    setPlayingId(track.id);
    void danmakuAudio.playBgm(track.id);
  };

  return (
    <div
      className="dk-modal-backdrop"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="OST Music Room"
    >
      <div
        className="dk-ornate-card dk-modal-card dk-modal-card--xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dk-modal-head">
          <div className="dk-modal-head__group">
            <h2 className="dk-modal-title">
              {pick({
                'zh-TW': '♪ OST 音樂室 · MUSIC ROOM',
                en: '♪ OST MUSIC ROOM',
                ja: '♪ OST ミュージックルーム',
              })}
            </h2>
            <span className="dk-modal-count-pill dk-tabular">
              {unlockedCount} / {OST_TRACK_CATALOG.length}
            </span>
          </div>
          <button
            type="button"
            className="dk-modal-close"
            onClick={handleClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Now Playing Banner with Animated Equalizer */}
        <div className="dk-ost-now-playing">
          <div
            className={`dk-ost-eq ${bgmMuted ? 'dk-ost-eq--paused' : ''}`}
            aria-hidden="true"
          >
            <span className="dk-ost-eq__bar" />
            <span className="dk-ost-eq__bar" />
            <span className="dk-ost-eq__bar" />
            <span className="dk-ost-eq__bar" />
            <span className="dk-ost-eq__bar" />
          </div>
          <div className="dk-ost-now-playing__info">
            <div className="dk-ost-now-playing__kicker">
              <span>NOW PLAYING · No.{currentTrack.trackNumber}</span>
              <span>
                {currentTrack.bpm} BPM · {currentTrack.keySig}
              </span>
            </div>
            <div className="dk-ost-now-playing__title">
              {pick(currentTrack.title)}
            </div>
            <p className="dk-ost-now-playing__note">
              {pick(currentTrack.styleNote)}
            </p>
          </div>
        </div>

        {/* Tracklist */}
        <div className="dk-ost-list">
          {OST_TRACK_CATALOG.map((track) => {
            const unlocked = track.isUnlocked(
              highestStageReached,
              highestStageCleared,
            );
            const active = playingId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                disabled={!unlocked}
                className={`dk-ost-row ${active ? 'dk-ost-row--active' : ''} ${
                  !unlocked ? 'dk-ost-row--locked' : ''
                }`}
                onClick={() => handleSelectTrack(track)}
              >
                <span className="dk-ost-row__num dk-tabular">
                  {track.trackNumber}
                </span>
                <div className="dk-ost-row__main">
                  <div className="dk-ost-row__title">
                    {unlocked
                      ? pick(track.title)
                      : `🔒 ${pick(track.stageTag)}`}
                  </div>
                  <div className="dk-ost-row__sub">
                    {unlocked
                      ? `${pick(track.stageTag)} · ${track.bpm} BPM · ${track.keySig}`
                      : pick(track.unlockHint)}
                  </div>
                </div>
                <span className="dk-ost-row__state">
                  {!unlocked ? '🔒' : active ? '♪ PLAYING' : '▶'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inline BGM Volume Bar */}
        <div className="dk-ost-footer">
          <div className="dk-ost-vol">
            <button
              type="button"
              className={`dk-btn dk-btn--sm ${bgmMuted ? 'dk-btn--danger' : 'dk-btn--active'}`}
              onClick={() => {
                danmakuAudio.unlock();
                onToggleBgmMute();
              }}
            >
              {bgmMuted ? '🔕 BGM OFF' : '♪ BGM ON'}
            </button>
            <input
              type="range"
              className="dk-range"
              min={0}
              max={100}
              value={Math.round(bgmVolume * 100)}
              onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
              aria-label="BGM Volume"
            />
            <span className="dk-ost-vol__num dk-tabular">
              {Math.round(bgmVolume * 100)}%
            </span>
          </div>

          <button type="button" className="dk-btn" onClick={handleClose}>
            {pick({
              'zh-TW': '返回標題 (恢復主旋律)',
              en: 'Back to Title',
              ja: 'タイトルへ戻る',
            })}
          </button>
        </div>
      </div>
    </div>
  );
};
