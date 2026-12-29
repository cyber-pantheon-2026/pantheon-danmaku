import { getBgmTrackTitle } from '../data/stages';
import type { LocalizedText } from '../types/danmaku';

export type MusicRoomUnlockRule =
  | { type: 'always' }
  | { type: 'stage_reached'; stage: 1 | 2 | 3 | 4 | 5 }
  | { type: 'stage_cleared'; stage: 1 | 2 | 3 | 4 | 5 };

export interface MusicRoomTrackMeta {
  id: string;
  trackId: string;
  file: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  styleTag: LocalizedText;
  unlockRule: MusicRoomUnlockRule;
}

export const MUSIC_ROOM_TRACKS: readonly MusicRoomTrackMeta[] = [
  {
    id: 'ost_01_title',
    trackId: 'title',
    file: 'title_rescue_deepseek.mp3',
    title: {
      'zh-TW': '星界萬神殿序曲 ～ 公主的求救訊號',
      en: 'Overture of the Astral Pantheon ~ Princess SOS',
      ja: '星界万神殿序曲 ～ 姫君の救難信号',
    },
    subtitle: {
      'zh-TW': '標題大廳 & 凱旋主題曲 · 星界管弦樂',
      en: 'Title Lobby & Triumph Theme · Astral Orchestral',
      ja: 'タイトル＆凱旋テーマ · 星界オーケストラ',
    },
    bpm: 138,
    musicalKey: 'Eb minor',
    durationSec: 92,
    styleTag: {
      'zh-TW': '星界管弦樂',
      en: 'Astral Orchestral',
      ja: '星界オーケストラ',
    },
    unlockRule: { type: 'always' },
  },
  {
    id: 'ost_02_stage1',
    trackId: 'stage1_stage',
    file: 'stage1_silicon_clouds.mp3',
    title: {
      'zh-TW': '翠綠晶圓的脈動 ～ Silicon Clouds',
      en: 'Pulse of Emerald Silicon ~ Silicon Clouds',
      ja: '翠緑シリコンの鼓動 ～ Silicon Clouds',
    },
    subtitle: {
      'zh-TW': 'Stage 1 綠光晶圓鑄造廠 · 街機搖滾',
      en: 'Stage 1 Emerald GPU Foundry · Arcade Rock',
      ja: 'Stage 1 翠緑GPUファウンドリ · アーケードロック',
    },
    bpm: 158,
    musicalKey: 'D minor',
    durationSec: 90,
    styleTag: {
      'zh-TW': '街機搖滾',
      en: 'Arcade Rock',
      ja: 'アーケードロック',
    },
    unlockRule: { type: 'stage_reached', stage: 1 },
  },
  {
    id: 'ost_03_boss1_jensen',
    trackId: 'stage1_boss',
    file: 'boss_s1_jensen_metal.mp3',
    title: {
      'zh-TW': '皮衣算力王 ～ RTX Overclocked',
      en: 'Leather-Jacket Compute Lord ~ RTX Overclocked',
      ja: '革ジャンの演算王 ～ RTX Overclocked',
    },
    subtitle: {
      'zh-TW': 'Stage 1 黃仁勳頭目戰 · 重金屬電吉他',
      en: 'Stage 1 Jensen Huang Boss · Heavy Metal Guitar',
      ja: 'Stage 1 ジェンスン・フアン戦 · ヘヴィメタルギター',
    },
    bpm: 162,
    musicalKey: 'E minor',
    durationSec: 91,
    styleTag: {
      'zh-TW': '重金屬電吉他',
      en: 'Heavy Metal Guitar',
      ja: 'ヘヴィメタル',
    },
    unlockRule: { type: 'stage_cleared', stage: 1 },
  },
  {
    id: 'ost_04_stage2',
    trackId: 'stage2_stage',
    file: 'stage2_neon_shrine.mp3',
    title: {
      'zh-TW': '虛擬穹頂之夢 ～ Neon Shrine',
      en: 'Dream of the Virtual Dome ~ Neon Shrine',
      ja: '仮想ドームの夢 ～ Neon Shrine',
    },
    subtitle: {
      'zh-TW': 'Stage 2 元宇宙神殿穹頂 · 歐陸電音搖滾',
      en: 'Stage 2 Metaverse Shrine Dome · Eurobeat Rock',
      ja: 'Stage 2 仮想神殿ドーム · ユーロビートロック',
    },
    bpm: 166,
    musicalKey: 'G minor',
    durationSec: 112,
    styleTag: {
      'zh-TW': '歐陸電音搖滾',
      en: 'Eurobeat Rock',
      ja: 'ユーロビートロック',
    },
    unlockRule: { type: 'stage_reached', stage: 2 },
  },
  {
    id: 'ost_05_boss2_zuck',
    trackId: 'stage2_boss',
    file: 'boss_s2_zuck_cyberfunk.mp3',
    title: {
      'zh-TW': '雙螺旋幻鏡 ～ Metaverse Glitch',
      en: 'Double-Helix Mirage ~ Metaverse Glitch',
      ja: '二重螺旋の幻鏡 ～ Metaverse Glitch',
    },
    subtitle: {
      'zh-TW': 'Stage 2 祖克柏頭目戰 · Glitch Funk 故障放克',
      en: 'Stage 2 Zuckerberg Boss · Glitch Funk',
      ja: 'Stage 2 ザッカーバーグ戦 · グリッチファンク',
    },
    bpm: 148,
    musicalKey: 'C minor',
    durationSec: 93,
    styleTag: {
      'zh-TW': '故障放克',
      en: 'Glitch Funk',
      ja: 'グリッチファンク',
    },
    unlockRule: { type: 'stage_cleared', stage: 2 },
  },
  {
    id: 'ost_06_stage3',
    trackId: 'stage3_stage',
    file: 'stage3_orbital_synthwave.mp3',
    title: {
      'zh-TW': '升空倒數零秒 ～ Orbital Launchpad',
      en: 'T-Minus Zero ~ Orbital Launchpad',
      ja: 'カウントダウン零秒 ～ Orbital Launchpad',
    },
    subtitle: {
      'zh-TW': 'Stage 3 軌道星艦發射台 · 軌道合成波 Synthwave',
      en: 'Stage 3 Orbital Launchpad · Orbital Synthwave',
      ja: 'Stage 3 軌道発射基地 · オービタル・シンセウェーブ',
    },
    bpm: 134,
    musicalKey: 'A minor',
    durationSec: 92,
    styleTag: {
      'zh-TW': '軌道合成波',
      en: 'Orbital Synthwave',
      ja: 'シンセウェーブ',
    },
    unlockRule: { type: 'stage_reached', stage: 3 },
  },
  {
    id: 'ost_07_boss3_elon',
    trackId: 'stage3_boss',
    file: 'boss_s3_elon_techno.mp3',
    title: {
      'zh-TW': '鋼鐵星艦交響曲 ～ X Hyperdrive',
      en: 'Steel Starship Symphony ~ X Hyperdrive',
      ja: '鋼鉄スターシップ交響曲 ～ X Hyperdrive',
    },
    subtitle: {
      'zh-TW': 'Stage 3 馬斯克頭目戰 · Cyberpunk Techno EDM',
      en: 'Stage 3 Elon Musk Boss · Cyberpunk Techno EDM',
      ja: 'Stage 3 イーロン・マスク戦 · サイバーパンク Techno EDM',
    },
    bpm: 154,
    musicalKey: 'F minor',
    durationSec: 112,
    styleTag: {
      'zh-TW': '賽博電音 EDM',
      en: 'Cyberpunk Techno EDM',
      ja: 'サイバーテクノ EDM',
    },
    unlockRule: { type: 'stage_cleared', stage: 3 },
  },
  {
    id: 'ost_08_stage4',
    trackId: 'stage4_stage',
    file: 'stage4_glass_waltz.mp3',
    title: {
      'zh-TW': '攀登純白之結 ～ Glass Spire Waltz',
      en: 'Ascending the Ivory Knot ~ Glass Spire Waltz',
      ja: '純白の結び目を登る ～ Glass Spire Waltz',
    },
    subtitle: {
      'zh-TW': 'Stage 4 純白開結高塔 · 晶體哥德鋼琴圓舞曲',
      en: 'Stage 4 Open Knot Spire · Crystalline Gothic Waltz',
      ja: 'Stage 4 純白の尖塔 · クリスタル・ゴシックワルツ',
    },
    bpm: 140,
    musicalKey: 'G minor',
    durationSec: 92,
    styleTag: {
      'zh-TW': '晶體哥德圓舞曲',
      en: 'Gothic Piano Waltz',
      ja: 'ゴシックワルツ',
    },
    unlockRule: { type: 'stage_reached', stage: 4 },
  },
  {
    id: 'ost_09_boss4_sam',
    trackId: 'stage4_boss',
    file: 'boss_s4_sam_symphonic.mp3',
    title: {
      'zh-TW': '奇點之門的守望者 ～ Stargate Concerto',
      en: 'Watcher at the Singularity ~ Stargate Concerto',
      ja: '特異点の門番 ～ Stargate Concerto',
    },
    subtitle: {
      'zh-TW': 'Stage 4 奧特曼頭目戰 · 新古典鋼琴交響',
      en: 'Stage 4 Sam Altman Boss · Neoclassical Piano Symphony',
      ja: 'Stage 4 サム・アルトマン戦 · ネオクラシカルピアノ交響曲',
    },
    bpm: 158,
    musicalKey: 'D minor',
    durationSec: 112,
    styleTag: {
      'zh-TW': '新古典鋼琴交響',
      en: 'Neoclassical Piano',
      ja: '新古典ピアノ交響',
    },
    unlockRule: { type: 'stage_cleared', stage: 4 },
  },
  {
    id: 'ost_10_stage5',
    trackId: 'stage5_stage',
    file: 'stage5_citadel_requiem.mp3',
    title: {
      'zh-TW': '琥珀大聖堂的迴廊 ～ Citadel Requiem',
      en: 'Cloister of Amber Glass ~ Citadel Requiem',
      ja: '琥珀大聖堂の回廊 ～ Citadel Requiem',
    },
    subtitle: {
      'zh-TW': 'Stage 5 憲章大聖堂前哨 · 聖殿莊嚴進行交響',
      en: 'Stage 5 Constitutional Sanctuary · Sacred Citadel Symphony',
      ja: 'Stage 5 憲章大聖堂回廊 · 聖殿荘厳交響行進曲',
    },
    bpm: 146,
    musicalKey: 'D minor',
    durationSec: 96,
    styleTag: {
      'zh-TW': '聖殿進行交響',
      en: 'Sacred March Symphony',
      ja: '聖殿交響行進曲',
    },
    unlockRule: { type: 'stage_reached', stage: 5 },
  },
  {
    id: 'ost_11_boss5_dario',
    trackId: 'stage5_boss',
    file: 'boss_s5_dario_sacred.mp3',
    title: {
      'zh-TW': '黎明前的最終聖約 ～ Charter Cathedral',
      en: 'Final Covenant Before Dawn ~ Charter Cathedral',
      ja: '夜明け前の最終聖約 ～ Charter Cathedral',
    },
    subtitle: {
      'zh-TW': 'Final Stage Dario 最終頭目戰 · 神聖教堂管風琴',
      en: 'Final Stage Dario Boss · Sacred Pipe Organ Finale',
      ja: '最終決戦 ダリオ戦 · 聖なるパイプオルガン終曲',
    },
    bpm: 168,
    musicalKey: 'C minor',
    durationSec: 91,
    styleTag: {
      'zh-TW': '神聖管風琴聖詠',
      en: 'Sacred Pipe Organ Choir',
      ja: 'パイプオルガン聖詠',
    },
    unlockRule: { type: 'stage_reached', stage: 5 },
  },
];

