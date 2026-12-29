import { ArrowRight, Play, RotateCcw } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { EscapeRoomConfig, HERO_IMAGE_URL } from '../types/escape';
import { ViceCityLogo } from './ViceCityLogo';

interface TitleScreenProps {
  config: EscapeRoomConfig;
  isCustomSession: boolean;
  sessionLoading: boolean;
  masterSyncing?: boolean;
  sessionNotFound: boolean;
  hasSavedProgress: boolean;
  initialPlayerName: string;
  onStartNew: (playerName: string) => void;
  onResume: () => void;
  onUseDefault: () => void;
}

export function TitleScreen({
  config,
  isCustomSession,
  sessionLoading,
  masterSyncing = false,
  sessionNotFound,
  hasSavedProgress,
  initialPlayerName,
  onStartNew,
  onResume,
  onUseDefault,
}: TitleScreenProps) {
  const [name, setName] = useState(initialPlayerName);
  const [bgFailed, setBgFailed] = useState(false);
  const heroSrc = config.customHeroImageUrl || HERO_IMAGE_URL;

  useEffect(() => {
    setBgFailed(false);
  }, [heroSrc]);

  const totalChallenges = config.rooms.reduce((sum, r) => sum + r.challenges.length, 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onStartNew(name.trim() || 'Squadra Reti');
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-end bg-[#110a1d]">
      {/* Full-bleed crisp weapon-free GTA VI key art derived directly from image.png */}
      {!bgFailed ? (
        <img
          src={heroSrc}
          alt="VICE CITY NET VI — Immagine di copertina"
          referrerPolicy="no-referrer"
          decoding="sync"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[66%_25%] sm:object-[60%_28%] lg:object-[center_26%] contrast-[1.05] saturate-[1.07] select-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#2a1746] via-[#8b3a72] to-[#f4976c]"
        />
      )}

      {/* Localized scrim behind the lower-left typography only so protagonists & sky stay tack-sharp */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0e0818]/86 via-[#0e0818]/32 via-42% to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0d0914]/90 via-[#0d0914]/15 via-38% to-transparent"
      />

      {/* Foreground content anchored bottom-left so subjects stay framed and vivid */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pt-20 pb-8 sm:pb-10">
        <div className="max-w-md lg:max-w-lg space-y-4">
          {/* GTA VI inspired stacked emblem lockup */}
          <div>
            <ViceCityLogo
              title={config.title}
              className="w-[230px] sm:w-[280px] lg:w-[316px]"
            />
            <p className="relative mt-2.5 text-base sm:text-lg font-semibold text-[#fff7ee] drop-shadow-[0_2px_12px_rgba(13,9,20,0.98)] max-w-md">
              {config.subtitle || 'La Città delle Reti · Escape Room'}
            </p>
          </div>

          <p className="text-sm sm:text-[15px] leading-relaxed text-[#f2ebf9] max-w-md drop-shadow-[0_2px_8px_rgba(13,9,20,0.96)]">
            Attraversa {config.rooms.length} ambienti di VICE CITY NET VI, apri le prove e risolvi
            gli enigmi su router, switch, indirizzi IP, subnet mask, MAC, DHCP, NAT, Client-Server,
            P2P e protocolli TCP/IP. Ogni errore blocca il sistema per {config.penaltySeconds}{' '}
            secondi.
          </p>

          {sessionLoading && (
            <p className="text-sm font-medium text-[#ffd166] drop-shadow">
              Caricamento della sessione condivisa dal docente in corso…
            </p>
          )}

          {sessionNotFound && (
            <div className="bg-[#1b1128]/92 border border-[#ff6b9d]/40 rounded-xl p-4 space-y-2">
              <p className="text-sm text-[#ffe3ed]">
                Il link della sessione non è stato trovato o è stato rimosso dal docente. Stai
                visualizzando la versione standard.
              </p>
              <button
                type="button"
                onClick={onUseDefault}
                className="text-xs font-semibold text-[#ffd166] hover:underline cursor-pointer"
              >
                Rimuovi parametro dal link
              </button>
            </div>
          )}

          {/* Start form */}
          <form onSubmit={handleSubmit} className="space-y-3 max-w-md">
            <div>
              <label htmlFor="player-name" className="sr-only">
                Nome studente o squadra
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome studente o squadra (opzionale)"
                className="w-full h-11 px-4 rounded-xl bg-[#140d21]/88 border border-white/25 text-white placeholder:text-white/60 text-sm sm:text-base backdrop-blur-md focus:outline-none focus:border-[#ffd166] focus:ring-2 focus:ring-[#ffd166]/35 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={sessionLoading || masterSyncing}
                className="inline-flex items-center justify-center gap-2.5 h-11 px-7 rounded-xl bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 active:scale-[0.99] text-[#140c1f] font-bold text-base shadow-[0_10px_28px_rgba(255,92,151,0.4)] transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{hasSavedProgress ? 'Nuova partita' : 'Inizia missione'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {hasSavedProgress && (
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#140d21]/88 hover:bg-[#24183a] text-white border border-white/25 text-sm font-semibold backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
                >
                  <RotateCcw className="w-4 h-4 text-[#ffd166]" aria-hidden="true" />
                  <span>Riprendi</span>
                </button>
              )}
            </div>
          </form>

          {/* Quiet unboxed metadata line */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#efe7f8] tabular-nums drop-shadow-[0_1px_6px_rgba(13,9,20,0.95)] pt-0.5">
            <span>{config.rooms.length} stage</span>
            <span aria-hidden="true">·</span>
            <span>{totalChallenges} prove</span>
            <span aria-hidden="true">·</span>
            <span>Penalità {config.penaltySeconds}s per errore</span>
            {isCustomSession && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#ffd166] font-medium">Sessione docente attiva</span>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
