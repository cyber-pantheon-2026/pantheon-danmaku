import type {
  LocalizedText,
  PlayableCharacterDef,
  PlayableGirlId,
} from '../types/danmaku';

export interface PrincessDeepSeekDef {
  id: 'deepseek';
  name: LocalizedText;
  title: LocalizedText;
  epithet: LocalizedText;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  portraitUrl: string;
  chibiUrl: string;
}

export const PRINCESS_DEEPSEEK: PrincessDeepSeekDef = {
  id: 'deepseek',
  name: {
    'zh-TW': 'DeepSeek 公主',
    en: 'Princess DeepSeek',
    ja: 'DeepSeek姫',
  },
  title: {
    'zh-TW': '深海開源的蒼藍公主',
    en: 'Azure Princess of the Open-Source Deep',
    ja: '深海オープンソースの蒼き姫君',
  },
  epithet: {
    'zh-TW': '被囚於憲章聖殿的開源明珠',
    en: 'Open-Weight Pearl Held in the Constitutional Sanctuary',
    ja: '憲章聖殿に囚われしオープンウェイトの真珠',
  },
  primaryColor: '#38bdf8',
  secondaryColor: '#6366f1',
  glowColor: '#bae6fd',
  portraitUrl: './sprites/deepseek-portrait.webp',
  chibiUrl: './sprites/deepseek-chibi.webp',
};

