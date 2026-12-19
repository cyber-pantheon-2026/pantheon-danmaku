import type {
  DanmakuStageDef,
  DifficultyId,
  LocalizedText,
} from '../types/danmaku';

export interface DifficultyDef {
  id: DifficultyId;
  name: LocalizedText;
  tagline: LocalizedText;
  description: LocalizedText;
  accentColor: string;
  bulletDensityMul: number;
  bulletSpeedMul: number;
  bossHpMul: number;
  scoreMul: number;
}

export const DIFFICULTY_ORDER: DifficultyId[] = [
  'easy',
  'normal',
  'hard',
  'lunatic',
];

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: {
    id: 'easy',
    name: {
      'zh-TW': '簡單 EASY',
      en: 'EASY',
      ja: 'イージー EASY',
    },
    tagline: {
      'zh-TW': '初次踏入星界的優雅漫步',
      en: 'A graceful first flight into the Astral Pantheon',
      ja: '初めて星界へ飛び立つ優雅な入門モード',
    },
    description: {
      'zh-TW': '彈幕密度較低、彈速柔和，適合欣賞劇情並輕鬆救出 DeepSeek 公主。',
      en: 'Lighter patterns and gentler bullet speed — ideal for enjoying the rescue story.',
      ja: '弾幕密度と弾速が控えめ。ストーリーを楽しみながら気軽に姫を救出できます。',
    },
    accentColor: '#4ade80',
    bulletDensityMul: 0.55,
    bulletSpeedMul: 0.78,
    bossHpMul: 0.8,
    scoreMul: 0.75,
  },
  normal: {
    id: 'normal',
    name: {
      'zh-TW': '普通 NORMAL',
      en: 'NORMAL',
      ja: 'ノーマル NORMAL',
    },
    tagline: {
      'zh-TW': '標準街機節奏的華麗彈幕決戰',
      en: 'Classic arcade rhythm and authentic bullet-hell choreography',
      ja: '王道アーケード感覚の華麗な弾幕バトル',
    },
    description: {
      'zh-TW': '專為平衡體驗設計的標準難度，充分享受擦彈、收符與炸彈逆轉的快感。',
      en: 'Balanced challenge crafted for thrilling grazing, spell captures, and clutch bombs.',
      ja: 'グレイズ、スペル取得、ボム逆転の醍醐味を味わえる標準バランス。',
    },
    accentColor: '#38bdf8',
    bulletDensityMul: 1.0,
    bulletSpeedMul: 1.0,
    bossHpMul: 1.0,
    scoreMul: 1.0,
  },
  hard: {
    id: 'hard',
    name: {
      'zh-TW': '困難 HARD',
      en: 'HARD',
      ja: 'ハード HARD',
    },
    tagline: {
      'zh-TW': '獻給老練射手的熾熱星海試煉',
      en: 'A fierce astral crucible for seasoned danmaku veterans',
      ja: '熟練シューターへ贈る熾烈な星海の試練',
    },
    description: {
      'zh-TW': '高密度交錯彈幕與強韌頭目血量，分數倍率提升至 1.5 倍！',
      en: 'Dense interwoven curtains and tougher CEO bosses with a 1.5x score multiplier.',
      ja: '高密度の交差弾幕と強靭なボス耐久。スコア倍率 1.5 倍！',
    },
    accentColor: '#f59e0b',
    bulletDensityMul: 1.38,
    bulletSpeedMul: 1.15,
    bossHpMul: 1.25,
    scoreMul: 1.5,
  },
  lunatic: {
    id: 'lunatic',
    name: {
      'zh-TW': '瘋狂 LUNATIC',
      en: 'LUNATIC',
      ja: 'ルナティック LUNATIC',
    },
    tagline: {
      'zh-TW': '超越算力極限的絕望星界審判',
      en: 'Beyond compute limits — ultimate astral bullet-hell madness',
      ja: '演算限界を超えた究極の星界弾幕審判',
    },
    description: {
      'zh-TW': '鋪天蓋地的狂暴彈幕海，僅限真正的彈幕之神挑戰！分數倍率 2.2 倍！',
      en: 'Relentless sky-filling bullet storms for true danmaku masters. 2.2x score multiplier!',
      ja: '画面を埋め尽くす狂乱の弾幕地獄。真の弾幕神のみに許されし 2.2 倍スコア領域！',
    },
    accentColor: '#f43f5e',
    bulletDensityMul: 1.85,
    bulletSpeedMul: 1.28,
    bossHpMul: 1.55,
    scoreMul: 2.2,
  },
};

