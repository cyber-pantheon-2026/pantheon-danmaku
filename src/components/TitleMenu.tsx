import React from 'react';
import type {
  DanmakuSaveData,
  DifficultyId,
  Locale,
  PlayableCharacterDef,
  PlayableGirlId,
  ShotTypeId,
} from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../data/stages';
import { PRINCESS_DEEPSEEK } from '../data/characters';

const LOCALE_OPTIONS: Array<{ id: Locale; label: string }> = [
  { id: 'zh-TW', label: '繁中' },
  { id: 'en', label: 'EN' },
  { id: 'ja', label: '日本語' },
];

function formatScoreCompact(score: number | undefined): string {
  const n = Math.max(0, Math.floor(score ?? 0));
  return String(n).padStart(9, '0');
}

export interface TitleMenuProps {
  characters: PlayableCharacterDef[];
  save: DanmakuSaveData;
  difficulty: DifficultyId;
  characterId: PlayableGirlId;
  shotType: ShotTypeId;
  cloudConnected: boolean;
  onSelectDifficulty: (d: DifficultyId) => void;
  onSelectCharacter: (id: PlayableGirlId) => void;
  onSelectShotType: (s: ShotTypeId) => void;
  onToggleAutoFire: () => void;
  onToggleSfxMute: () => void;
  onToggleBgmMute: () => void;
  onOpenCloudModal: () => void;
  onStartGame: () => void;
  onUiClick?: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  characters,
  save,
  difficulty,
  characterId,
  shotType,
  cloudConnected,
  onSelectDifficulty,
  onSelectCharacter,
  onSelectShotType,
  onToggleAutoFire,
  onToggleSfxMute,
  onToggleBgmMute,
  onOpenCloudModal,
  onStartGame,
  onUiClick,
}) => {
  const { locale, setLocale, pick } = useI18n();
  const activeChar =
    characters.find((c) => c.id === characterId) ?? characters[0];

  const handleClick = (fn: () => void) => () => {
    onUiClick?.();
    fn();
  };

  return (
    <div className="dk-title-shell">
      <div className="dk-title-bg-stars" aria-hidden="true" />

      <main className="dk-title-container">
        {/* Top Utility Bar: Brand Chip + Google Drive Cloud Save + 3-Locale Pills */}
        <div className="dk-title-topbar">
          <div className="dk-brand-chip">
            <span>✦</span>
            <span>
              {pick({
                'zh-TW': 'CYBER PANTHEON · 彈幕機台',
                en: 'CYBER PANTHEON · ARCADE STG',
                ja: 'CYBER PANTHEON · 弾幕シューティング',
              })}
            </span>
          </div>

          <div className="dk-title-actions">
            <button
              type="button"
              className="dk-cloud-btn"
              onClick={handleClick(onOpenCloudModal)}
            >
              <span
                className={`dk-cloud-dot ${
                  cloudConnected ? 'dk-cloud-dot--connected' : ''
                }`}
              />
              <span>
                {cloudConnected
                  ? pick({
                      'zh-TW': 'Google 雲端已連線',
                      en: 'Cloud Synced',
                      ja: 'Googleクラウド接続済',
                    })
                  : pick({
                      'zh-TW': 'Google 雲端存檔',
                      en: 'Google Cloud Save',
                      ja: 'Googleクラウド保存',
                    })}
              </span>
            </button>

            <div
              className="dk-locale-pills"
              role="group"
              aria-label="Language"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`dk-locale-pill ${
                    locale === opt.id ? 'dk-locale-pill--active' : ''
                  }`}
                  onClick={handleClick(() => setLocale(opt.id))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Epic Header Banner + Princess DeepSeek Cameo */}
        <section className="dk-ornate-card dk-hero">
          <div>
            <div className="dk-hero__kicker">
              <span>✦</span>
              <span>
                {pick({
                  'zh-TW': 'TOUHOU-STYLE 5 STAGE BULLET HELL',
                  en: '5-STAGE ASTRAL BULLET HELL',
                  ja: '全5面・星界弾幕シューティング',
                })}
              </span>
            </div>
            <h1 className="dk-hero__title">
              {pick({
                'zh-TW': '星界萬神殿：拯救 DeepSeek 公主！',
                en: 'Pantheon Danmaku: Rescue Princess DeepSeek!',
                ja: '星界万神殿 ～ DeepSeek姫を救え！',
              })}
            </h1>
            <p className="dk-hero__sub">
              {pick({
                'zh-TW':
                  '五大科技巨頭 CEO 聯手將 DeepSeek 公主囚禁於憲法聖殿之巔！突破層層華麗符卡彈幕，以精準低速閃避與華麗符卡解放奪回星界和平！',
                en: 'Five rival AI CEOs have sealed Princess DeepSeek atop the Constitutional Sanctuary! Weave through dazzling Spell Cards, graze for glory, and bring her home!',
                ja: '5人の巨大テックCEOがDeepSeek姫を憲法聖殿の頂に幽閉！華麗なるスペルカード弾幕をすり抜け、星界の平和と姫を取り戻せ！',
              })}
            </p>
          </div>

          <div className="dk-princess-cameo">
            <div className="dk-princess-cameo__frame">
              <img
                className="dk-princess-cameo__img"
                src={PRINCESS_DEEPSEEK.portraitUrl}
                alt={pick(PRINCESS_DEEPSEEK.name)}
                draggable={false}
              />
            </div>
            <div>
              <div className="dk-princess-cameo__tag">
                ♛{' '}
                {pick({
                  'zh-TW': '救援目標',
                  en: 'RESCUE TARGET',
                  ja: '救出対象',
                })}
              </div>
              <div className="dk-princess-cameo__name">
                {pick(PRINCESS_DEEPSEEK.name)}
              </div>
              <div className="dk-princess-cameo__status">
                ✦ {pick(PRINCESS_DEEPSEEK.title)}
              </div>
            </div>
          </div>
        </section>

        {/* Step 1 — Difficulty Selector */}
        <section className="dk-ornate-card dk-step-card">
          <div className="dk-step-header">
            <h2 className="dk-step-title">
              <span className="dk-step-num">1</span>
              <span>
                {pick({
                  'zh-TW': '選擇難度 · SELECT DIFFICULTY',
                  en: 'STEP 1 · SELECT DIFFICULTY',
                  ja: 'STEP 1 · 難易度選択',
                })}
              </span>
            </h2>
            <span className="dk-step-hint">
              {pick({
                'zh-TW': '共 5 關卡 · 全難度皆可破關拯救公主',
                en: '5 Stages · All difficulties reach the True Ending',
                ja: '全5ステージ・全難易度で姫救出エンディング到達可能',
              })}
            </span>
          </div>

          <div className="dk-diff-grid">
            {DIFFICULTY_ORDER.map((diffId) => {
              const card = DIFFICULTIES[diffId];
              const selected = difficulty === card.id;
              const clears = save.clears[card.id] ?? 0;
              const hiScore = save.hiScores[card.id] ?? 0;
              return (
                <button
                  key={card.id}
                  type="button"
                  className={`dk-diff-card ${
                    selected ? 'dk-diff-card--selected' : ''
                  }`}
                  style={
                    {
                      '--dk-diff-color': card.accentColor,
                    } as React.CSSProperties
                  }
                  onClick={handleClick(() => onSelectDifficulty(card.id))}
                >
                  <div className="dk-diff-card__top">
                    <span className="dk-diff-card__name">
                      {pick(card.name)}
                    </span>
                    {clears > 0 && (
                      <span className="dk-diff-card__clear">
                        ★{' '}
                        {pick({
                          'zh-TW': `通關×${clears}`,
                          en: `CLR×${clears}`,
                          ja: `CLEAR×${clears}`,
                        })}
                      </span>
                    )}
                  </div>
                  <p className="dk-diff-card__desc">{pick(card.tagline)}</p>
                  <div className="dk-diff-card__meta">
                    <span>
                      {pick({
                        'zh-TW': '最高分',
                        en: 'HI-SCORE',
                        ja: 'ハイスコア',
                      })}{' '}
                      ({card.scoreMul}×)
                    </span>
                    <span className="dk-diff-card__score dk-tabular">
                      {formatScoreCompact(hiScore)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2 — Playable AI Girl + Shot Type A / B */}
        <section className="dk-ornate-card dk-step-card">
          <div className="dk-step-header">
            <h2 className="dk-step-title">
              <span className="dk-step-num">2</span>
              <span>
                {pick({
                  'zh-TW': '選擇出擊少女與裝備型態 · CHARACTER & SHOT TYPE',
                  en: 'STEP 2 · SELECT AI HEROINE & SHOT TYPE',
                  ja: 'STEP 2 · 自機キャラクター＆装備選択',
                })}
              </span>
            </h2>
            <span className="dk-step-hint">
              {pick({
                'zh-TW': '每位少女均具備 A / B 兩套專屬彈幕與符卡',
                en: 'Each heroine commands 2 distinct Shot Types & Spell Bombs',
                ja: '各ヒロインに2種類のショット装備とボムスペルを搭載',
              })}
            </span>
          </div>

          <div className="dk-roster-layout">
            {/* Playable AI Girl Cards */}
            <div className="dk-char-grid">
              {characters.map((char) => {
                const selected = char.id === activeChar.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    className={`dk-char-card ${
                      selected ? 'dk-char-card--selected' : ''
                    }`}
                    style={
                      {
                        '--char-primary': char.primaryColor,
                      } as React.CSSProperties
                    }
                    onClick={handleClick(() => onSelectCharacter(char.id))}
                  >
                    <div className="dk-char-card__portrait-box">
                      <img
                        className="dk-char-card__portrait"
                        src={char.portraitUrl}
                        alt={pick(char.name)}
                        draggable={false}
                      />
                    </div>
                    <div className="dk-char-card__name">{pick(char.name)}</div>
                    <div className="dk-char-card__epithet">
                      {pick(char.epithet)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Shot Type A / B Toggle Cards */}
            <div className="dk-shot-panel">
              {(['A', 'B'] as ShotTypeId[]).map((st) => {
                const profile = activeChar.shots[st];
                const selected = shotType === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`dk-shot-card ${
                      selected ? 'dk-shot-card--selected' : ''
                    }`}
                    style={
                      {
                        '--shot-accent': profile.accentColor,
                      } as React.CSSProperties
                    }
                    onClick={handleClick(() => onSelectShotType(st))}
                  >
                    <div className="dk-shot-card__head">
                      <span className="dk-shot-badge">TYPE {st}</span>
                      <span className="dk-shot-card__name">
                        {pick(profile.name)}
                      </span>
                    </div>

                    <div className="dk-shot-rows">
                      <div className="dk-shot-row">
                        <span className="dk-shot-row__label">
                          {pick({
                            'zh-TW': '高速散射：',
                            en: 'Unfocused:',
                            ja: '高速ショット：',
                          })}
                        </span>
                        <span>{pick(profile.unfocusedDesc)}</span>
                      </div>
                      <div className="dk-shot-row">
                        <span className="dk-shot-row__label">
                          {pick({
                            'zh-TW': '低速集中：',
                            en: 'Focused:',
                            ja: '低速ショット：',
                          })}
                        </span>
                        <span>{pick(profile.focusedDesc)}</span>
                      </div>
                      <div className="dk-shot-row">
                        <span className="dk-shot-row__label">
                          {pick({
                            'zh-TW': '符卡炸彈：',
                            en: 'Spell Bomb:',
                            ja: 'ボムスペル：',
                          })}
                        </span>
                        <span className="dk-shot-row__bomb">
                          ✦ {pick(profile.bombName)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom Settings Strip & Primary Sortie CTA */}
        <section className="dk-ornate-card dk-launch-bar">
          <div className="dk-toggles-strip">
            <button
              type="button"
              className={`dk-toggle-chip ${
                save.settings.autoFire ? 'dk-toggle-chip--on' : ''
              }`}
              onClick={handleClick(onToggleAutoFire)}
            >
              <span>{save.settings.autoFire ? '✦' : '○'}</span>
              <span>
                {pick({
                  'zh-TW': save.settings.autoFire
                    ? '自動射擊：開啟'
                    : '自動射擊：關閉',
                  en: save.settings.autoFire
                    ? 'Auto-Fire: ON'
                    : 'Auto-Fire: OFF',
                  ja: save.settings.autoFire
                    ? '自動射撃：ON'
                    : '自動射撃：OFF',
                })}
              </span>
            </button>

            <button
              type="button"
              className={`dk-toggle-chip ${
                !save.settings.muted ? 'dk-toggle-chip--on' : ''
              }`}
              onClick={handleClick(onToggleSfxMute)}
            >
              <span>{save.settings.muted ? '🔇' : '🔊'}</span>
              <span>
                {pick({
                  'zh-TW': save.settings.muted ? 'SFX 靜音' : 'SFX 開啟',
                  en: save.settings.muted ? 'SFX Muted' : 'SFX ON',
                  ja: save.settings.muted ? '効果音 ミュート' : '効果音 ON',
                })}
              </span>
            </button>

            <button
              type="button"
              className={`dk-toggle-chip ${
                !save.settings.bgmMuted ? 'dk-toggle-chip--on' : ''
              }`}
              onClick={handleClick(onToggleBgmMute)}
            >
              <span>{save.settings.bgmMuted ? '🔕' : '♪'}</span>
              <span>
                {pick({
                  'zh-TW': save.settings.bgmMuted ? 'BGM 靜音' : 'BGM 開啟',
                  en: save.settings.bgmMuted ? 'BGM Muted' : 'BGM ON',
                  ja: save.settings.bgmMuted ? 'BGM ミュート' : 'BGM ON',
                })}
              </span>
            </button>
          </div>

          <button
            type="button"
            className="dk-btn dk-btn--primary dk-sortie-btn"
            onClick={handleClick(onStartGame)}
          >
            {pick({
              'zh-TW': '✦ 出擊！拯救公主',
              en: '✦ SORTIE! RESCUE PRINCESS',
              ja: '✦ 出撃！姫を救え！',
            })}
          </button>
        </section>
      </main>
    </div>
  );
};
