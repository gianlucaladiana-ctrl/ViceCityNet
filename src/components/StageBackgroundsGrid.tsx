import { ArrowUpRight, Loader2, RotateCcw, Upload } from 'lucide-react';
import { HERO_IMAGE_URL, Room, ROOM_IMAGE_MAP } from '../types/escape';
import { HERO_BG_SLOT } from '../lib/roomsService';

interface StageBackgroundsGridProps {
  heroImageUrl: string;
  rooms: Room[];
  busySlots: Record<string, boolean>;
  isAdmin: boolean;
  isPublished: boolean;
  onPickImage: (slotId: string) => void;
  onRestoreImage: (slotId: string) => void;
  onEditStageQuestions: (roomIndex: number) => void;
}

export function StageBackgroundsGrid({
  heroImageUrl,
  rooms,
  busySlots,
  isAdmin,
  isPublished,
  onPickImage,
  onRestoreImage,
  onEditStageQuestions,
}: StageBackgroundsGridProps) {
  const customizedCount = rooms.filter((r) => Boolean(r.customImageUrl)).length;
  const heroBusy = Boolean(busySlots[HERO_BG_SLOT]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold text-white">
            Sfondi di copertina e dei {rooms.length} stage
          </h2>
          <p className="text-xs sm:text-sm text-[#cfc3e3] max-w-2xl">
            {isPublished || isAdmin
              ? 'Carica un’immagine JPG, PNG o WebP per sostituire definitivamente lo sfondo precedente di qualsiasi stage. Ogni immagine viene salvata singolarmente in alta definizione senza limiti sul numero di stage modificabili.'
              : 'Carica un’immagine JPG, PNG o WebP per ogni stage che vuoi personalizzare. Clicca “Salva e crea link” in alto per renderle definitive.'}
          </p>
        </div>
        <p className="text-xs text-[#ffd166] font-medium tabular-nums shrink-0">
          {customizedCount} di {rooms.length} stage personalizzati
        </p>
      </div>

      {/* Opening cover card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#161024] border border-white/12 rounded-2xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="relative w-full sm:w-48 aspect-video rounded-xl overflow-hidden border border-white/15 bg-[#0d0914] shrink-0">
            <img
              src={heroImageUrl || HERO_IMAGE_URL}
              alt="Anteprima copertina iniziale"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {heroBusy && (
              <div className="absolute inset-0 bg-[#0d0914]/75 backdrop-blur-[2px] flex items-center justify-center gap-2 text-xs font-semibold text-white">
                <Loader2 className="w-4 h-4 animate-spin text-[#ffd166]" aria-hidden="true" />
                <span>Salvataggio…</span>
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-sm sm:text-base font-semibold text-white">Copertina iniziale</p>
            <p className="text-xs text-[#bfb2d4]">
              {heroImageUrl
                ? 'Sfondo personalizzato attivo (sostituisce la copertina predefinita).'
                : 'Sfondo predefinito VICE CITY NET VI.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={heroBusy}
            onClick={() => onPickImage(HERO_BG_SLOT)}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] border border-white/15 text-xs sm:text-sm font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5 text-[#ffd166]" aria-hidden="true" />
            <span>{heroBusy ? 'Salvataggio…' : 'Sostituisci copertina'}</span>
          </button>
          {heroImageUrl && (
            <button
              type="button"
              disabled={heroBusy}
              onClick={() => onRestoreImage(HERO_BG_SLOT)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg hover:bg-white/[0.08] text-xs font-medium text-[#cfc3e3] hover:text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ripristina</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive grid of all 14 stages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room, idx) => {
          const isCustom = Boolean(room.customImageUrl);
          const isBusy = Boolean(busySlots[room.id]);
          const stageNum = String(idx + 1).padStart(2, '0');
          const previewSrc = room.customImageUrl || ROOM_IMAGE_MAP[room.imageKey];

          return (
            <article
              key={room.id}
              className="bg-[#161024] border border-white/12 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-video w-full bg-[#0d0914] overflow-hidden">
                <img
                  src={previewSrc}
                  alt={`Sfondo Stage ${stageNum} — ${room.title}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0d0914]/90 to-transparent"
                />
                <span className="absolute bottom-2 left-3 font-mono text-xs font-bold tracking-wider uppercase text-white tabular-nums drop-shadow">
                  Stage {stageNum}
                </span>
                {isBusy && (
                  <div className="absolute inset-0 bg-[#0d0914]/78 backdrop-blur-[2px] flex items-center justify-center gap-2 text-xs font-semibold text-white">
                    <Loader2 className="w-4 h-4 animate-spin text-[#ffd166]" aria-hidden="true" />
                    <span>Salvataggio…</span>
                  </div>
                )}
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate" title={room.title}>
                    {room.title}
                  </h3>
                  <p className="text-xs text-[#bfb2d4] truncate" title={room.location}>
                    {room.location}
                  </p>
                  <p
                    className={`text-[11px] pt-0.5 font-medium ${
                      isCustom ? 'text-[#ffd166]' : 'text-[#9e90b5]'
                    }`}
                  >
                    {isCustom ? 'Sfondo personalizzato attivo' : 'Sfondo predefinito'}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-white/8">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onPickImage(room.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] border border-white/12 text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#ffd166]" aria-hidden="true" />
                    <span>Sostituisci</span>
                  </button>

                  {isCustom && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRestoreImage(room.id)}
                      title="Ripristina sfondo originale"
                      aria-label={`Ripristina sfondo originale dello stage ${stageNum}`}
                      className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg hover:bg-white/[0.08] text-xs font-medium text-[#cfc3e3] hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditStageQuestions(idx)}
                    title="Apri editor prove e punti cliccabili"
                    className="inline-flex items-center gap-1 h-8 px-2 rounded-lg hover:bg-white/[0.08] text-xs text-[#cfc3e3] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <span>Prove</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
