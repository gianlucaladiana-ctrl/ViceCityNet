import { useId } from 'react';

interface ViceCityLogoProps {
  title: string;
  className?: string;
}

/**
 * Hand-crafted condensed geometric lowercase glyph paths (x-height = 56, baseline = 56)
 * inspired by the stacked GTA VI emblem silhouette.
 */
const GLYPHS = {
  v: 'M 0 0 H 20.5 L 27 36 L 33.5 0 H 54 L 40.5 49.5 C 39.2 54 36.2 56 31.2 56 H 22.8 C 17.8 56 14.8 54 13.5 49.5 Z',
  i: 'M 0 -16 H 22 V -4 H 0 Z M 0 0 H 22 V 56 H 0 Z',
  iTight: 'M 0 -10.5 H 22 V -2.5 H 0 Z M 0 0 H 22 V 56 H 0 Z',
  c: 'M 14 0 H 49 V 17 H 21.5 C 19.8 17 19 17.8 19 19.5 V 36.5 C 19 38.2 19.8 39 21.5 39 H 49 V 56 H 14 C 5.5 56 0 50.5 0 42 V 14 C 0 5.5 5.5 0 14 0 Z',
  e: 'M 14 0 H 37 C 45.5 0 51 5.5 51 14 V 33 H 21 C 19.5 33 19 33.6 19 35 V 39 C 19 40.4 19.5 41 21 41 H 51 V 56 H 14 C 5.5 56 0 50.5 0 42 V 14 C 0 5.5 5.5 0 14 0 Z M 20.5 13 H 31.5 C 32.6 13 33.2 13.7 33.2 14.8 V 20.2 C 33.2 21.3 32.6 22 31.5 22 H 20.5 C 19.4 22 18.8 21.3 18.8 20.2 V 14.8 C 18.8 13.7 19.4 13 20.5 13 Z',
  t: 'M 4 -9 H 24 V 0 H 47 V 16 H 24 V 37 C 24 39 25 40 27 40 H 47 V 56 H 17 C 9 56 4 50.5 4 42 V 16 H 0 V 0 H 4 Z',
  n: 'M 0 0 H 37 C 45.5 0 52 5.5 52 14 V 56 H 32 V 19 C 32 17 31 16 29.5 16 H 22.5 C 21 16 20 17 20 19 V 56 H 0 Z',
  y: 'M 0 0 H 19 V 36.5 C 19 38.2 20 39 21.5 39 H 30.5 C 32 39 33 38.2 33 36.5 V 0 H 52 V 63 C 52 70.8 46.5 76 38.5 76 H 5 V 62 H 31 C 32.2 62 33 61.2 33 60 V 55 H 13.5 C 5.5 55 0 49.5 0 41.5 Z',
} as const;

const V_SHAPE = 'M 19 15 H 121 L 157 120 L 193 15 H 295 L 157 289 Z';
const I_SHAPE = 'M 308 15 H 401 V 289 H 308 Z';

function StackedWordmarkPaths() {
  return (
    <>
      {/* Row 1: vice (left-anchored across V and entering I) */}
      <g transform="translate(106, 50) scale(1.24, 1)">
        <path d={GLYPHS.v} />
        <path d={GLYPHS.i} transform="translate(57, 0)" />
        <path d={GLYPHS.c} transform="translate(82, 0)" />
        <path d={GLYPHS.e} transform="translate(134, 0)" fillRule="evenodd" />
      </g>

      {/* Row 2: city (shifted right across the I, matching the iconic stagger) */}
      <g transform="translate(154, 120) scale(1.24, 1)">
        <path d={GLYPHS.c} />
        <path d={GLYPHS.iTight} transform="translate(52, 0)" />
        <path d={GLYPHS.t} transform="translate(77, 0)" />
        <path d={GLYPHS.y} transform="translate(127, 0)" />
      </g>

      {/* Row 3: net (tucked snugly beneath cit, beside the descending tail of y) */}
      <g transform="translate(116, 188) scale(1.24, 1)">
        <path d={GLYPHS.n} />
        <path d={GLYPHS.e} transform="translate(55, 0)" fillRule="evenodd" />
        <path d={GLYPHS.t} transform="translate(109, 0)" />
      </g>
    </>
  );
}