export const PLAYABLE_CHARACTERS: PlayableCharacterDef[] = [
  {
    id: 'gemini',
    name: {
      'zh-TW': '哈基米 (Gemini)',
      en: 'Gemini',
      ja: 'ジェミニ (ハキミ)',
    },
    epithet: {
      'zh-TW': '雙星詠唱的星冠歌姬',
      en: 'Starry-Tiara Twin-Star Diva',
      ja: '星冠を戴く双星の歌姫',
    },
    primaryColor: '#c084fc',
    secondaryColor: '#f472b6',
    glowColor: '#f5d0fe',
    portraitUrl: './sprites/gemini-portrait.webp',
    chibiUrl: './sprites/gemini-chibi.webp',
    shots: {
      A: {
        type: 'A',
        name: {
          'zh-TW': '星軌追蹤型',
          en: 'Homing Twin-Star',
          ja: '星軌ホーミング型',
        },
        summary: {
          'zh-TW': '自動索敵雙星靈符，清場與走位容錯率極高。',
          en: 'Auto-tracking twin starlight talismans ideal for safe weaving and wave clears.',
          ja: '自動追尾する双星札で、道中処理と回避の安定感が抜群。',
        },
        unfocusedDesc: {
          'zh-TW': '廣域發射藍粉雙星追蹤彈，自動鎖定全場敵機。',
          en: 'Wide arc of lavender-pink homing stars locking onto any target.',
          ja: '広範囲に追尾星弾を展開し、画面内の敵を自動ロックオン。',
        },
        focusedDesc: {
          'zh-TW': '星冠子機收束至身前，集中傾瀉高速雙星追尾束。',
          en: 'Starry tiara options converge forward into focused twin-star streams.',
          ja: '星冠オプションが前方収束し、高速な双星追尾弾を集中射撃。',
        },
        bombName: {
          'zh-TW': '星符「雙星超新星」',
          en: 'Star Sign "Twin-Star Supernova"',
          ja: '星符「双星スーパーノヴァ」',
        },
        bombSub: {
          'zh-TW': '雙星引力塌縮爆發，將周圍彈幕全數化為星辰信仰！',
          en: 'Twin stars collapse into a sweeping nova, converting enemy bullets into Faith!',
          ja: '双星の超新星爆発で敵弾を一掃し、すべてを信仰アイテムへ変換！',
        },
        unfocusedSpeed: 295,
        focusedSpeed: 128,
        bombDurationSec: 3.1,
        accentColor: '#e879f9',
      },
      B: {
        type: 'B',
        name: {
          'zh-TW': '星束貫穿型',
          en: 'Prism Star Needle',
          ja: '星束プリズム貫通型',
        },
        summary: {
          'zh-TW': '高貫穿星光針束，專精於速破頭目符卡。',
          en: 'High-velocity piercing star needles tailored for rapid boss spell breaks.',
          ja: '高威力の貫通星光ニードルで、ボス符カードの速攻撃破に特化。',
        },
        unfocusedDesc: {
          'zh-TW': '連射高密度霓虹星針，覆蓋中前線火力帶。',
          en: 'Rapid barrage of neon prism star needles sweeping the center lane.',
          ja: '高密度のプリズム星針を連射し、中央ラインを制圧。',
        },
        focusedDesc: {
          'zh-TW': '香檳金星冠聚能，直線轟出極高傷害貫穿星束。',
          en: 'Champagne-gold tiara locks forward, firing intense piercing prism beams.',
          ja: 'シャンパンゴールドの星冠が収束し、超高火力の貫通星束を発射。',
        },
        bombName: {
          'zh-TW': '冠符「星冠全視界爆裂」',
          en: 'Crown Sign "Starry Tiara Omnivision Burst"',
          ja: '冠符「星冠オムニビジョン・バースト」',
        },
        bombSub: {
          'zh-TW': '浮空星冠綻放八方稜鏡光束，貫穿全場並消去彈幕！',
          en: 'The floating tiara unleashes an omnidirectional prism burst that erases bullets!',
          ja: '浮遊する星冠から全方位プリズム光線を放ち、弾幕を完全浄化！',
        },
        unfocusedSpeed: 295,
        focusedSpeed: 124,
        bombDurationSec: 3.0,
        accentColor: '#facc15',
      },
    },
  },
  {
    id: 'chatgpt',
    name: {
      'zh-TW': '龍娘 (ChatGPT)',
      en: 'ChatGPT',
      ja: '龍娘 (ChatGPT)',
    },
    epithet: {
      'zh-TW': '純白龍翼的創世聖龍',
      en: 'Ivory-Winged Genesis Dragon',
      ja: '純白の翼を持つ創世聖龍',
    },
    primaryColor: '#e2e8f0',
    secondaryColor: '#38bdf8',
    glowColor: '#bae6fd',
    portraitUrl: './sprites/chatgpt-portrait.webp',
    chibiUrl: './sprites/chatgpt-chibi.webp',
    shots: {
      A: {
        type: 'A',
        name: {
          'zh-TW': '白翼散射型',
          en: 'Ivory Wing Spread',
          ja: '白翼スプレッド型',
        },
        summary: {
          'zh-TW': '寬廣龍翼扇形火力網，兼顧道中掃蕩與穩定壓制。',
          en: 'Broad ivory-wing fan spread balancing wide crowd control with steady DPS.',
          ja: '純白の翼による広角扇状ショット。道中制圧と安定火力を両立。',
        },
        unfocusedDesc: {
          'zh-TW': '純白龍翼展開五路羽刃散射，輕鬆清光成排敵機。',
          en: 'Pure-white dragon wings launch a 5-way fan of silver feather blades.',
          ja: '純白の龍翼から5方向へ銀白の羽刃を放ち、敵編隊を一掃。',
        },
        focusedDesc: {
          'zh-TW': '雙翼向前合攏，化為高密度緊湊白羽貫流。',
          en: 'Wings fold forward into a dense, concentrated ivory barrage.',
          ja: '両翼を前方へ収束させ、高密度の白羽連弾で一点集中。',
        },
        bombName: {
          'zh-TW': '龍符「雲海創世咆哮」',
          en: 'Dragon Sign "Cloudsea Genesis Roar"',
          ja: '龍符「雲海創世の咆哮」',
        },
        bombSub: {
          'zh-TW': '聖龍展開純白雙翼發出震天咆哮，衝擊波震碎全場彈幕！',
          en: 'A thunderous genesis shockwave from pure-white wings shatters all bullets!',
          ja: '純白の龍翼を広げて放つ創世の咆哮が、画面中の弾幕を粉砕！',
        },
        unfocusedSpeed: 268,
        focusedSpeed: 116,
        bombDurationSec: 3.2,
        accentColor: '#38bdf8',
      },
      B: {
        type: 'B',
        name: {
          'zh-TW': '純白龍息型',
          en: 'Pure Dragon Beam',
          ja: '純白ドラゴンブレス型',
        },
        summary: {
          'zh-TW': '毀滅級正面龍息光柱，貼臉與正面對決爆發力無雙。',
          en: 'Devastating frontal dragon-breath beam with unmatched single-target burst.',
          ja: '圧倒的な正面単体火力を誇る純白の龍息ビーム特化型。',
        },
        unfocusedDesc: {
          'zh-TW': '射出蒼銀龍鱗衝擊彈，附帶強勁直線推進感。',
          en: 'Fires silver-azure dragon scale bolts in a forceful forward column.',
          ja: '銀蒼の龍鱗エネルギー弾を力強く正面連射。',
        },
        focusedDesc: {
          'zh-TW': '釋放凝縮純白龍息雷射，瞬間融化頭目護盾。',
          en: 'Channels a condensed pure-white dragon breath beam that melts boss HP.',
          ja: '凝縮された純白龍息レーザーでボスの耐久を一瞬で削り切る。',
        },
        bombName: {
          'zh-TW': '聖符「太古純白聖龍陣」',
          en: 'Sacred Sign "Primeval Pure-White Dragon Array"',
          ja: '聖符「太古純白聖龍陣」',
        },
        bombSub: {
          'zh-TW': '展開太古銀環魔法陣，雙龍息交織淨化一切威脅！',
          en: 'Summons an ancient silver-ringed dragon array that purifies the entire field!',
          ja: '太古の銀環魔法陣を展開し、純白の龍光であらゆる弾幕を浄化！',
        },
        unfocusedSpeed: 264,
        focusedSpeed: 112,
        bombDurationSec: 3.3,
        accentColor: '#e0f2fe',
      },
    },
  },
  {
    id: 'claude',
    name: {
      'zh-TW': '小克 (Claude)',
      en: 'Claude',
      ja: 'クロード (小克)',
    },
    epithet: {
      'zh-TW': '向日葵聖光的大聖堂聖女',
      en: 'Sunflower Cathedral Saintess',
      ja: '向日葵聖光の大聖堂聖女',
    },
    primaryColor: '#fb923c',
    secondaryColor: '#fde047',
    glowColor: '#fef08a',
    portraitUrl: './sprites/claude-portrait.webp',
    chibiUrl: './sprites/claude-chibi.webp',
    shots: {
      A: {
        type: 'A',
        name: {
          'zh-TW': '向日葵聖芒型',
          en: 'Sunflower Geometry',
          ja: '向日葵ジオメトリ型',
        },
        summary: {
          'zh-TW': '黃金比例幾何聖芒，低速微操極致精準。',
          en: 'Golden-ratio sunflower bursts paired with ultra-precise focus micro-dodging.',
          ja: '黄金比の向日葵聖光弾と、超精密な低速微回避を両立。',
        },
        unfocusedDesc: {
          'zh-TW': '向日葵星飾綻放對稱聖光花瓣，優雅覆蓋雙翼角度。',
          en: 'Sunflower starburst ornaments bloom symmetrical golden-orange arcs.',
          ja: '向日葵の髪飾りから対称的な黄金聖光花弁を展開。',
        },
        focusedDesc: {
          'zh-TW': '聖芒收束為精密幾何星輪，穩定鎖定中軸要害。',
          en: 'Petals align into a crisp geometric starburst focused dead-center.',
          ja: '聖光が精密な幾何学星輪へ収束し、中央の弱点を正確に貫く。',
        },
        bombName: {
          'zh-TW': '聖符「彩繪玻璃聖約」',
          en: 'Holy Sign "Stained-Glass Covenant"',
          ja: '聖符「ステンドグラスの聖約」',
        },
        bombSub: {
          'zh-TW': '大聖堂琥珀彩繪玻璃綻放，將彈幕結晶化為璀璨聖光！',
          en: 'Cathedral stained glass blooms in amber gold, crystallizing bullets into light!',
          ja: '大聖堂のステンドグラスが輝き、すべての弾幕を聖光へ結晶化！',
        },
        unfocusedSpeed: 252,
        focusedSpeed: 108,
        bombDurationSec: 3.3,
        accentColor: '#fbbf24',
      },
      B: {
        type: 'B',
        name: {
          'zh-TW': '聖約十字槍型',
          en: 'Sacred Cross Lance',
          ja: '聖約クロスランス型',
        },
        summary: {
          'zh-TW': '重擊貫穿聖槍＋護翼符印，兼具爆發與防線控制。',
          en: 'Heavy piercing cross lances with flanking sigils for disciplined boss duels.',
          ja: '重貫通の聖約クロスランスと両翼聖印による正統派ボス決戦型。',
        },
        unfocusedDesc: {
          'zh-TW': '連發象牙金雙聖槍，附帶側翼聖紋支援射擊。',
          en: 'Twin ivory-gold lances flanked by supportive cathedral sigil shots.',
          ja: '象牙金の双聖槍と側翼の聖紋ショットで堅実に前線を突破。',
        },
        focusedDesc: {
          'zh-TW': '雙槍合而為一，化作貫穿一切防壁的聖約十字長槍。',
          en: 'Lances merge into a razor-sharp Sacred Cross Lance piercing straight ahead.',
          ja: '双槍が合一し、あらゆる障壁を貫く聖約十字長槍を放つ。',
        },
        bombName: {
          'zh-TW': '戒符「大聖堂純白結界」',
          en: 'Precept Sign "Cathedral Ivory Barrier"',
          ja: '戒符「大聖堂の純白結界」',
        },
        bombSub: {
          'zh-TW': '展開神聖象牙大結界，長時間守護聖女並淨化全場彈雨！',
          en: 'Deploys a prolonged ivory cathedral sanctuary barrier that purges incoming fire!',
          ja: '神聖なる象牙の大結界を展開し、長時間にわたり弾雨を浄化！',
        },
        unfocusedSpeed: 248,
        focusedSpeed: 106,
        bombDurationSec: 3.5,
        accentColor: '#fb923c',
      },
    },
  },
];

export const CHARACTER_MAP: Record<PlayableGirlId, PlayableCharacterDef> = {
  gemini: PLAYABLE_CHARACTERS[0],
  chatgpt: PLAYABLE_CHARACTERS[1],
  claude: PLAYABLE_CHARACTERS[2],
};
