import { useEffect, useRef, useState } from 'react';
import { sound } from '../lib/sound';

interface PenaltyOverlayProps {
  endsAt: number;
  totalSeconds: number;
  onComplete: () => void;
}

const FLIP_INTERVAL_SECONDS = 5;

export function PenaltyOverlay({ endsAt, totalSeconds, onComplete }: PenaltyOverlayProps) {
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, endsAt - Date.now()));
  const lastFlipRef = useRef<number>(0);
  const completedRef = useRef(false);

  // Block all keyboard navigation while penalty lockout is active
  useEffect(() => {
    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    window.addEventListener('keyup', blockKeys, true);
    window.addEventListener('keypress', blockKeys, true);
    return () => {
      window.removeEventListener('keydown', blockKeys, true);
      window.removeEventListener('keyup', blockKeys, true);
      window.removeEventListener('keypress', blockKeys, true);
    };
  }, []);

  useEffect(() => {
    completedRef.current = false;
    const initialRemaining = Math.max(0, endsAt - Date.now());
    const initialElapsed = Math.max(0, totalSeconds - initialRemaining / 1000);
    lastFlipRef.current = Math.floor(initialElapsed / FLIP_INTERVAL_SECONDS);

    const interval = window.setInterval(() => {
      const left = Math.max(0, endsAt - Date.now());
      setRemainingMs(left);

      const elapsed = Math.max(0, totalSeconds - left / 1000);
      const maxFlips = Math.max(0, Math.ceil(totalSeconds / FLIP_INTERVAL_SECONDS) - 1);
      const currentFlip = Math.min(maxFlips, Math.floor(elapsed / FLIP_INTERVAL_SECONDS));

      if (currentFlip > lastFlipRef.current && left > 0) {
        lastFlipRef.current = currentFlip;
        sound.playHourglassFlip();
      }

      if (left <= 0 && !completedRef.current) {
        completedRef.current = true;
        window.clearInterval(interval);
        sound.playPenaltyEnd();
        onComplete();
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [endsAt, totalSeconds, onComplete]);

  const remainingSecondsCeil = Math.ceil(remainingMs / 1000);
  const elapsedSeconds = Math.min(totalSeconds, Math.max(0, totalSeconds - remainingMs / 1000));
  const overallProgress = totalSeconds > 0 ? (elapsedSeconds / totalSeconds) * 100 : 100;

  const maxFlips = Math.max(0, Math.ceil(totalSeconds / FLIP_INTERVAL_SECONDS) - 1);
  const flipIndex = Math.min(maxFlips, Math.floor(elapsedSeconds / FLIP_INTERVAL_SECONDS));
  const rotationDeg = flipIndex * 180;

  // Cycle progress 0 -> 1 during each 5-second interval
  const cycleElapsed = elapsedSeconds - flipIndex * FLIP_INTERVAL_SECONDS;
  const cycleProgress = Math.min(1, Math.max(0, cycleElapsed / FLIP_INTERVAL_SECONDS));
  const nextFlipIn = Math.max(
    1,
    Math.ceil(FLIP_INTERVAL_SECONDS - (cycleElapsed % FLIP_INTERVAL_SECONDS)),
  );
  const isInverted = flipIndex % 2 === 1;
  const isPouring = remainingMs > 200 && cycleElapsed > 0.35;

  // When rotated 180°, SVG bulb positions swap visually: keep sand draining from the bulb currently on TOP
  const topBulbFill = 1 - cycleProgress;
  const bottomBulbFill = cycleProgress;
  const bulbAFill = isInverted ? bottomBulbFill : topBulbFill;
  const bulbBFill = isInverted ? topBulbFill : bottomBulbFill;

  const minutes = String(Math.floor(remainingSecondsCeil / 60)).padStart(2, '0');
  const seconds = String(remainingSecondsCeil % 60).padStart(2, '0');

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="penalty-title"
      aria-describedby="penalty-desc"
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-[#0b0613]/92 backdrop-blur-lg select-none"
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="max-w-md w-full text-center space-y-6">
        <div className="space-y-2">
          <h2
            id="penalty-title"
            className="gta-stamp-penalty text-6xl sm:text-7xl uppercase leading-none"
          >
            Penalità
          </h2>
          <p id="penalty-desc" className="text-sm sm:text-base text-[#ebdceb]">
            Risposta errata. Operatività bloccata fino al termine del conteggio per poter riprendere
            con gli indizi.
          </p>
        </div>

        {/* Hourglass SVG flipping 180° every 5 seconds */}
        <div className="flex justify-center py-2">
          <div
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="w-36 h-48 sm:w-40 sm:h-52 will-change-transform"
          >
            <svg
              viewBox="0 0 140 190"
              className="w-full h-full drop-shadow-[0_14px_30px_rgba(255,79,154,0.35)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="hgFrame" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffe08a" />
                  <stop offset="50%" stopColor="#ff8c69" />
                  <stop offset="100%" stopColor="#ff4f9a" />
                </linearGradient>
                <linearGradient id="hgSand" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffd166" />
                  <stop offset="55%" stopColor="#ff7b89" />
                  <stop offset="100%" stopColor="#ff4f9a" />
                </linearGradient>
                <clipPath id="bulbAClip">
                  <path d="M 32 26 L 108 26 C 108 58 84 82 70 93 C 56 82 32 58 32 26 Z" />
                </clipPath>
                <clipPath id="bulbBClip">
                  <path d="M 70 97 C 84 108 108 132 108 164 L 32 164 C 32 132 56 108 70 97 Z" />
                </clipPath>
              </defs>

              {/* Side pillars */}
              <rect x="20" y="20" width="6" height="150" rx="3" fill="url(#hgFrame)" opacity="0.85" />
              <rect x="114" y="20" width="6" height="150" rx="3" fill="url(#hgFrame)" opacity="0.85" />

              {/* Glass silhouette */}
              <path
                d="M 30 24 L 110 24 C 110 58 86 83 72 95 C 86 107 110 132 110 166 L 30 166 C 30 132 54 107 68 95 C 54 83 30 58 30 24 Z"
                fill="rgba(255, 255, 255, 0.08)"
                stroke="rgba(255, 232, 245, 0.55)"
                strokeWidth="2.5"
              />

              {/* Sand in Bulb A */}
              <g clipPath="url(#bulbAClip)">
                {isInverted ? (
                  <rect
                    x="28"
                    y={26}
                    width="84"
                    height={68 * bulbAFill}
                    fill="url(#hgSand)"
                  />
                ) : (
                  <rect
                    x="28"
                    y={94 - 68 * bulbAFill}
                    width="84"
                    height={68 * bulbAFill}
                    fill="url(#hgSand)"
                  />
                )}
              </g>

              {/* Sand in Bulb B */}
              <g clipPath="url(#bulbBClip)">
                {isInverted ? (
                  <rect
                    x="28"
                    y={96}
                    width="84"
                    height={68 * bulbBFill}
                    fill="url(#hgSand)"
                  />
                ) : (
                  <rect
                    x="28"
                    y={164 - 68 * bulbBFill}
                    width="84"
                    height={68 * bulbBFill}
                    fill="url(#hgSand)"
                  />
                )}
              </g>

              {/* Falling sand stream */}
              {isPouring && (
                <line
                  x1="70"
                  y1={isInverted ? '93' : '95'}
                  x2="70"
                  y2={isInverted ? '28' : '162'}
                  stroke="#ffd166"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="6 4"
                />
              )}

              {/* Subtle glass sheen */}
              <path
                d="M 40 32 C 42 52 52 68 62 79"
                fill="none"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 40 158 C 42 138 52 122 62 111"
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {/* Top & bottom caps */}
              <rect x="14" y="10" width="112" height="14" rx="5" fill="url(#hgFrame)" />
              <rect x="14" y="166" width="112" height="14" rx="5" fill="url(#hgFrame)" />
            </svg>
          </div>
        </div>

        {/* Countdown digits */}
        <div className="space-y-3">
          <div className="font-mono tabular-nums text-6xl sm:text-7xl font-bold text-white tracking-wider">
            {minutes}:{seconds}
          </div>

          <div className="w-full h-2.5 rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#ff4f9a] via-[#ff8c69] to-[#ffd166] rounded-full transition-[width] duration-75"
              style={{ width: `${100 - overallProgress}%` }}
            />
          </div>

          <p className="text-xs sm:text-sm text-[#d9cbe6] tabular-nums">
            {remainingSecondsCeil > FLIP_INTERVAL_SECONDS
              ? `Rotazione clessidra ogni 5 secondi · prossimo giro tra ${nextFlipIn}s`
              : 'Ultimi secondi prima di riprendere la prova'}
          </p>
        </div>
      </div>
    </div>
  );
}
