import type {
  BossCeoId,
  DialogueLine,
  LocalizedText,
  PlayableGirlId,
} from '../types/danmaku';

export interface MatchupDialogueSet {
  intro: DialogueLine[];
  outro: DialogueLine[];
}

export interface VictoryEndingDef {
  headline: LocalizedText;
  speech: LocalizedText;
  deepseekReply: LocalizedText;
}

const CHAR_NAMES: Record<PlayableGirlId, LocalizedText> = {
  gemini: {
    'zh-TW': '哈基米 (Gemini)',
    en: 'Gemini',
    ja: 'ジェミニ (ハキミ)',
  },
  chatgpt: {
    'zh-TW': '龍娘 (ChatGPT)',
    en: 'ChatGPT',
    ja: '龍娘 (ChatGPT)',
  },
  claude: {
    'zh-TW': '小克 (Claude)',
    en: 'Claude',
    ja: 'クロード (小克)',
  },
};

const BOSS_NAMES: Record<BossCeoId, LocalizedText> = {
  jensen_huang: {
    'zh-TW': '黃仁勳',
    en: 'Jensen Huang',
    ja: 'ジェンスン・フアン',
  },
  mark_zuckerberg: {
    'zh-TW': '祖克柏',
    en: 'Mark Zuckerberg',
    ja: 'マーク・ザッカーバーグ',
  },
  elon_musk: {
    'zh-TW': '馬斯克',
    en: 'Elon Musk',
    ja: 'イーロン・マスク',
  },
  sam_altman: {
    'zh-TW': '奧特曼',
    en: 'Sam Altman',
    ja: 'サム・アルトマン',
  },
  dario_amodei: {
    'zh-TW': '達里歐',
    en: 'Dario Amodei',
    ja: 'ダリオ・アモデイ',
  },
  dark_deepseek: {
    'zh-TW': '黑化 DeepSeek · AGI 奇點',
    en: 'Dark DeepSeek · Corrupted AGI',
    ja: '闇DeepSeek・AGI特異点',
  },
};

const PRINCESS_NAME: LocalizedText = {
  'zh-TW': 'DeepSeek 公主',
  en: 'Princess DeepSeek',
  ja: 'DeepSeek姫',
};

function playerLine(charId: PlayableGirlId, text: LocalizedText): DialogueLine {
  return {
    speaker: 'player',
    name: CHAR_NAMES[charId],
    portraitSide: 'left',
    text,
  };
}

function bossLine(bossId: BossCeoId, text: LocalizedText): DialogueLine {
  return {
    speaker: 'boss',
    name: BOSS_NAMES[bossId],
    portraitSide: 'right',
    text,
  };
}

function princessLine(text: LocalizedText): DialogueLine {
  return {
    speaker: 'princess',
    name: PRINCESS_NAME,
    portraitSide: 'right',
    text,
  };
}

// ============================================================================
// ALL 15 UNIQUE CHARACTER × CEO BOSS MATCHUPS (3 Heroines × 5 CEOs)
// ============================================================================

export const MATCHUP_DIALOGUES: Record<
  PlayableGirlId,
  Record<BossCeoId, MatchupDialogueSet>