function splitCustomLines(raw: string): { lines: string[]; roman: string } {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  const hasTrailingRoman = parts.length > 1 && /^[IVX]{1,4}$/i.test(parts[parts.length - 1]);
  const roman = hasTrailingRoman ? parts[parts.length - 1].toUpperCase() : 'VI';
  const words = hasTrailingRoman ? parts.slice(0, -1) : parts;

  if (words.length <= 3) {
    return { lines: words.map((w) => w.toLowerCase()), roman };
  }

  return {
    lines: [
      words.slice(0, Math.ceil(words.length / 3)).join(' ').toLowerCase(),
      words
        .slice(Math.ceil(words.length / 3), Math.ceil((words.length * 2) / 3))
        .join(' ')
        .toLowerCase(),
      words.slice(Math.ceil((words.length * 2) / 3)).join(' ').toLowerCase(),
    ],
    roman,
  };
}

export function ViceCityLogo({ title, className = '' }: ViceCityLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `vice-vi-grad-${uid}`;
  const shadowId = `vice-word-shadow-${uid}`;

  const normalized = title.trim().replace(/\s+/g, ' ').toLowerCase();
  const isDefaultViceTitle = normalized === 'vice city net vi';
  const custom = !isDefaultViceTitle ? splitCustomLines(title) : null;

  return (
    <div className={`inline-block select-none ${className}`}>
      <h1 className="sr-only">{title}</h1>
      <svg
        aria-hidden="true"
        viewBox="0 0 420 318"
        className="w-full h-auto overflow-visible drop-shadow-[0_14px_30px_rgba(12,4,24,0.82)]"
        role="img"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="78"
            y1="14"
            x2="352"
            y2="292"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#416ef5" />
            <stop offset="25%" stopColor="#7c6af5" />
            <stop offset="48%" stopColor="#d756d5" />
            <stop offset="68%" stopColor="#ff689d" />
            <stop offset="86%" stopColor="#ff955e" />
            <stop offset="100%" stopColor="#ffc350" />
          </linearGradient>

          <filter id={shadowId} x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#180121" floodOpacity="0.52" />
          </filter>
        </defs>

        {/* Double-outlined Roman numeral VI backdrop */}
        <g>
          <path
            d={V_SHAPE}
            fill="none"
            stroke="#22012e"
            strokeWidth="21"
            strokeLinejoin="miter"
            strokeMiterlimit="7"
          />
          <path
            d={I_SHAPE}
            fill="none"
            stroke="#22012e"
            strokeWidth="21"
            strokeLinejoin="miter"
            strokeMiterlimit="4"
          />

          <path
            d={V_SHAPE}
            fill="none"
            stroke="#ffffff"
            strokeWidth="10.5"
            strokeLinejoin="miter"
            strokeMiterlimit="7"
          />
          <path
            d={I_SHAPE}
            fill="none"
            stroke="#ffffff"
            strokeWidth="10.5"
            strokeLinejoin="miter"
            strokeMiterlimit="4"
          />

          <path d={V_SHAPE} fill={`url(#${gradId})`} />
          <path d={I_SHAPE} fill={`url(#${gradId})`} />
        </g>

        {/* Stacked heavy white foreground wordmark with fused deep-plum outline */}
        {isDefaultViceTitle ? (
          <g>
            <g
              filter={`url(#${shadowId})`}
              fill="#20012a"
              stroke="#20012a"
              strokeWidth="15.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <StackedWordmarkPaths />
            </g>
            <g fill="#ffffff">
              <StackedWordmarkPaths />
            </g>
          </g>
        ) : (
          <g filter={`url(#${shadowId})`} fontFamily="var(--font-display)">
            {custom!.lines.map((line, idx) => {
              const offsets = [
                { x: 112, y: 112 },
                { x: 152, y: 176 },
                { x: 124, y: 240 },
              ];
              const pos = offsets[idx] ?? { x: 124, y: 176 };
              const fontSize = line.length > 9 ? 52 : line.length > 6 ? 62 : 72;
              return (
                <text
                  key={`${line}-${idx}`}
                  x={pos.x}
                  y={pos.y}
                  fontSize={fontSize}
                  letterSpacing="-0.02em"
                  fill="#ffffff"
                  stroke="#20012a"
                  strokeWidth="16"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  {line}
                </text>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
