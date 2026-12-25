import React from 'react';
import type { DifficultyId, PlayableGirlId, ShotTypeId } from '../types/danmaku';

/**
 * Pure monochrome / champagne-gold / heroine-tinted ornate geometric mandalas.
 * Zero rainbows; designed to layer semi-transparently over dark marble temple surfaces.
 */

export const CharacterMandalaBg: React.FC<{ charId: PlayableGirlId }> = ({ charId }) => {
  if (charId === 'gemini') {
    // Gemini: Celestial Astrolabe & Twin-Star Compass Mandala
    return (
      <svg
        className="dk-ornate-bg dk-ornate-bg--char dk-ornate-bg--gemini"
        viewBox="0 0 360 480"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="dk-pat-gemini" width="48" height="48" patternUnits="userSpaceOnUse">
            <path
              d="M24 0 L48 24 L24 48 L0 24 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.65"
              strokeOpacity="0.28"
            />
            <circle cx="24" cy="24" r="2.2" fill="currentColor" fillOpacity="0.26" />
          </pattern>
        </defs>
        <rect width="360" height="480" fill="url(#dk-pat-gemini)" opacity="0.55" />
        <g transform="translate(180 176)" fill="none" stroke="currentColor">
          {/* Outer celestial astrolabe rings */}
          <circle r="138" strokeWidth="1.2" strokeOpacity="0.45" />
          <circle r="128" strokeWidth="0.7" strokeDasharray="4 6" strokeOpacity="0.5" />
          <circle r="102" strokeWidth="1" strokeOpacity="0.4" />
          <circle r="72" strokeWidth="0.8" strokeDasharray="2 5" strokeOpacity="0.45" />
          <circle r="44" strokeWidth="1" strokeOpacity="0.5" />
          {/* 8-point astral star compass */}
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 45})`}>
              <path
                d="M0 -132 L11 -42 L0 -18 L-11 -42 Z"
                strokeWidth="0.85"
                strokeOpacity="0.38"
                fill="currentColor"
                fillOpacity="0.06"
              />
              <line x1="0" y1="-138" x2="0" y2="-102" strokeWidth="1.1" strokeOpacity="0.5" />
              <circle cx="0" cy="-116" r="2.6" fill="currentColor" fillOpacity="0.45" />
            </g>
          ))}
          {/* Twin orbital ellipses */}
          <ellipse rx="134" ry="52" transform="rotate(-24)" strokeWidth="0.9" strokeOpacity="0.35" />
          <ellipse rx="134" ry="52" transform="rotate(24)" strokeWidth="0.9" strokeOpacity="0.35" />
          {/* Twin-star accents */}
          <path d="M-78 -62 l6 12 12 6 -12 6 -6 12 -6 -12 -12 -6 12 -6 z" fill="currentColor" fillOpacity="0.32" stroke="none" />
          <path d="M78 44 l5 10 10 5 -10 5 -5 10 -5 -10 -10 -5 10 -5 z" fill="currentColor" fillOpacity="0.28" stroke="none" />
        </g>
        {/* Corner temple filigree */}
        <path
          d="M16 42 L16 16 L42 16 M344 42 L344 16 L318 16 M16 438 L16 464 L42 464 M344 438 L344 464 L318 464"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeOpacity="0.45"
        />
      </svg>
    );
  }

  if (charId === 'chatgpt') {
    // ChatGPT: Imperial Dragon-Scale & Sacred Lotus Crest Mandala
    return (
      <svg
        className="dk-ornate-bg dk-ornate-bg--char dk-ornate-bg--chatgpt"
        viewBox="0 0 360 480"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="dk-pat-chatgpt" width="44" height="38" patternUnits="userSpaceOnUse">
            {/* Layered geometric imperial dragon scales */}
            <path
              d="M0 19 A22 19 0 0 1 44 19 M-22 38 A22 19 0 0 1 22 38 M22 38 A22 19 0 0 1 66 38"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              strokeOpacity="0.3"
            />
            <path
              d="M7 19 A15 12 0 0 1 37 19"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.5"
              strokeOpacity="0.2"
            />
          </pattern>
        </defs>
        <rect width="360" height="480" fill="url(#dk-pat-chatgpt)" opacity="0.65" />
        <g transform="translate(180 176)" fill="none" stroke="currentColor">
          {/* Sacred hexagonal dragon-crest & 12-petal lotus medallion */}
          <circle r="136" strokeWidth="1.2" strokeOpacity="0.45" />
          <circle r="122" strokeWidth="0.75" strokeDasharray="8 5" strokeOpacity="0.42" />
          <circle r="92" strokeWidth="1" strokeOpacity="0.38" />
          <circle r="54" strokeWidth="0.9" strokeOpacity="0.44" />
          {/* Interlocking hexagons */}
          <polygon
            points="0,-120 104,-60 104,60 0,120 -104,60 -104,-60"
            strokeWidth="0.95"
            strokeOpacity="0.38"
          />
          <polygon
            points="0,-120 104,-60 104,60 0,120 -104,60 -104,-60"
            transform="rotate(30)"
            strokeWidth="0.85"
            strokeOpacity="0.3"
          />
          {/* 12 lotus petals */}
          {Array.from({ length: 12 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 30})`}>
              <path
                d="M0 -92 Q14 -68 0 -46 Q-14 -68 0 -92 Z"
                strokeWidth="0.8"
                strokeOpacity="0.4"
                fill="currentColor"
                fillOpacity="0.06"
              />
              <circle cx="0" cy="-106" r="2.2" fill="currentColor" fillOpacity="0.42" />
            </g>
          ))}
        </g>
        <path
          d="M16 42 L16 16 L42 16 M344 42 L344 16 L318 16 M16 438 L16 464 L42 464 M344 438 L344 464 L318 464"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeOpacity="0.45"
        />
      </svg>
    );
  }

  // Claude: Saintess Sunburst Rose-Window & Cathedral Filigree Mandala
  return (
    <svg
      className="dk-ornate-bg dk-ornate-bg--char dk-ornate-bg--claude"
      viewBox="0 0 360 480"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern id="dk-pat-claude" width="44" height="56" patternUnits="userSpaceOnUse">
          {/* Gothic lancet arch lattice */}
          <path
            d="M0 56 L0 26 Q11 6 22 0 Q33 6 44 26 L44 56"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.65"
            strokeOpacity="0.26"
          />
          <circle cx="22" cy="24" r="3" fill="none" stroke="currentColor" strokeWidth="0.55" strokeOpacity="0.28" />
        </pattern>
      </defs>
      <rect width="360" height="480" fill="url(#dk-pat-claude)" opacity="0.6" />
      <g transform="translate(180 176)" fill="none" stroke="currentColor">
        {/* Cathedral sunflower rose window */}
        <circle r="138" strokeWidth="1.3" strokeOpacity="0.48" />
        <circle r="126" strokeWidth="0.7" strokeOpacity="0.38" />
        <circle r="96" strokeWidth="1.1" strokeOpacity="0.42" />
        <circle r="58" strokeWidth="0.9" strokeOpacity="0.46" />
        <circle r="24" strokeWidth="1" strokeOpacity="0.5" />
        {/* 16 sunburst rays & rose-window foils */}
        {Array.from({ length: 16 }).map((_, i) => (
          <g key={i} transform={`rotate(${i * 22.5})`}>
            <line x1="0" y1="-24" x2="0" y2="-136" strokeWidth="0.7" strokeOpacity="0.34" />
            <path
              d="M0 -126 Q9 -110 0 -96 Q-9 -110 0 -126 Z"
              strokeWidth="0.8"
              strokeOpacity="0.42"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {i % 2 === 0 && (
              <path
                d="M0 -94 L7 -60 L0 -32 L-7 -60 Z"
                strokeWidth="0.8"
                strokeOpacity="0.44"
                fill="currentColor"
                fillOpacity="0.08"
              />
            )}
          </g>
        ))}
      </g>
      <path
        d="M16 42 L16 16 L42 16 M344 42 L344 16 L318 16 M16 438 L16 464 L42 464 M344 438 L344 464 L318 464"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.45"
      />
    </svg>
  );
};