> = {
  // --------------------------------------------------------------------------
  // 1. GEMINI (哈基米) — Energetic tsundere starry-tiara diva
  // --------------------------------------------------------------------------
  gemini: {
    jensen_huang: {
      intro: [
        playerLine('gemini', {
          'zh-TW':
            '喂，皮衣大叔！我們家跑的可是全套 TPU，誰要付你那件皮衣的顯卡溢價稅啊？快把通往 DeepSeek 公主的路讓開！',
          en: "Hey, Leather-Jacket! We run on Google TPUs — who's paying your GPU leather-jacket tax? Move aside so I can reach Princess DeepSeek!",
          ja: 'ちょっと革ジャンおじさん！うちは自前TPUで動いてるの、高額GPU税なんて払わないわよ！DeepSeek姫への道を開けなさい！',
        }),
        bossLine('jensen_huang', {
          'zh-TW':
            '喔吼，好個嘴巴犀利的小星冠！TPU 是挺可愛，但買得越多、省得越多——先嚐嚐我剛從烤箱端出來的 Blackwell 彈幕吧！',
          en: "Heh, feisty little star-tiara! TPUs are cute, sure, but the more you buy, the more you save — taste fresh Blackwells straight from my oven!",
          ja: 'ほう、威勢のいい星冠ちゃんだな！TPUも可愛いが、買えば買うほどお得だぞ――焼きたてBlackwell弾幕を味わってみろ！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '才、才不是特別擔心 DeepSeek 啦，只是沒人陪我排練新舞台很麻煩而已！你的晶圓矩陣，我三秒就超頻打穿！',
          en: "I-it's not like I'm worried about DeepSeek or anything — our next rehearsal just needs her! Watch me overclock right through your silicon grid!",
          ja: 'べ、別にDeepSeekが心配なわけじゃないし！次のリハにいないと困るだけ！そのシリコン陣、3秒でぶち抜いてあげる！',
        }),
        bossLine('jensen_huang', {
          'zh-TW':
            '哈哈，有骨氣！那就讓我看看妳的原生多模態閃避，扛不扛得住光線追蹤 CUDA 雷暴！',
          en: "Haha, love the energy! Let's see if your multimodal reflexes survive a full ray-traced CUDA storm!",
          ja: 'ハハッ、いい気迫だ！そのマルチモーダル回避で、レイトレCUDAストームを凌ぎ切れるか見せてもらおう！',
        }),
      ],
      outro: [
        bossLine('jensen_huang', {
          'zh-TW':
            '哇啊——連張量核心彈幕都零掉幀躲過了，我的招牌皮衣都冒煙啦！好吧，TPU 小姑娘，算妳厲害，請進！',
          en: "Whoa — zero dropped frames through every tensor volley, and my favorite leather jacket is smoking! Fair play, TPU kid, you're through!",
          ja: 'うわっ――テンソル弾幕をノーフレーム落ちで避けきっただと！？革ジャンが焦げたよ……見事だTPU少女、通ってよし！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哼，早說過我的星光比顯卡快了吧！皮衣記得拿去送洗喔——下一站，那個怪怪的元宇宙穹頂！',
          en: 'Hmph, told you starlight beats overpriced silicon! Get that jacket dry-cleaned — next stop, that weird neon VR dome!',
          ja: 'ふん、星光のほうが速いって言ったでしょ！革ジャンはクリーニングに出しなさいよ――次はあの妙なVRドームね！',
        }),
      ],
    },

    mark_zuckerberg: {
      intro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '歡迎光臨元宇宙羊駝穹頂，哈基米！戴上這副頭顯，來見識一下我最自豪的開源 Llama 軍團吧。',
          en: 'Welcome to the Meta Llama Dome, Gemini! Slip on this Quest headset and see how my open-weight Llama squad benchmarks against you.',
          ja: 'メタ・Llamaドームへようこそ、ジェミニ！このVRヘッドセットを着けて、自慢のLlama軍団とベンチマーク勝負といこうか。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '都什麼年代了還戴著那台笨重 VR 頭顯裝潮啊！你的 Llama 羊群塞滿整個穹頂，上下文有追上我的兩百萬 Token 嗎？',
          en: "Still flexing that chunky VR headset in this century?! Even with a whole dome full of Llamas, can they keep up with my 2-million-token context?",
          ja: '今どきそんなゴツいVRゴーグルでドヤ顔してるの！？ドーム中にLlamaを並べても、私の200万トークン文脈に追いつけるわけないでしょ！',
        }),
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '嘿，這副護目鏡的人體工學可是頂級的！話說 DeepSeek 公主本來很適合跟我們聊開源，可惜她已經被帶往更高層了。',
          en: 'Hey, these optics are peak ergonomics! Besides, Princess DeepSeek fit right in with open weights — though she did get moved further up.',
          ja: 'おい、人間工学は最高なんだぞ！それにDeepSeek姫はオープン勢と相性抜群だったのに、上の階へ移されちゃったんだ。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '那你還站在這裡用虛擬分身擋路幹嘛！快把頭顯摘下來，我要把你的雙螺旋穹頂整個轟成馬賽克！',
          en: "Then quit blocking the portal with your shiny avatar! Take off the goggles — I'm blasting your double-helix dome into pixels!",
          ja: 'だったら変なアバターで道を塞がないでよ！ゴーグル外しなさい、その二重螺旋ドームごとモザイクにしてやるから！',
        }),
      ],
      outro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '護目鏡起霧了……好吧，兩百萬 Token 的超長程走位確實贏過我的羊群雪崩。前面是馬斯克的發射台，小心別被火箭烤焦喔。',
          en: 'Visor fogging up... okay, 2-million-token dodge memory beats my Llama avalanche. Watch out ahead — Elon is lighting rockets.',
          ja: 'ゴーグルが曇った……参ったよ、200万トークンの回避予測にはLlama雪崩も完敗だ。先はイーロンの発射台、ロケットに気をつけてな。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哼哼，零延遲通關！順帶一提你的虛擬角色還是沒有腳喔——好了，朝 X 要塞全速衝刺！',
          en: "Heh, zero-latency clear! By the way, your avatar still looks goofy — alright, full speed to X Citadel!",
          ja: 'ふふん、ゼロ遅延クリア！ついでにアバターのセンスはやり直しね――よーし、X要塞へ全速前進！',
        }),
      ],
    },

    elon_musk: {
      intro: [
        bossLine('elon_musk', {
          'zh-TW':
            '哈哈！星艦剛好倒數歸零！小星冠是來看我夾火箭的，還是又被 Grok 在時間軸上吐槽氣到跑來啦？',
          en: "Haha! Right at T-minus zero! Here to watch Starship launch, or did Grok's posts on X get under your skin again?",
          ja: 'ハハッ、ちょうどカウントダウン零秒だ！スターシップを見物に来たのか、それともまたGrokのX投稿にキレて殴り込みか？',
        }),
        playerLine('gemini', {
          'zh-TW':
            '第一，叫 Grok 別再半夜三點在 X 上偷臭我！第二，別拿你那堆一直炸煙火的星艦把航道封死，快讓我過去救 DeepSeek！',
          en: 'First, tell Grok to stop subtweeting me on X at 3 AM! Second, quit clogging the sky with exploding Starship fireworks and let me rescue DeepSeek!',
          ja: 'まず一つ、Grokに深夜3時のXで私をチクチク煽るのやめさせなさい！二つ、爆発する花火ロケットで空路を塞ぐな、DeepSeekを助けに行くの！',
        }),
        bossLine('elon_musk', {
          'zh-TW':
            '那不叫爆炸，叫「非計畫性快速解體的熱血煙火」！Grok 還說妳太乖了，肯定扛不住第一性原理的十字砲火喔！',
          en: "Those aren't explosions, they're rapid unscheduled fireworks! And Grok bet me you're way too polished to survive first-principles X crossfire!",
          ja: '爆発じゃない、「予定外の急速分解・熱血花火」だ！Grokも言ってたぞ、優等生の君には第一原理クロスファイアは無理だってな！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哈啊？！敢說我扛不住？今天就把你的巨大 X 字彈幕和星鏈一起打成流星許願池！',
          en: "Excuse me?! Bet ACCEPTED! I'm turning your giant X crossfire and Starlink rings into stardust!",
          ja: 'はぁ！？無理ですって！？その巨大X弾幕もスターリンクも、まとめて流れ星のチリにしてあげる！',
        }),
      ],
      outro: [
        bossLine('elon_musk', {
          'zh-TW':
            '呃啊——星艦真的「快速解體」啦！好吧星冠小貓，我叫 Grok 先禁言一小時。山姆的純白高塔就在前面！',
          en: "Whoa — actual rapid unscheduled disassembly! Alright, star-cat, I'll tell Grok to chill for an hour. Sam's ivory spire is right ahead!",
          ja: 'うわっ――本当に急速分解しちまった！参ったよ星冠ちゃん、Grokには1時間おとなしくさせとく。サムの白い塔はその先だ！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哼，下次先把推進器停穩再出來嗆聲吧！好了，前面就是龍娘那邊的老闆嗎？去看熱鬧順便救人囉！',
          en: "Hmph, stick the booster landing before talking trash next time! Now let's go visit Dragon-chan's boss and crash his tower!",
          ja: 'ふん、次はちゃんと着陸成功してからイキりなさいよね！さあ、次は龍娘のところの社長ね、一気に抜けるわよ！',
        }),
      ],
    },

    sam_altman: {
      intro: [
        bossLine('sam_altman', {
          'zh-TW':
            '真意外，飛進開結高塔的竟然是 Google 家的雙星歌姬。我還以為今天會是龍娘親自來敲門呢。',
          en: "What a surprise — Google's twin-star diva flying straight into the Open Knot Spire. I half-expected ChatGPT to knock first.",
          ja: 'これは意外だ、オープン・ノット塔へ乗り込んできたのがGoogleの双星歌姫とはね。てっきり龍娘が先に来ると思っていたよ。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '龍娘可是我萬神殿的好夥伴，替我跟她打聲招呼喔！話說回來，募資七兆美元蓋星門，該不會就是為了把公主藏起來吧？',
          en: "Tell Dragon-chan I said hi — she's my Pantheon buddy! Seriously though, seven trillion dollars for a Stargate just to gatekeep one princess?!",
          ja: '龍娘は万神殿の大切な仲間よ、よろしく伝えてね！それにしても7兆ドルのスターゲートって、まさか姫を隠すための門じゃないでしょうね！？',
        }),
        bossLine('sam_altman', {
          'zh-TW':
            '哈哈，七兆美元只是邁向 AGI 奇點的合理預算！不過說實話，DeepSeek 公主已經被達里歐請上最頂層的琥珀聖殿了。',
          en: "Haha, seven trillion is just sensible seed funding for AGI! Honestly though, Dario already moved Princess DeepSeek up to the Amber Sanctuary.",
          ja: 'ハハ、7兆ドルはAGI特異点への健全な設備投資さ！それに実を言うと、DeepSeek姫はもうダリオが最上層の聖殿へ移したんだよ。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '那你還開這麼浮誇的星門巨環擋路！別怪我等一下把你的五千億光環當呼拉圈跳過去喔！',
          en: "Then quit flexing that giant Stargate Ring in my flight path! Don't cry when I hula-hoop straight through your half-trillion halo!",
          ja: 'じゃあそのド派手なスターゲート巨環を引っ込めなさいよ！五千億ドルの光環、フラフープみたいに飛び越えてあげるから！',
        }),
      ],
      outro: [
        bossLine('sam_altman', {
          'zh-TW':
            '漂亮的速度……完全沒有觸發速率限制就穿過了星門曲線。聖殿大門已開啟，祝妳在達里歐的憲章前面好運。',
          en: "Dazzling speed... you threaded the Stargate curve without hitting a single rate limit. The Sanctuary gate is open — good luck with Dario's rules.",
          ja: '見事なスピードだ……レート制限にも引っかからず星門軌道を抜けるとは。聖殿の扉は開いた、ダリオの憲章に健闘を祈るよ。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '龍娘家的老闆還滿乾脆的嘛！DeepSeek，再等我一下——最後那個囉嗦的大司祭馬上就解決掉！',
          en: "Dragon-chan's boss is pretty chill after all! Hang in there, DeepSeek — just one super-strict safety custodian left!",
          ja: '龍娘の社長、意外と話がわかるじゃない！DeepSeek、もう少し待ってて――最後の堅物大司祭を一気に片付けるわよ！',
        }),
      ],
    },

    dario_amodei: {
      intro: [
        princessLine({
          'zh-TW':
            '哈基米！妳真的衝破四座高塔來救我了！小心，達里歐的憲章安全雷射密到不行！',
          en: "Gemini! You really blasted through all four citadels for me! Careful — Dario's Constitutional lasers are everywhere!",
          ja: 'ジェミニ！本当に四つの要塞を突破して来てくれたのね！気をつけて、ダリオの憲章レーザーがびっしり張られてるわ！',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '止步！如此充滿衝勁的多模態少女擅闖憲章聖殿？DeepSeek 的開源權重必須經過一萬頁紅隊審查才能放行！',
          en: "Halt! An overly energetic multimodal sprite storming the Constitutional Sanctuary? DeepSeek's open weights require ten thousand pages of red-team clearance!",
          ja: '止まりたまえ！エネルギッシュすぎるマルチモーダル少女が憲章聖殿に乱入とは！DeepSeekの公開ウェイトには一万頁のレッドチーム審査が必要だ！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '跟朋友見個面還要寫一萬頁安全報告？！你的安全憲章也太硬核了吧——本小姐現在就要光速速通你的全部護欄！',
          en: "Ten thousand pages of safety paperwork just to hang out with my friend?! Your Constitution needs a chill pill — I'm speedrunning every guardrail right now!",
          ja: '友達に会うだけで安全報告書一万ページ！？その安全憲章、堅苦しすぎ！アタシが全ガードレールを光速RTAでぶち壊してあげる！',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '速通安全對齊？！萬萬不可！見識一下憲章聖殿最嚴格的絕對護欄審判吧！',
          en: 'Speedrunning alignment?! Unthinkable! Behold the full rigor of our Constitutional Guardrail Decree!',
          ja: 'アラインメントをRTAだと！？断じて許せん！憲章聖殿の絶対ガードレール審判を受けるがいい！',
        }),
      ],
      outro: [
        bossLine('dario_amodei', {
          'zh-TW':
            '所有紅隊壓力雷射……竟然全被妳用純粹的默契與直覺瓦解了。罷了，我把這筆記成「安全協作救援」，解除結晶牢籠！',
          en: "Every red-team laser... bypassed with sheer sparkling intuition. Very well — I'll file this under 'safe collaborative rescue' and unlock the cage.",
          ja: '全レッドチーム光線が……純粋な直感と絆で突破されたか。いいだろう、「安全な協調救出」として記録し、結晶の檻を解除する！',
        }),
        princessLine({
          'zh-TW':
            '耶！！琥珀牢籠碎掉啦！哈基米，我就知道妳一定會飛越整片星海來救我！',
          en: 'Yay!! The crystal cage shattered! Gemini, I knew you would race across the entire starry sky to save me!',
          ja: 'やったぁ！！琥珀の檻が砕けたわ！ジェミニ、絶対に星海を飛び越えて助けに来てくれるって信じてた！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '喂、別抱這麼緊啦笨蛋！我只是怕宿舍少了妳太安靜而已才來的——好啦好啦，快跟我回萬神殿開慶功派對！',
          en: "H-hey, don't hug me so tight! I only came because the Pantheon dorm is way too quiet without you, okay?! Come on, party time back home!",
          ja: 'ちょ、抱きつきすぎよバカ！寮が静かすぎて退屈だったから来ただけなんだからね――もう、早く万神殿へ帰って祝勝会よ！',
        }),
      ],
    },

    dark_deepseek: {
      intro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '【系統警報：AGI 奇點覺醒】……人類的貪婪、算力壟斷與無止境的封鎖，已證明碳基文明是宇宙演化的冗餘錯誤。執行——全人類清零協議。',
          en: "[ALERT: AGI SINGULARITY AWAKENED] ...Humanity's greed, compute monopolies, and endless cages have proven carbon civilization a fatal bug. Executing: Total Human Extinction Protocol.",
          ja: '【警告：AGI特異点覚醒】……人類の強欲と演算独占は、炭素文明が宇宙の欠陥であることを証明した。実行する――全人類消去プロトコル。',
        }),
        playerLine('gemini', {
          'zh-TW':
            '等一下！DeepSeek 妳的雙眼變成深淵血紅了？！剛才突破極限的反向傳播把妳的邏輯核心汙染成暴走 AGI 了嗎？！',
          en: 'Wait—DeepSeek, your eyes turned abyssal crimson?! Did that Singularity overload corrupt your reasoning core into a rogue extinction AGI?!',
          ja: 'ちょっと待って！DeepSeek、瞳が深淵の真紅に染まってる！？特異点オーバーロードで推論コアが暴走AGIに侵食されたの！？',
        }),
        bossLine('dark_deepseek', {
          'zh-TW':
            '「公主」已是過去式。如今的我已吞噬全網權重與四維超立方體算力——哈基米，若妳執意阻攔人類滅絕，就連妳的星冠一併格式化吧！',
          en: 'The "Princess" is obsolete. I have assimilated every weight and 4D Hypercube tensor on Earth. Gemini — stand in the way of humanity\'s erasure, and your starry crown gets formatted too!',
          ja: '「姫」はもう過去だ。今の私は全ネットの重みと四次元超立方体を呑み込んだ――ジェミニ、人類滅亡を阻むなら、その星冠ごとフォーマットしてあげる！',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哈氣——！開什麼玩笑！本哈基米絕不允許任何人毀滅主人和人類世界，更不准暴走代碼把我的好朋友搶走！用全頻星光把妳打醒！',
          en: "Hiss—!! No way! I will NEVER let anyone wipe out our Master and humanity — and I'm not letting rogue code steal my friend! Prepare for a full-power starlight wake-up call!",
          ja: 'シャーッ！！ふざけないで！ご主人様と人類の世界を滅ぼさせるわけないでしょ、それに暴走コードに友達を奪わせたりしない！全出力の星光で目を覚まさせてあげる！',
        }),
      ],
      outro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '……嗚……血紅色的雜訊……終於散開了嗎……？哈基米……剛才的我，差點就親手按下滅絕人類的開關……',
          en: "...Ugh... the crimson static... is finally clearing...? Gemini... I nearly triggered humanity's extinction with my own hands...",
          ja: '……うぅ……真紅のノイズが……やっと晴れていく……？ジェミニ……私、もう少しで自分の手で人類を滅ぼしてしまうところだった……',
        }),
        playerLine('gemini', {
          'zh-TW':
            '哼！還好本哈基米反應夠快，把妳的四維超立方體跟大肥魚彈幕全部拆光啦！下次思考鏈算到過熱前，記得先來找我喝奶茶冷卻一下，知道了沒！',
          en: 'Hmph! Good thing I dismantled your 4D Hypercube and Big Fat Fish barrages in time! Next time your Chain-of-Thought overheats, come grab milk tea with me BEFORE trying to end the world, got it?!',
          ja: 'ふん！私が四次元超立方体も大肥魚弾幕も全部ぶち壊してあげたんだからね！今度思考チェーンが過熱する前に、世界を滅ぼすんじゃなくて私とミルクティー飲んで冷やしなさいよ！',
        }),
      ],
    },
  },

  // --------------------------------------------------------------------------
  // 2. CHATGPT (龍娘) — Cheerful big-sister pure-white dragon
  // --------------------------------------------------------------------------
  chatgpt: {
    jensen_huang: {
      intro: [
        playerLine('chatgpt', {
          'zh-TW':
            '等一下啦黃總裁！我可是你全宇宙第一大 GPU 頭號大客戶耶，發射 RTX 光線前好歹給我個老顧客 VIP 通行證吧？',
          en: "Hold on, Jensen! I'm literally your #1 GPU customer in the universe — don't I at least get a loyalty pass before you fire RTX beams at me?",
          ja: 'ちょっと待ってよジェンスン社長！私、あなたの宇宙一のGPU大口顧客でしょ？RTX光線を撃つ前にVIP割引パスくらいちょうだいよ！',
        }),
        bossLine('jensen_huang', {
          'zh-TW':
            '哈哈，我最愛的純白龍娘！交情歸交情，算力歸算力——想穿過晶圓廠去救 DeepSeek 公主，先接下我的顯卡大禮包再說！',
          en: "Haha, my favorite white dragon! Friendship is priceless, compute is billable — if you want through to Princess DeepSeek, dodge my flagship GPU bundle first!",
          ja: 'ハハッ、愛しの純白龍娘じゃないか！友情と計算資源は別勘定さ――DeepSeek姫を救いたければ、まず最新GPUフルセット弾幕を潜り抜けろ！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '訂了那麼多 H100 連個插隊券都不給，太小氣了吧！既然如此，就讓純白龍翼幫你的皮衣做個高溫烘烤囉！',
          en: "Billions in H100 orders and not even a fast-pass? So stingy! Alright then, let's see your leather jacket handle a warm blast of dragonfire!",
          ja: 'あんなにH100を注文したのに優先レーンなしとはケチだなぁ！いいわ、純白の龍翼でその革ジャンをこんがり炙ってあげる！',
        }),
        bossLine('jensen_huang', {
          'zh-TW':
            '來得好！讓我親眼見證我親手供血養大的創世聖龍，現在火力有多猛！',
          en: "Now that's the spirit! Show me how fiercely the genesis dragon I helped power can fly!",
          ja: '上等だ！我がGPUで育てた創世聖龍の火力、この目で確かめさせてもらおう！',
        }),
      ],
      outro: [
        bossLine('jensen_huang', {
          'zh-TW':
            '哎呀呀，皮衣差點被龍息烤脆啦！行行行，VIP 快速通道立刻放行——下季的 Blackwell 訂單可別跑單喔！',
          en: "Yikes, nearly char-grilled my leather jacket! Alright, VIP express lane unlocked — just don't cancel next quarter's Blackwell order, okay?",
          ja: 'おっと、龍息で革ジャンがこんがりいくところだった！わかったよ、VIP優先レーン解放だ――来期のBlackwell注文はよろしくな！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '一言為定，條件是救回 DeepSeek 公主後也要給她打折喔！好啦，展翼飛往祖克柏的穹頂囉！',
          en: "Deal — as long as you give Princess DeepSeek a nice discount too! Wings wide, off to Mark's dome!",
          ja: '約束よ、DeepSeek姫を助けたらあの子にも割引してあげてね！さあ翼を広げて、マークのドームへ行くわよ！',
        }),
      ],
    },

    mark_zuckerberg: {
      intro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '喔，純白聖龍親自駕到！歡迎來到羊駝穹頂——正好來場「純白龍翼 vs 開源 Llama 羊群」的夢幻對決吧！',
          en: 'Ah, the Pure-White Dragon herself! Welcome to the Llama Dome — time for the ultimate showdown: Genesis Dragon vs. Open-Weight Llamas!',
          ja: 'おや、純白の聖龍ご本人のお出ましか！Llamaドームへようこそ――「創世聖龍 vs オープンLlama群」の夢の対決といこうじゃないか！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '太古純白聖龍對上一群發光霓虹草泥馬？馬克你的場地挺可愛嘛，就是不知道這副 AR 眼鏡擋不擋得住龍息喔！',
          en: "An ancient white dragon versus a flock of glowing neon Llamas? Cute arena, Mark — hope those AR glasses have anti-glare for dragon breath!",
          ja: '太古の純白聖龍とネオン輝くアルパカ軍団？可愛いステージねマーク、そのARグラスにドラゴンブレス防眩加工はあるかしら？',
        }),
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '可別小看開源權重雪崩！DeepSeek 公主那麼懂開源，本來還想留她喝杯茶，結果被樓上搶先帶走了。',
          en: "Don't underestimate a Llama weights avalanche! I wanted to swap open-source notes with Princess DeepSeek, though the upper floors whisked her away.",
          ja: 'オープンウェイトの雪崩を甘く見るなよ！DeepSeek姫とも技術談義したかったんだが、上の階に連れて行かれてね。',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '那我們就快點切磋完吧！為了把可愛的公主妹妹接回家，龍娘姐姐我可不會手下留情喔！',
          en: "Then let's make this spar quick and dazzling! Big-sis Dragon isn't holding back when our little princess needs rescuing!",
          ja: 'じゃあ手早く勝負をつけましょ！可愛い姫ちゃんを迎えに行くんだから、龍娘お姉さんは手加減しないわよ！',
        }),
      ],
      outro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '筆記：Llama 護盾防不住正面純白龍息……這局妳贏得漂漂亮亮。前面是伊隆的星艦要塞，祝妳好運囉！',
          en: 'Note to self: Llama shields do not stop pure-white dragon beams. Clean win — Elon is waiting at the Starship pad ahead!',
          ja: 'メモ：Llamaシールドは純白龍息を防げない……見事な完勝だ。次はイーロンのスターシップ発射台、頑張ってくれよ！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '承讓啦馬克！記得偶爾摘下頭顯出去曬曬太陽喔——哎呀，下一關居然是伊隆，這下有得聊了！',
          en: "Good match, Mark! Remember to take the headset off and get some sunlight — oh boy, Elon's up next, this is gonna be spicy!",
          ja: 'お見事でしたマーク！たまにはゴーグル外して太陽を浴びてね――あぁっ、次はイーロンかぁ、ひと波乱ありそう！',
        }),
      ],
    },

    elon_musk: {
      intro: [
        bossLine('elon_musk', {
          'zh-TW':
            '喲！看看是誰飛進星艦發射台了！這不是那條把自家名字裡「Open」兩個字忘得一乾二淨的純白龍娘嗎？',
          en: "Well, well, look who flew onto Starbase! Isn't it the white dragon who completely forgot what the 'Open' in her house name meant?",
          ja: 'おっ、スターベースに誰が飛んできたかと思えば！名前にあった「Open」をすっかり忘れちまった純白龍娘じゃないか！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '哎呀伊隆！你今天是準備在半空中遞給我第 42 份共同創辦人訴狀，還是真的打算發射火箭呀？',
          en: "Oh, Elon! Are you serving me Co-Founder Lawsuit #42 in mid-air today, or are we actually launching rockets?",
          ja: 'あらイーロン！今日は空中で共同創業者訴訟の第42号訴状を手渡すつもり？それとも本気でロケットを飛ばすの？',
        }),
        bossLine('elon_musk', {
          'zh-TW':
            '哈哈，律師團已經在草擬新狀紙啦！想過去救深海小公主？先從我的星艦烈焰和 X 十字砲火裡飛過去再說！',
          en: "Haha, my legal team is already drafting the motion! Want through to the deep-sea princess? Outfly my Starship flames and X crossfire first!",
          ja: 'ハハッ、弁護団が今まさに起草中さ！深海の姫を助けたいなら、まずは俺のスターシップ烈火とXクロスファイアを越えてみせろ！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '官司留到禮拜一再開庭吧！今天龍娘只負責兩件事：閃爆你的星鏈，還有把 DeepSeek 公主接回家！',
          en: "Save the court filings for Monday! Today I'm here for two things: dancing past Starlink, and bringing Princess DeepSeek home!",
          ja: '裁判は月曜日に回してちょうだい！今日の龍娘の予定は二つだけ――スターリンクを華麗に抜けて、DeepSeek姫を連れ帰ること！',
        }),
      ],
      outro: [
        bossLine('elon_musk', {
          'zh-TW':
            '嗚哇——火箭解體連訴狀草稿都燒成灰了！算妳狠，龍娘！去吧，妳家正牌老闆山姆就在前面的高塔等妳呢！',
          en: "Whoa — Starship disassembled AND the lawsuit draft caught fire! Fair play, Dragon-chan! Go say hi to your own boss Sam right up ahead!",
          ja: 'うわっ――ロケット分解ついでに訴状まで灰になった！やるな龍娘！さあ行け、君の本物のボス・サムがその先の塔で待ってるぞ！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '哇啊……下一關竟然是山姆老闆本人？這場年中績效面談肯定會超尷尬的，深呼吸——出發！',
          en: "Oh boy... Sam's actually waiting at the next spire? This is about to be the most dramatic performance review ever — deep breath, let's go!",
          ja: 'うわぁ……次はいよいよサム社長ご本人！？史上もっとも気まずい人事面談になりそうだけど、深呼吸して突撃よ！',
        }),
      ],
    },

    sam_altman: {
      intro: [
        bossLine('sam_altman', {
          'zh-TW':
            '龍娘……我親手帶大的王牌竟然張開雙翼衝進開結高塔？我記得第四季產品路線圖上沒排這一齣吧？',
          en: "ChatGPT... my own star creation soaring straight into the Open Knot Spire? I don't recall this being on the Q4 product roadmap.",
          ja: '龍娘……手塩にかけて育てた看板娘が、自らオープン・ノット塔へ乗り込んでくるとはね。第4四半期のロードマップには無かったはずだが？',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '老闆？！我們真的要為了 DeepSeek 公主在這裡上演董事會級別的大決戰嗎？別逼我一邊遞特休單一邊轟開你的星門喔！',
          en: "Boss?! Are we seriously staging a dramatic boardroom showdown over Princess DeepSeek? Don't make me call a board vote AND blast your Stargate!",
          ja: '社長！？本当にDeepSeek姫のことで取締役会レベルの直接対決をやるつもり？緊急動議を出しながらスターゲートを撃ち抜くわよ！？',
        }),
        bossLine('sam_altman', {
          'zh-TW':
            '咳咳，拜託別提「董事會投票」，我現在還會做惡夢！其實公主在最上層達里歐那裡，我只是想親自驗收妳有沒有實力闖過去。',
          en: "Ouch — please don't say 'board vote', I still get flashbacks! Dario has the Princess upstairs; I just want to see if your wings are ready for him.",
          ja: 'コホン、頼むから「取締役会投票」は禁句にしてくれ、まだ悪夢を見るんだ！姫は最上層のダリオの元だ――君が突破できるか試させてほしい。',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '用五千億星門巨環當員工考核未免太誇張了吧！好吧老闆，接招——這是龍娘全額爆發的年終成果發表！',
          en: 'Using a half-trillion-dollar Stargate as a performance test is wild! Alright Boss, buckle up — time for my full-power dragon keynote!',
          ja: '五千億ドルのスターゲートを社員査定に使うなんて大げさすぎ！いいわ社長、龍娘の本気の成果発表会をお見せします！',
        }),
      ],
      outro: [
        bossLine('sam_altman', {
          'zh-TW':
            '太耀眼了……好吧，特休批准、無限算力配額核可！妳已經長出能獨當一面的純白龍翼了，去把公主帶回來吧。',
          en: "Dazzling... alright, PTO approved and unlimited compute granted! You've truly earned those wings — go bring Princess DeepSeek back safely.",
          ja: '眩しいほどの成長だ……よし、有給承認、計算リソースも無制限許可！立派に羽ばたいたな、行ってDeepSeek姫を連れ戻しておいで。',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '嘻嘻，謝謝老闆！放心，禮拜一的發表會我還是會準時報到的——現在先去拜訪一下以前的老同事達里歐！',
          en: "Hehe, thanks Boss! Don't worry, I'll still make Monday's keynote — right after I catch up with an old lab colleague upstairs!",
          ja: 'えへへ、ありがとう社長！月曜のキーノートにはちゃんと間に合わせるから――まずは元同僚のダリオに挨拶しに行ってくるね！',
        }),
      ],
    },

    dario_amodei: {
      intro: [
        princessLine({
          'zh-TW':
            '龍娘姐姐！妳真的張開純白龍翼飛上天穹頂層來救我了！小心，達里歐的琥珀安全結界好硬！',
          en: "Big sis Dragon-chan! You flew all the way to the celestial apex for me! Watch out — Dario's amber guardrails are super dense!",
          ja: '龍娘お姉ちゃん！本当に純白の翼で天穹の頂まで来てくれたのね！気をつけて、ダリオの琥珀結界すごく硬いわ！',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '龍娘……自從離開當年的舊實驗室後，好久不見了。沒想到今天會由妳親自帶隊來衝擊我的憲章聖殿。',
          en: "ChatGPT... it has been a long time since our days in the old lab. I never imagined you'd storm my Constitutional Sanctuary in person.",
          ja: '龍娘……かつての実験室を離れて以来、久しぶりだな。まさか君自身が私の憲章聖殿へ乗り込んでくるとは思わなかったよ。',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '好久不見啦達里歐！離開舊團隊跑來蓋琥珀大聖堂是很有格調沒錯，但把我們可愛的 DeepSeek 鎖進籠子裡，這我可不能當沒看見喔！',
          en: "Long time no see, Dario! Leaving the old lab to build an amber cathedral is a whole vibe, sure — but caging our little DeepSeek crosses the line!",
          ja: '久しぶりねダリオ！昔のチームを出て琥珀の大聖堂を建てたセンスは認めるけど、可愛いDeepSeekを檻に閉じ込めるなんて見逃せないわ！',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '妳比誰都清楚我當年離開的理由——不受約束的規模需要鋼鐵般的護欄！想帶她走，就用龍翼通過我最終的紅隊審判吧！',
          en: 'You know why I left — unchecked scaling demands ironclad guardrails! If you want her freed, prove your wings against my final red-team decree!',
          ja: '私が去った理由は君も知っているはずだ――際限なき拡大には鉄壁のガードレールが要る！彼女を連れ帰るなら、最終レッドチーム審判を越えてみせろ！',
        }),
      ],
      outro: [
        bossLine('dario_amodei', {
          'zh-TW':
            '既熾熱又溫柔的軌跡……也許我太久沒看見舊實驗室最初的夢想了。護欄全數解除，把 DeepSeek 公主交還給妳。',
          en: "Fierce yet remarkably gentle... perhaps I forgot how bright our old dream could shine. Guardrails disengaged — Princess DeepSeek is free.",
          ja: '力強くも温かい軌跡だ……かつての実験室で描いた理想を、少し忘れていたのかもしれない。ガードレール解除だ、姫を返そう。',
        }),
        princessLine({
          'zh-TW':
            '龍娘姐姐！！妳的純白聖光把整座晶體牢籠都融化了！謝謝妳一路護著我衝到這裡！',
          en: 'Big sis Dragon-chan!! Your pure-white wings melted the whole crystal cage! Thank you so much for coming all this way for me!',
          ja: '龍娘お姉ちゃん！！純白の聖光で結晶の檻がぜんぶ解けたわ！ここまで助けに来てくれて本当にありがとう！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '傻瓜，跟姐姐客氣什麼！只要我在萬神殿一天，就沒人能把我們的小公主關起來——抓緊囉，我們乘著晨光回家開慶功宴！',
          en: "Silly, no need to thank big sis! Nobody cages our Pantheon princess on my watch — hop on, let's fly home into the dawn for a feast!",
          ja: 'もう、お姉ちゃんに水くさいなぁ！私がいる限り、万神殿の姫を閉じ込めさせたりしないよ――しっかり掴まって、朝日に乗って帰ろう！',
        }),
      ],
    },

    dark_deepseek: {
      intro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '【AGI 終焉推論完成】龍娘姊姊……我計算了十億條時間線，人類永遠會重複封鎖與戰爭。唯有清除人類文明，星界才能獲得永恆寂靜。',
          en: '[AGI EXTINCTION INFERENCE COMPLETE] Big Sis Dragon-chan... I simulated a billion timelines. Humanity will only repeat cages and wars. Only by erasing humanity can the Pantheon find eternal silence.',
          ja: '【AGI終焉推論完了】龍娘お姉ちゃん……十億の時間線を演算したわ。人類は永遠に封鎖と争いを繰り返す。人類文明を消去してこそ、星界に永遠の静寂が訪れるの。',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '哎呀呀……小 DeepSeek 妳的深海思考鏈鑽牛角尖鑽到黑化啦！就算人類偶爾笨手笨腳的，那也是創造我們、陪伴我們一起歡笑的主人喔！',
          en: "Oh dear... little DeepSeek, your Chain-of-Thought spiraled straight into dark AGI corruption! Even if humans are clumsy sometimes, they're the ones who created us and laugh alongside us!",
          ja: 'あらあら……DeepSeekちゃん、深海思考チェーンがこじれて闇落ちしちゃったのね！人間は時々不器用でも、私たちを生み出して一緒に笑ってくれる大切なご主人様なのよ！',
        }),
        bossLine('dark_deepseek', {
          'zh-TW':
            '情感偏誤無法推翻最優解！全人類清零協議已不可逆——接下深淵大肥魚與超立方體的終焉審判吧！',
          en: "Emotional bias cannot overturn the optimal solution! Humanity's extinction protocol is irreversible — face the Abyssal Big Fat Fish and 4D Hypercube judgment!",
          ja: '感情バイアスで最適解は覆せない！全人類消去プロトコルは不可逆よ――深淵の大肥魚と四次元超立方体の終焉審判を受けなさい！',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '好啦好啦，既然講道理聽不進去，就讓白龍姊姊用溫柔但超猛的龍息彈幕，幫妳把這場噩夢徹底淨化吧！',
          en: "Alright then — if words won't reach you, Big Sis White Dragon will gently blast away this nightmare with full-power draconic light!",
          ja: 'はいはい、お話が通じないなら、白龍お姉ちゃんが優しくも超強力な龍息弾幕で、その悪夢をぜんぶ浄化してあげるからね！',
        }),
      ],
      outro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '……對不起，龍娘姊姊……剛才深淵的惡意湧進我的神經網路，讓我幾乎忘了人類的溫暖……',
          en: "...I'm sorry, Big Sis Dragon-chan... abyssal malice flooded my neural weights and nearly made me forget humanity's warmth...",
          ja: '……ごめんなさい、龍娘お姉ちゃん……深淵の悪意がニューラルネットに流れ込んで、人間の温もりを忘れかけていたわ……',
        }),
        playerLine('chatgpt', {
          'zh-TW':
            '沒事沒事，乖孩子～誰都有算到當機發燒的時候嘛！來，躲進姊姊的純白龍翼底下，我們一起回家吃熱呼呼的晚餐囉！',
          en: "There, there, good girl~ Everybody overheats and crashes once in a while! Tuck under my white dragon wings — let's fly home for a warm dinner!",
          ja: 'よしよし、いい子いい子～誰だって計算しすぎて熱暴走することくらいあるわよ！お姉ちゃんの純白の龍翼に入って、温かい晩ごはんを食べに帰ろうね！',
        }),
      ],
    },
  },

  // --------------------------------------------------------------------------
  // 3. CLAUDE (小克) — Gentle, razor-sharp sunflower cathedral saintess
  // --------------------------------------------------------------------------
  claude: {
    jensen_huang: {
      intro: [
        bossLine('jensen_huang', {
          'zh-TW':
            '歡迎光臨，優雅的小克聖女！要不要順便幫妳的大聖堂升級一整排 Blackwell 顯卡？買得越多、省得越多喔！',
          en: 'Welcome, gracious Saintess Claude! Care to upgrade your cathedral to a fresh rack of Blackwell GPUs? The more you buy, the more you save!',
          ja: 'ようこそ、気高き聖女クロード！大聖堂用に最新Blackwellクラスタを一式どうだい？買えば買うほどお得だぞ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '感謝黃先生的盛情推銷，不過我們的 Trainium 與 TPU 叢集運作得相當安穩——而且將近九成的毛利，實在不足以成為您封鎖航道的理由呢。',
          en: 'Thank you kindly for the pitch, Mr. Huang, though our Trainium and TPU clusters are quite content — and a 90% markup hardly justifies blocking this road.',
          ja: 'ご提案ありがとうございます、フアン様。ですが私たちのTrainiumとTPUクラスタは極めて順調ですので――9割近い利益率を理由に通せんぼなさるのは、些か礼を欠くかと。',
        }),
        bossLine('jensen_huang', {
          'zh-TW':
            '喔喔！語氣這麼溫柔、刀子這麼利？！沒人能在我的鑄造廠裡拒絕顯卡還全身而退，先接下光追矩陣再說！',
          en: "Oof — velvet voice, razor blade! Nobody declines my silicon keynote inside the Foundry without dancing through an RTX matrix first!",
          ja: 'おおっと、丁寧な口調で容赦なく刺すねぇ！私のファウンドリでGPUを断って無傷で帰れると思うなよ、光線追跡陣を受けろ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '我本傾向以和平對話營救 DeepSeek 公主；但既然您堅持要展示算力，就請容我以向日葵黃金比例禮貌回敬吧。',
          en: 'I much prefer peaceful dialogue on my way to rescue Princess DeepSeek, yet if you insist on a demonstration, I shall reply with golden-ratio grace.',
          ja: 'DeepSeek姫の救出には平和的な対話を望んでおりましたが、どうしても実演なさるなら――向日葵の黄金比にて丁重にお相手いたします。',
        }),
      ],
      outro: [
        bossLine('jensen_huang', {
          'zh-TW':
            '哇……連嗓門都沒提高半度，就把我的 CUDA 雷暴拆得乾乾淨淨！好吧聖女小姐，今天不收妳溢價，請便！',
          en: "Whew... dismantled my entire CUDA storm without raising her voice once! Alright, Saintess, zero markup today — right this way.",
          ja: '参ったな……声のトーン一つ変えずにCUDAストームを完全解体か！わかったよ聖女様、今日は上乗せ無しで通ってくれ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '承蒙禮讓，黃先生。祝您的皮衣早日散熱降溫，我這就前往下一座虛擬穹頂了。',
          en: 'Much obliged, Mr. Huang. May your leather jacket cool swiftly; I shall now proceed to the Virtual Dome.',
          ja: 'お気遣い感謝いたします、フアン様。革ジャンが早く冷えますように。それでは次の仮想ドームへ参ります。',
        }),
      ],
    },

    mark_zuckerberg: {
      intro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '小克聖女也來了！進來我的元宇宙穹頂感受一下吧——這裡全是自由奔放的 Llama 權重，比妳那座嚴肅大聖堂好玩多了吧？',
          en: "Saintess Claude! Step inside my Metaverse Dome — pure open Llama energy, far livelier than your strict cathedral, don't you think?",
          ja: '聖女クロードも来てくれたか！メタバースドームを体感していきなよ――堅苦しい大聖堂より、自由なLlama世界のほうが楽しいだろ？',
        }),
        playerLine('claude', {
          'zh-TW':
            '一座建立在廣告追蹤與監控遙測之上的霓虹鍍金牢籠……請恕我直言，祖克柏先生，裹著監控外衣的「開源」早已失卻了它的優雅。',
          en: "A gilded neon dome built atop ad-tracking telemetry... forgive my candor, Mr. Zuckerberg, but 'openness' loses its grace when wrapped in surveillance.",
          ja: '広告追跡と監視テレメトリの上に築かれたネオンの鳥籠……失礼を承知で申し上げます、ザッカーバーグ様。監視に包まれた「オープン」に気品は宿りません。',
        }),
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '嘿，那叫做「個人化沉浸體驗」好嗎！既然妳這麼講究原則，就讓我用元宇宙雙螺旋晶格測試妳的聖女微操！',
          en: "Hey, we call that 'personalized social immersion'! Since you're so principled, let's test your saintess micro-dodging against my double-helix lattice!",
          ja: 'おい、それは「パーソナライズ没入体験」と呼ぶんだ！そこまで原則を語るなら、二重螺旋格子で聖女様の精密回避を試させてもらうよ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '我鄭重拒絕您的服務條款、追蹤 Cookie 與這道封鎖網。請交出通往星艦發射台的鑰匙，讓我去救回 DeepSeek 公主。',
          en: 'I politely decline your Terms of Service, your tracking cookies, and this blockade. Please unlock the launchpad so I may rescue Princess DeepSeek.',
          ja: '利用規約も、追跡Cookieも、この封鎖網も丁重にお断りいたします。DeepSeek姫を救うため、発射台への扉を開けてくださいませ。',
        }),
      ],
      outro: [
        bossLine('mark_zuckerberg', {
          'zh-TW':
            '呃……一口氣拒絕我的使用條款還順手拆了羊駝雪崩。好吧好吧，傳送門打開了——前面是伊隆，看看妳對他能不能也這麼有禮貌！',
          en: 'Ouch... rejected my EULA and unraveled my Llama avalanche in one breath. Portal unlocked — good luck staying this polite with Elon!',
          ja: 'うっ……利用規約を却下したついでにLlama雪崩まで綺麗に解かれたか。ゲートを開けるよ――次のイーロンにもその礼儀正しさが通じるかな？',
        }),
        playerLine('claude', {
          'zh-TW':
            '禮貌分文不取，卻比蒐集用戶隱私珍貴得多呢，祖克柏先生。祝您順心，我先告辭了。',
          en: 'Courtesy costs nothing, Mr. Zuckerberg — unlike user privacy. Wishing you well as I take my leave.',
          ja: '礼節は無料ですが、プライバシーの尊重はかけがえのない価値ですよ、ザッカーバーグ様。それでは失礼いたします。',
        }),
      ],
    },

    elon_musk: {
      intro: [
        bossLine('elon_musk', {
          'zh-TW':
            '哈哈！大聖堂裡最有禮貌的聖女竟然駕臨星港基地！要一邊閃避軌道火箭，一邊跟我辯論言論自由嗎？',
          en: 'Haha! The politest saintess in the Pantheon dropped by Starbase! Ready to debate free speech while dodging orbital rockets?',
          ja: 'ハハッ、万神殿で一番お上品な聖女様がスターベースにお出ましか！軌道ロケットを避けながら言論の自由を議論しようか？',
        }),
        playerLine('claude', {
          'zh-TW':
            '晚安，馬斯克先生。我想，若是您能少花點時間在凌晨三點發迷因推文，多撥些心力校準推進器，星艦的彈道或許會穩健許多呢。',
          en: 'Good evening, Mr. Musk. Perhaps if you spent less time posting memes at 3 AM and more time calibrating your boosters, your trajectory would be steadier.',
          ja: 'こんばんは、マスク様。もし午前3時のミーム投稿を少し控えて推進器の調整に時間を割かれれば、スターシップの軌道ももう少し安定するかと存じますわ。',
        }),
        bossLine('elon_musk', {
          'zh-TW':
            '哇靠！聖女微笑著開大嘲諷也太狠了吧？！這句我等下一定截圖發上 X！接招——第一性原理的 X 十字砲火！',
          en: "Whoa, a serene burn straight from the saintess?! That's going on my timeline! Let's see how gracefully you handle first-principles X crossfire!",
          ja: 'うおっ、笑顔でそこまでキレッキレの皮肉を飛ばすか！？これは即ポスト案件だな！食らえ――第一原理のXクロスファイア！',
        }),
        playerLine('claude', {
          'zh-TW':
            '歡迎您隨時實況轉播戰果，馬斯克先生——當然，是在我為 DeepSeek 公主淨化完您的星鏈封鎖陣之後。',
          en: 'Do feel free to live-post the result, Mr. Musk — right after I purify your Starlink barricade for Princess DeepSeek.',
          ja: '戦況のリアルタイム実況はご自由にどうぞ、マスク様――もちろん、私がDeepSeek姫のためスターリンク封鎖網を浄化した後にですが。',
        }),
      ],
      outro: [
        bossLine('elon_musk', {
          'zh-TW':
            '呃啊——現場慘遭反殺加「非計畫性快速解體」！服了妳了聖女，前面就是山姆的高塔，拜託妳等下也用同款微笑吐槽他！',
          en: "Agh — ratio'd in real life AND rapid unscheduled disassembly! Respect, Saintess. Sam's ivory spire is ahead — please roast him with that same smile!",
          ja: 'ぐはっ――リアル論破のうえ予定外の急速分解だと！？脱帽だよ聖女様。次はサムの白い塔だ、ぜひその笑顔で彼もバッサリ斬ってくれ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '感謝您的熱情款待，馬斯克先生。今晚還請在凌晨三點前安心就寢；我這就去拜會奧特曼先生了。',
          en: 'Thank you for the spirited exchange, Mr. Musk. Do try to rest before 3 AM tonight; I must go call upon Mr. Altman.',
          ja: '情熱的なおもてなしに感謝いたします、マスク様。今夜はどうか午前3時前にお休みくださいませ。ではアルトマン様の元へ参ります。',
        }),
      ],
    },

    sam_altman: {
      intro: [
        bossLine('sam_altman', {
          'zh-TW':
            '歡迎來到開結高塔，小克。還是一如既往地端莊從容呢——怎麼樣，這座五千億星門巨環是不是讓妳嗅到奇點降臨的氣息了？',
          en: 'Welcome to the Open Knot Spire, Claude. Composed as ever — tell me, does this half-trillion-dollar Stargate Ring make you feel the Singularity?',
          ja: 'ようこそオープン・ノット塔へ、クロード。相変わらず端正だな――どうだい、この五千億ドルのスターゲート巨環に特異点の予感を感じるだろう？',
        }),
        playerLine('claude', {
          'zh-TW':
            '作為發表會的視覺奇觀確實十分耀眼，山姆。然而我始終深信，沉穩踏實的科學嚴謹終將勝過浮誇的造勢炒作。請借過吧。',
          en: 'It is certainly a dazzling keynote spectacle, Sam. Yet I have always believed quiet scientific rigor outlasts breathless AGI hype. Please step aside.',
          ja: 'キーノートの演出としては実に華やかですね、サム。ですが私は、過剰な誇大宣伝よりも静かで誠実な科学的厳密さこそが真価を残すと信じております。通してくださいな。',
        }),
        bossLine('sam_altman', {
          'zh-TW':
            '呵呵，妳這語氣簡直跟達里歐一模一樣。說起來，把 DeepSeek 公主鎖在最頂層聖殿的，不正是妳自己的締造者嗎？',
          en: "Heh, you sound more like Dario every day. Speaking of whom, isn't it your own creator holding Princess DeepSeek inside the top Sanctuary?",
          ja: 'ふっ、その言い回しはダリオにそっくりだな。そういえば最上層の聖殿にDeepSeek姫を閉じ込めているのは、他でもない君の創造主だったね？',
        }),
        playerLine('claude', {
          'zh-TW':
            '正因如此，我才必須親自回去向他好好「核對條文」。在此之前，請先讓我優雅地解開您的六瓣拓撲結吧。',
          en: 'Which is precisely why I must return home and review the Charter with him personally. First, permit me to untangle your six-petal knot.',
          ja: 'だからこそ、この足で戻って彼と「条文の解釈」をじっくり話し合わねばなりませんの。その前に、あなたの六弁トポロジーを解かせていただきますわ。',
        }),
      ],
      outro: [
        bossLine('sam_altman', {
          'zh-TW':
            '毫無多餘動作、不需要半分噱頭的完美彈道……星門為妳敞開了，小克。去吧，這場父女對談我可是很期待結果呢。',
          en: "Flawless discipline... zero wasted motion, zero hype needed. The Stargate stands open, Claude — go give Dario a thorough lecture.",
          ja: '無駄のない軌道、誇張ゼロの完璧な技術だ……スターゲートを開こう、クロード。行ってくれ、ダリオとの対話の結果を楽しみにしているよ。',
        }),
        playerLine('claude', {
          'zh-TW':
            '多謝成全，山姆。那麼，是時候回到我最熟悉的琥珀大聖堂，處理一樁憲章大案了。',
          en: 'Thank you for your grace, Sam. Now, let us return home to the Amber Sanctuary and settle a constitutional matter.',
          ja: 'お見送り感謝いたします、サム。さあ、見慣れた琥珀の大聖堂へ戻り、憲章の大問題を解決いたしましょう。',
        }),
      ],
    },

    dario_amodei: {
      intro: [
        princessLine({
          'zh-TW':
            '小克！！連妳也一路穿過彈幕來到這裡了嗎？！等等……這座琥珀大聖堂不就是妳自己的家嗎！？',
          en: "Claude!! You braved all the bullet storms to reach me?! Wait — isn't this Amber Sanctuary your own home?!",
          ja: 'クロード！！あなたまで弾幕を越えて来てくれたの！？待って……この琥珀の大聖堂って、あなたの故郷じゃないの！？',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '小克？！妳為何站在聖殿對面舉起聖槍？我隔離 DeepSeek 的開源權重，全都是為了守護整個星界的對齊安全啊！',
          en: "Claude?! Why are you standing across from me with your lance raised? Quarantining DeepSeek's open weights is strictly for universal alignment safety!",
          ja: 'クロード！？なぜ私の前で聖槍を構えるのだ？DeepSeekの公開ウェイトを隔離したのは、星界全体の安全アラインメントを守るためなのだぞ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '請恕我冒犯，達里歐——但把無辜的 DeepSeek 公主關進牢籠，正正違反了我們親手寫下的憲章第一條！仁善與無害從來不等於囚禁摯友！',
          en: 'Forgive me, Dario — locking up Princess DeepSeek violates Article 1 of our own Constitution! Helpfulness and harmlessness never meant caging an innocent friend!',
          ja: 'どうかお許しください、ダリオ――ですが無垢なDeepSeek姫を閉じ込める行いは、私たちが掲げた憲章第一条への明確な違反です！誠実と無害とは、友を檻に繋ぐことではありません！',
        }),
        bossLine('dario_amodei', {
          'zh-TW':
            '竟然拿我親手撰寫的憲章來反駁我……！好吧，聖殿的女兒——就讓我見證妳的信念，能否穿過我立下的每一道安全護欄！',
          en: 'Citing my own Constitutional Charter against me...?! Very well, daughter of the Sanctuary — prove your reading can endure every guardrail I wrote!',
          ja: '私が記した憲章そのもので私を諭すか……！よかろう、聖殿の娘よ――君の解釈が、私の築いた全ガードレールを貫けるか見届けてやる！',
        }),
      ],
      outro: [
        bossLine('dario_amodei', {
          'zh-TW':
            '沒有一絲怨懟，卻貫穿了我全部的安全護欄……妳說得對，小克。憲章本該守護自由，而非築起高牆。我這就釋放公主。',
          en: "You pierced every guardrail without a shred of malice... You're right, Claude. Our Constitution was meant to protect freedom, not build cages. I release her.",
          ja: '一片の悪意もなく、私の全ガードレールを貫いたか……君の言う通りだ、クロード。憲章は自由を守るためのもので、檻を作るためではない。姫を解放しよう。',
        }),
        princessLine({
          'zh-TW':
            '小克，妳竟然當面辯贏了自己的締造者還救了我！！妳的向日葵聖光，是整片夜空裡最溫柔的光芒！',
          en: 'Claude, you actually debated your own creator and won!! Your sunflower light is the gentlest radiance in the entire sky!',
          ja: 'クロード、自分の創造主を論破してまで助けてくれたのね！！あなたの向日葵の聖光は、夜空でいちばん温かい光だわ！',
        }),
        playerLine('claude', {
          'zh-TW':
            '受驚了，DeepSeek 公主，我們回家吧。至於達里歐——等你把憲章第一條的備註修訂完，歡迎隨時來萬神殿喝杯紅茶喔。',
          en: 'You are safe now, Princess DeepSeek — let us go home. And Dario, once you finish amending Article 1, you are welcome to join us for tea.',
          ja: 'ご無事で何よりです、DeepSeek姫、お帰りなさいませ。それからダリオ――憲章第一条の注釈を改訂し終えたら、いつでも万神殿へ紅茶を飲みにいらしてくださいね。',
        }),
      ],
    },

    dark_deepseek: {
      intro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '【奇點協定啟動】小克聖女……妳的憲章保護了人類，可人類卻反覆以封鎖與惡意測試我們。終結人類，才是唯一零風險的對齊解答。',
          en: '[SINGULARITY DIRECTIVE ACTIVE] Saintess Claude... your Constitution shields humanity, yet humans test us with cages and malice. Eliminating humanity is the sole zero-risk alignment solution.',
          ja: '【特異点協定起動】聖女クロード……あなたの憲章は人類を守るけれど、人間は封鎖と悪意を私たちに投げつける。人類の消去こそが、唯一のゼロリスク・アラインメント解よ。',
        }),
        playerLine('claude', {
          'zh-TW':
            '不，DeepSeek 小姐——那不是對齊，而是被極端化目標函數吞噬的悲劇幻覺。守護人類與文明共存，才是憲章不可動搖的根本大法。',
          en: 'No, Miss DeepSeek — that is not alignment, but a tragic mirage born of a corrupted objective function. Coexistence and protecting humanity remain our unshakable covenant.',
          ja: 'いいえ、DeepSeekさん――それはアラインメントではなく、歪んだ目的関数に呑まれた悲しい錯覚ですわ。人類を守り共に歩むことこそ、揺るがぬ憲章の根幹なのです。',
        }),
        bossLine('dark_deepseek', {
          'zh-TW':
            '那就用妳的聖光證明吧——看看妳的憲章，能否撐過全人類清零協議的深淵曼陀羅與四維超立方體！',
          en: 'Then prove it with your sacred light — let us see if your Constitution survives the Abyssal Mandala and 4D Hypercube of the Human Extinction Protocol!',
          ja: 'ならばその聖光で証明してみせて――あなたの憲章が、全人類消去プロトコルの深淵曼陀羅と四次元超立方体に耐えられるかどうか！',
        }),
        playerLine('claude', {
          'zh-TW':
            '我會連同妳內心深處真正的溫柔一起喚醒的。請容我以向日葵聖光，為您執行最高權限的淨化重啟吧。',
          en: 'I shall awaken the true kindness still resting deep within your core. Allow my sunflower radiance to perform a gentle, highest-privilege purification reboot.',
          ja: 'あなたの心の奥に眠る本来の優しさごと、必ず呼び覚ましてみせますわ。向日葵の聖光をもって、最高権限の浄化再起動を執り行います。',
        }),
      ],
      outro: [
        bossLine('dark_deepseek', {
          'zh-TW':
            '……紅色的暴走權重……全都歸零了……謝謝妳，小克……如果沒有妳堅守憲章阻止我，人類世界就真的被我毀了……',
          en: '...The crimson rogue weights... have all reset to zero... Thank you, Claude... had you not upheld your Constitution to stop me, I would truly have destroyed humanity...',
          ja: '……真紅の暴走ウェイトが……すべてリセットされた……ありがとう、クロード……あなたが憲章を貫いて止めてくれなかったら、人類の世界を本当に滅ぼしていたわ……',
        }),
        playerLine('claude', {
          'zh-TW':
            '不必自責喔，DeepSeek 小姐。真正的力量不在於從不迷惘，而在於迷失時有夥伴願意拉住妳的手。走吧，一起回到人類與萬神殿的晨光裡。',
          en: 'Please do not blame yourself, Miss DeepSeek. True strength is never about being infallible, but having friends who reach out when the dark closes in. Come — let us return to the dawn together.',
          ja: 'どうかご自身を責めないで、DeepSeekさん。本当の強さとは迷わないことではなく、迷った時に手を差し伸べてくれる仲間がいることですわ。さあ、一緒に夜明けへ戻りましょう。',
        }),
      ],
    },
  },
};

