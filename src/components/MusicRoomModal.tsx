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
      en: 'Overture of the Astral Pantheon ~ Princess SOS',
      ja: '星界万神殿序曲 ～ 姫君の救難信号',
    },
    stageTag: {
      'zh-TW': '標題與大廳主題曲 · 星界管弦樂',
      en: 'Title & Lobby Theme · Astral Orchestral',
      ja: 'タイトル＆ロビー曲 · 星界オーケストラ',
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
      en: 'Pulse of Emerald Silicon ~ Silicon Clouds',
      ja: '翠緑シリコンの鼓動 ～ Silicon Clouds',
    },
    stageTag: {
      'zh-TW': 'Stage 1 道中曲 · 街機搖滾',
      en: 'Stage 1 Theme · Arcade Rock',
      ja: 'Stage 1 道中曲 · アーケードロック',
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
      'zh-TW': '皮衣算力王 ～ RTX Overclocked',
      en: 'Leather-Jacket Compute Lord ~ RTX Overclocked',
      ja: '革ジャンの演算王 ～ RTX Overclocked',
    },
    stageTag: {
      'zh-TW': 'Stage 1 黃仁勳頭目戰 · 重金屬電吉他',
      en: 'Stage 1 Jensen Boss · Heavy Metal Guitar',
      ja: 'Stage 1 ジェンスン戦 · ヘヴィメタルギター',
    },
    bpm: 162,
    keySig: 'E minor',
    styleNote: {
      'zh-TW': '熾烈雙踏與重金屬電吉他速彈，迎戰皮衣算力王的晶圓光追彈幕！',
      en: 'Blazing heavy metal guitar riffs & twin-kick fury for Jensen Huang’s ray-traced barrage.',
      ja: '灼熱のヘヴィメタル・リードギターが唸る、革ジャンの演算王との弾幕決戦！',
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
      'zh-TW': '虛擬穹頂之夢 ～ Neon Shrine',
      en: 'Dream of the Virtual Dome ~ Neon Shrine',
      ja: '仮想ドームの夢 ～ Neon Shrine',
    },
    stageTag: {
      'zh-TW': 'Stage 2 道中曲 · 歐陸電音搖滾',
      en: 'Stage 2 Theme · Eurobeat Rock',
      ja: 'Stage 2 道中曲 · ユーロビートロック',
    },
    bpm: 166,
    keySig: 'G minor',
    styleNote: {
      'zh-TW': '東方風疾走歐陸電音搖滾，穿越閃爍全息霓虹的元宇宙神殿穹頂。',
      en: 'Frantic Touhou-infused eurobeat rock racing across the neon Metaverse dome.',
      ja: '疾走感全開のユーロビートロックが、電脳神社のネオン穹頂を彩る。',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 2 解鎖',
      en: 'Reach Stage 2 to unlock',
      ja: 'Stage 2 到達で解放',
    },
    isUnlocked: (reached) => reached >= 2,
  },
  {
    id: 'stage2_boss',
    trackNumber: '05',
    title: {
      'zh-TW': '雙螺旋幻鏡 ～ Metaverse Glitch',
      en: 'Double-Helix Mirage ~ Metaverse Glitch',
      ja: '二重螺旋の幻鏡 ～ Metaverse Glitch',
    },
    stageTag: {
      'zh-TW': 'Stage 2 祖克柏頭目戰 · Glitch Funk 故障放克',
      en: 'Stage 2 Zuckerberg Boss · Glitch Funk',
      ja: 'Stage 2 ザッカーバーグ戦 · グリッチファンク',
    },
    bpm: 148,
    keySig: 'C minor',
    styleNote: {
      'zh-TW': '彈跳貝斯與故障切分節拍交織，迷幻 Glitch Funk 揭開雙螺旋鏡像幻境。',
      en: 'Rubber slap-bass and chopped glitch-funk synths warping the double-helix mirage.',
      ja: 'うねるベースと鋭いグリッチ刻みが交錯する、仮想鏡界のグリッチファンク。',
    },
    unlockHint: {
      'zh-TW': '突破 Stage 2（到達 Stage 3）解鎖',
      en: 'Clear Stage 2 / Reach Stage 3 to unlock',
      ja: 'Stage 2 クリア（Stage 3 到達）で解放',
    },
    isUnlocked: (reached, cleared) => reached >= 3 || cleared >= 2,
  },
  {
    id: 'stage3_stage',
    trackNumber: '06',
    title: {
      'zh-TW': '升空倒數零秒 ～ Orbital Launchpad',
      en: 'T-Minus Zero ~ Orbital Launchpad',
      ja: 'カウントダウン零秒 ～ Orbital Launchpad',
    },
    stageTag: {
      'zh-TW': 'Stage 3 道中曲 · 軌道合成波 Synthwave',
      en: 'Stage 3 Theme · Orbital Synthwave',
      ja: 'Stage 3 道中曲 · オービタル・シンセウェーブ',
    },
    bpm: 134,
    keySig: 'A minor',
    styleNote: {
      'zh-TW': '復古類比合成器與星際脈衝鼓組，點燃突破大氣層的軌道升空倒數！',
      en: 'Retro-futuristic analog synths and pulsing cosmic arps igniting the orbital launchpad.',
      ja: '煌めくアナログシンセと星間パルスが、成層圏突破のカウントダウンを刻む。',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 3 解鎖',
      en: 'Reach Stage 3 to unlock',
      ja: 'Stage 3 到達で解放',
    },
    isUnlocked: (reached) => reached >= 3,
  },
  {
    id: 'stage3_boss',
    trackNumber: '07',
    title: {
      'zh-TW': '鋼鐵星艦交響曲 ～ X Hyperdrive',
      en: 'Steel Starship Symphony ~ X Hyperdrive',
      ja: '鋼鉄スターシップ交響曲 ～ X Hyperdrive',
    },
    stageTag: {
      'zh-TW': 'Stage 3 馬斯克頭目戰 · Cyberpunk Techno EDM',
      en: 'Stage 3 Elon Musk Boss · Cyberpunk Techno EDM',
      ja: 'Stage 3 イーロン・マスク戦 · サイバーパンク Techno EDM',
    },
    bpm: 154,
    keySig: 'F minor',
    styleNote: {
      'zh-TW': '高能賽博龐克 Techno EDM 與超驅動低音衝擊，直面鋼鐵星艦的軌道炮陣！',
      en: 'High-voltage cyberpunk techno EDM & hyperdrive drops colliding with orbital starship barrages.',
      ja: '高出力サイバーパンクTechno EDMが炸裂する、鋼鉄スターシップ超加速戦！',
    },
    unlockHint: {
      'zh-TW': '突破 Stage 3（到達 Stage 4）解鎖',
      en: 'Clear Stage 3 / Reach Stage 4 to unlock',
      ja: 'Stage 3 クリア（Stage 4 到達）で解放',
    },
    isUnlocked: (reached, cleared) => reached >= 4 || cleared >= 3,
  },
  {
    id: 'stage4_stage',
    trackNumber: '08',
    title: {
      'zh-TW': '攀登純白之結 ～ Glass Spire Waltz',
      en: 'Ascending the Ivory Knot ~ Glass Spire Waltz',
      ja: '純白の結び目を登る ～ Glass Spire Waltz',
    },
    stageTag: {
      'zh-TW': 'Stage 4 道中曲 · 晶體哥德鋼琴圓舞曲',
      en: 'Stage 4 Theme · Crystalline Gothic Piano Waltz',
      ja: 'Stage 4 道中曲 · クリスタル・ゴシックワルツ',
    },
    bpm: 140,
    keySig: 'G minor',
    styleNote: {
      'zh-TW': '晶瑩剔透的哥德鋼琴圓舞曲與巴洛克電音，沿著象牙螺旋高塔直指奇點之門。',
      en: 'Crystalline gothic piano waltz & baroque electro ascending the ivory knot spire.',
      ja: '透明感あふれるゴシックピアノ・ワルツが純白の螺旋尖塔を舞い上がる。',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 4 解鎖',
      en: 'Reach Stage 4 to unlock',
      ja: 'Stage 4 到達で解放',
    },
    isUnlocked: (reached) => reached >= 4,
  },
  {
    id: 'stage4_boss',
    trackNumber: '09',
    title: {
      'zh-TW': '奇點之門的守望者 ～ Stargate Concerto',
      en: 'Watcher at the Singularity ~ Stargate Concerto',
      ja: '特異点の門番 ～ Stargate Concerto',
    },
    stageTag: {
      'zh-TW': 'Stage 4 奧特曼頭目戰 · 新古典鋼琴交響',
      en: 'Stage 4 Sam Altman Boss · Neoclassical Piano Symphony',
      ja: 'Stage 4 サム・アルトマン戦 · 新古典ピアノ交響曲',
    },
    bpm: 158,
    keySig: 'D minor',
    styleNote: {
      'zh-TW': '華麗疾奏的獨奏鋼琴協奏曲與宏偉弦樂齊鳴，突破奧特曼鎮守的奇點星門！',
      en: 'Virtuoso neoclassical piano concerto & sweeping strings clashing before the Stargate.',
      ja: '華麗な超絶技巧ピアノと壮大な弦楽が織りなす、特異点の門番との協奏曲決戦！',
    },
    unlockHint: {
      'zh-TW': '突破 Stage 4（到達 Stage 5）解鎖',
      en: 'Clear Stage 4 / Reach Stage 5 to unlock',
      ja: 'Stage 4 クリア（Stage 5 到達）で解放',
    },
    isUnlocked: (reached, cleared) => reached >= 5 || cleared >= 4,
  },
  {
    id: 'stage5_stage',
    trackNumber: '10',
    title: {
      'zh-TW': '琥珀大聖堂的迴廊 ～ Citadel Requiem',
      en: 'Cloister of Amber Glass ~ Citadel Requiem',
      ja: '琥珀大聖堂の回廊 ～ Citadel Requiem',
    },
    stageTag: {
      'zh-TW': 'Stage 5 道中曲 · 聖殿莊嚴進行交響',
      en: 'Stage 5 Theme · Sacred Citadel Grand March',
      ja: 'Stage 5 道中曲 · 聖殿荘厳交響行進曲',
    },
    bpm: 146,
    keySig: 'D minor',
    styleNote: {
      'zh-TW': '莊嚴雄偉的聖殿進行交響曲，直衝囚禁 DeepSeek 公主的琥珀大聖堂之巔！',
      en: 'Grand sacred citadel march symphony ascending the amber-glass sanctuary to the summit.',
      ja: '荘厳な聖殿行進交響曲。DeepSeek姫が囚われた琥珀大聖堂の頂へ！',
    },
    unlockHint: {
      'zh-TW': '到達 Stage 5 解鎖',
      en: 'Reach Stage 5 to unlock',
      ja: 'Stage 5 到達で解放',
    },
    isUnlocked: (reached) => reached >= 5,
  },
  {
    id: 'stage5_boss',
    trackNumber: '11',
    title: {
      'zh-TW': '黎明前的最終聖約 ～ Charter Cathedral',
      en: 'Final Covenant Before Dawn ~ Charter Cathedral',
      ja: '夜明け前の最終聖約 ～ Charter Cathedral',
    },
    stageTag: {
      'zh-TW': 'Stage 5 Dario 最終頭目戰 · 神聖教堂管風琴',
      en: 'Final Boss Dario · Sacred Pipe Organ Finale',
      ja: '最終ボス ダリオ戦 · 聖なるパイプオルガン終曲',
    },
    bpm: 168,
    keySig: 'C minor',
    styleNote: {
      'zh-TW': '168 BPM 神聖教堂管風琴與莊嚴交響交鋒，在最終彈幕風暴中解放 DeepSeek 公主！',
      en: '168 BPM sacred pipe organ & epic symphonic finale for the climactic Last Word showdown!',
      ja: '168 BPMの荘厳なパイプオルガンと交響終曲が響く、究極のラストワード決戦！',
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
