/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChallengeModal } from './components/ChallengeModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PenaltyOverlay } from './components/PenaltyOverlay';
import { RoomScene } from './components/RoomScene';
import { StudySheetModal } from './components/StudySheetModal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { formatDuration, VictoryScreen } from './components/VictoryScreen';
import { cloneDefaultRooms, DEFAULT_CONFIG } from './data/defaultRooms';
import { auth } from './lib/firebase';
import {
  fetchEscapeRoomById,
  fetchGlobalMasterConfig,
  HERO_BG_SLOT,
} from './lib/roomsService';
import { sound } from './lib/sound';
import { AppScreen, Challenge, EscapeRoomConfig, GameProgress } from './types/escape';

const PENALTY_STORAGE_KEY = 'vicenet6_penalty_ends_at';
const PENALTY_TOTAL_KEY = 'vicenet6_penalty_total';

function getProgressStorageKey(sessionId: string): string {
  return `vicenet6_progress_${sessionId}`;
}

function readUrlSessionId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('session')?.trim();
    return val ? val : null;
  } catch {
    return null;
  }
}

function createStandardConfig(): EscapeRoomConfig {
  return {
    id: 'default',
    ownerId: '',
    title: DEFAULT_CONFIG.title,
    subtitle: DEFAULT_CONFIG.subtitle,
    penaltySeconds: DEFAULT_CONFIG.penaltySeconds,
    allowStudySheet: DEFAULT_CONFIG.allowStudySheet,
    rooms: cloneDefaultRooms(),
  };
}

