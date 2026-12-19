import React, { memo, useEffect, useRef, useState } from 'react';
import type { CutInEvent } from '../types/danmaku';
import { useI18n } from '../i18n/I18nContext';

const CUTIN_DURATION_MS = 1350;

export interface SpellCutInProps {
  cutIn: CutInEvent | null;
}

/**
 * Non-blocking (~1.35s) diagonal anime semi-transparent Spell Card Cut-In.
 * Works for BOTH Player Bomb Spell Cards and CEO Boss Spell Card Declarations.
 * Strictly `pointer-events: none` so live danmaku combat remains unobstructed.
 */
export const SpellCutIn = memo(function SpellCutIn({ cutIn }: SpellCutInProps) {
  const { pick } = useI18n();
  const lastSeqRef = useRef<number>(0);
  const [active, setActive] = useState<CutInEvent | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!cutIn || cutIn.seq <= 0) return;
    if (cutIn.seq === lastSeqRef.current) return;
    lastSeqRef.current = cutIn.seq;
    setImgFailed(false);
    setActive(cutIn);

    const timer = window.setTimeout(() => {
      setActive((cur) => (cur && cur.seq === cutIn.seq ? null : cur));
    }, CUTIN_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [cutIn]);

  if (!active) return null;

  const isBoss = active.side === 'boss';
  const showPortrait = Boolean(active.portraitUrl) && !imgFailed;

  const styleVars = {
    '--cutin-color': active.color || (isBoss ? '#e11d48' : '#7c3aed'),
    '--cutin-accent': active.accent || '#fae3aa',
  } as React.CSSProperties;

  return (
    <div
      key={active.seq}
      className={`dk-cutin ${isBoss ? 'dk-cutin--boss' : 'dk-cutin--player'}`}
      style={styleVars}
      aria-hidden="true"
    >
      <div className="dk-cutin__flash" />
      <div className="dk-cutin__band">
        <div className="dk-cutin__speedlines" />
        <div className="dk-cutin__inner">
          <div className="dk-cutin__portrait-wrap">
            {showPortrait ? (
              <img
                className="dk-cutin__portrait"
                src={active.portraitUrl}
                alt=""
                draggable={false}
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="dk-cutin__boss-crest">
                {isBoss ? '❖' : '✦'}
              </div>
            )}
          </div>

          <div className="dk-cutin__text">
            <div className="dk-cutin__eyebrow">
              {isBoss
                ? pick({
                    'zh-TW': '✦ BOSS 符卡宣言 · SPELL CARD ✦',
                    en: '✦ BOSS SPELL CARD DECLARATION ✦',
                    ja: '✦ ボス スペルカード宣言 ✦',
                  })
                : pick({
                    'zh-TW': '✦ 符卡解放 · SPELL BURST ✦',
                    en: '✦ SPELL CARD RELEASE ✦',
                    ja: '✦ スペルカード発動 ✦',
                  })}
            </div>
            <div className="dk-cutin__title">{pick(active.name)}</div>
            <div className="dk-cutin__sub">{pick(active.title)}</div>
          </div>
        </div>
      </div>
    </div>
  );
});
