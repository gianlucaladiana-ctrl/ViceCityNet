import { CheckCircle2, HelpCircle, Send, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Challenge } from '../types/escape';

interface ChallengeModalProps {
  roomNumber: number;
  roomTitle: string;
  challengeNumber: number;
  totalChallengesInRoom: number;
  challenge: Challenge;
  shuffleSeed: number;
  isSolved: boolean;
  hintRevealed: boolean;
  justPenalized: boolean;
  disabled: boolean;
  onRevealHint: () => void;
  onCorrect: () => void;
  onWrong: () => void;
  onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** Deterministic Fisher-Yates order per playthrough so even custom/older sessions appear shuffled. */
function buildShuffledIndices(count: number, seedKey: string): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  let state = hashSeed(seedKey) || 1;
  for (let i = order.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

export function ChallengeModal({
  roomNumber,
  roomTitle,
  challengeNumber,
  totalChallengesInRoom,
  challenge,
  shuffleSeed,
  isSolved,
  hintRevealed,
  justPenalized,
  disabled,
  onRevealHint,
  onCorrect,
  onWrong,
  onClose,
}: ChallengeModalProps) {
  const [selectedOriginalIndex, setSelectedOriginalIndex] = useState<number | null>(null);
  const [textInput, setTextInput] = useState('');
  const [hintOpen, setHintOpen] = useState(hintRevealed);

  const optionOrder = useMemo(
    () => buildShuffledIndices(challenge.options.length, `${shuffleSeed}:${challenge.id}`),
    [challenge.id, challenge.options.length, shuffleSeed],
  );

  const displayedCorrectPos = useMemo(() => {
    const pos = optionOrder.indexOf(challenge.correctIndex);
    return pos >= 0 ? pos : 0;
  }, [optionOrder, challenge.correctIndex]);

  useEffect(() => {
    setSelectedOriginalIndex(null);
    setTextInput('');
    setHintOpen(hintRevealed);
  }, [challenge.id, hintRevealed]);

  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, onClose]);

  const handleToggleHint = () => {
    if (!hintOpen) {
      onRevealHint();
    }
    setHintOpen((prev) => !prev);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled || isSolved) return;

    if (challenge.type === 'choice') {
      if (selectedOriginalIndex === null) return;
      if (selectedOriginalIndex === challenge.correctIndex) {
        onCorrect();
      } else {
        setSelectedOriginalIndex(null);
        onWrong();
      }
      return;
    }

    const normalized = normalizeAnswer(textInput);
    if (!normalized) return;
    const matches = challenge.acceptedAnswers.some(
      (acc) => normalizeAnswer(acc) === normalized,
    );
    if (matches) {
      onCorrect();
    } else {
      onWrong();
    }
  };

  const canSubmit =
    challenge.type === 'choice' ? selectedOriginalIndex !== null : textInput.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0b0613]/78 backdrop-blur-md overflow-y-auto"
      onClick={() => {
        if (!disabled) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl bg-[#161024] border border-white/15 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-6 sm:p-8 space-y-6 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs sm:text-sm text-[#d9cbe6] tabular-nums">
              Stage {roomNumber}: {roomTitle}
              <span aria-hidden="true"> · </span>
              Prova {challengeNumber} di {totalChallengesInRoom}
            </p>
            <h2
              id="challenge-modal-title"
              className="font-display text-2xl sm:text-3xl tracking-wide text-white"
            >
              {challenge.label}
            </h2>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={onClose}
            aria-label="Chiudi finestra della prova"
            className="w-10 h-10 rounded-lg bg-white/8 hover:bg-white/15 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Question prompt */}
        <div className="pt-2 border-t border-white/10 space-y-4">
          <p className="text-base sm:text-lg font-medium leading-relaxed text-[#faf7ff]">
            {challenge.question}
          </p>

          {justPenalized && !isSolved && (
            <p className="text-sm text-[#ffd166] bg-[#ffd166]/10 border border-[#ffd166]/25 rounded-xl px-4 py-3">
              Penalità terminata. Rileggi con calma la domanda e consulta l’indizio prima di
              inviare una nuova risposta.
            </p>
          )}
        </div>

        {/* Solved view OR active form */}
        {isSolved ? (
          <div className="space-y-5">
            <div className="bg-emerald-500/12 border border-emerald-400/35 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Risposta corretta</span>
              </div>
              <p className="text-sm text-white font-medium">
                {challenge.type === 'choice'
                  ? `${OPTION_LETTERS[displayedCorrectPos]}. ${challenge.options[challenge.correctIndex]}`
                  : challenge.acceptedAnswers[0]}
              </p>
              {challenge.explanation && (
                <p className="text-sm leading-relaxed text-[#e6dff2] pt-1">
                  {challenge.explanation}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#ffd166] to-[#ff8c69] text-[#140c1f] font-bold text-sm hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                Torna allo stage
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {challenge.type === 'choice' ? (
              <div className="space-y-2.5" role="radiogroup" aria-label="Opzioni di risposta">
                {optionOrder.map((originalIdx, displayIdx) => {
                  const opt = challenge.options[originalIdx];
                  const isSelected = selectedOriginalIndex === originalIdx;
                  return (
                    <button
                      key={originalIdx}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={disabled}
                      onClick={() => setSelectedOriginalIndex(originalIdx)}
                      className={`w-full text-left flex items-start gap-3.5 px-4 py-3.5 rounded-xl border transition-colors cursor-pointer min-h-[52px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] ${
                        isSelected
                          ? 'bg-[#ff5c97]/18 border-[#ff7aa8] text-white'
                          : 'bg-white/[0.04] border-white/12 text-[#ece4f7] hover:bg-white/[0.08] hover:border-white/25'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-[#ff5c97] text-[#140c1f]'
                            : 'bg-white/10 text-[#ffd166]'
                        }`}
                      >
                        {OPTION_LETTERS[displayIdx]}
                      </span>
                      <span className="text-sm sm:text-[15px] leading-snug pt-0.5">{opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="open-answer" className="block text-sm font-medium text-[#dfd4ee]">
                  Inserisci la risposta esatta
                </label>
                <input
                  id="open-answer"
                  type="text"
                  autoFocus
                  autoComplete="off"
                  disabled={disabled}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Digita qui…"
                  className="w-full h-12 px-4 rounded-xl bg-white/[0.05] border border-white/20 text-white font-mono text-base placeholder:text-white/40 focus:outline-none focus:border-[#ffd166] focus:ring-2 focus:ring-[#ffd166]/30"
                />
                <p className="text-xs text-[#bfb2d4]">
                  Maiuscole, minuscole ed eventuali spazi extra non influenzano la verifica.
                </p>
              </div>
            )}

            {/* Collapsible teacher-editable hint */}
            {hintOpen && (
              <div className="bg-[#231938] border border-white/12 rounded-xl px-4 py-3.5 space-y-1">
                <p className="text-xs font-semibold text-[#ffd166]">Indizio</p>
                <p className="text-sm leading-relaxed text-[#f0e9fa]">{challenge.hint}</p>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={disabled}
                onClick={handleToggleHint}
                className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#ffd166] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>{hintOpen ? 'Nascondi indizio' : 'Mostra indizio'}</span>
              </button>

              <button
                type="submit"
                disabled={disabled || !canSubmit}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100 text-[#140c1f] font-bold text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Verifica risposta</span>
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