function readSavedProgress(sessionId: string): GameProgress | null {
  try {
    const raw = localStorage.getItem(getProgressStorageKey(sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameProgress;
    if (
      typeof parsed?.currentRoomIndex === 'number' &&
      Array.isArray(parsed?.solvedIds) &&
      typeof parsed?.startedAt === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function EscapeRoomApp() {
  const [screen, setScreen] = useState<AppScreen>('TITLE');
  const [config, setConfig] = useState<EscapeRoomConfig>(() => createStandardConfig());
  const [isCustomSession, setIsCustomSession] = useState(false);
  const [sessionLoading, setSessionLoading] = useState<boolean>(() => Boolean(readUrlSessionId()));
  const [masterSyncing, setMasterSyncing] = useState<boolean>(() => !readUrlSessionId());
  const [sessionNotFound, setSessionNotFound] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => sound.isEnabled());
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => sound.isMusicEnabled());
  const [progress, setProgress] = useState<GameProgress | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [justPenalizedChallengeId, setJustPenalizedChallengeId] = useState<string | null>(null);
  const [showClearedBanner, setShowClearedBanner] = useState(false);
  const clearedBannerTimerRef = useRef<number | null>(null);
  const [studySheetOpen, setStudySheetOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (clearedBannerTimerRef.current !== null) {
        window.clearTimeout(clearedBannerTimerRef.current);
      }
    };
  }, []);

  const [penaltyEndsAt, setPenaltyEndsAt] = useState<number | null>(() => {
    try {
      const raw = Number(localStorage.getItem(PENALTY_STORAGE_KEY));
      return Number.isFinite(raw) && raw > Date.now() ? raw : null;
    } catch {
      return null;
    }
  });
  const [penaltyTotal, setPenaltyTotal] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(PENALTY_TOTAL_KEY));
      return Number.isFinite(raw) && raw >= 5 ? raw : 30;
    } catch {
      return 30;
    }
  });

  const [nowTick, setNowTick] = useState(() => Date.now());

  // Subscribe to Firebase auth state
  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  // Attempt background soundtrack start immediately and retry on first user gesture if autoplay is blocked
  useEffect(() => {
    if (!musicEnabled) return;
    let disposed = false;

    const unlock = () => {
      if (disposed) return;
      void sound.ensureMusicStarted().then((started) => {
        if (started) {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        }
      });
    };

    void sound.ensureMusicStarted().then((started) => {
      if (!started && !disposed) {
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });
      }
    });

    return () => {
      disposed = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [musicEnabled]);

  // Load shared teacher session from ?session=<id>, or load authoritative global app configuration
  useEffect(() => {
    const sessionId = readUrlSessionId();
    let cancelled = false;

    if (!sessionId) {
      setSessionLoading(false);
      setMasterSyncing(true);
      fetchGlobalMasterConfig(createStandardConfig())
        .then(({ config: masterConfig }) => {
          if (cancelled) return;
          setConfig((prev) => (prev.id === 'default' ? masterConfig : prev));
        })
        .catch(() => {
          // Keep built-in defaults if offline
        })
        .finally(() => {
          if (!cancelled) setMasterSyncing(false);
        });
      return () => {
        cancelled = true;
      };
    }

    setMasterSyncing(false);
    setSessionLoading(true);
    setSessionNotFound(false);

    fetchEscapeRoomById(sessionId)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded) {
          setConfig(loaded);
          setIsCustomSession(true);
          setSessionNotFound(false);
        } else {
          fetchGlobalMasterConfig(createStandardConfig())
            .then(({ config: masterConfig }) => {
              if (!cancelled) setConfig(masterConfig);
            })
            .catch(() => {
              if (!cancelled) setConfig(createStandardConfig());
            });
          setIsCustomSession(false);
          setSessionNotFound(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setConfig(createStandardConfig());
        setIsCustomSession(false);
        setSessionNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setSessionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load any saved progress for the active session
  useEffect(() => {
    const saved = readSavedProgress(config.id);
    if (saved && saved.finishedAt === null) {
      setProgress(saved);
    } else {
      setProgress(null);
    }
  }, [config.id]);

  // Save active gameplay progress locally
  useEffect(() => {
    if (!progress) return;
    try {
      localStorage.setItem(getProgressStorageKey(config.id), JSON.stringify(progress));
    } catch {
      // Ignore storage quota issues
    }
  }, [config.id, progress]);

  // 1-second timer tick for the HUD elapsed clock during active play
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [screen]);

  const solvedSet = useMemo(() => new Set(progress?.solvedIds ?? []), [progress?.solvedIds]);
  const hintsSet = useMemo(() => new Set(progress?.hintsUsedIds ?? []), [progress?.hintsUsedIds]);

  const currentRoomIndex = Math.min(
    progress?.currentRoomIndex ?? 0,
    Math.max(0, config.rooms.length - 1),
  );
  const currentRoom = config.rooms[currentRoomIndex] ?? config.rooms[0];

  const activeChallengeInfo = useMemo(() => {
    if (!activeChallengeId || !currentRoom) return null;
    const idx = currentRoom.challenges.findIndex((c) => c.id === activeChallengeId);
    if (idx === -1) return null;
    return { challenge: currentRoom.challenges[idx], index: idx };
  }, [activeChallengeId, currentRoom]);

  const penaltyActive = penaltyEndsAt !== null && penaltyEndsAt > Date.now();

  useEffect(() => {
    sound.setMusicDucked(penaltyActive);
  }, [penaltyActive]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sound.setEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    sound.setMusicEnabled(next);
  };

  const handleStartNew = (playerName: string) => {
    sound.playClick();
    void sound.ensureMusicStarted();
    const fresh: GameProgress = {
      playerName,
      currentRoomIndex: 0,
      solvedIds: [],
      hintsUsedIds: [],
      mistakes: 0,
      totalPenaltySeconds: 0,
      startedAt: Date.now(),
      finishedAt: null,
    };
    setProgress(fresh);
    setActiveChallengeId(null);
    setJustPenalizedChallengeId(null);
    setShowClearedBanner(false);
    setNowTick(Date.now());
    setScreen('PLAYING');
  };

  const handleResume = () => {
    sound.playClick();
    void sound.ensureMusicStarted();
    setNowTick(Date.now());
    setScreen('PLAYING');
  };

  const handleUseDefault = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('session');
    window.history.replaceState({}, '', url.toString());
    setSessionNotFound(false);
    setIsCustomSession(false);
    const base = createStandardConfig();
    setConfig(base);
    fetchGlobalMasterConfig(base)
      .then(({ config: masterConfig }) => {
        setConfig((prev) => (prev.id === 'default' ? masterConfig : prev));
      })
      .catch(() => {
        // Ignore offline fallback
      });
  };

  const handleSelectChallenge = (challenge: Challenge) => {
    if (penaltyActive) return;
    sound.playOpenModal();
    setShowClearedBanner(false);
    setActiveChallengeId(challenge.id);
  };

  const handleCloseChallenge = () => {
    if (penaltyActive) return;
    sound.playCloseModal();
    setActiveChallengeId(null);
    setJustPenalizedChallengeId(null);
  };

  const handleRevealHint = () => {
    if (!activeChallengeId) return;
    sound.playHint();
    setProgress((prev) => {
      if (!prev || prev.hintsUsedIds.includes(activeChallengeId)) return prev;
      return { ...prev, hintsUsedIds: [...prev.hintsUsedIds, activeChallengeId] };
    });
  };

  const handleCorrectAnswer = () => {
    if (!activeChallengeId || !currentRoom) return;
    setJustPenalizedChallengeId(null);

    const nextSolved = new Set(progress?.solvedIds ?? []);
    nextSolved.add(activeChallengeId);
    const roomNowCleared = currentRoom.challenges.every((c) => nextSolved.has(c.id));

    if (roomNowCleared) {
      sound.playRoomCleared();
      setShowClearedBanner(true);
      if (clearedBannerTimerRef.current !== null) {
        window.clearTimeout(clearedBannerTimerRef.current);
      }
      clearedBannerTimerRef.current = window.setTimeout(() => {
        clearedBannerTimerRef.current = null;
        setShowClearedBanner(false);
      }, 4800);
    } else {
      sound.playCorrect();
    }

    setProgress((prev) => {
      if (!prev) return prev;
      if (prev.solvedIds.includes(activeChallengeId)) return prev;
      return { ...prev, solvedIds: [...prev.solvedIds, activeChallengeId] };
    });
  };

  const handleWrongAnswer = () => {
    const duration = Math.max(5, config.penaltySeconds || 30);
    const endsAt = Date.now() + duration * 1000;
    sound.playPenaltyStart();
    setPenaltyTotal(duration);
    setPenaltyEndsAt(endsAt);
    setJustPenalizedChallengeId(activeChallengeId);

    try {
      localStorage.setItem(PENALTY_STORAGE_KEY, String(endsAt));
      localStorage.setItem(PENALTY_TOTAL_KEY, String(duration));
    } catch {
      // Ignore storage issues
    }

    setProgress((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        mistakes: prev.mistakes + 1,
        totalPenaltySeconds: prev.totalPenaltySeconds + duration,
      };
    });
  };

  const handlePenaltyComplete = useCallback(() => {
    setPenaltyEndsAt(null);
    try {
      localStorage.removeItem(PENALTY_STORAGE_KEY);
      localStorage.removeItem(PENALTY_TOTAL_KEY);
    } catch {
      // Ignore storage issues
    }
  }, []);

  const handlePrevRoom = () => {
    if (currentRoomIndex <= 0) return;
    sound.playClick();
    setShowClearedBanner(false);
    setActiveChallengeId(null);
    setProgress((prev) =>
      prev ? { ...prev, currentRoomIndex: Math.max(0, prev.currentRoomIndex - 1) } : prev,
    );
  };

  const handleNextRoom = () => {
    const allSolved = currentRoom.challenges.every((c) => solvedSet.has(c.id));
    if (!allSolved) return;

    setShowClearedBanner(false);
    setActiveChallengeId(null);

    if (currentRoomIndex >= config.rooms.length - 1) {
      sound.playVictory();
      setProgress((prev) => (prev ? { ...prev, finishedAt: Date.now() } : prev));
      setScreen('VICTORY');
    } else {
      sound.playClick();
      setProgress((prev) =>
        prev
          ? {
              ...prev,
              currentRoomIndex: Math.min(config.rooms.length - 1, prev.currentRoomIndex + 1),
            }
          : prev,
      );
    }
  };

  const handlePlayAgain = () => {
    try {
      localStorage.removeItem(getProgressStorageKey(config.id));
    } catch {
      // Ignore storage issues
    }
    handleStartNew(progress?.playerName || 'Squadra Reti');
  };

  const handleGoHome = () => {
    if (penaltyActive) return;
    sound.playClick();
    setActiveChallengeId(null);
    setStudySheetOpen(false);
    setShowClearedBanner(false);
    setScreen('TITLE');
  };

  const handleOpenTeacher = () => {
    if (penaltyActive) return;
    sound.playClick();
    setActiveChallengeId(null);
    setStudySheetOpen(false);
    setScreen('TEACHER');
  };

  const handlePreviewConfig = (nextCfg: EscapeRoomConfig) => {
    sound.playClick();
    setConfig(structuredClone(nextCfg));
    setIsCustomSession(true);
    setSessionNotFound(false);
    const fresh: GameProgress = {
      playerName: 'Anteprima docente',
      currentRoomIndex: 0,
      solvedIds: [],
      hintsUsedIds: [],
      mistakes: 0,
      totalPenaltySeconds: 0,
      startedAt: Date.now(),
      finishedAt: null,
    };
    setProgress(fresh);
    setActiveChallengeId(null);
    setScreen('PLAYING');
  };

  const handleSessionPublished = (saved: EscapeRoomConfig) => {
    setConfig(structuredClone(saved));
    setIsCustomSession(true);
    setSessionNotFound(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('session', saved.id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions in sandboxed environments
    }
  };

  const elapsedSec =
    screen === 'PLAYING' && progress ? Math.floor((nowTick - progress.startedAt) / 1000) : 0;
  const solvedInRoom = currentRoom
    ? currentRoom.challenges.filter((c) => solvedSet.has(c.id)).length
    : 0;
  const centerSummary =
    screen === 'PLAYING' && progress && currentRoom
      ? `Stage ${currentRoomIndex + 1} di ${config.rooms.length} · ${solvedInRoom}/${currentRoom.challenges.length} prove · Errori: ${progress.mistakes} · ${formatDuration(elapsedSec)}`
      : undefined;

  return (
    <div className="min-h-screen bg-[#0d0914] text-[#f8f5fc]">
      <TopBar
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        musicEnabled={musicEnabled}
        onToggleMusic={handleToggleMusic}
        onGoHome={handleGoHome}
        onOpenTeacher={screen === 'TITLE' || screen === 'VICTORY' ? handleOpenTeacher : undefined}
        onOpenStudySheet={
          screen === 'PLAYING' && config.allowStudySheet
            ? () => {
                sound.playOpenModal();
                setStudySheetOpen(true);
              }
            : undefined
        }
        centerSummary={centerSummary}
        showHomeButton={screen === 'PLAYING' || screen === 'TEACHER'}
        disabled={penaltyActive}
      />

      {screen === 'TITLE' && (
        <TitleScreen
          config={config}
          isCustomSession={isCustomSession}
          sessionLoading={sessionLoading}
          masterSyncing={masterSyncing}
          sessionNotFound={sessionNotFound}
          hasSavedProgress={Boolean(progress && progress.finishedAt === null && progress.solvedIds.length > 0)}
          initialPlayerName={progress?.playerName ?? ''}
          onStartNew={handleStartNew}
          onResume={handleResume}
          onUseDefault={handleUseDefault}
        />
      )}

      {screen === 'PLAYING' && currentRoom && (
        <RoomScene
          room={currentRoom}
          roomIndex={currentRoomIndex}
          totalRooms={config.rooms.length}
          solvedIds={solvedSet}
          showClearedBanner={showClearedBanner}
          disabled={penaltyActive}
          onSelectChallenge={handleSelectChallenge}
          onPrevRoom={handlePrevRoom}
          onNextRoom={handleNextRoom}
        />
      )}

      {screen === 'VICTORY' && progress && (
        <VictoryScreen
          config={config}
          progress={progress}
          onPlayAgain={handlePlayAgain}
          onGoHome={handleGoHome}
        />
      )}

      {screen === 'TEACHER' && (
        <TeacherDashboard
          user={user}
          authReady={authReady}
          onPreviewConfig={handlePreviewConfig}
          onSessionPublished={handleSessionPublished}
          onDefaultsSaved={(savedDefaults) => {
            setConfig((prev) => {
              if (prev.id !== 'default') return prev;
              const prevBgByRoom = new Map(
                prev.rooms.map((r) => [r.id, r.customImageUrl || '']),
              );
              return {
                ...prev,
                title: savedDefaults.title,
                subtitle: savedDefaults.subtitle,
                penaltySeconds: savedDefaults.penaltySeconds,
                allowStudySheet: savedDefaults.allowStudySheet,
                rooms: savedDefaults.rooms.map((r) => {
                  const keptBg = prevBgByRoom.get(r.id);
                  return keptBg ? { ...r, customImageUrl: keptBg } : r;
                }),
              };
            });
          }}
          onBackgroundChanged={(sessionId, slotId, imageUrl, appliedGlobally) => {
            setConfig((prev) => {
              const matches = prev.id === sessionId || (appliedGlobally && prev.id === 'default');
              if (!matches) return prev;
              if (slotId === HERO_BG_SLOT) {
                return { ...prev, customHeroImageUrl: imageUrl };
              }
              return {
                ...prev,
                rooms: prev.rooms.map((r) =>
                  r.id === slotId ? { ...r, customImageUrl: imageUrl } : r,
                ),
              };
            });
          }}
        />
      )}

      {screen === 'PLAYING' && activeChallengeInfo && (
        <ChallengeModal
          roomNumber={currentRoomIndex + 1}
          roomTitle={currentRoom.title}
          challengeNumber={activeChallengeInfo.index + 1}
          totalChallengesInRoom={currentRoom.challenges.length}
          challenge={activeChallengeInfo.challenge}
          shuffleSeed={progress?.startedAt ?? 0}
          isSolved={solvedSet.has(activeChallengeInfo.challenge.id)}
          hintRevealed={hintsSet.has(activeChallengeInfo.challenge.id)}
          justPenalized={justPenalizedChallengeId === activeChallengeInfo.challenge.id}
          disabled={penaltyActive}
          onRevealHint={handleRevealHint}
          onCorrect={handleCorrectAnswer}
          onWrong={handleWrongAnswer}
          onClose={handleCloseChallenge}
        />
      )}

      {studySheetOpen && !penaltyActive && (
        <StudySheetModal
          onClose={() => {
            sound.playCloseModal();
            setStudySheetOpen(false);
          }}
        />
      )}

      {penaltyActive && penaltyEndsAt !== null && (
        <PenaltyOverlay
          endsAt={penaltyEndsAt}
          totalSeconds={penaltyTotal}
          onComplete={handlePenaltyComplete}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EscapeRoomApp />
    </ErrorBoundary>
  );
}