export const ShotPanelMandalaBg: React.FC = () => (
  <svg
    className="dk-ornate-bg dk-ornate-bg--shot-panel"
    viewBox="0 0 1200 420"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <pattern id="dk-pat-shot-brocade" width="52" height="52" patternUnits="userSpaceOnUse">
        <path
          d="M26 0 L52 26 L26 52 L0 26 Z M26 10 L42 26 L26 42 L10 26 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeOpacity="0.22"
        />
      </pattern>
    </defs>
    <rect width="1200" height="420" fill="url(#dk-pat-shot-brocade)" opacity="0.65" />
    {/* Centered Touhou-style octagonal spell-card magic circle */}
    <g transform="translate(600 210)" fill="none" stroke="currentColor">
      <circle r="186" strokeWidth="1.2" strokeOpacity="0.34" />
      <circle r="172" strokeWidth="0.8" strokeDasharray="6 6" strokeOpacity="0.32" />
      <circle r="126" strokeWidth="1" strokeOpacity="0.28" />
      <rect x="-126" y="-126" width="252" height="252" strokeWidth="0.9" strokeOpacity="0.28" />
      <rect
        x="-126"
        y="-126"
        width="252"
        height="252"
        transform="rotate(45)"
        strokeWidth="0.9"
        strokeOpacity="0.28"
      />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={i}
          x1="0"
          y1="-186"
          x2="0"
          y2="-126"
          transform={`rotate(${i * 30})`}
          strokeWidth="0.8"
          strokeOpacity="0.32"
        />
      ))}
    </g>
  </svg>
);