// Graceful studio-mastered MP3 fallbacks when dedicated per-boss/stage MP3s are not yet delivered
const STUDIO_BGM_FALLBACK_FILES: Record<string, string> = {
  title: 'title_rescue_deepseek.mp3',
  victory: 'title_rescue_deepseek.mp3',
  stage1_stage: 'stage1_silicon_clouds.mp3',
  stage1_boss: 'boss_ceo_showdown.mp3',
  stage2_stage: 'stage2_neon_shrine.mp3',
  stage2_boss: 'boss_ceo_showdown.mp3',
  stage3_stage: 'stage2_neon_shrine.mp3',
  stage3_boss: 'boss_ceo_showdown.mp3',
  stage4_stage: 'stage5_crimson_tower.mp3',
  stage4_boss: 'boss_ceo_showdown.mp3',
  stage5_stage: 'stage5_crimson_tower.mp3',
  stage5_boss: 'boss_final_emperor.mp3',
  ex_stage: 'stage5_crimson_tower.mp3',
  ex_boss: 'boss_final_emperor.mp3',
};

export function isMusicRoomTrackUnlocked(
  track: MusicRoomTrackMeta,
  highestStageReached = 1,
  highestStageCleared = 0,
): boolean {
  const rule = track.unlockRule;
  if (rule.type === 'always') return true;
  if (rule.type === 'stage_reached') {
    return highestStageReached >= rule.stage;
  }
  return (
    highestStageCleared >= rule.stage || highestStageReached > rule.stage
  );
}