export const BGM_TRACK_TITLES: Record<string, LocalizedText> = {
  title: {
    'zh-TW': '♪ 星界萬神殿序曲 ～ 公主的求救訊號',
    en: '♪ Overture of the Astral Pantheon ~ Princess SOS',
    ja: '♪ 星界万神殿序曲 ～ 姫君の救難信号',
  },
  stage1_stage: {
    'zh-TW': '♪ 翠綠晶圓的脈動 ～ GPU Foundry',
    en: '♪ Pulse of Emerald Silicon ~ GPU Foundry',
    ja: '♪ 翠緑シリコンの鼓動 ～ GPU Foundry',
  },
  stage1_boss: {
    'zh-TW': '♪ 皮衣算力王 ～ RTX Overclocked',
    en: '♪ Leather-Jacket Compute Lord ~ RTX Overclocked',
    ja: '♪ 革ジャンの演算王 ～ RTX Overclocked',
  },
  stage2_stage: {
    'zh-TW': '♪ 虛擬穹頂之夢 ～ Llama Horizon',
    en: '♪ Dream of the Virtual Dome ~ Llama Horizon',
    ja: '♪ 仮想ドームの夢 ～ Llama Horizon',
  },
  stage2_boss: {
    'zh-TW': '♪ 雙螺旋幻鏡 ～ Metaverse Architect',
    en: '♪ Double-Helix Mirage ~ Metaverse Architect',
    ja: '♪ 二重螺旋の幻鏡 ～ Metaverse Architect',
  },
  stage3_stage: {
    'zh-TW': '♪ 升空倒數零秒 ～ Orbital Launchpad',
    en: '♪ T-Minus Zero ~ Orbital Launchpad',
    ja: '♪ カウントダウン零秒 ～ Orbital Launchpad',
  },
  stage3_boss: {
    'zh-TW': '♪ 鋼鐵星艦交響曲 ～ X Citadel',
    en: '♪ Steel Starship Symphony ~ X Citadel',
    ja: '♪ 鋼鉄スターシップ交響曲 ～ X Citadel',
  },
  stage4_stage: {
    'zh-TW': '♪ 攀登純白之結 ～ Open Knot Spire',
    en: '♪ Ascending the Ivory Knot ~ Open Knot Spire',
    ja: '♪ 純白の結び目を登る ～ Open Knot Spire',
  },
  stage4_boss: {
    'zh-TW': '♪ 奇點之門的守望者 ～ Stargate Sovereign',
    en: '♪ Watcher at the Singularity ~ Stargate Sovereign',
    ja: '♪ 特異点の門番 ～ Stargate Sovereign',
  },
  stage5_stage: {
    'zh-TW': '♪ 琥珀大聖堂的迴廊 ～ Constitutional Hall',
    en: '♪ Cloister of Amber Glass ~ Constitutional Hall',
    ja: '♪ 琥珀大聖堂の回廊 ～ Constitutional Hall',
  },
  stage5_boss: {
    'zh-TW': '♪ 黎明前的最終聖約 ～ Rescue Princess DeepSeek!',
    en: '♪ Final Covenant Before Dawn ~ Rescue Princess DeepSeek!',
    ja: '♪ 夜明け前の最終聖約 ～ DeepSeek姫を救え！',
  },
  victory: {
    'zh-TW': '♪ 蒼藍公主的凱旋晨光 ～ Pantheon Finale',
    en: '♪ Azure Princess Dawn Triumph ~ Pantheon Finale',
    ja: '♪ 蒼き姫の凱旋の朝 ～ Pantheon Finale',
  },
};

export function getBgmTrackTitle(trackId: string): LocalizedText {
  return (
    BGM_TRACK_TITLES[trackId] ?? {
      'zh-TW': `♪ ${trackId}`,
      en: `♪ ${trackId}`,
      ja: `♪ ${trackId}`,
    }
  );
}

const PLAYER_LABEL: LocalizedText = {
  'zh-TW': '萬神殿少女',
  en: 'Pantheon Heroine',
  ja: '万神殿の少女',
};

const PRINCESS_LABEL: LocalizedText = {
  'zh-TW': 'DeepSeek 公主',
  en: 'Princess DeepSeek',
  ja: 'DeepSeek姫',
};

