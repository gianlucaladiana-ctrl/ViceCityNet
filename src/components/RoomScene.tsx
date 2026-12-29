import { ArrowLeft, ArrowRight, Check, LockOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Challenge, Room, ROOM_IMAGE_MAP } from '../types/escape';

interface RoomSceneProps {
  room: Room;
  roomIndex: number;
  totalRooms: number;
  solvedIds: Set<string>;
  showClearedBanner: boolean;
  disabled: boolean;
  onSelectChallenge: (challenge: Challenge) => void;
  onPrevRoom: () => void;
  onNextRoom: () => void;
}

export function RoomScene({
  room,
  roomIndex,
  totalRooms,
  solvedIds,
  showClearedBanner,
  disabled,
  onSelectChallenge,
  onPrevRoom,
  onNextRoom,
}: RoomSceneProps) {
  const imageSrc =
    room.customImageUrl || ROOM_IMAGE_MAP[room.imageKey] || ROOM_IMAGE_MAP.city_highway;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  const solvedCount = room.challenges.filter((c) => solvedIds.has(c.id)).length;
  const allSolved = solvedCount === room.challenges.length && room.challenges.length > 0;
  const isLastRoom = roomIndex === totalRooms - 1;
  const progressPct = totalRooms > 0 ? Math.round(((roomIndex + (allSolved ? 1 : 0)) / totalRooms) * 100) : 0;

  return (
    <main className="min-h-screen w-full bg-[#0d0914] flex flex-col pt-14 sm:pt-15">
      {/* Subtle full-width journey bar across all rooms */}
      <div
        className="w-full h-1 bg-white/10 overflow-hidden"
        role="progressbar"
        aria-label="Avanzamento percorso stage"
        aria-valuenow={roomIndex + 1}
        aria-valuemin={1}
        aria-valuemax={totalRooms}
      >
        <div
          className="h-full bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] transition-[width] duration-300"
          style={{ width: `${Math.max(4, progressPct)}%` }}
        />
      </div>

      {/* Main interactive photorealistic room viewport */}
      <div className="relative flex-1 min-h-[390px] sm:min-h-[520px] w-full overflow-hidden bg-[#140c1f]">
        {!imgFailed ? (
          <img
            key={room.id}
            src={imageSrc}
            alt={`${room.location} — ${room.title}`}
            referrerPolicy="no-referrer"
            decoding="sync"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center contrast-[1.04] saturate-[1.04] select-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#231438] via-[#4a2159] to-[#8c3d5e]"
          />
        )}

        {/* Light edge-only framing gradient so room details remain vivid and razor-sharp */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0d0914]/78 to-transparent pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0d0914]/45 to-transparent pointer-events-none"
        />

        {/* Compact room header overlay (customizable position per stage or default top-left) */}
        {(() => {
          const hasCustomHeaderPos =
            typeof room.headerX === 'number' && typeof room.headerY === 'number';
          const hx = hasCustomHeaderPos ? Math.min(100, Math.max(0, room.headerX as number)) : 0;
          const hy = hasCustomHeaderPos ? Math.min(100, Math.max(0, room.headerY as number)) : 0;

          const card = (
            <div
              style={
                hasCustomHeaderPos
                  ? {
                      left: `${hx}%`,
                      top: `${hy}%`,
                      transform: `translate(-${hx}%, -${hy}%)`,
                    }
                  : undefined
              }
              className={`${
                hasCustomHeaderPos
                  ? 'absolute w-max max-w-[min(32rem,100%)]'
                  : 'inline-block max-w-lg'
              } bg-[#120b1d]/76 backdrop-blur-md border border-white/15 rounded-xl px-4 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)]`}
            >
              <p className="text-[11px] sm:text-xs font-medium text-[#ffd166] tabular-nums">
                Stage {String(roomIndex + 1).padStart(2, '0')} di{' '}
                {String(totalRooms).padStart(2, '0')}
                <span aria-hidden="true"> · </span>
                {room.location}
                <span aria-hidden="true"> · </span>
                {solvedCount}/{room.challenges.length} risolte
              </p>
              <h1 className="font-display text-xl sm:text-3xl tracking-wide text-white mt-0.5 leading-tight">
                {room.title}
              </h1>
              {room.intro && (
                <p className="hidden sm:block text-xs sm:text-sm text-[#efe8f7]/95 leading-snug mt-1">
                  {room.intro}
                </p>
              )}
            </div>
          );

          if (hasCustomHeaderPos) {
            return <div className="absolute inset-3 sm:inset-5 z-10 pointer-events-none">{card}</div>;
          }

          return (
            <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 pt-3.5 sm:pt-5 pointer-events-none">
              {card}
            </div>
          );
        })()}

        {/* Interactive hotspot markers positioned across the scene */}
        <div className="absolute inset-0 z-20">
          {room.challenges.map((challenge, idx) => {
            const solved = solvedIds.has(challenge.id);
            return (
              <button
                key={challenge.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectChallenge(challenge)}
                style={{ left: `${challenge.x}%`, top: `${challenge.y}%` }}
                aria-label={`Prova ${idx + 1}: ${challenge.label}${solved ? ' (completata)' : ''}`}
                className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline-none disabled:pointer-events-none"
              >
                <span className="relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12">
                  {!solved && (
                    <span
                      aria-hidden="true"
                      className="animate-hotspot-ring absolute inset-0 rounded-full bg-[#ffd166]/65"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -inset-1.5 rounded-full blur-md opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 ${
                      solved ? 'bg-emerald-400/45' : 'bg-[#ffd166]/50'
                    }`}
                  />
                  <span
                    className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-mono font-bold text-sm sm:text-base border-2 shadow-[0_8px_24px_rgba(13,9,20,0.85)] transition-all duration-200 group-hover:scale-110 group-focus-visible:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-[#ffd166]/60 ${
                      solved
                        ? 'bg-emerald-500 border-white text-[#071f15] group-hover:shadow-[0_0_18px_4px_rgba(52,211,153,0.42),0_8px_24px_rgba(13,9,20,0.85)]'
                        : 'bg-[#140c1f]/92 border-[#ffd166] text-[#ffd166] group-hover:bg-[#ffd166] group-hover:text-[#140c1f] group-hover:shadow-[0_0_20px_5px_rgba(255,209,102,0.48),0_8px_24px_rgba(13,9,20,0.85)]'
                    }`}
                  >
                    {solved ? (
                      <Check className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                </span>

                <span className="mt-1.5 px-2.5 py-0.5 rounded-md bg-[#120b1d]/92 border border-white/18 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.75)] opacity-95 group-hover:opacity-100 transition-opacity">
                  {challenge.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Transient GTA-style Mission Passed banner when room completes */}
        {showClearedBanner && allSolved && (
          <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none px-6">
            <div className="bg-[#110a1d]/84 backdrop-blur-md border border-[#ffd166]/40 rounded-2xl px-8 py-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.72)]">
              <p className="gta-stamp-gold text-4xl sm:text-6xl uppercase leading-none">
                Stage superato
              </p>
              <p className="text-sm sm:text-base text-white/95 font-medium mt-2">
                {isLastRoom
                  ? 'Tutti i controlli sbloccati. Avvia la fuga finale.'
                  : 'Accesso sbloccato verso il prossimo ambiente.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom control dock for reliable selection & room progression */}
      <section
        aria-label="Prove dello stage e navigazione"
        className="w-full bg-[#130c20] border-t border-white/12 px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {room.challenges.map((challenge, idx) => {
              const solved = solvedIds.has(challenge.id);
              return (
                <button
                  key={challenge.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectChallenge(challenge)}
                  className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] ${
                    solved
                      ? 'bg-emerald-500/14 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/20'
                      : 'bg-white/[0.05] border-white/15 text-white hover:bg-white/[0.12] hover:border-[#ffd166]/60'
                  }`}
                >
                  <span className="font-mono text-xs tabular-nums">
                    {solved ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    ) : (
                      `${idx + 1}.`
                    )}
                  </span>
                  <span>{challenge.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            {roomIndex > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={onPrevRoom}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Precedente</span>
              </button>
            )}

            <button
              type="button"
              disabled={disabled || !allSolved}
              onClick={onNextRoom}
              className={`inline-flex items-center gap-2 h-10 px-5 sm:px-6 rounded-xl text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                allSolved
                  ? 'bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] text-[#140c1f] hover:brightness-110 shadow-[0_8px_24px_rgba(255,92,151,0.35)] cursor-pointer'
                  : 'bg-white/[0.06] text-white/45 border border-white/10 cursor-not-allowed'
              }`}
            >
              {allSolved && <LockOpen className="w-4 h-4" aria-hidden="true" />}
              <span>
                {isLastRoom
                  ? allSolved
                    ? 'Completa fuga'
                    : `Risolvi ${room.challenges.length - solvedCount} per uscire`
                  : allSolved
                    ? 'Stage successivo'
                    : `Risolvi ${room.challenges.length - solvedCount} per proseguire`}
              </span>
              {allSolved && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
