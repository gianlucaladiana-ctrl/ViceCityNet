import { X } from 'lucide-react';
import { STUDY_SHEET_ITEMS } from '../data/defaultRooms';

interface StudySheetModalProps {
  onClose: () => void;
}

export function StudySheetModal({ onClose }: StudySheetModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-sheet-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0b0613]/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[84vh] flex flex-col bg-[#161024] border border-white/15 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 id="study-sheet-title" className="font-display text-2xl tracking-wide text-white">
              Scheda di ripasso rapido
            </h2>
            <p className="text-xs sm:text-sm text-[#cfc3e3]">
              Sintesi dei concetti principali sulle Reti di calcolatori
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda di ripasso"
            className="w-10 h-10 rounded-lg bg-white/8 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-4 divide-y divide-white/8">
          {STUDY_SHEET_ITEMS.map((item) => (
            <div
              key={item.term}
              className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline"
            >
              <span className="sm:col-span-3 font-semibold text-sm text-[#ffd166]">
                {item.term}
              </span>
              <span className="sm:col-span-5 text-sm text-white">{item.summary}</span>
              <span className="sm:col-span-4 text-xs text-[#cfc3e3] sm:text-right">
                {item.detail}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
