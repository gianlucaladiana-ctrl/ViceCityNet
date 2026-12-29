import { Award, CheckCircle2, Home, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatItalianDateShort, getDiplomaOutcome } from '../lib/diplomaPdf';
import { EscapeRoomConfig, GameProgress, ROOM_IMAGE_MAP } from '../types/escape';
import { DiplomaModal } from './DiplomaModal';

interface VictoryScreenProps {
  config: EscapeRoomConfig;
  progress: GameProgress;
  onPlayAgain: () => void;
  onGoHome: () => void;
}

export function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VictoryScreen({
  config,
  progress,
  onPlayAgain,
  onGoHome,
}: VictoryScreenProps) {
  const [diplomaOpen, setDiplomaOpen] = useState(false);

  const completedTimestamp = progress.finishedAt ?? Date.now();
  const completedAt = useMemo(() => new Date(completedTimestamp), [completedTimestamp]);
  const elapsedSeconds = Math.max(1, Math.round((completedTimestamp - progress.startedAt) / 1000));
  const elapsedFormatted = formatDuration(elapsedSeconds);
  const totalChallenges = config.rooms.reduce((sum, r) => sum + r.challenges.length, 0);
  const finalOutcome = getDiplomaOutcome(progress.mistakes, progress.hintsUsedIds.length);

  return (
    <>
      <main
        className={`relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 sm:px-8 pt-24 pb-12 ${
          diplomaOpen ? 'print:hidden' : ''
        }`}
      >
        <img
          src={
            config.rooms[config.rooms.length - 1]?.customImageUrl ||
            ROOM_IMAGE_MAP.penthouse_exit
          }
          alt="Attico panoramico VICE CITY NET VI al tramonto"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center contrast-[1.04] saturate-[1.04] select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#0d0914]/72 backdrop-blur-[2px]"
        />

        <div className="relative z-10 w-full max-w-3xl bg-[#161024]/94 border border-white/15 rounded-2xl p-6 sm:p-10 space-y-7 shadow-[0_24px_70px_rgba(0,0,0,0.7)]">
          <div className="space-y-2 text-center">
            <p className="text-sm font-medium text-[#ffd166] tabular-nums">
              {config.title} · {progress.playerName} · {formatItalianDateShort(completedAt)}
            </p>
            <h1 className="gta-stamp-gold text-5xl sm:text-7xl uppercase leading-none text-balance">
              Missione completata
            </h1>
            <p className="text-sm sm:text-base text-[#e3daf0] max-w-xl mx-auto pt-1">
              Hai superato tutti i {config.rooms.length} stage e risolto correttamente tutte le{' '}
              {totalChallenges} prove sulle Reti di calcolatori.
            </p>
          </div>

          {/* Clean 5-column unboxed metrics row separated by hairlines */}
          <div className="space-y-2 border-y border-white/12 py-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-white/12">
              <div className="px-3 py-2 text-center">
                <p className="text-xs text-[#cfc3e3]">Tempo totale</p>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-1">
                  {elapsedFormatted}
                </p>
              </div>
              <div className="px-3 py-2 text-center">
                <p className="text-xs text-[#cfc3e3]">Errori</p>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-1">
                  {progress.mistakes}
                </p>
              </div>
              <div className="px-3 py-2 text-center">
                <p className="text-xs text-[#cfc3e3]">Penalità</p>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-1">
                  {formatDuration(progress.totalPenaltySeconds)}
                </p>
              </div>
              <div className="px-3 py-2 text-center">
                <p className="text-xs text-[#cfc3e3]">Indizi usati</p>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white mt-1">
                  {progress.hintsUsedIds.length}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 px-3 py-2 text-center">
                <p className="text-xs text-[#ffd166]">Valutazione</p>
                <p className="font-mono text-xl sm:text-2xl font-bold text-[#ffd166] mt-1">
                  {finalOutcome}
                </p>
              </div>
            </div>
            <p className="text-center text-[11px] text-[#bfb2d4]">
              La valutazione finale tiene conto sia degli errori commessi sia degli indizi utilizzati.
            </p>
          </div>

          {/* Completed rooms list (scrollable for 14-room layout) */}
          <ul className="divide-y divide-white/8 max-h-56 overflow-y-auto pr-1">
            {config.rooms.map((room, idx) => (
              <li
                key={room.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="font-medium text-white truncate">
                    {String(idx + 1).padStart(2, '0')}. {room.title}
                  </span>
                  <span className="hidden sm:inline text-xs text-[#bfb2d4] truncate">
                    · {room.topic}
                  </span>
                </div>
                <span className="text-xs font-mono tabular-nums text-emerald-300 shrink-0">
                  {room.challenges.length}/{room.challenges.length}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setDiplomaOpen(true)}
              className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 text-[#140c1f] font-bold text-sm sm:text-base shadow-[0_10px_28px_rgba(255,92,151,0.38)] cursor-pointer whitespace-nowrap"
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Diploma finale PDF</span>
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/18 font-semibold text-sm sm:text-base cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 text-[#ffd166]" aria-hidden="true" />
              <span>Gioca di nuovo</span>
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.13] text-white border border-white/15 font-semibold text-sm sm:text-base cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Torna alla home</span>
            </button>
          </div>
        </div>
      </main>

      {diplomaOpen && (
        <DiplomaModal
          initialStudentName={progress.playerName}
          gameTitle={config.title}
          subtitle={config.subtitle}
          elapsedFormatted={elapsedFormatted}
          completedAt={completedAt}
          totalRooms={config.rooms.length}
          totalChallenges={totalChallenges}
          mistakes={progress.mistakes}
          hintsUsed={progress.hintsUsedIds.length}
          onClose={() => setDiplomaOpen(false)}
        />
      )}
    </>
  );
}