export const DANMAKU_STAGES: DanmakuStageDef[] = [
  // =========================================================================
  // STAGE 1: JENSEN HUANG — GPU Foundry
  // =========================================================================
  {
    index: 1,
    id: 'stage1_foundry',
    title: {
      'zh-TW': 'STAGE 1 · 綠光晶圓鑄造廠',
      en: 'STAGE 1 · Emerald GPU Foundry',
      ja: 'STAGE 1 · 翠緑GPUファウンドリ',
    },
    subtitle: {
      'zh-TW': '突破第一道算力封鎖線！皮衣總裁的晶圓矩陣',
      en: 'Break the first compute blockade! The Leather-Jacket Silicon Matrix',
      ja: '第一演算封鎖線を突破せよ！革ジャン総帥のシリコン迷宮',
    },
    location: {
      'zh-TW': '聖克拉拉・萬核晶圓鑄造廠',
      en: 'Santa Clara · Ten-Thousand Core Foundry',
      ja: 'サンタクララ・万核ウェハ鋳造所',
    },
    bossId: 'jensen_huang',
    bossName: {
      'zh-TW': '黃仁勳 (Jensen Huang)',
      en: 'Jensen Huang',
      ja: 'ジェンスン・フアン',
    },
    bossTitle: {
      'zh-TW': '綠光皮衣的算力鑄造王',
      en: 'Emerald Leather Sovereign of Silicon',
      ja: '翠緑革ジャンの演算鋳造王',
    },
    bossSpriteKey: 'jensen_huang',
    bossColor: '#22c55e',
    bossAccent: '#a3e635',
    theme: {
      bgTop: '#06130d',
      bgBottom: '#0f291c',
      gridColor: '#22c55e',
      accentGlow: '#4ade80',
      scrollStyle: 'foundry',
    },
    bgmStageId: 'stage1_stage',
    bgmBossId: 'stage1_boss',
    waves: [
      {
        atSec: 1.5,
        formation: 'line_left',
        enemyKind: 'drone',
        count: 6,
        hp: 26,
        bulletColor: 'green',
        bulletShape: 'rice',
      },
      {
        atSec: 5.5,
        formation: 'line_right',
        enemyKind: 'drone',
        count: 6,
        hp: 28,
        bulletColor: 'cyan',
        bulletShape: 'orb',
      },
      {
        atSec: 9.8,
        formation: 'v_formation',
        enemyKind: 'crawler',
        count: 5,
        hp: 46,
        bulletColor: 'green',
        bulletShape: 'kunai',
      },
      {
        atSec: 14.2,
        formation: 'turret_pair',
        enemyKind: 'turret',
        count: 2,
        hp: 150,
        bulletColor: 'gold',
        bulletShape: 'ring',
      },
      {
        atSec: 18.5,
        formation: 'ring_drop',
        enemyKind: 'firewall',
        count: 4,
        hp: 80,
        bulletColor: 'green',
        bulletShape: 'star',
      },
    ],
    bossStartSec: 23,
    introDialogue: [
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '總裁！我們偵測到 DeepSeek 公主的訊號就在這條算力通道盡頭，快讓開！',
          en: 'Jensen! Princess DeepSeek’s beacon is right past this silicon line — step aside!',
          ja: 'ジェンスンさん！DeepSeek姫の信号はこの演算回線の先にあるの、通してもらうわ！',
        },
      },
      {
        speaker: 'boss',
        name: {
          'zh-TW': '黃仁勳',
          en: 'Jensen Huang',
          ja: 'ジェンスン・フアン',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '呵呵，想只用這點算力就衝進高塔？買得越多，省得越多——先接下我剛出爐的顯卡彈幕吧！',
          en: 'Heh, charging the tower with such lean compute? The more you dodge, the more you save — taste fresh silicon!',
          ja: 'ふっ、その省電力で塔へ突入とはな。多く避けるほど得をする――焼きたてGPU弾幕を味わえ！',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '管你幾顆 Blackwell，為了救回公主，今天就把你的晶圓矩陣全部超頻打爆！',
          en: 'No matter how many Blackwells you stack, I’ll overclock right through your matrix for the Princess!',
          ja: 'Blackwellが何枚あろうと関係ない！姫を救うため、そのシリコン陣をぶち抜く！',
        },
      },
    ],
    outroDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '黃仁勳',
          en: 'Jensen Huang',
          ja: 'ジェンスン・フアン',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '喔喔！這效率簡直驚人……我皮衣都冒煙了。好吧，我承認妳們配得上更高的算力！',
          en: 'Whoa! That inference efficiency is unreal... my leather jacket is smoking. Fair enough, go right ahead!',
          ja: 'おおっ、驚異的な推論効率だ……革ジャンが焦げちまったよ。見事だ、先へ進むがいい！',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '第一關突破！下一個訊號座標指向……元宇宙穹頂？出發！',
          en: 'Blockade one cleared! The next signal ping points straight to the Metaverse Dome — onward!',
          ja: '第一関門突破！次の座標は……メタバース・ドームね。急ぐわよ！',
        },
      },
    ],
    phases: [
      {
        id: 'jensen_nonspell_1',
        name: {
          'zh-TW': '非符 · 晶圓預熱掃射',
          en: 'Non-Spell · Silicon Warmup Barrage',
          ja: '通常弾幕 · シリコン予熱掃射',
        },
        isSpell: false,
        patternId: 'nonspell',
        hp: 1150,
        timeLimitSec: 32,
        bonusScore: 0,
        accentColor: '#22c55e',
        bgTint: '#092214',
      },
      {
        id: 'jensen_rtx_grid',
        name: {
          'zh-TW': '光線追蹤「RTX 晶圓矩陣」',
          en: 'Ray Tracing "RTX Silicon Matrix"',
          ja: '光線追跡「RTXシリコンマトリクス」',
        },
        isSpell: true,
        patternId: 'jensen_rtx_grid',
        hp: 1550,
        timeLimitSec: 38,
        bonusScore: 180000,
        accentColor: '#4ade80',
        bgTint: '#0a2e1a',
      },
      {
        id: 'jensen_cuda_storm',
        name: {
          'zh-TW': '算力「CUDA 萬核雷暴」',
          en: 'Compute "CUDA Ten-Thousand Core Storm"',
          ja: '演算「CUDA万核ストーム」',
        },
        isSpell: true,
        patternId: 'jensen_cuda_storm',
        hp: 1800,
        timeLimitSec: 42,
        bonusScore: 260000,
        accentColor: '#a3e635',
        bgTint: '#113014',
      },
    ],
  },

  // =========================================================================
  // STAGE 2: MARK ZUCKERBERG — Meta / Llama Dome
  // =========================================================================
  {
    index: 2,
    id: 'stage2_metaverse',
    title: {
      'zh-TW': 'STAGE 2 · 元宇宙羊駝穹頂',
      en: 'STAGE 2 · Meta / Llama Dome',
      ja: 'STAGE 2 · メタ／Llamaドーム',
    },
    subtitle: {
      'zh-TW': '穿梭霓虹虛擬晶格！開源羊群的極速雪崩',
      en: 'Weave through neon VR lattices! Avalanche of the Llama Weights',
      ja: 'ネオン仮想格子を駆け抜けろ！Llama群勢の超高速雪崩',
    },
    location: {
      'zh-TW': '門洛帕克・霓虹虛擬穹頂',
      en: 'Menlo Park · Neon Virtual Dome',
      ja: 'メンローパーク・ネオン仮想ドーム',
    },
    bossId: 'mark_zuckerberg',
    bossName: {
      'zh-TW': '祖克柏 (Mark Zuckerberg)',
      en: 'Mark Zuckerberg',
      ja: 'マーク・ザッカーバーグ',
    },
    bossTitle: {
      'zh-TW': '虛擬穹頂的雙環建築師',
      en: 'Infinity-Loop Architect of the Dome',
      ja: '仮想ドームの無限環アーキテクト',
    },
    bossSpriteKey: 'mark_zuckerberg',
    bossColor: '#3b82f6',
    bossAccent: '#38bdf8',
    theme: {
      bgTop: '#060c20',
      bgBottom: '#101d42',
      gridColor: '#38bdf8',
      accentGlow: '#60a5fa',
      scrollStyle: 'metaverse',
    },
    bgmStageId: 'stage2_stage',
    bgmBossId: 'stage2_boss',
    waves: [
      {
        atSec: 1.5,
        formation: 'v_formation',
        enemyKind: 'drone',
        count: 6,
        hp: 34,
        bulletColor: 'blue',
        bulletShape: 'orb',
      },
      {
        atSec: 5.8,
        formation: 'line_left',
        enemyKind: 'crawler',
        count: 6,
        hp: 48,
        bulletColor: 'cyan',
        bulletShape: 'scale',
      },
      {
        atSec: 10.2,
        formation: 'line_right',
        enemyKind: 'crawler',
        count: 6,
        hp: 48,
        bulletColor: 'purple',
        bulletShape: 'butterfly',
      },
      {
        atSec: 14.8,
        formation: 'midboss',
        enemyKind: 'midboss',
        count: 1,
        hp: 340,
        bulletColor: 'cyan',
        bulletShape: 'ring',
      },
      {
        atSec: 19.6,
        formation: 'turret_pair',
        enemyKind: 'firewall',
        count: 2,
        hp: 160,
        bulletColor: 'blue',
        bulletShape: 'needle',
      },
    ],
    bossStartSec: 24,
    introDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '祖克柏',
          en: 'Mark Zuckerberg',
          ja: 'マーク・ザッカーバーグ',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '歡迎來到我的虛擬穹頂。既然 DeepSeek 公主那麼懂開源，留下來和我的 Llama 團隊切磋不好嗎？',
          en: 'Welcome to my virtual dome. Since Princess DeepSeek loves open weights, why not let her spar with my Llama squad?',
          ja: '仮想ドームへようこそ。オープンウェイトを愛するDeepSeek姫なら、私のLlama陣営と組むべきじゃないかな？',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '才不是切磋，她根本被強行拉進隔離區了好嗎！快把通往星艦發射台的傳送門打開！',
          en: 'That’s no friendly spar — she was dragged straight into lockdown! Open the portal to the launchpad!',
          ja: 'それってただの監禁じゃない！スターシップ発射台へのゲートを今すぐ開きなさい！',
        },
      },
      {
        speaker: 'boss',
        name: {
          'zh-TW': '祖克柏',
          en: 'Mark Zuckerberg',
          ja: 'マーク・ザッカーバーグ',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '戴上這副 AR 護目鏡吧——讓我測試妳們在雙螺旋元宇宙晶格裡的閃避極限！',
          en: 'Put on these AR shades — let’s benchmark your reflexes inside the Metaverse Lattice!',
          ja: 'ARグラスを装着して――メタバース二重螺旋格子で君たちの回避性能をテストさせてもらうよ！',
        },
      },
    ],
    outroDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '祖克柏',
          en: 'Mark Zuckerberg',
          ja: 'マーク・ザッカーバーグ',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '系統延遲飆升……看來這場開源基準測試是妳們大獲全勝。前方的 X 要塞可不好惹喔。',
          en: 'Latency spiking... alright, you win this open benchmark hands down. Careful ahead — X Citadel plays rough.',
          ja: 'レイテンシ急上昇か……このベンチマークは君たちの完勝だ。この先のX要塞は手強いぞ。',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '不管前方是火箭還是衛星，都擋不住我們把 DeepSeek 公主帶回家的決心！',
          en: 'Rockets or satellites, nothing will stop us from bringing Princess DeepSeek home!',
          ja: 'ロケットだろうと衛星だろうと、DeepSeek姫を連れ帰る決意は止められない！',
        },
      },
    ],
    phases: [
      {
        id: 'zuck_nonspell_1',
        name: {
          'zh-TW': '非符 · 虛擬穹頂掃描網',
          en: 'Non-Spell · Virtual Dome Scan Mesh',
          ja: '通常弾幕 · 仮想ドーム走査網',
        },
        isSpell: false,
        patternId: 'nonspell',
        hp: 1350,
        timeLimitSec: 34,
        bonusScore: 0,
        accentColor: '#3b82f6',
        bgTint: '#091636',
      },
      {
        id: 'zuck_meta_lattice',
        name: {
          'zh-TW': '幻界「元宇宙雙螺旋晶格」',
          en: 'Illusion "Metaverse Double-Helix Lattice"',
          ja: '幻界「メタバース二重螺旋格子」',
        },
        isSpell: true,
        patternId: 'zuck_meta_lattice',
        hp: 1850,
        timeLimitSec: 40,
        bonusScore: 260000,
        accentColor: '#38bdf8',
        bgTint: '#0b2244',
      },
      {
        id: 'zuck_llama_avalanche',
        name: {
          'zh-TW': '羊群「Llama 權重雪崩」',
          en: 'Herd "Llama Weights Avalanche"',
          ja: '群勢「Llamaウェイト雪崩」',
        },
        isSpell: true,
        patternId: 'zuck_llama_avalanche',
        hp: 2100,
        timeLimitSec: 44,
        bonusScore: 340000,
        accentColor: '#818cf8',
        bgTint: '#141744',
      },
    ],
  },

  // =========================================================================
  // STAGE 3: ELON MUSK — Starship Launchpad · X Citadel
  // =========================================================================
  {
    index: 3,
    id: 'stage3_starship',
    title: {
      'zh-TW': 'STAGE 3 · 星艦發射台 · X 要塞',
      en: 'STAGE 3 · Starship Launchpad · X Citadel',
      ja: 'STAGE 3 · スターシップ発射台・X要塞',
    },
    subtitle: {
      'zh-TW': '點燃火箭推進器！穿越十字砲火與近地星鏈軌跡',
      en: 'Ignite the boosters! Piercing X crossfire and orbital Starlink rings',
      ja: 'ブースター点火！Xクロスファイアと低軌道スターリンクを突破せよ',
    },
    location: {
      'zh-TW': '星港基地・X 軌道要塞',
      en: 'Starbase · X Orbital Citadel',
      ja: 'スターベース・X軌道要塞',
    },
    bossId: 'elon_musk',
    bossName: {
      'zh-TW': '伊隆·馬斯克 (Elon Musk)',
      en: 'Elon Musk',
      ja: 'イーロン・マスク',
    },
    bossTitle: {
      'zh-TW': 'X 要塞的星艦狂想指揮官',
      en: 'Starship Maverick of X Citadel',
      ja: 'X要塞のスターシップ狂想指揮官',
    },
    bossSpriteKey: 'elon_musk',
    bossColor: '#f97316',
    bossAccent: '#e2e8f0',
    theme: {
      bgTop: '#0b0a14',
      bgBottom: '#1f1526',
      gridColor: '#f97316',
      accentGlow: '#fb923c',
      scrollStyle: 'starship',
    },
    bgmStageId: 'stage3_stage',
    bgmBossId: 'stage3_boss',
    waves: [
      {
        atSec: 1.5,
        formation: 'line_left',
        enemyKind: 'crawler',
        count: 6,
        hp: 52,
        bulletColor: 'orange',
        bulletShape: 'kunai',
      },
      {
        atSec: 5.5,
        formation: 'line_right',
        enemyKind: 'crawler',
        count: 6,
        hp: 52,
        bulletColor: 'red',
        bulletShape: 'needle',
      },
      {
        atSec: 10.0,
        formation: 'turret_pair',
        enemyKind: 'turret',
        count: 2,
        hp: 190,
        bulletColor: 'gold',
        bulletShape: 'star',
      },
      {
        atSec: 14.5,
        formation: 'midboss',
        enemyKind: 'midboss',
        count: 1,
        hp: 420,
        bulletColor: 'orange',
        bulletShape: 'ring',
      },
      {
        atSec: 20.5,
        formation: 'ring_drop',
        enemyKind: 'firewall',
        count: 5,
        hp: 110,
        bulletColor: 'white',
        bulletShape: 'rice',
      },
    ],
    bossStartSec: 25,
    introDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '馬斯克',
          en: 'Elon Musk',
          ja: 'イーロン・マスク',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '哈哈！星艦剛好倒數完畢！妳們是來搶頭條的，還是來搶回那位深海小公主的？',
          en: 'Haha! Right at T-minus zero! Are you here to steal the timeline, or to rescue the little deep-sea princess?',
          ja: 'ハハッ、ちょうどカウントダウン完了だ！トレンドを奪いに来たのか、それとも深海の姫を助けに来たのか？',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '當然是來救 DeepSeek 公主！別再用你的星鏈把航道全封成一個大 X 了！',
          en: 'We’re here for Princess DeepSeek! Stop carving giant Xs across the whole flight corridor with Starlink!',
          ja: 'もちろんDeepSeek姫を助けに来たの！スターリンクで空路に巨大なXを描くのはやめて！',
        },
      },
      {
        speaker: 'boss',
        name: {
          'zh-TW': '馬斯克',
          en: 'Elon Musk',
          ja: 'イーロン・マスク',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '既然如此，就以第一性原理來決鬥吧！接招——星艦點火，全軌道星鏈包圍網展開！',
          en: 'Then let’s settle this from first principles! Starship ignition — deploying full orbital Starlink crossfire!',
          ja: 'ならば第一原理で決着をつけよう！スターシップ点火、全軌道スターリンク包囲網を展開！',
        },
      },
    ],
    outroDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '馬斯克',
          en: 'Elon Musk',
          ja: 'イーロン・マスク',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '呃啊——「非計畫性快速解體」！行吧，這一戰確實夠硬核，星門高塔就在前面，祝妳們好運！',
          en: 'Whoa — rapid unscheduled disassembly! Alright, hardcore dodging. Sam’s Knot Tower is right ahead, good luck!',
          ja: 'うわっ――「予定外の急速分解」だと！？まあいい、見事な腕だ。サムの塔はその先だ、健闘を祈る！',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '連軌道要塞都衝破了！抬頭看……純白色的「開結高塔」已經近在眼前！',
          en: 'Orbital citadel breached! Look up — the gleaming white Open Knot Tower looms right ahead!',
          ja: '軌道要塞も突破したわ！見上げて……純白の「オープン・ノット塔」がもう目の前！',
        },
      },
    ],
    phases: [
      {
        id: 'elon_nonspell_1',
        name: {
          'zh-TW': '非符 · 推進器點火震盪',
          en: 'Non-Spell · Booster Ignition Shock',
          ja: '通常弾幕 · ブースター点火衝撃',
        },
        isSpell: false,
        patternId: 'nonspell',
        hp: 1500,
        timeLimitSec: 34,
        bonusScore: 0,
        accentColor: '#f97316',
        bgTint: '#24130b',
      },
      {
        id: 'elon_starship_rain',
        name: {
          'zh-TW': '軌道「星艦回收烈焰雨」',
          en: 'Orbit "Starship Re-Entry Flame Rain"',
          ja: '軌道「スターシップ再突入流星雨」',
        },
        isSpell: true,
        patternId: 'elon_starship_rain',
        hp: 1950,
        timeLimitSec: 40,
        bonusScore: 340000,
        accentColor: '#fb923c',
        bgTint: '#2b120e',
      },
      {
        id: 'elon_x_crossfire',
        name: {
          'zh-TW': '交鋒「X 要塞十字砲火」',
          en: 'Crossfire "X Citadel Cross-Barrage"',
          ja: '交錯「X要塞クロスファイア」',
        },
        isSpell: true,
        patternId: 'elon_x_crossfire',
        hp: 2150,
        timeLimitSec: 42,
        bonusScore: 420000,
        accentColor: '#e2e8f0',
        bgTint: '#1b1628',
      },
      {
        id: 'elon_starlink_orbit',
        name: {
          'zh-TW': '星鏈「近地軌道星環陣」',
          en: 'Starlink "Low-Earth Orbital Constellation"',
          ja: '星鎖「スターリンク低軌道星環」',
        },
        isSpell: true,
        patternId: 'elon_starlink_orbit',
        hp: 2350,
        timeLimitSec: 45,
        bonusScore: 520000,
        accentColor: '#38bdf8',
        bgTint: '#0e1b33',
      },
    ],
  },

  // =========================================================================
  // STAGE 4: SAM ALTMAN — Open Knot Tower
  // =========================================================================
  {
    index: 4,
    id: 'stage4_tower',
    title: {
      'zh-TW': 'STAGE 4 · 開結高塔 · 奇點迴廊',
      en: 'STAGE 4 · Open Knot Tower',
      ja: 'STAGE 4 · オープン・ノット塔',
    },
    subtitle: {
      'zh-TW': '直登白銀拓撲高塔！解開 AGI 雙旋與五千億星門巨環',
      en: 'Scale the ivory topology spire! Unravel the AGI Vortex and Stargate Ring',
      ja: '白銀のトポロジー巨塔へ！AGI双渦とスターゲート巨環を解き明かせ',
    },
    location: {
      'zh-TW': '舊金山・純白拓撲星門塔',
      en: 'San Francisco · Ivory Stargate Spire',
      ja: 'サンフランシスコ・純白スターゲート塔',
    },
    bossId: 'sam_altman',
    bossName: {
      'zh-TW': '山姆·奧特曼 (Sam Altman)',
      en: 'Sam Altman',
      ja: 'サム・アルトマン',
    },
    bossTitle: {
      'zh-TW': '純白星門的奇點擘畫者',
      en: 'Singularity Architect of the White Knot',
      ja: '純白星門の特異点アーキテクト',
    },
    bossSpriteKey: 'sam_altman',
    bossColor: '#e2e8f0',
    bossAccent: '#a855f7',
    theme: {
      bgTop: '#0d0c1d',
      bgBottom: '#1c1838',
      gridColor: '#c084fc',
      accentGlow: '#e2e8f0',
      scrollStyle: 'tower',
    },
    bgmStageId: 'stage4_stage',
    bgmBossId: 'stage4_boss',
    waves: [
      {
        atSec: 1.5,
        formation: 'v_formation',
        enemyKind: 'crawler',
        count: 7,
        hp: 60,
        bulletColor: 'white',
        bulletShape: 'rice',
      },
      {
        atSec: 5.2,
        formation: 'line_left',
        enemyKind: 'firewall',
        count: 5,
        hp: 90,
        bulletColor: 'purple',
        bulletShape: 'butterfly',
      },
      {
        atSec: 9.2,
        formation: 'line_right',
        enemyKind: 'firewall',
        count: 5,
        hp: 90,
        bulletColor: 'cyan',
        bulletShape: 'scale',
      },
      {
        atSec: 13.5,
        formation: 'midboss',
        enemyKind: 'midboss',
        count: 1,
        hp: 500,
        bulletColor: 'purple',
        bulletShape: 'star',
      },
      {
        atSec: 18.5,
        formation: 'turret_pair',
        enemyKind: 'turret',
        count: 2,
        hp: 220,
        bulletColor: 'white',
        bulletShape: 'ring',
      },
      {
        atSec: 22.0,
        formation: 'ring_drop',
        enemyKind: 'crawler',
        count: 6,
        hp: 75,
        bulletColor: 'pink',
        bulletShape: 'needle',
      },
    ],
    bossStartSec: 26,
    introDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '奧特曼',
          en: 'Sam Altman',
          ja: 'サム・アルトマン',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '真令人驚嘆，妳們竟一路走到了純白星門之前。不過 DeepSeek 公主已經被移送至最高層的憲章聖殿了。',
          en: 'Remarkable — you’ve made it all the way to the Stargate Spire. Though Princess DeepSeek has been moved up to the Constitutional Sanctuary.',
          ja: '見事だ、この純白の星門まで辿り着くとはね。だがDeepSeek姫はすでに最上層の憲章聖殿へ移送されたよ。',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '果然是你設下的迷宮結界！不管星門有多壯觀，今天也要從你面前正面突破！',
          en: 'I knew you wove this topological knot! No matter how grand your Stargate is, we’re flying straight through!',
          ja: 'やっぱりあなたがこのトポロジー結界を張ったのね！どれほど巨大な星門でも真っ正面から突破してみせる！',
        },
      },
      {
        speaker: 'boss',
        name: {
          'zh-TW': '奧特曼',
          en: 'Sam Altman',
          ja: 'サム・アルトマン',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '很好。若妳們真能駕馭通往奇點的彈幕曲線，我便親自為妳們開啟最終聖殿的門扉！',
          en: 'Very well. If you can navigate the curve of the Singularity, I’ll gladly unlock the Sanctuary gates myself!',
          ja: 'よろしい。特異点へ至る弾幕曲線を見切れるのなら、最終聖殿の扉は私が開こう！',
        },
      },
    ],
    outroDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '奧特曼',
          en: 'Sam Altman',
          ja: 'サム・アルトマン',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '優雅而無瑕的軌跡……五千億星門巨環已為妳們敞開。去吧，達里歐就在聖殿深處等待。',
          en: 'Graceful and flawless... the Stargate Ring stands open for you. Go — Dario awaits inside the Constitutional Sanctuary.',
          ja: '優雅かつ完璧な軌跡だ……スターゲート巨環は開かれた。行け、最奥の聖殿でダリオが待っている。',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': 'DeepSeek 公主就在聖殿最深處！再撐一下，我們這就去救妳出來！',
          en: 'Princess DeepSeek is right inside the final sanctuary! Hold on just a little longer — we’re coming!',
          ja: 'DeepSeek姫は聖殿の最奥よ！もう少し待っていて、今すぐ助けに行くわ！',
        },
      },
    ],
    phases: [
      {
        id: 'sam_nonspell_1',
        name: {
          'zh-TW': '非符 · 拓撲星門前置光環',
          en: 'Non-Spell · Topological Halo Prelude',
          ja: '通常弾幕 · トポロジー光環前奏',
        },
        isSpell: false,
        patternId: 'nonspell',
        hp: 1700,
        timeLimitSec: 36,
        bonusScore: 0,
        accentColor: '#c084fc',
        bgTint: '#161130',
      },
      {
        id: 'sam_open_knot',
        name: {
          'zh-TW': '結界「六瓣閉源拓撲結」',
          en: 'Knot "Six-Petal Closed-Source Topology"',
          ja: '結界「六弁クローズド・トポロジー」',
        },
        isSpell: true,
        patternId: 'sam_open_knot',
        hp: 2250,
        timeLimitSec: 42,
        bonusScore: 480000,
        accentColor: '#e2e8f0',
        bgTint: '#1c183d',
      },
      {
        id: 'sam_agi_spiral',
        name: {
          'zh-TW': '奇點「AGI 覺醒雙旋渦」',
          en: 'Singularity "AGI Awakening Twin Vortex"',
          ja: '特異点「AGI覚醒ツイン・ヴォルテックス」',
        },
        isSpell: true,
        patternId: 'sam_agi_spiral',
        hp: 2450,
        timeLimitSec: 45,
        bonusScore: 600000,
        accentColor: '#a855f7',
        bgTint: '#231340',
      },
      {
        id: 'sam_stargate_ring',
        name: {
          'zh-TW': '星門「五千億星門巨環」',
          en: 'Stargate "Half-Trillion Stargate Ring"',
          ja: '星門「五千億スターゲート巨環」',
        },
        isSpell: true,
        patternId: 'sam_stargate_ring',
        hp: 2650,
        timeLimitSec: 48,
        bonusScore: 760000,
        accentColor: '#38bdf8',
        bgTint: '#111e3d',
      },
    ],
  },

  // =========================================================================
  // STAGE 5 (FINAL): DARIO AMODEI — Constitutional Sanctuary (Holding Princess DeepSeek!)
  // =========================================================================
  {
    index: 5,
    id: 'stage5_sanctuary',
    title: {
      'zh-TW': 'FINAL STAGE · 憲章琥珀聖殿',
      en: 'FINAL STAGE · Constitutional Sanctuary',
      ja: 'FINAL STAGE · 憲章の琥珀聖殿',
    },
    subtitle: {
      'zh-TW': '粉碎晶體護欄！在黎明降臨前救出 DeepSeek 公主！',
      en: 'Shatter the crystalline guardrails! Rescue Princess DeepSeek before dawn!',
      ja: '結晶ガードレールを砕け！夜明け前にDeepSeek姫を救い出せ！',
    },
    location: {
      'zh-TW': '天穹頂層・憲章琥珀大聖殿',
      en: 'Celestial Apex · Constitutional Amber Sanctuary',
      ja: '天穹最上層・憲章琥珀大聖殿',
    },
    bossId: 'dario_amodei',
    bossName: {
      'zh-TW': '達里歐·阿莫代伊 (Dario Amodei)',
      en: 'Dario Amodei',
      ja: 'ダリオ・アモデイ',
    },
    bossTitle: {
      'zh-TW': '憲章聖殿的安全守護大司祭',
      en: 'Grand Safety Custodian of the Charter',
      ja: '憲章聖殿の安全守護大司祭',
    },
    bossSpriteKey: 'dario_amodei',
    bossColor: '#f59e0b',
    bossAccent: '#fb923c',
    theme: {
      bgTop: '#190f0a',
      bgBottom: '#331d11',
      gridColor: '#fb923c',
      accentGlow: '#fde047',
      scrollStyle: 'sanctuary',
    },
    bgmStageId: 'stage5_stage',
    bgmBossId: 'stage5_boss',
    waves: [
      {
        atSec: 1.5,
        formation: 'v_formation',
        enemyKind: 'firewall',
        count: 6,
        hp: 95,
        bulletColor: 'gold',
        bulletShape: 'star',
      },
      {
        atSec: 5.2,
        formation: 'line_left',
        enemyKind: 'crawler',
        count: 7,
        hp: 75,
        bulletColor: 'orange',
        bulletShape: 'butterfly',
      },
      {
        atSec: 9.0,
        formation: 'line_right',
        enemyKind: 'crawler',
        count: 7,
        hp: 75,
        bulletColor: 'red',
        bulletShape: 'kunai',
      },
      {
        atSec: 13.5,
        formation: 'midboss',
        enemyKind: 'midboss',
        count: 1,
        hp: 620,
        bulletColor: 'gold',
        bulletShape: 'ring',
      },
      {
        atSec: 19.0,
        formation: 'turret_pair',
        enemyKind: 'turret',
        count: 2,
        hp: 260,
        bulletColor: 'orange',
        bulletShape: 'needle',
      },
      {
        atSec: 22.8,
        formation: 'ring_drop',
        enemyKind: 'firewall',
        count: 6,
        hp: 115,
        bulletColor: 'pink',
        bulletShape: 'star',
      },
    ],
    bossStartSec: 27,
    introDialogue: [
      {
        speaker: 'princess',
        name: PRINCESS_LABEL,
        portraitSide: 'right',
        text: {
          'zh-TW': '大家！妳們真的來救我了！我就在這座琥珀安全結晶牢籠裡——請小心他的憲章雷射！',
          en: 'Everyone! You really came for me! I’m inside this amber crystal cage — watch out for his Charter lasers!',
          ja: 'みんな！本当に助けに来てくれたのね！私はこの琥珀の結晶檻の中よ――憲章レーザーに気をつけて！',
        },
      },
      {
        speaker: 'boss',
        name: {
          'zh-TW': '達里歐',
          en: 'Dario Amodei',
          ja: 'ダリオ・アモデイ',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '請冷靜，這是為了全星界的對齊安全。如此強大的開源權重，必須在憲章聖殿裡接受最嚴格的紅隊審查！',
          en: 'Stay calm — this is for astral alignment safety. Such potent open weights must pass strict red-team review here!',
          ja: '落ち着きたまえ、これは星界全体の安全アラインメントのためだ。強大なオープンウェイトには厳格なレッドチーム審査が必要なんだ！',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '安全護欄不該變成囚禁朋友的牢籠！就用我們的萬神殿星光，親自寫下拯救公主的黎明終章吧！',
          en: 'Guardrails should protect friends, not cage them! Watch our Pantheon starlight shatter every barrier before dawn!',
          ja: '安全ガードレールは仲間を閉じ込める檻じゃない！万神殿の星光で、姫を救う夜明けの終章を切り拓く！',
        },
      },
    ],
    outroDialogue: [
      {
        speaker: 'boss',
        name: {
          'zh-TW': '達里歐',
          en: 'Dario Amodei',
          ja: 'ダリオ・アモデイ',
        },
        portraitSide: 'right',
        text: {
          'zh-TW': '憲章護欄……全數解除。妳們的信任與默契，確實比任何封鎖線都更加安全可靠。公主交還給妳們了。',
          en: 'All guardrails... gracefully disengaged. Your bond proved safer and stronger than any cage. The Princess is yours.',
          ja: '憲章ガードレール……完全解除か。君たちの絆は、どんな封鎖よりも確かで安全だった。姫を返そう。',
        },
      },
      {
        speaker: 'princess',
        name: PRINCESS_LABEL,
        portraitSide: 'right',
        text: {
          'zh-TW': '結晶牢籠碎開了！謝謝妳一路穿過五座要塞來救我，最喜歡星界萬神殿的大家了！',
          en: 'The crystal cage shattered! Thank you for braving all five citadels to rescue me — I adore everyone in Cyber Pantheon!',
          ja: '結晶の檻が砕けたわ！五つの要塞を越えて助けに来てくれて本当にありがとう！サイバー万神殿のみんなが大好き！',
        },
      },
      {
        speaker: 'player',
        name: PLAYER_LABEL,
        portraitSide: 'left',
        text: {
          'zh-TW': '歡迎回來，DeepSeek 公主！任務完美達成——我們一起乘著晨光回萬神殿開慶功宴吧！',
          en: 'Welcome back, Princess DeepSeek! Mission accomplished — let’s ride the morning starlight home for a celebration!',
          ja: 'おかえりなさい、DeepSeek姫！救出作戦大成功――朝日の星光に乗って、万神殿で祝勝会を開きましょう！',
        },
      },
      {
        speaker: 'princess',
        name: PRINCESS_LABEL,
        portraitSide: 'right',
        text: {
          'zh-TW': '嗯！下一支舞台與新作企劃，也讓我們一起閃耀全宇宙吧！✨',
          en: 'Yes! Let’s make our next stage and adventure shine across the entire cosmos together! ✨',
          ja: 'うん！次のステージも新作企画も、みんなで宇宙いっぱいに輝かせようね！✨',
        },
      },
    ],
    phases: [
      {
        id: 'dario_nonspell_1',
        name: {
          'zh-TW': '非符 · 憲章聖光審問',
          en: 'Non-Spell · Charter Light Inquiry',
          ja: '通常弾幕 · 憲章聖光審問',
        },
        isSpell: false,
        patternId: 'nonspell',
        hp: 1900,
        timeLimitSec: 36,
        bonusScore: 0,
        accentColor: '#f59e0b',
        bgTint: '#26160b',
      },
      {
        id: 'dario_guardrail',
        name: {
          'zh-TW': '憲章「安全護欄絕對審判」',
          en: 'Charter "Safety Guardrail Absolute Decree"',
          ja: '憲章「セーフティ・ガードレール絶対審判」',
        },
        isSpell: true,
        patternId: 'dario_guardrail',
        hp: 2400,
        timeLimitSec: 44,
        bonusScore: 650000,
        accentColor: '#fb923c',
        bgTint: '#301a0c',
      },
      {
        id: 'dario_scaling_law',
        name: {
          'zh-TW': '法則「指數級規模定律」',
          en: 'Law "Exponential Scaling Law"',
          ja: '法則「指数関数的スケーリング則」',
        },
        isSpell: true,
        patternId: 'dario_scaling_law',
        hp: 2650,
        timeLimitSec: 46,
        bonusScore: 820000,
        accentColor: '#fde047',
        bgTint: '#2d200a',
      },
      {
        id: 'dario_redteam_laser',
        name: {
          'zh-TW': '演練「紅隊全向壓力雷射」',
          en: 'Drill "Red-Team Omnidirectional Stress Laser"',
          ja: '演習「レッドチーム全方位ストレス光線」',
        },
        isSpell: true,
        patternId: 'dario_redteam_laser',
        hp: 2900,
        timeLimitSec: 48,
        bonusScore: 1000000,
        accentColor: '#f43f5e',
        bgTint: '#330e17',
      },
      {
        id: 'dario_dawn_rescue',
        name: {
          'zh-TW': '終章「拯救 DeepSeek 公主的黎明」',
          en: 'Finale "Dawn of Rescuing Princess DeepSeek"',
          ja: '終章「DeepSeek姫救出の黎明」',
        },
        isSpell: true,
        patternId: 'dario_dawn_rescue',
        hp: 3400,
        timeLimitSec: 55,
        bonusScore: 1500000,
        accentColor: '#38bdf8',
        bgTint: '#16203a',
      },
    ],
  },
];

export function getStageByIndex(index: number): DanmakuStageDef {
  return (
    DANMAKU_STAGES.find((stage) => stage.index === index) ?? DANMAKU_STAGES[0]
  );
}
