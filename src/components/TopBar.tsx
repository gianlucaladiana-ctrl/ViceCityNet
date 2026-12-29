import { BookOpen, GraduationCap, Home, Music, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { SCHOOL_LOGO_URL } from '../types/escape';

interface TopBarProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onGoHome: () => void;
  onOpenTeacher?: () => void;
  onOpenStudySheet?: () => void;
  centerSummary?: string;
  showHomeButton?: boolean;
  disabled?: boolean;
}

export function TopBar({
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  onGoHome,
  onOpenTeacher,
  onOpenStudySheet,
  centerSummary,
  showHomeButton = false,
  disabled = false,
}: TopBarProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <header className="print:hidden fixed top-0 inset-x-0 z-40 px-3 sm:px-6 py-2.5 pointer-events-none">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Compact school logo top-left */}
        <button
          type="button"
          disabled={disabled}
          onClick={onGoHome}
          aria-label="Torna alla pagina iniziale ITET de Viti de Marco"
          className="pointer-events-auto shrink-0 bg-white/95 hover:bg-white rounded-md px-2 py-1 shadow-[0_4px_16px_rgba(13,9,20,0.45)] transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] cursor-pointer disabled:opacity-60"
        >
          {!logoFailed ? (
            <img
              src={SCHOOL_LOGO_URL}
              alt="ITET de Viti de Marco - Triggiano Valenzano"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-5 sm:h-6 w-auto object-contain block"
            />
          ) : (
            <span className="text-[11px] sm:text-xs font-bold text-[#2b4c7e] whitespace-nowrap px-0.5">
              ITET de Viti de Marco
            </span>
          )}
        </button>

        {/* Zone 2: Clean session status text (desktop) */}
        <div className="hidden lg:flex items-center justify-center min-w-0">
          {centerSummary && (
            <p className="text-xs sm:text-sm font-medium text-white/95 tracking-wide tabular-nums truncate drop-shadow-[0_2px_10px_rgba(13,9,20,0.95)] bg-[#140c1f]/70 backdrop-blur-md px-3.5 py-1.5 rounded-lg border border-white/10">
              {centerSummary}
            </p>
          )}
        </div>

        {/* Zone 3: Essential single-line controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={onToggleMusic}
            aria-pressed={musicEnabled}
            aria-label={
              musicEnabled ? 'Disattiva musica di sottofondo' : 'Attiva musica di sottofondo'
            }
            className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg bg-[#140c1f]/80 hover:bg-[#1f1430] border backdrop-blur-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] ${
              musicEnabled ? 'text-white border-white/18' : 'text-white/65 border-white/10'
            }`}
          >
            <span className="relative inline-flex items-center justify-center w-4 h-4" aria-hidden="true">
              <Music className={`w-4 h-4 ${musicEnabled ? 'text-[#ff85ae]' : 'text-white/50'}`} />
              {!musicEnabled && (
                <span className="absolute w-[18px] h-[1.75px] bg-white/75 -rotate-45 rounded-full" />
              )}
            </span>
            <span className={`hidden sm:inline ${musicEnabled ? '' : 'line-through decoration-white/60'}`}>
              Musica
            </span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Disattiva effetti sonori' : 'Attiva effetti sonori'}
            className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg bg-[#140c1f]/80 hover:bg-[#1f1430] border backdrop-blur-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] ${
              soundEnabled ? 'text-white border-white/18' : 'text-white/65 border-white/10'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#ffd166]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/50" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Audio' : 'Muto'}</span>
          </button>

          {onOpenStudySheet && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenStudySheet}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg bg-[#140c1f]/80 hover:bg-[#1f1430] text-white border border-white/15 backdrop-blur-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
            >
              <BookOpen className="w-4 h-4 text-[#ff85ae]" aria-hidden="true" />
              <span className="hidden sm:inline">Ripasso</span>
            </button>
          )}

          {showHomeButton && (
            <button
              type="button"
              disabled={disabled}
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg bg-[#140c1f]/80 hover:bg-[#1f1430] text-white border border-white/15 backdrop-blur-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          )}

          {onOpenTeacher && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenTeacher}
              className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-lg bg-[#140c1f]/85 hover:bg-[#231738] text-white border border-white/20 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
            >
              <GraduationCap className="w-4 h-4 text-[#ff85ae]" aria-hidden="true" />
              <span>Area docente</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