export const ShotCardCrestBg: React.FC<{ shotType: ShotTypeId }> = ({ shotType }) => (
  <svg
    className="dk-ornate-bg dk-ornate-bg--shot-card"
    viewBox="0 0 420 220"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <g transform="translate(348 110)" fill="none" stroke="currentColor">
      <circle r="86" strokeWidth="1" strokeOpacity="0.38" />
      <circle r="72" strokeWidth="0.7" strokeDasharray="3 5" strokeOpacity="0.36" />
      {shotType === 'A' ? (
        // Type A: Wide 8-point astral spread seal
        Array.from({ length: 8 }).map((_, i) => (
          <path
            key={i}
            d="M0 -84 L9 -24 L0 -10 L-9 -24 Z"
            transform={`rotate(${i * 45})`}
            strokeWidth="0.85"
            strokeOpacity="0.36"
            fill="currentColor"
            fillOpacity="0.06"
          />
        ))
      ) : (
        // Type B: Focused twin-diamond prism seal
        <>
          <polygon points="0,-84 48,0 0,84 -48,0" strokeWidth="1" strokeOpacity="0.4" fill="currentColor" fillOpacity="0.06" />
          <polygon points="0,-84 48,0 0,84 -48,0" transform="rotate(90)" strokeWidth="0.85" strokeOpacity="0.32" />
          <polygon points="0,-52 30,0 0,52 -30,0" transform="rotate(45)" strokeWidth="0.85" strokeOpacity="0.36" />
        </>
      )}
    </g>
  </svg>
);

export const DifficultyPanelMandalaBg: React.FC = () => (
  <svg
    className="dk-ornate-bg dk-ornate-bg--diff-panel"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <pattern id="dk-pat-temple-damask" width="72" height="72" patternUnits="userSpaceOnUse">
        <path
          d="M36 0 L72 36 L36 72 L0 36 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeOpacity="0.2"
        />
        <circle cx="36" cy="36" r="10" fill="none" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.18" />
        <circle cx="36" cy="36" r="2" fill="currentColor" fillOpacity="0.22" />
      </pattern>
    </defs>
    <rect width="1440" height="900" fill="url(#dk-pat-temple-damask)" opacity="0.55" />
    {/* Grand celestial temple seal centered behind difficulty cards */}
    <g transform="translate(720 450)" fill="none" stroke="currentColor">
      <circle r="390" strokeWidth="1.2" strokeOpacity="0.26" />
      <circle r="365" strokeWidth="0.8" strokeDasharray="8 10" strokeOpacity="0.25" />
      <circle r="290" strokeWidth="1" strokeOpacity="0.22" />
      <circle r="210" strokeWidth="0.8" strokeDasharray="3 7" strokeOpacity="0.24" />
      {Array.from({ length: 16 }).map((_, i) => (
        <g key={i} transform={`rotate(${i * 22.5})`}>
          <line x1="0" y1="-390" x2="0" y2="-290" strokeWidth="0.9" strokeOpacity="0.25" />
          <path
            d="M0 -358 L8 -310 L0 -292 L-8 -310 Z"
            strokeWidth="0.7"
            strokeOpacity="0.26"
            fill="currentColor"
            fillOpacity="0.04"
          />
        </g>
      ))}
    </g>
  </svg>
);

export const DifficultyCardMandalaBg: React.FC<{ diffId: DifficultyId }> = ({ diffId }) => {
  const petals = diffId === 'easy' ? 6 : diffId === 'normal' ? 8 : diffId === 'hard' ? 12 : 16;
  return (
    <svg
      className={`dk-ornate-bg dk-ornate-bg--diff-card dk-ornate-bg--diff-${diffId}`}
      viewBox="0 0 460 220"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g transform="translate(382 110)" fill="none" stroke="currentColor">
        <circle r="94" strokeWidth="1.1" strokeOpacity="0.38" />
        <circle r="80" strokeWidth="0.7" strokeDasharray="4 6" strokeOpacity="0.34" />
        <circle r="48" strokeWidth="0.85" strokeOpacity="0.36" />
        {Array.from({ length: petals }).map((_, i) => (
          <g key={i} transform={`rotate(${(i * 360) / petals})`}>
            <path
              d="M0 -92 L7 -46 L0 -22 L-7 -46 Z"
              strokeWidth="0.8"
              strokeOpacity="0.36"
              fill="currentColor"
              fillOpacity="0.06"
            />
          </g>
        ))}
      </g>
    </svg>
  );
};
