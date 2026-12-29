import { Download, Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DiplomaData,
  downloadDiplomaPdf,
  formatItalianDateLong,
  formatItalianDateShort,
  getDiplomaOutcome,
} from '../lib/diplomaPdf';
import { SCHOOL_LOGO_URL, TEACHER_SIGNATURE_URL } from '../types/escape';

interface DiplomaModalProps {
  initialStudentName: string;
  gameTitle: string;
  subtitle: string;
  elapsedFormatted: string;
  completedAt: Date;
  totalRooms: number;
  totalChallenges: number;
  mistakes: number;
  hintsUsed: number;
  onClose: () => void;
}

export function DiplomaModal({
  initialStudentName,
  gameTitle,
  subtitle,
  elapsedFormatted,
  completedAt,
  totalRooms,
  totalChallenges,
  mistakes,
  hintsUsed,
  onClose,
}: DiplomaModalProps) {
  const [studentName, setStudentName] = useState(initialStudentName);
  const [logoFailed, setLogoFailed] = useState(false);
  const [signatureFailed, setSignatureFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const diplomaData: DiplomaData = {
    studentName: studentName.trim() || 'Squadra Reti',
    gameTitle: gameTitle.trim() || 'VICE CITY NET VI',
    subtitle,
    elapsedFormatted,
    completedAt,
    totalRooms,
    totalChallenges,
    mistakes,
    hintsUsed,
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadDiplomaPdf(diplomaData);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diploma-modal-heading"
      className="diploma-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#0a0612]/85 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#161024] border border-white/15 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden my-auto diploma-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top control strip (hidden while printing) */}
        <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex-1 min-w-0">
            <h2 id="diploma-modal-heading" className="text-base font-bold text-white">
              Diploma finale
            </h2>
            <p className="text-xs text-[#cfc3e3]">
              Puoi verificare o completare il nome e cognome prima di scaricare il PDF o stampare.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi anteprima diploma"
            className="self-end sm:self-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Editable name bar + export actions (hidden while printing) */}
        <div className="print:hidden px-5 py-3.5 bg-[#110b1d] border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <label
              htmlFor="diploma-student-name"
              className="text-xs font-medium text-[#d8cae8] whitespace-nowrap shrink-0"
            >
              Nome sul diploma
            </label>
            <input
              id="diploma-student-name"
              type="text"
              maxLength={60}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Inserisci nome e cognome o squadra"
              className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#1a122a] border border-white/20 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#ffd166]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 disabled:opacity-60 text-[#140c1f] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloading ? 'Creazione PDF…' : 'Scarica PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/15 font-semibold text-sm cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-[#ffd166]" aria-hidden="true" />
              <span>Stampa</span>
            </button>
          </div>
        </div>

        {/* Printable A4 landscape certificate preview */}
        <div className="p-4 sm:p-6 bg-[#0d0914] print:p-0 print:bg-white">
          <article className="diploma-print-sheet relative w-full bg-[#fffdf8] text-[#1b112d] border-[6px] border-[#1b112d] p-2 shadow-2xl print:shadow-none">
            <div className="relative border-2 border-[#d49a2a] overflow-hidden px-5 sm:px-12 py-6 sm:py-9 text-center space-y-4 sm:space-y-5">
              {/* Top signature gradient ribbon */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-2.5 bg-gradient-to-r from-[#ffd166] via-[#ff5c97] to-[#5b2fa6]"
              />
              {/* Bottom signature gradient ribbon */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-2 bg-gradient-to-r from-[#ffd166] via-[#ff5c97] to-[#5b2fa6]"
              />

              {/* School branding */}
              <div className="flex flex-col items-center gap-1.5 pt-1">
                {!logoFailed ? (
                  <img
                    src={SCHOOL_LOGO_URL}
                    alt="ITET de Viti de Marco - Triggiano Valenzano"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="h-10 sm:h-14 w-auto object-contain"
                  />
                ) : (
                  <span className="text-base font-bold text-[#2b4c7e]">ITET de Viti de Marco</span>
                )}
                <p className="text-[10px] sm:text-xs font-semibold tracking-[0.14em] text-[#53456b] uppercase">
                  Istituto Tecnico Economico Tecnologico · Triggiano - Valenzano
                </p>
              </div>

              {/* Game title & heading */}
              <div className="space-y-1">
                <p className="font-display text-3xl sm:text-5xl tracking-wide text-[#1b112d] uppercase leading-none">
                  {diplomaData.gameTitle}
                </p>
                <p className="text-xs sm:text-sm font-bold tracking-[0.2em] text-[#b46f0e] uppercase pt-1">
                  Diploma di completamento
                </p>
              </div>

              {/* Student name centerpiece */}
              <div className="space-y-1.5 py-1">
                <p className="text-xs sm:text-sm text-[#4e4166]">Si certifica che</p>
                <p className="text-2xl sm:text-4xl font-bold text-[#160d26] break-words border-b-2 border-[#d49a2a]/70 inline-block px-6 pb-1.5 min-w-[220px] max-w-full">
                  {diplomaData.studentName}
                </p>
                <p className="text-xs sm:text-sm text-[#2d2140] max-w-2xl mx-auto leading-relaxed pt-1">
                  ha superato con successo l’Escape Room didattica sulle Reti di calcolatori,
                  completando tutti i{' '}
                  <strong className="font-semibold">{diplomaData.totalRooms} stage</strong> e
                  risolvendo correttamente tutte le{' '}
                  <strong className="font-semibold">{diplomaData.totalChallenges} prove</strong>.
                </p>
              </div>

              {/* Completion stats (including hints used) */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#d9cbe9] bg-[#f6f1fc] border border-[#ddd0ee] rounded-xl py-3 sm:py-4">
                  <div className="px-2.5 py-1.5">
                    <p className="text-[10px] font-bold tracking-wider text-[#62527d] uppercase">
                      Tempo
                    </p>
                    <p className="font-mono tabular-nums text-base sm:text-xl font-bold text-[#1b112d] mt-0.5">
                      {diplomaData.elapsedFormatted}
                    </p>
                  </div>
                  <div className="px-2.5 py-1.5">
                    <p className="text-[10px] font-bold tracking-wider text-[#62527d] uppercase">
                      Data
                    </p>
                    <p className="font-mono tabular-nums text-base sm:text-xl font-bold text-[#1b112d] mt-0.5">
                      {formatItalianDateShort(diplomaData.completedAt)}
                    </p>
                  </div>
                  <div className="px-2.5 py-1.5">
                    <p className="text-[10px] font-bold tracking-wider text-[#62527d] uppercase">
                      Errori
                    </p>
                    <p className="font-mono tabular-nums text-base sm:text-xl font-bold text-[#1b112d] mt-0.5">
                      {diplomaData.mistakes}
                    </p>
                  </div>
                  <div className="px-2.5 py-1.5">
                    <p className="text-[10px] font-bold tracking-wider text-[#62527d] uppercase">
                      Indizi usati
                    </p>
                    <p className="font-mono tabular-nums text-base sm:text-xl font-bold text-[#1b112d] mt-0.5">
                      {diplomaData.hintsUsed}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 px-2.5 py-1.5">
                    <p className="text-[10px] font-bold tracking-wider text-[#62527d] uppercase">
                      Valutazione
                    </p>
                    <p className="font-mono text-base sm:text-xl font-bold text-[#1b112d] mt-0.5">
                      {getDiplomaOutcome(diplomaData.mistakes, diplomaData.hintsUsed)}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] sm:text-[11px] text-[#6e5e89]">
                  Valutazione calcolata in base agli errori commessi e agli indizi utilizzati.
                </p>
              </div>

              {/* Footer: date, circular emblem, signature */}
              <div className="pt-3 sm:pt-4 pb-1 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4e4166]">
                <div className="text-center sm:text-left">
                  <p className="font-medium">
                    Triggiano - Valenzano, {formatItalianDateLong(diplomaData.completedAt)}
                  </p>
                  <p className="text-[11px] text-[#73638d]">
                    {diplomaData.subtitle || 'La Città delle Reti · Dipartimento di Informatica'}
                  </p>
                </div>

                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#ffd166] via-[#ff8c69] to-[#ff5c97] p-1 shrink-0">
                  <div className="w-full h-full rounded-full bg-[#1b112d] border border-[#ffd166] flex flex-col items-center justify-center leading-none">
                    <span className="font-display text-sm text-[#ffd166] tabular-nums">
                      {diplomaData.totalRooms}/{diplomaData.totalRooms}
                    </span>
                    <span className="text-[8px] font-bold tracking-wider text-white uppercase mt-0.5">
                      Superati
                    </span>
                  </div>
                </div>

                <div className="w-48 text-center pt-1 flex flex-col items-center">
                  <div className="w-full border-t border-[#2d2140] pt-1 font-semibold text-[#4e4166]">
                    Il/La Docente
                  </div>
                  {!signatureFailed && (
                    <img
                      src={TEACHER_SIGNATURE_URL}
                      alt="Firma del docente"
                      referrerPolicy="no-referrer"
                      onError={() => setSignatureFailed(true)}
                      className="mt-1 h-9 sm:h-10 w-auto max-w-full object-contain mix-blend-multiply select-none"
                    />
                  )}
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