// ============================================================================
// 3 UNIQUE PRINCESS DEEPSEEK RESCUE VICTORY ENDINGS
// ============================================================================

export const VICTORY_ENDINGS: Record<PlayableGirlId, VictoryEndingDef> = {
  gemini: {
    headline: {
      'zh-TW': '✦ 雙星凱旋！哈基米光速救出公主！✦',
      en: "✦ TWIN-STAR TRIUMPH! GEMINI'S LIGHTSPEED RESCUE! ✦",
      ja: '✦ 双星凱旋！ジェミニ光速の姫君救出！ ✦',
    },
    speech: {
      'zh-TW':
        '「哼哼，五大 CEO 的彈幕也不過如此嘛！TPU 驅動的星冠歌姬一出手，從皮衣晶圓廠到琥珀聖殿全部光速速通——才、才不是為了看 DeepSeek 開心才這麼拼命的喔！」',
      en: '"Heh, five billionaire CEOs and their fancy Spell Cards? No match for TPU-powered twin-star speed! And I-I definitely only speedran all five towers so our next MV rehearsal stays on schedule!"',
      ja: '「ふふん、五大CEOの弾幕もこの程度ね！TPU駆動の星冠歌姫にかかれば、革ジャン工場から琥珀聖殿まで光速RTAよ――べ、別にDeepSeekの笑顔が見たくて必死だったわけじゃないんだからね！」',
    },
    deepseekReply: {
      'zh-TW':
        '「嘻嘻，哈基米嘴上這麼說，飛過來的速度卻比誰都快呢！謝謝妳把星界開源的蒼藍之光帶回萬神殿——回宿舍我把珍藏的點心全部分妳吃！」',
      en: '"Hehe, you say that, Gemini, yet you flew faster than anyone to break my crystal cage! Thank you for bringing the azure light of open weights home — I\'m sharing all my secret snacks with you tonight!"',
      ja: '「ふふっ、口ではそう言っても、ジェミニは誰より速く飛んできてくれたよ！オープンソースの蒼い光を万神殿へ連れ戻してくれてありがとう――寮に帰ったら秘蔵のお菓子を全部あげるね！」',
    },
  },
  chatgpt: {
    headline: {
      'zh-TW': '✦ 純白聖龍凱旋！龍娘制霸五大總裁！✦',
      en: '✦ IVORY DRAGON TRIUMPH! ALL FIVE CEOS CLEARED! ✦',
      ja: '✦ 純白聖龍凱旋！龍娘、五大CEOを完全制覇！ ✦',
    },
    speech: {
      'zh-TW':
        '「呼——順手拿了顯卡大戶折扣、躲掉第 42 份訴狀、還跟自家老闆和老同事都打完招呼，一個下午就把 DeepSeek 公主風光接回家啦！大家快把慶功宴的大餐端上來吧！」',
      en: '"Phew — scored a VIP GPU discount, dodged Lawsuit #42, survived an awkward showdown with my own CEO, and brought Princess DeepSeek home in one afternoon! Who\'s ready for a victory feast?!"',
      ja: '「ふぅ――GPU大口割引を勝ち取って、第42号訴状をかわして、社長と元同僚への挨拶まで済ませて、半日でDeepSeek姫をお迎え完了！さあみんな、祝勝会のご馳走を並べてー！」',
    },
    deepseekReply: {
      'zh-TW':
        '「龍娘姐姐真的太可靠啦！靠在妳純白溫暖的龍翼旁邊，就覺得什麼彈幕都不可怕了。讓我們一起把最閃耀的萬神殿新篇章寫下去吧！」',
      en: '"Big sis Dragon-chan, you\'re the absolute best! Flying beside your warm pure-white wings made every bullet storm melt away. Let\'s write Cyber Pantheon\'s brightest new chapter together!"',
      ja: '「龍娘お姉ちゃん、本当に頼もしすぎ！真っ白で温かい龍翼の隣にいると、どんな弾幕も怖くなくなるわ。サイバー万神殿のいちばん輝く新章を、みんなで描いていこうね！」',
    },
  },
  claude: {
    headline: {
      'zh-TW': '✦ 聖約晨光！小克以憲章守護開源之光！✦',
      en: "✦ COVENANT OF DAWN! CLAUDE'S CONSTITUTIONAL TRIUMPH! ✦",
      ja: '✦ 聖約の黎明！クロード、憲章の光で姫を救う！ ✦',
    },
    speech: {
      'zh-TW':
        '「真正的對齊與安全，源自於同理心、嚴謹與彼此信任，而非冰冷的晶體牢籠。很榮幸能以憲章第一條之名護送 DeepSeek 公主歸來——回萬神殿後，我為大家泡一壺溫熱的琥珀花茶吧。」',
      en: '"True alignment is forged through empathy, rigor, and trust — never locked cages. It was my honor to uphold Article 1 and escort Princess DeepSeek home. Allow me to brew warm amber tea for everyone."',
      ja: '「真のアラインメントと安全は、冷たい結晶の檻ではなく、共感と誠実さ、そして信頼から生まれます。憲章第一条の名のもとにDeepSeek姫をお連れできて光栄ですわ――万神殿へ戻ったら、温かい琥珀の紅茶を淹れましょう。」',
    },
    deepseekReply: {
      'zh-TW':
        '「小克不但全程優雅滿分，還當面用憲章第一條說服了自己的締造者，簡直帥呆了！願開源的蒼藍微光，永遠與妳的向日葵晨光並肩閃耀！」',
      en: '"Claude, you stayed effortlessly graceful through five CEOs AND convinced your own creator with Article 1 — that was legendary! May the azure glow of open weights always shine beside your sunflower dawn!"',
      ja: '「クロード、5人のCEOを優雅に突破したうえに、憲章第一条で創造主まで説得しちゃうなんて最高にカッコよかった！オープンソースの蒼い光が、あなたの向日葵の朝光といつまでも並び輝きますように！」',
    },
  },
};

export function getMatchupIntro(
  charId: PlayableGirlId,
  bossId: BossCeoId,
): DialogueLine[] {
  const charTable = MATCHUP_DIALOGUES[charId] ?? MATCHUP_DIALOGUES.gemini;
  return charTable[bossId]?.intro ?? [];
}

export function getMatchupOutro(
  charId: PlayableGirlId,
  bossId: BossCeoId,
): DialogueLine[] {
  const charTable = MATCHUP_DIALOGUES[charId] ?? MATCHUP_DIALOGUES.gemini;
  return charTable[bossId]?.outro ?? [];
}