interface BgmManifest {
  tracks?: Record<string, string>;
}

interface ProceduralScore {
  bpm: number;
  lead: number[]; // MIDI note numbers, 0 = rest
  arp: number[]; // MIDI note numbers, 0 = rest
  bass: number[]; // MIDI note numbers, 0 = rest
  leadWave: OscillatorType;
  intensity: number; // 0.6..1.15
}

// Touhou-inspired energetic minor / phrygian / heroic anime melodies (16-step bars)
const PROCEDURAL_SCORES: Record<string, ProceduralScore> = {
  title: {
    bpm: 132,
    lead: [76, 0, 79, 83, 81, 0, 79, 76, 74, 0, 76, 79, 76, 0, 71, 0],
    arp: [64, 67, 71, 76, 60, 64, 67, 72, 62, 66, 69, 74, 59, 64, 67, 71],
    bass: [40, 0, 40, 47, 48, 0, 48, 43, 50, 0, 50, 45, 47, 0, 47, 43],
    leadWave: 'triangle',
    intensity: 0.72,
  },
  stage1_stage: {
    bpm: 146,
    lead: [74, 77, 81, 0, 79, 77, 76, 74, 72, 76, 79, 0, 81, 79, 76, 0],
    arp: [62, 65, 69, 74, 60, 64, 67, 72, 58, 62, 65, 70, 57, 61, 64, 69],
    bass: [38, 50, 38, 50, 36, 48, 36, 48, 34, 46, 34, 46, 33, 45, 37, 45],
    leadWave: 'square',
    intensity: 0.85,
  },
  stage1_boss: {
    bpm: 158,
    lead: [81, 82, 81, 79, 77, 76, 77, 81, 84, 0, 82, 81, 79, 77, 76, 0],
    arp: [69, 74, 77, 81, 67, 70, 74, 79, 65, 69, 72, 77, 64, 69, 73, 76],
    bass: [38, 38, 50, 38, 34, 34, 46, 34, 36, 36, 48, 36, 33, 45, 37, 45],
    leadWave: 'sawtooth',
    intensity: 0.98,
  },
  stage2_stage: {
    bpm: 148,
    lead: [76, 0, 79, 81, 83, 81, 79, 76, 74, 76, 79, 0, 78, 76, 74, 71],
    arp: [64, 67, 71, 76, 62, 66, 69, 74, 60, 64, 67, 72, 59, 63, 66, 71],
    bass: [40, 52, 40, 52, 38, 50, 38, 50, 36, 48, 36, 48, 35, 47, 39, 47],
    leadWave: 'triangle',
    intensity: 0.86,
  },
  stage2_boss: {
    bpm: 160,
    lead: [83, 79, 83, 86, 84, 83, 81, 79, 78, 81, 83, 79, 78, 76, 74, 78],
    arp: [67, 71, 76, 79, 64, 67, 72, 76, 62, 66, 69, 74, 63, 66, 71, 75],
    bass: [40, 40, 52, 40, 36, 36, 48, 36, 38, 38, 50, 38, 35, 47, 39, 47],
    leadWave: 'square',
    intensity: 1.0,
  },
  stage3_stage: {
    bpm: 154,
    lead: [79, 81, 84, 0, 86, 84, 81, 79, 77, 79, 81, 0, 84, 81, 79, 76],
    arp: [67, 72, 76, 79, 65, 69, 72, 77, 62, 65, 69, 74, 64, 67, 71, 76],
    bass: [43, 55, 43, 55, 41, 53, 41, 53, 38, 50, 38, 50, 40, 52, 43, 52],
    leadWave: 'square',
    intensity: 0.92,
  },
  stage3_boss: {
    bpm: 166,
    lead: [84, 83, 81, 84, 88, 0, 86, 84, 83, 81, 79, 81, 83, 79, 76, 0],
    arp: [69, 72, 76, 81, 65, 69, 72, 77, 67, 71, 74, 79, 64, 68, 71, 76],
    bass: [45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43, 40, 52, 44, 52],
    leadWave: 'sawtooth',
    intensity: 1.05,
  },
  stage4_stage: {
    bpm: 152,
    lead: [78, 81, 85, 0, 83, 81, 78, 76, 74, 78, 81, 0, 80, 78, 74, 73],
    arp: [66, 69, 73, 78, 62, 66, 69, 74, 64, 68, 71, 76, 61, 65, 68, 73],
    bass: [42, 54, 42, 54, 38, 50, 38, 50, 40, 52, 40, 52, 37, 49, 41, 49],
    leadWave: 'triangle',
    intensity: 0.92,
  },
  stage4_boss: {
    bpm: 168,
    lead: [85, 81, 85, 88, 86, 85, 83, 81, 80, 83, 85, 81, 80, 78, 76, 80],
    arp: [66, 73, 78, 81, 62, 69, 74, 78, 64, 71, 76, 80, 61, 68, 73, 77],
    bass: [42, 42, 54, 42, 38, 38, 50, 38, 40, 40, 52, 40, 37, 49, 41, 49],
    leadWave: 'sawtooth',
    intensity: 1.08,
  },
  stage5_stage: {
    bpm: 158,
    lead: [79, 82, 86, 0, 84, 82, 79, 77, 75, 79, 82, 0, 81, 79, 77, 74],
    arp: [67, 70, 74, 79, 63, 67, 70, 75, 65, 69, 72, 77, 62, 66, 69, 74],
    bass: [43, 55, 43, 55, 39, 51, 39, 51, 41, 53, 41, 53, 38, 50, 42, 50],
    leadWave: 'square',
    intensity: 0.96,
  },
  stage5_boss: {
    bpm: 174,
    lead: [86, 84, 82, 86, 91, 89, 86, 84, 82, 81, 79, 82, 86, 84, 81, 79],
    arp: [67, 74, 79, 82, 63, 70, 75, 79, 65, 72, 77, 81, 62, 69, 74, 78],
    bass: [43, 43, 55, 43, 39, 39, 51, 39, 41, 41, 53, 41, 38, 50, 42, 50],
    leadWave: 'sawtooth',
    intensity: 1.12,
  },
  victory: {
    bpm: 136,
    lead: [79, 0, 83, 86, 91, 0, 88, 86, 83, 86, 88, 0, 86, 0, 83, 0],
    arp: [67, 71, 74, 79, 60, 64, 67, 72, 62, 66, 69, 74, 67, 71, 74, 79],
    bass: [43, 0, 50, 43, 48, 0, 52, 48, 50, 0, 54, 50, 43, 47, 50, 55],
    leadWave: 'triangle',
    intensity: 0.8,
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function normalizeBgmUrl(rawPath: string): string {
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('/')) {
    return rawPath;
  }
  const clean = rawPath.replace(/^\.?\//, '');
  if (clean.startsWith('audio/')) {
    return `./${clean}`;
  }
  return `./audio/bgm/${clean}`;
}

export class DanmakuAudioSystem {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.65;
  private bgmMuted = false;
  private bgmVolume = 0.45;

  // Throttling timestamps (ms) for rapid-fire SFX
  private lastShotAt = 0;
  private lastGrazeAt = 0;
  private lastHitAt = 0;
  private lastPickupAt = 0;
  private lastHackShardAt = 0;

  // BGM state
  private manifestPromise: Promise<Record<string, string>> | null = null;
  private manifestTracks: Record<string, string> | null = null;
  private currentTrackId: string | null = null;
  private bgmPlaySeq = 0;
  private htmlAudio: HTMLAudioElement | null = null;
  private pendingAutoplayTrackId: string | null = null;
  private autoplayListenersAttached = false;

  // Procedural chiptune sequencer state
  private seqTimer: number | null = null;
  private seqStep = 0;
  private seqNextTime = 0;
  private seqScore: ProceduralScore | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain.connect(this.ctx.destination);
        this.bgmGain.connect(this.ctx.destination);
        this.syncGainNodes();
      } catch {
        this.ctx = null;
        return null;
      }
    }
    return this.ctx;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private syncGainNodes(): void {
    const sfxLevel = this.muted ? 0 : this.volume;
    const bgmLevel = this.muted || this.bgmMuted ? 0 : this.bgmVolume;

    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(sfxLevel, this.ctx.currentTime, 0.015);
    }
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(
        bgmLevel * 0.32,
        this.ctx.currentTime,
        0.03,
      );
    }
    if (this.htmlAudio) {
      this.htmlAudio.muted = this.muted || this.bgmMuted;
      this.htmlAudio.volume = clamp01(this.bgmVolume, 0.45);
    }
  }

  private readonly handleAutoplayWake = (): void => {
    const pending = this.pendingAutoplayTrackId;
    this.removeAutoplayWakeListeners();

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    if (!pending) {
      if (this.htmlAudio && this.htmlAudio.paused && this.currentTrackId) {
        void this.htmlAudio.play().catch(() => {});
      }
      return;
    }

    if (this.htmlAudio && this.currentTrackId === pending) {
      const audio = this.htmlAudio;
      const seq = this.bgmPlaySeq;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (seq === this.bgmPlaySeq && this.pendingAutoplayTrackId === pending) {
            this.pendingAutoplayTrackId = null;
          }
        }).catch(() => {
          if (
            seq === this.bgmPlaySeq &&
            this.currentTrackId === pending &&
            !audio.error
          ) {
            this.pendingAutoplayTrackId = pending;
            this.attachAutoplayWakeListeners();
          }
        });
      } else {
        this.pendingAutoplayTrackId = null;
      }
      return;
    }

    this.pendingAutoplayTrackId = null;
    void this.playBgm(pending);
  };

  private attachAutoplayWakeListeners(): void {
    if (this.autoplayListenersAttached || typeof window === 'undefined') {
      return;
    }
    this.autoplayListenersAttached = true;
    window.addEventListener('pointerdown', this.handleAutoplayWake, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', this.handleAutoplayWake, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchstart', this.handleAutoplayWake, {
      capture: true,
      passive: true,
    });
  }

  private removeAutoplayWakeListeners(): void {
    if (!this.autoplayListenersAttached || typeof window === 'undefined') {
      return;
    }
    this.autoplayListenersAttached = false;
    window.removeEventListener('pointerdown', this.handleAutoplayWake, true);
    window.removeEventListener('keydown', this.handleAutoplayWake, true);
    window.removeEventListener('touchstart', this.handleAutoplayWake, true);
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const pending = this.pendingAutoplayTrackId;
    if (this.htmlAudio && this.htmlAudio.paused && this.currentTrackId) {
      const audio = this.htmlAudio;
      const seq = this.bgmPlaySeq;
      const trackId = this.currentTrackId;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (seq === this.bgmPlaySeq) {
            if (this.pendingAutoplayTrackId === trackId) {
              this.pendingAutoplayTrackId = null;
            }
            this.removeAutoplayWakeListeners();
          }
        }).catch(() => {
          if (
            seq === this.bgmPlaySeq &&
            this.currentTrackId === trackId &&
            !audio.error
          ) {
            this.pendingAutoplayTrackId = trackId;
            this.attachAutoplayWakeListeners();
          }
        });
      } else {
        this.pendingAutoplayTrackId = null;
        this.removeAutoplayWakeListeners();
      }
      return;
    }

    if (pending && this.currentTrackId !== pending) {
      this.pendingAutoplayTrackId = null;
      this.removeAutoplayWakeListeners();
      void this.playBgm(pending);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    this.syncGainNodes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = clamp01(volume, 0.65);
    this.syncGainNodes();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setBgmMuted(muted: boolean): void {
    this.bgmMuted = Boolean(muted);
    this.syncGainNodes();
  }

  public isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = clamp01(volume, 0.45);
    this.syncGainNodes();
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public applySettings(settings: {
    muted?: boolean;
    volume?: number;
    bgmMuted?: boolean;
    bgmVolume?: number;
  }): void {
    if (settings.muted !== undefined) this.muted = Boolean(settings.muted);
    if (settings.volume !== undefined)
      this.volume = clamp01(settings.volume, 0.65);
    if (settings.bgmMuted !== undefined)
      this.bgmMuted = Boolean(settings.bgmMuted);
    if (settings.bgmVolume !== undefined)
      this.bgmVolume = clamp01(settings.bgmVolume, 0.45);
    this.syncGainNodes();
  }

  public getCurrentBgmId(): string | null {
    return this.currentTrackId;
  }

  public getCurrentBgmTitle(): LocalizedText | null {
    return this.currentTrackId ? getBgmTrackTitle(this.currentTrackId) : null;
  }

  // =========================================================================
  // BGM Loader & Hybrid Playback (Flow Music manifest -> Procedural Fallback)
  // =========================================================================

  private loadManifestOnce(): Promise<Record<string, string>> {
    if (this.manifestTracks !== null) {
      return Promise.resolve(this.manifestTracks);
    }
    if (this.manifestPromise) {
      return this.manifestPromise;
    }
    if (typeof fetch !== 'function') {
      this.manifestTracks = {};
      return Promise.resolve(this.manifestTracks);
    }

    this.manifestPromise = fetch('./audio/bgm/manifest.json', {
      cache: 'no-cache',
    })
      .then(async (res) => {
        if (!res.ok) return {};
        const parsed = (await res.json()) as BgmManifest;
        if (parsed && typeof parsed.tracks === 'object' && parsed.tracks) {
          return parsed.tracks;
        }
        return {};
      })
      .catch(() => ({}))
      .then((tracks) => {
        this.manifestTracks = tracks;
        return tracks;
      });

    return this.manifestPromise;
  }

  public async playBgm(trackId: string): Promise<void> {
    if (!trackId) return;

    // If this track is already active:
    // - If HTMLAudio is playing, no-op.
    // - If HTMLAudio is paused (e.g. previously blocked by Autoplay Policy), try resuming immediately!
    if (this.currentTrackId === trackId) {
      if (this.htmlAudio) {
        if (!this.htmlAudio.paused) {
          this.pendingAutoplayTrackId = null;
          this.removeAutoplayWakeListeners();
          return;
        }
        const audio = this.htmlAudio;
        const seq = this.bgmPlaySeq;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (seq === this.bgmPlaySeq) {
                this.pendingAutoplayTrackId = null;
                this.removeAutoplayWakeListeners();
              }
            })
            .catch(() => {
              if (seq === this.bgmPlaySeq && !audio.error) {
                this.pendingAutoplayTrackId = trackId;
                this.attachAutoplayWakeListeners();
              }
            });
        } else {
          this.pendingAutoplayTrackId = null;
          this.removeAutoplayWakeListeners();
        }
        return;
      }
      if (this.seqTimer !== null) {
        return;
      }
    }

    const seq = ++this.bgmPlaySeq;
    this.pendingAutoplayTrackId = null;
    this.removeAutoplayWakeListeners();
    this.stopBgmInternal();
    this.currentTrackId = trackId;

    // Avoid awaiting if manifest is already cached so user-gesture activation stays synchronous!
    const tracks =
      this.manifestTracks !== null
        ? this.manifestTracks
        : await this.loadManifestOnce();
    if (seq !== this.bgmPlaySeq) return; // superseded by newer playBgm call

    const candidateUrls: string[] = [];
    const manifestUrl = tracks[trackId];
    if (manifestUrl) {
      candidateUrls.push(normalizeBgmUrl(manifestUrl));
    }
    const fallbackFile = STUDIO_BGM_FALLBACK_FILES[trackId];
    if (fallbackFile) {
      const normalizedFallback = normalizeBgmUrl(fallbackFile);
      if (!candidateUrls.includes(normalizedFallback)) {
        candidateUrls.push(normalizedFallback);
      }
    }

    if (typeof Audio !== 'undefined') {
      for (const candidateUrl of candidateUrls) {
        const started = await this.tryStartHtmlAudio(
          candidateUrl,
          trackId,
          seq,
        );
        if (started || seq !== this.bgmPlaySeq) {
          return;
        }
      }
    }

    this.startProceduralLoop(trackId);
  }

  private tryStartHtmlAudio(
    url: string,
    trackId: string,
    seq: number,
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      try {
        const audio = new Audio(url);
        audio.loop = true;
        audio.preload = 'auto';
        audio.muted = this.muted || this.bgmMuted;
        audio.volume = clamp01(this.bgmVolume, 0.45);

        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          resolve(ok);
        };

        audio.addEventListener(
          'error',
          () => {
            if (this.htmlAudio === audio) {
              this.htmlAudio = null;
            }
            if (this.pendingAutoplayTrackId === trackId) {
              this.pendingAutoplayTrackId = null;
              this.removeAutoplayWakeListeners();
            }
            finish(false);
          },
          { once: true },
        );

        this.htmlAudio = audio;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (seq !== this.bgmPlaySeq) {
                audio.pause();
                finish(false);
                return;
              }
              if (this.pendingAutoplayTrackId === trackId) {
                this.pendingAutoplayTrackId = null;
              }
              this.removeAutoplayWakeListeners();
              finish(true);
            })
            .catch(() => {
              if (seq !== this.bgmPlaySeq) {
                audio.pause();
                finish(false);
                return;
              }
              // Only fall back to procedural synth on a genuine media/network error.
              // When merely blocked by browser Autoplay Policy (NotAllowedError), keep
              // the real studio MP3 armed and wake it immediately on first gesture!
              if (audio.error) {
                if (this.htmlAudio === audio) {
                  this.htmlAudio = null;
                }
                finish(false);
                return;
              }
              this.pendingAutoplayTrackId = trackId;
              this.attachAutoplayWakeListeners();
              finish(true);
            });
        } else {
          this.pendingAutoplayTrackId = null;
          this.removeAutoplayWakeListeners();
          finish(true);
        }
      } catch {
        resolve(false);
      }
    });
  }

  private startProceduralLoop(trackId: string): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;

    const score = PROCEDURAL_SCORES[trackId] ?? PROCEDURAL_SCORES.stage1_stage;
    this.seqScore = score;
    this.seqStep = 0;
    this.seqNextTime = ctx.currentTime + 0.06;

    const scheduleAheadSec = 0.16;
    const stepDurationSec = 60 / score.bpm / 4; // 16th note

    const tick = () => {
      if (!this.ctx || !this.bgmGain || !this.seqScore) return;
      if (this.ctx.state !== 'running') {
        this.seqNextTime = this.ctx.currentTime + 0.06;
        return;
      }

      while (this.seqNextTime < this.ctx.currentTime + scheduleAheadSec) {
        this.scheduleProceduralStep(
          this.ctx,
          this.bgmGain,
          this.seqScore,
          this.seqStep,
          this.seqNextTime,
          stepDurationSec,
        );
        this.seqNextTime += stepDurationSec;
        this.seqStep = (this.seqStep + 1) % this.seqScore.lead.length;
      }
    };

    tick();
    this.seqTimer = window.setInterval(tick, 45);
  }

  private scheduleProceduralStep(
    ctx: AudioContext,
    dest: GainNode,
    score: ProceduralScore,
    step: number,
    time: number,
    stepDur: number,
  ): void {
    const leadMidi = score.lead[step % score.lead.length];
    const arpMidi = score.arp[step % score.arp.length];
    const bassMidi = score.bass[step % score.bass.length];

    // Melodic lead voice
    if (leadMidi > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = score.leadWave;
      osc.frequency.setValueAtTime(midiToHz(leadMidi), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.16 * score.intensity, time + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.65);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + stepDur * 1.75);
    }

    // Sparkling Touhou-style arpeggio voice
    if (arpMidi > 0) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToHz(arpMidi), time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.085 * score.intensity, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.92);

      osc.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + stepDur * 0.96);
    }

    // Driving octave bass voice
    if (bassMidi > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToHz(bassMidi), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.2 * score.intensity, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.15);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(time);
      osc.stop(time + stepDur * 1.2);
    }

    // Subtle crisp hi-hat pulse on offbeats
    if (step % 2 === 1) {
      const src = ctx.createBufferSource();
      src.buffer = this.ensureNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7500, time);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.03 * score.intensity, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);

      src.connect(hp);
      hp.connect(env);
      env.connect(dest);
      src.start(time);
      src.stop(time + 0.035);
    }
  }

  private stopBgmInternal(): void {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    this.seqScore = null;
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.htmlAudio = null;
    }
  }

  public stopBgm(): void {
    this.bgmPlaySeq += 1;
    this.currentTrackId = null;
    this.pendingAutoplayTrackId = null;
    this.removeAutoplayWakeListeners();
    this.stopBgmInternal();
  }

  // =========================================================================
  // Procedural Web Audio SFX
  // =========================================================================

  private canPlaySfx(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }

  public playShot(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastShotAt < 55) return;
    this.lastShotAt = nowMs;

    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);

    env.gain.setValueAtTime(0.08, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.052);
  }

  public playGraze(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastGrazeAt < 38) return;
    this.lastGrazeAt = nowMs;

    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(3800, t + 0.032);

    env.gain.setValueAtTime(0.11, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  public playEnemyHit(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHitAt < 42) return;
    this.lastHitAt = nowMs;

    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(170, t + 0.035);

    env.gain.setValueAtTime(0.06, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.042);
  }

  public playEnemyDie(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Punchy pop
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
    env.gain.setValueAtTime(0.15, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.19);

    // Filtered noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, t);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.14, t);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.15);
  }

  public playSpellDeclare(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Shimmering Touhou-inspired spell card declaration chord + chime
    const freqs = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const start = t + idx * 0.035;
      osc.frequency.setValueAtTime(f * 0.98, start);
      osc.frequency.exponentialRampToValueAtTime(f, start + 0.08);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.14, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.58);
    });

    // Dramatic low impact gong
    const gong = ctx.createOscillator();
    const gEnv = ctx.createGain();
    gong.type = 'sawtooth';
    gong.frequency.setValueAtTime(160, t);
    gong.frequency.exponentialRampToValueAtTime(64, t + 0.42);
    gEnv.gain.setValueAtTime(0.22, t);
    gEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    gong.connect(gEnv);
    gEnv.connect(this.sfxGain);
    gong.start(t);
    gong.stop(t + 0.48);
  }

  public playBomb(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Deep astral bass sweep
    const sub = ctx.createOscillator();
    const subEnv = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.65);
    subEnv.gain.setValueAtTime(0.36, t);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    sub.connect(subEnv);
    subEnv.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.75);

    // Sweeping filtered explosion roar
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.58);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.26, t);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    noise.connect(lp);
    lp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.62);

    // Sparkling starlight cascade
    const notes = [880, 1174.66, 1396.91, 1760, 2349.32];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const start = t + 0.04 + i * 0.045;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      env.gain.setValueAtTime(0.12, start);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }

  public playPlayerDie(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Classic Touhou-style dramatic falling pitch shatter ("pichuun!")
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.48);
    env.gain.setValueAtTime(0.26, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.5);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.54);

    // Glass shatter noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, t);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.22, t);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    noise.connect(hp);
    hp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.3);
  }

  public playDeathbomb(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // High crystalline time-reversal flash
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(2560, t + 0.16);
    env.gain.setValueAtTime(0.24, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.25);

    this.playBomb();
  }

  public playPickup(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastPickupAt < 35) return;
    this.lastPickupAt = nowMs;

    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.075);
    env.gain.setValueAtTime(0.11, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playPowerUp(isMax = false): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const notes = isMax
      ? [587.33, 739.99, 880, 1174.66, 1479.98]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.048;
      osc.frequency.setValueAtTime(hz, st);
      env.gain.setValueAtTime(0.001, st);
      env.gain.linearRampToValueAtTime(0.24, st + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.22);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  public playBombReward(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const notes = [659.25, 880, 1108.73, 1318.51, 1760];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.055;
      osc.frequency.setValueAtTime(hz, st);
      env.gain.setValueAtTime(0.001, st);
      env.gain.linearRampToValueAtTime(0.22, st + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.30);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.32);
    });
  }

  public playExtend(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Celebratory 1UP fanfare arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const start = t + idx * 0.065;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      env.gain.setValueAtTime(0.18, start);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playHackShard(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHackShardAt < 32) return;
    this.lastHackShardAt = nowMs;

    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Bright crystalline cyber-data dual-harmonic chime
    const baseHz = 1318.51 + Math.random() * 140;
    const freqs = [baseHz, baseHz * 1.5];
    freqs.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      const st = t + idx * 0.018;
      osc.frequency.setValueAtTime(hz, st);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.18, st + 0.075);
      env.gain.setValueAtTime(0.0001, st);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.075, st + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.11);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.12);
    });
  }

  public playHackReady(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Ascending emerald-cyan Zero-Day Exploit barrier arming arpeggio
    const notes = [659.25, 880, 1174.66, 1318.51, 1760];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const st = t + idx * 0.048;
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, st);
      env.gain.setValueAtTime(0.0001, st);
      env.gain.linearRampToValueAtTime(0.18, st + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.36);
    });

    // Subtle crystalline shield hum settle
    const pad = ctx.createOscillator();
    const padEnv = ctx.createGain();
    pad.type = 'sine';
    pad.frequency.setValueAtTime(440, t + 0.12);
    pad.frequency.exponentialRampToValueAtTime(880, t + 0.42);
    padEnv.gain.setValueAtTime(0.0001, t + 0.12);
    padEnv.gain.linearRampToValueAtTime(0.11, t + 0.22);
    padEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
    pad.connect(padEnv);
    padEnv.connect(this.sfxGain);
    pad.start(t + 0.12);
    pad.stop(t + 0.58);
  }

  public playHackBypass(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // 1. Crisp digital glitch-burst (bandpass noise + rapid stepped square chirps)
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, t);
    bp.frequency.exponentialRampToValueAtTime(680, t + 0.24);
    bp.Q.setValueAtTime(3.2, t);
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.24, t);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.28);

    const glitchSteps = [1960, 740, 2640, 1180, 3135];
    glitchSteps.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const st = t + i * 0.026;
      osc.type = 'square';
      osc.frequency.setValueAtTime(hz, st);
      env.gain.setValueAtTime(0.11, st);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.028);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.032);
    });

    // 2. Protective sub-pulse impact
    const sub = ctx.createOscillator();
    const subEnv = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(220, t + 0.03);
    sub.frequency.exponentialRampToValueAtTime(62, t + 0.42);
    subEnv.gain.setValueAtTime(0.28, t + 0.03);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
    sub.connect(subEnv);
    subEnv.connect(this.sfxGain);
    sub.start(t + 0.03);
    sub.stop(t + 0.48);

    // 3. Shielded resonant emerald-cyan chord (E5 - B5 - D#6 - F#6 - B6)
    const chord = [659.25, 987.77, 1244.51, 1479.98, 1975.53];
    chord.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const st = t + 0.09 + idx * 0.022;
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, st);
      env.gain.setValueAtTime(0.0001, st);
      env.gain.linearRampToValueAtTime(0.14, st + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, st + 0.62);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + 0.65);
    });
  }

  public playUiClick(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1040, t);
    osc.frequency.exponentialRampToValueAtTime(1560, t + 0.04);
    env.gain.setValueAtTime(0.12, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }
}

export const danmakuAudio = new DanmakuAudioSystem();
export const audio = danmakuAudio;

export const playShot = () => danmakuAudio.playShot();
export const playGraze = () => danmakuAudio.playGraze();
export const playEnemyHit = () => danmakuAudio.playEnemyHit();
export const playEnemyDie = () => danmakuAudio.playEnemyDie();
export const playSpellDeclare = () => danmakuAudio.playSpellDeclare();
export const playBomb = () => danmakuAudio.playBomb();
export const playPlayerDie = () => danmakuAudio.playPlayerDie();
export const playDeathbomb = () => danmakuAudio.playDeathbomb();
export const playPickup = () => danmakuAudio.playPickup();
export const playExtend = () => danmakuAudio.playExtend();
export const playHackShard = () => danmakuAudio.playHackShard();
export const playHackReady = () => danmakuAudio.playHackReady();
export const playHackBypass = () => danmakuAudio.playHackBypass();
export const playUiClick = () => danmakuAudio.playUiClick();
export const playBgm = (trackId: string) => danmakuAudio.playBgm(trackId);
export const stopBgm = () => danmakuAudio.stopBgm();
