import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Images,
  KeyRound,
  ListChecks,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChangeEvent, FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { cloneDefaultRooms, DEFAULT_CONFIG, DEFAULT_ROOMS } from '../data/defaultRooms';
import { auth, googleProvider } from '../lib/firebase';
import { downloadCompleteProjectHtml } from '../lib/exportHtml';
import { optimizeBackgroundImage } from '../lib/imageUpload';
import {
  ADMIN_EMAIL,
  applyBackgroundMapToConfig,
  buildShareLink,
  createTeacherEscapeRoom,
  deleteTeacherEscapeRoom,
  fetchGlobalDefaultBackgrounds,
  fetchGlobalMasterConfig,
  generateSessionId,
  HERO_BG_SLOT,
  listTeacherEscapeRooms,
  removeStageBackground,
  resetGlobalMasterConfig,
  saveGlobalMasterConfig,
  saveStageBackground,
  updateTeacherEscapeRoom,
} from '../lib/roomsService';
import { StageBackgroundsGrid } from './StageBackgroundsGrid';
import {
  ALL_ROOM_IMAGE_KEYS,
  Challenge,
  ChallengeType,
  EscapeRoomConfig,
  HERO_IMAGE_URL,
  ROOM_IMAGE_LABELS,
  ROOM_IMAGE_MAP,
  RoomImageKey,
  SCHEMA_LIMITS,
} from '../types/escape';

interface TeacherDashboardProps {
  user: User | null;
  authReady: boolean;
  onPreviewConfig: (config: EscapeRoomConfig) => void;
  onSessionPublished: (config: EscapeRoomConfig) => void;
  onDefaultsSaved?: (config: EscapeRoomConfig) => void;
  onBackgroundChanged: (
    sessionId: string,
    slotId: string,
    imageUrl: string,
    appliedGlobally: boolean,
  ) => void;
}

type EditorTab = 'questions' | 'backgrounds';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const CURRENT_ROOM_IDS = new Set(DEFAULT_ROOMS.map((r) => r.id));

function isLegacyEdition(cfg: EscapeRoomConfig): boolean {
  if (cfg.rooms.length !== DEFAULT_ROOMS.length) return true;
  return !cfg.rooms.some((r) => CURRENT_ROOM_IDS.has(r.id));
}

function readCurrentUrlSessionId(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('session')?.trim() || null;
  } catch {
    return null;
  }
}

function makeDraftConfig(
  ownerId: string,
  suffix = '',
  globalBackgrounds: Record<string, string> = {},
  masterBase: EscapeRoomConfig | null = null,
): EscapeRoomConfig {
  const source = masterBase && masterBase.rooms.length > 0 ? masterBase : null;
  const baseSubtitle = source?.subtitle || DEFAULT_CONFIG.subtitle;
  const base: EscapeRoomConfig = {
    id: generateSessionId(),
    ownerId,
    title: source?.title || DEFAULT_CONFIG.title,
    subtitle: suffix ? `${baseSubtitle} · ${suffix}` : baseSubtitle,
    penaltySeconds: source?.penaltySeconds ?? DEFAULT_CONFIG.penaltySeconds,
    allowStudySheet: source?.allowStudySheet ?? DEFAULT_CONFIG.allowStudySheet,
    customHeroImageUrl: source?.customHeroImageUrl ?? '',
    rooms: source ? structuredClone(source.rooms) : cloneDefaultRooms(),
  };
  return Object.keys(globalBackgrounds).length > 0
    ? applyBackgroundMapToConfig(base, globalBackgrounds)
    : base;
}

export function TeacherDashboard({
  user,
  authReady,
  onPreviewConfig,
  onSessionPublished,
  onDefaultsSaved,
  onBackgroundChanged,
}: TeacherDashboardProps) {
  const [sessions, setSessions] = useState<EscapeRoomConfig[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [globalBgs, setGlobalBgs] = useState<Record<string, string>>({});
  const [globalMaster, setGlobalMaster] = useState<EscapeRoomConfig | null>(null);
  const [hasCustomMaster, setHasCustomMaster] = useState(false);
  const [draft, setDraft] = useState<EscapeRoomConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pendingBgSlots, setPendingBgSlots] = useState<Set<string>>(new Set());
  const [pendingResetAllBgs, setPendingResetAllBgs] = useState(false);

  const [editorTab, setEditorTab] = useState<EditorTab>('questions');
  const [activeRoomIdx, setActiveRoomIdx] = useState(0);
  const [activeChallengeIdx, setActiveChallengeIdx] = useState(0);
  const [placementTarget, setPlacementTarget] = useState<'challenge' | 'header'>('challenge');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingHtml, setExportingHtml] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [authError, setAuthError] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busySlots, setBusySlots] = useState<Record<string, boolean>>({});

  const [pinToken, setPinToken] = useState<string | null>(null);
  const [pinStatus, setPinStatus] = useState<'loading' | 'env' | 'claimed' | 'unset' | 'error'>(
    'loading',
  );
  const [pinInput, setPinInput] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinError, setPinError] = useState('');

  const slotFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotTargetRef = useRef<string>(HERO_BG_SLOT);
  const draggingPlacementRef = useRef(false);

  const uid = user?.uid ?? null;
  const isPinMode = Boolean(!uid && pinToken);
  const isAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  // Check whether the server has TEACHER_PIN configured or already claimed for this session
  useEffect(() => {
    if (uid) return;
    let cancelled = false;
    fetch('/api/teacher/pin-status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('status');
        const data = (await res.json()) as { mode?: 'env' | 'claimed' | 'unset' };
        if (cancelled) return;
        setPinStatus(
          data.mode === 'env' || data.mode === 'claimed' || data.mode === 'unset'
            ? data.mode
            : 'error',
        );
      })
      .catch(() => {
        if (!cancelled) setPinStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    if (!authReady || (!uid && !pinToken)) {
      setSessions([]);
      setSavedIds(new Set());
      setGlobalMaster(null);
      setHasCustomMaster(false);
      setDraft(null);
      setDirty(false);
      setPendingBgSlots(new Set());
      setPendingResetAllBgs(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFeedback(null);

    const fallbackMaster: EscapeRoomConfig = {
      id: 'default',
      ownerId: uid ?? 'pin-local',
      title: DEFAULT_CONFIG.title,
      subtitle: DEFAULT_CONFIG.subtitle,
      penaltySeconds: DEFAULT_CONFIG.penaltySeconds,
      allowStudySheet: DEFAULT_CONFIG.allowStudySheet,
      customHeroImageUrl: '',
      rooms: cloneDefaultRooms(),
    };
    const defaultRoomIds = fallbackMaster.rooms.map((r) => r.id);

    if (!uid && pinToken) {
      Promise.all([
        fetchGlobalDefaultBackgrounds(defaultRoomIds).catch(() => ({})),
        fetchGlobalMasterConfig(fallbackMaster).catch(() => ({
          config: fallbackMaster,
          hasCustomMaster: false,
        })),
      ])
        .then(([fetchedGlobal, masterRes]) => {
          if (cancelled) return;
          setGlobalBgs(fetchedGlobal);
          setGlobalMaster(masterRes.config);
          setHasCustomMaster(masterRes.hasCustomMaster);
          const freshCurrent = makeDraftConfig('pin-local', '', fetchedGlobal, masterRes.config);
          setSessions([freshCurrent]);
          setSavedIds(new Set());
          setDraft(structuredClone(freshCurrent));
          setDirty(false);
          setPendingBgSlots(new Set());
          setPendingResetAllBgs(false);
          setActiveRoomIdx(0);
          setActiveChallengeIdx(0);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }

    if (!uid) {
      setLoading(false);
      return;
    }

    Promise.all([
      listTeacherEscapeRooms(uid),
      fetchGlobalDefaultBackgrounds(defaultRoomIds),
      fetchGlobalMasterConfig(fallbackMaster),
    ])
      .then(([list, fetchedGlobal, masterRes]) => {
        if (cancelled) return;
        setGlobalBgs(fetchedGlobal);
        setGlobalMaster(masterRes.config);
        setHasCustomMaster(masterRes.hasCustomMaster);

        const savedSet = new Set(list.map((s) => s.id));
        const urlSessionId = readCurrentUrlSessionId();
        const urlMatch = urlSessionId ? list.find((s) => s.id === urlSessionId) : undefined;
        const currentMatch = list.find((s) => !isLegacyEdition(s));

        if (urlMatch && !isLegacyEdition(urlMatch)) {
          setSessions(list);
          setSavedIds(savedSet);
          setDraft(structuredClone(urlMatch));
          setDirty(false);
        } else if (currentMatch) {
          setSessions(list);
          setSavedIds(savedSet);
          setDraft(structuredClone(currentMatch));
          setDirty(false);
        } else {
          // No current 14-stage edition exists yet (first visit or only legacy 5-stage docs found).
          const freshCurrent = makeDraftConfig(uid, '', fetchedGlobal, masterRes.config);
          setSessions([freshCurrent, ...list]);
          setSavedIds(savedSet);
          setDraft(structuredClone(freshCurrent));
          setDirty(true);
          if (list.length > 0) {
            setFeedback({
              kind: 'ok',
              text: `Caricati tutti i ${DEFAULT_ROOMS.length} stage attuali dell’app pronti per modificare sfondi, domande e indizi. Clicca "Salva e crea link" per pubblicarli (la vecchia edizione da ${list[0].rooms.length} stage resta selezionabile nel menu in alto).`,
            });
          }
        }
        setPendingBgSlots(new Set());
        setPendingResetAllBgs(false);
        setActiveRoomIdx(0);
        setActiveChallengeIdx(0);
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          kind: 'err',
          text:
            err instanceof Error
              ? 'Impossibile caricare le tue sessioni. Riprova tra qualche istante.'
              : 'Errore di caricamento.',
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, pinToken]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user') {
        setAuthError(
          'Accesso con Google non riuscito. Verifica che i popup siano consentiti nel browser, oppure entra con il PIN docente.',
        );
      }
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (cleaned.length < 4) {
      setPinError('Inserisci un PIN valido (almeno 4 caratteri).');
      return;
    }
    setPinSubmitting(true);
    setPinError('');
    try {
      const endpoint =
        pinStatus === 'unset' ? '/api/teacher/pin-setup' : '/api/teacher/verify-pin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleaned }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        mode?: 'env' | 'claimed' | 'unset';
      };
      if (!res.ok || !data.token) {
        if (data.mode === 'unset') {
          setPinStatus('unset');
        }
        setPinError(data.error || 'Accesso con PIN non riuscito.');
        return;
      }
      if (data.mode === 'env' || data.mode === 'claimed') {
        setPinStatus(data.mode);
      }
      setPinInput('');
      setPinToken(data.token);
    } catch {
      setPinError('Impossibile contattare il server per verificare il PIN.');
    } finally {
      setPinSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    const token = pinToken;
    setPinToken(null);
    setPinError('');
    if (token) {
      void fetch('/api/teacher/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {
        // Ignore network errors during logout
      });
    }
    if (user) {
      await signOut(auth);
    }
  };

  const updateDraft = (updater: (prev: EscapeRoomConfig) => EscapeRoomConfig) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
    setFeedback(null);
    setConfirmReset(false);
    setConfirmDelete(false);
  };

  const handleSelectSession = (sessionId: string) => {
    const found = sessions.find((s) => s.id === sessionId);
    if (!found) return;
    setDraft(structuredClone(found));
    setDirty(!savedIds.has(found.id));
    setPendingBgSlots(new Set());
    setPendingResetAllBgs(false);
    setActiveRoomIdx(0);
    setActiveChallengeIdx(0);
    setFeedback(null);
    setConfirmDelete(false);
    setConfirmReset(false);
  };

  const handleCreateNewSession = () => {
    const owner = uid ?? 'pin-local';
    const fresh = makeDraftConfig(owner, `Edizione ${sessions.length + 1}`, globalBgs, globalMaster);
    setSessions((prev) => [...prev, fresh]);
    setDraft(structuredClone(fresh));
    setDirty(true);
    setPendingBgSlots(new Set());
    setPendingResetAllBgs(false);
    setActiveRoomIdx(0);
    setActiveChallengeIdx(0);
    setFeedback({
      kind: 'ok',
      text: uid
        ? 'Nuova bozza creata a partire dalla configurazione definitiva attuale. Salva per generare un nuovo link.'
        : 'Nuova bozza locale creata. Usa Anteprima o esporta il pacchetto HTML/JSON, oppure collega Google per salvare online.',
    });
  };

  const handleSaveToRepository = async () => {
    if (!draft) return;
    if (!pinToken) {
      setFeedback({
        kind: 'err',
        text: 'Per salvare direttamente nella repository (src/data/defaultRooms.ts) accedi prima con il PIN docente.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        title: draft.title,
        subtitle: draft.subtitle,
        penaltySeconds: draft.penaltySeconds,
        allowStudySheet: draft.allowStudySheet,
        rooms: draft.rooms.map((r) => ({
          id: r.id,
          title: r.title,
          location: r.location,
          topic: r.topic,
          intro: r.intro,
          imageKey: r.imageKey,
          ...(typeof r.headerX === 'number' ? { headerX: r.headerX } : {}),
          ...(typeof r.headerY === 'number' ? { headerY: r.headerY } : {}),
          challenges: r.challenges.map((ch) => ({
            id: ch.id,
            label: ch.label,
            type: ch.type,
            question: ch.question,
            options: ch.options,
            correctIndex: ch.correctIndex,
            acceptedAnswers: ch.acceptedAnswers,
            hint: ch.hint,
            explanation: ch.explanation,
            x: ch.x,
            y: ch.y,
          })),
        })),
      };

      const res = await fetch('/api/teacher/save-defaults', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pinToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        config?: {
          title: string;
          subtitle: string;
          penaltySeconds: number;
          allowStudySheet: boolean;
        };
        rooms?: EscapeRoomConfig['rooms'];
      };

      if (res.status === 401) {
        setPinToken(null);
        setPinError(data.error || 'Sessione PIN scaduta. Inserisci di nuovo il PIN docente.');
        return;
      }
      if (!res.ok || !data.ok || !data.config || !Array.isArray(data.rooms)) {
        setFeedback({
          kind: 'err',
          text: data.error || 'Impossibile salvare le domande nella repository.',
        });
        return;
      }

      const savedDefaults: EscapeRoomConfig = {
        id: 'default',
        ownerId: '',
        title: data.config.title,
        subtitle: data.config.subtitle,
        penaltySeconds: data.config.penaltySeconds,
        allowStudySheet: data.config.allowStudySheet,
        rooms: data.rooms,
      };
      setGlobalMaster(structuredClone(savedDefaults));
      setDirty(false);
      onDefaultsSaved?.(savedDefaults);
      setFeedback({
        kind: 'ok',
        text: hasCustomMaster
          ? 'Domande salvate definitivamente in src/data/defaultRooms.ts. Nota: esiste anche una configurazione cloud su Firestore che ha priorità finché non viene aggiornata con Google.'
          : 'Domande e impostazioni salvate definitivamente nella repository (src/data/defaultRooms.ts).',
      });
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Errore di connessione durante il salvataggio nella repository.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    if (!uid) {
      await handleSaveToRepository();
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const isAlreadySaved = savedIds.has(draft.id);
      const saved = isAlreadySaved
        ? await updateTeacherEscapeRoom(draft, {
            dirtyBgSlots: Array.from(pendingBgSlots),
            resetAllBackgrounds: pendingResetAllBgs,
            alsoSaveAsGlobalDefault: isAdmin,
          })
        : await createTeacherEscapeRoom(
            { ...draft, ownerId: uid },
            { alsoSaveAsGlobalDefault: isAdmin },
          );

      if (isAdmin) {
        if (pendingResetAllBgs) {
          await resetGlobalMasterConfig();
          setGlobalBgs({});
          setGlobalMaster(structuredClone(saved));
          setHasCustomMaster(false);
          onBackgroundChanged(saved.id, HERO_BG_SLOT, '', true);
          for (const room of saved.rooms) {
            onBackgroundChanged(saved.id, room.id, '', true);
          }
        } else {
          await saveGlobalMasterConfig(saved, uid, { syncCustomBackgrounds: true });
          const nextGlobalBgs: Record<string, string> = {};
          if (saved.customHeroImageUrl) nextGlobalBgs[HERO_BG_SLOT] = saved.customHeroImageUrl;
          for (const room of saved.rooms) {
            if (room.customImageUrl) nextGlobalBgs[room.id] = room.customImageUrl;
          }
          setGlobalBgs(nextGlobalBgs);
          setGlobalMaster(structuredClone(saved));
          setHasCustomMaster(true);
        }
      }

      setSessions((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      setSavedIds((prev) => new Set(prev).add(saved.id));
      setDraft(structuredClone(saved));
      setDirty(false);
      setPendingBgSlots(new Set());
      setPendingResetAllBgs(false);
      onSessionPublished(saved);
      setFeedback({
        kind: 'ok',
        text: isAdmin
          ? pendingResetAllBgs
            ? 'Ripristino salvato definitivamente sia nel link studenti sia nell’app principale.'
            : 'Modifiche salvate definitivamente: domande, posizioni dei numeri e sfondi sono ora attivi sia nel link studenti sia nell’app principale.'
          : isAlreadySaved
            ? 'Modifiche salvate. Gli studenti che aprono il link vedranno subito la versione aggiornata.'
            : 'Sessione pubblicata. Ora puoi copiare e condividere il link con gli studenti.',
      });
    } catch (err) {
      const tooLarge = err instanceof Error && err.message === 'EDITION_TOO_LARGE';
      setFeedback({
        kind: 'err',
        text: tooLarge
          ? 'I testi di questa edizione superano lo spazio massimo consentito.'
          : 'Salvataggio non riuscito. Controlla la connessione o verifica che i testi non siano vuoti.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublishAsGlobalMaster = async () => {
    if (!draft || !uid || !isAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      await saveGlobalMasterConfig(draft, uid, { syncCustomBackgrounds: true });
      const nextGlobalBgs: Record<string, string> = {};
      if (draft.customHeroImageUrl) nextGlobalBgs[HERO_BG_SLOT] = draft.customHeroImageUrl;
      for (const room of draft.rooms) {
        if (room.customImageUrl) nextGlobalBgs[room.id] = room.customImageUrl;
      }
      setGlobalBgs(nextGlobalBgs);
      setGlobalMaster(structuredClone(draft));
      setHasCustomMaster(true);
      setFeedback({
        kind: 'ok',
        text: 'Tutte le domande, le posizioni dei numeri e gli sfondi di questa edizione sono ora definitivi nell’app principale.',
      });
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Impossibile aggiornare la configurazione definitiva dell’app.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = () => {
    if (!draft) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const payload = {
      exportedAt: new Date().toISOString(),
      title: draft.title,
      subtitle: draft.subtitle,
      penaltySeconds: draft.penaltySeconds,
      allowStudySheet: draft.allowStudySheet,
      customHeroImageUrl: draft.customHeroImageUrl || '',
      rooms: draft.rooms,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vice-city-net-vi-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCompleteHtml = async () => {
    if (!draft || exportingHtml) return;
    setExportingHtml(true);
    setExportProgress('Preparazione pacchetto HTML…');
    setFeedback(null);
    try {
      await downloadCompleteProjectHtml(draft, (label) => setExportProgress(label));
      setFeedback({
        kind: 'ok',
        text: 'File HTML completo scaricato con tutti i 14 stage, domande, posizioni, sfondi, logo, musica e diploma PDF.',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Impossibile generare il file HTML completo. Riprova tra qualche istante.',
      });
    } finally {
      setExportingHtml(false);
      setExportProgress('');
    }
  };

  const handleDeleteSession = async () => {
    if (!draft) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (savedIds.has(draft.id)) {
        await deleteTeacherEscapeRoom(draft.id);
      }
      const remaining = sessions.filter((s) => s.id !== draft.id);
      const nextSaved = new Set(savedIds);
      nextSaved.delete(draft.id);
      setSavedIds(nextSaved);

      if (remaining.length > 0) {
        setSessions(remaining);
        setDraft(structuredClone(remaining[0]));
        setDirty(!nextSaved.has(remaining[0].id));
      } else if (uid) {
        const fresh = makeDraftConfig(uid, '', globalBgs, globalMaster);
        setSessions([fresh]);
        setDraft(structuredClone(fresh));
        setDirty(true);
      }
      setActiveRoomIdx(0);
      setActiveChallengeIdx(0);
      setConfirmDelete(false);
      setFeedback({ kind: 'ok', text: 'Edizione eliminata.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Impossibile eliminare questa edizione.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!draft || !savedIds.has(draft.id)) return;
    const link = buildShareLink(draft.id);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setFeedback({ kind: 'ok', text: `Copia manualmente questo link: ${link}` });
    }
  };

  const handleResetDefaults = () => {
    updateDraft((prev) => ({
      ...prev,
      penaltySeconds: 30,
      customHeroImageUrl: '',
      rooms: cloneDefaultRooms(),
    }));
    setPendingBgSlots(new Set());
    setPendingResetAllBgs(true);
    setActiveRoomIdx(0);
    setActiveChallengeIdx(0);
    setConfirmReset(false);
    setFeedback({
      kind: 'ok',
      text: 'Contenuti e sfondi predefiniti ripristinati nella bozza. Clicca "Salva modifiche" per pubblicarli.',
    });
  };

  const handleUpgradeLegacySession = async () => {
    if (!draft || !uid) return;
    const upgraded = applyBackgroundMapToConfig(
      {
        ...draft,
        title: globalMaster?.title || DEFAULT_CONFIG.title,
        rooms:
          globalMaster && globalMaster.rooms.length === DEFAULT_ROOMS.length
            ? structuredClone(globalMaster.rooms)
            : cloneDefaultRooms(),
      },
      globalBgs,
    );
    const editionIsPublished = savedIds.has(draft.id);
    if (!editionIsPublished) {
      setDraft(upgraded);
      setSessions((prev) => prev.map((s) => (s.id === upgraded.id ? upgraded : s)));
      setActiveRoomIdx(0);
      setActiveChallengeIdx(0);
      setDirty(true);
      setFeedback({
        kind: 'ok',
        text: `Bozza aggiornata ai ${DEFAULT_ROOMS.length} stage attuali dell’app.`,
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const syncedSlots = [HERO_BG_SLOT, ...upgraded.rooms.map((r) => r.id)].filter(
        (slot) => Boolean(globalBgs[slot]),
      );
      const saved = await updateTeacherEscapeRoom(upgraded, {
        dirtyBgSlots: syncedSlots,
        alsoSaveAsGlobalDefault: false,
      });
      setSessions((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      setDraft(structuredClone(saved));
      setDirty(false);
      setPendingBgSlots(new Set());
      setPendingResetAllBgs(false);
      setActiveRoomIdx(0);
      setActiveChallengeIdx(0);
      onSessionPublished(saved);
      setFeedback({
        kind: 'ok',
        text: `Edizione aggiornata e salvata con tutti i ${DEFAULT_ROOMS.length} stage attuali dell’app mantenendo lo stesso link studenti.`,
      });
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Impossibile aggiornare questa edizione. Riprova tra qualche istante.',
      });
    } finally {
      setSaving(false);
    }
  };

  const getSlotDisplayName = (slotId: string, currentDraft: EscapeRoomConfig): string => {
    if (slotId === HERO_BG_SLOT) return 'copertina iniziale';
    const idx = currentDraft.rooms.findIndex((r) => r.id === slotId);
    if (idx === -1) return 'stage';
    return `stage ${String(idx + 1).padStart(2, '0')} (${currentDraft.rooms[idx].title})`;
  };

  const applySlotUrlLocally = (sessionId: string, slotId: string, nextUrl: string) => {
    const patchConfig = (cfg: EscapeRoomConfig): EscapeRoomConfig => {
      if (cfg.id !== sessionId) return cfg;
      if (slotId === HERO_BG_SLOT) {
        return { ...cfg, customHeroImageUrl: nextUrl };
      }
      return {
        ...cfg,
        rooms: cfg.rooms.map((r) => (r.id === slotId ? { ...r, customImageUrl: nextUrl } : r)),
      };
    };
    setDraft((prev) => (prev ? patchConfig(prev) : prev));
    setSessions((prev) => prev.map(patchConfig));
  };

  const triggerPickBackground = (slotId: string) => {
    pendingSlotTargetRef.current = slotId;
    slotFileInputRef.current?.click();
  };

  const handleSlotFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft || (!uid && !pinToken)) return;

    const slotId = pendingSlotTargetRef.current;
    const sessionId = draft.id;
    const editionIsPublished = savedIds.has(sessionId);
    const label = getSlotDisplayName(slotId, draft);

    setBusySlots((prev) => ({ ...prev, [slotId]: true }));
    setFeedback(null);
    try {
      const dataUrl = await optimizeBackgroundImage(file, {
        maxWidth: 1440,
        maxHeight: 810,
        maxChars: 420_000,
      });

      if (uid && (editionIsPublished || isAdmin)) {
        await saveStageBackground({
          sessionId: editionIsPublished ? sessionId : null,
          ownerId: draft.ownerId || uid,
          slotId,
          imageUrl: dataUrl,
          alsoSaveAsGlobalDefault: isAdmin,
        });
        if (isAdmin) {
          setGlobalBgs((prev) => ({ ...prev, [slotId]: dataUrl }));
        }
        onBackgroundChanged(sessionId, slotId, dataUrl, isAdmin);
      }

      applySlotUrlLocally(sessionId, slotId, dataUrl);
      setPendingResetAllBgs(false);
      if (!editionIsPublished || !uid) {
        setPendingBgSlots((prev) => new Set(prev).add(slotId));
        setDirty(true);
      }

      setFeedback({
        kind: 'ok',
        text: !uid
          ? `Sfondo di ${label} applicato alla bozza locale (visibile in Anteprima ed export HTML). Collega Google per salvarlo online.`
          : editionIsPublished || isAdmin
            ? `Sfondo di ${label} sostituito definitivamente.`
            : `Nuovo sfondo pronto per ${label}. Clicca "Salva e crea link" per renderlo definitivo.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Impossibile salvare l’immagine selezionata.',
      });
    } finally {
      setBusySlots((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
  };

  const handleRestoreBackground = async (slotId: string) => {
    if (!draft || (!uid && !pinToken)) return;
    const sessionId = draft.id;
    const editionIsPublished = savedIds.has(sessionId);
    const label = getSlotDisplayName(slotId, draft);

    setBusySlots((prev) => ({ ...prev, [slotId]: true }));
    setFeedback(null);
    try {
      if (uid && (editionIsPublished || isAdmin)) {
        await removeStageBackground({
          sessionId: editionIsPublished ? sessionId : null,
          slotId,
          alsoRemoveFromGlobalDefault: isAdmin,
        });
        if (isAdmin) {
          setGlobalBgs((prev) => {
            const next = { ...prev };
            delete next[slotId];
            return next;
          });
        }
        onBackgroundChanged(sessionId, slotId, '', isAdmin);
      }

      applySlotUrlLocally(sessionId, slotId, '');
      if (!editionIsPublished || !uid) {
        setPendingBgSlots((prev) => new Set(prev).add(slotId));
        setDirty(true);
      }
      setFeedback({
        kind: 'ok',
        text: !uid
          ? `Sfondo predefinito ripristinato nella bozza locale per ${label}.`
          : `Sfondo predefinito ripristinato per ${label}.`,
      });
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Impossibile ripristinare lo sfondo selezionato. Riprova tra qualche istante.',
      });
    } finally {
      setBusySlots((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
  };

  const handleAddChallenge = () => {
    updateDraft((prev) => {
      const rooms = prev.rooms.map((r, rIdx) => {
        if (rIdx !== activeRoomIdx || r.challenges.length >= SCHEMA_LIMITS.MAX_CHALLENGES) {
          return r;
        }
        const nextNum = r.challenges.length + 1;
        const created: Challenge = {
          id: `${r.id}-c${Date.now().toString(36).slice(-4)}`,
          label: `Nuova prova ${nextNum}`,
          type: 'choice',
          question: 'Scrivi qui il testo della nuova domanda sulle Reti di calcolatori.',
          options: ['Prima opzione', 'Seconda opzione', 'Terza opzione', 'Quarta opzione'],
          correctIndex: 0,
          acceptedAnswers: [],
          hint: 'Inserisci un indizio per guidare lo studente al ragionamento.',
          explanation: 'Breve spiegazione mostrata dopo la risposta esatta.',
          x: 50,
          y: 50,
        };
        return { ...r, challenges: [...r.challenges, created] };
      });
      return { ...prev, rooms };
    });
    if (draft) {
      const nextIdx = Math.min(
        SCHEMA_LIMITS.MAX_CHALLENGES - 1,
        draft.rooms[activeRoomIdx].challenges.length,
      );
      setActiveChallengeIdx(nextIdx);
    }
  };

  const handleRemoveChallenge = (idxToRemove: number) => {
    if (!draft || draft.rooms[activeRoomIdx].challenges.length <= SCHEMA_LIMITS.MIN_CHALLENGES) {
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r, rIdx) =>
        rIdx === activeRoomIdx
          ? { ...r, challenges: r.challenges.filter((_, i) => i !== idxToRemove) }
          : r,
      ),
    }));
    setActiveChallengeIdx((prev) => Math.max(0, Math.min(prev, idxToRemove - 1)));
  };

  const updateCurrentChallenge = (patch: Partial<Challenge>) => {
    updateDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r, rIdx) => {
        if (rIdx !== activeRoomIdx) return r;
        return {
          ...r,
          challenges: r.challenges.map((c, cIdx) =>
            cIdx === activeChallengeIdx ? { ...c, ...patch } : c,
          ),
        };
      }),
    }));
  };

  const applyPreviewCoordinates = (clientX: number, clientY: number, rect: DOMRect) => {
    if (rect.width <= 0 || rect.height <= 0) return;
    if (placementTarget === 'header') {
      const headerX = Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
      const headerY = Math.round(Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)));
      updateDraft((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r, rIdx) =>
          rIdx === activeRoomIdx ? { ...r, headerX, headerY } : r,
        ),
      }));
      return;
    }

    const x = Math.round(Math.min(92, Math.max(8, ((clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.min(82, Math.max(18, ((clientY - rect.top) / rect.height) * 100)));
    updateCurrentChallenge({ x, y });
  };

  const handlePreviewPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingPlacementRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors in synthetic test environments
    }
    applyPreviewCoordinates(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
  };

  const handlePreviewPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingPlacementRef.current) return;
    applyPreviewCoordinates(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
  };

  const handlePreviewPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    draggingPlacementRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const handleResetHeaderPosition = () => {
    updateDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r, rIdx) => {
        if (rIdx !== activeRoomIdx) return r;
        const { headerX: _hx, headerY: _hy, ...rest } = r;
        return rest;
      }),
    }));
  };

  // Unauthenticated gate
  if (!authReady) {
    return (
      <main className="min-h-screen bg-[#0d0914] pt-28 px-6 flex items-center justify-center">
        <p className="text-sm text-[#d9cbe6]">Verifica accesso in corso…</p>
      </main>
    );
  }

  if (!user && !pinToken) {
    return (
      <main className="min-h-screen bg-[#0d0914] pt-28 pb-16 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-[#161024] border border-white/12 rounded-2xl p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl tracking-wide text-white">
              Area docente
            </h1>
            <p className="text-sm leading-relaxed text-[#d9cbe6]">
              Inserisci il PIN docente per aprire l’editor, oppure accedi con il tuo account Google
              per salvare e pubblicare online le modifiche.
            </p>
          </div>

          <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-3">
            <label
              htmlFor="teacher-pin-input"
              className="block text-xs font-semibold uppercase tracking-wider text-[#ffd166]"
            >
              {pinStatus === 'unset' ? 'Configura il PIN docente (primo accesso)' : 'PIN docente'}
            </label>
            <input
              id="teacher-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder={pinStatus === 'unset' ? 'Scegli il PIN (min. 4 caratteri)' : 'Inserisci il PIN'}
              className="w-full h-12 px-4 rounded-xl bg-[#0d0914] border border-white/20 text-white placeholder:text-white/40 text-base tracking-[0.2em] font-mono focus:outline-none focus:border-[#ffd166]"
            />

            {pinStatus === 'unset' && (
              <p className="text-xs text-[#cfc3e3] leading-relaxed">
                Nessun PIN salvato in ambiente: impostalo ora per questa sessione (per renderlo
                permanente imposta la variabile <span className="font-mono text-[#ffd166]">TEACHER_PIN</span>).
              </p>
            )}

            {pinError && (
              <p className="text-sm text-[#ff9bb8] bg-[#ff4f9a]/12 border border-[#ff4f9a]/35 rounded-xl px-4 py-2.5">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              disabled={pinSubmitting || pinStatus === 'loading'}
              className="w-full inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 disabled:opacity-50 text-[#140c1f] font-bold text-sm sm:text-base transition-all cursor-pointer"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>
                {pinSubmitting
                  ? 'Verifica in corso…'
                  : pinStatus === 'unset'
                    ? 'Salva PIN ed entra'
                    : 'Entra con PIN'}
              </span>
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs text-[#b7a9ce]" aria-hidden="true">
            <span className="flex-1 h-px bg-white/12" />
            <span>oppure</span>
            <span className="flex-1 h-px bg-white/12" />
          </div>

          {authError && (
            <p className="text-sm text-[#ff9bb8] bg-[#ff4f9a]/12 border border-[#ff4f9a]/35 rounded-xl px-4 py-3">
              {authError}
            </p>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 h-11 px-6 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/18 text-white font-semibold text-sm transition-all cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Accedi con Google (salvataggio cloud)</span>
          </button>

          <p className="text-xs text-[#b7a9ce] leading-relaxed">
            Gli studenti non devono effettuare alcun accesso: aprono direttamente il link generato
            e iniziano l’Escape Room.
          </p>
        </div>
      </main>
    );
  }

  if (loading || !draft) {
    return (
      <main className="min-h-screen bg-[#0d0914] pt-28 px-6 flex items-center justify-center">
        <p className="text-sm text-[#d9cbe6]">Caricamento editor Area docente…</p>
      </main>
    );
  }

  const isPublished = savedIds.has(draft.id);
  const shareUrl = isPublished ? buildShareLink(draft.id) : '';
  const currentRoom = draft.rooms[activeRoomIdx] ?? draft.rooms[0];
  const currentChallenge = currentRoom.challenges[activeChallengeIdx] ?? currentRoom.challenges[0];

  return (
    <main className="min-h-screen bg-[#0d0914] text-[#f8f5fc] pt-24 pb-16 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header & primary toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-white/12">
          <div className="space-y-1.5">
            <p className="text-xs sm:text-sm text-[#cfc3e3]">
              Docente: {user ? user.displayName || user.email : 'Accesso con PIN'}
              {dirty && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#ffd166] font-medium">Modifiche non salvate</span>
                </>
              )}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl tracking-wide text-white">
              Gestione stage, domande e sfondi
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Seleziona edizione salvata"
              value={draft.id}
              onChange={(e) => handleSelectSession(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#181128] border border-white/20 text-sm text-white focus:outline-none focus:border-[#ffd166] max-w-[260px]"
            >
              {sessions.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {s.subtitle ? s.subtitle.slice(0, 28) : `Edizione ${i + 1}`} · {s.rooms.length}{' '}
                  stage{savedIds.has(s.id) ? '' : ' (bozza)'}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCreateNewSession}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-sm font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nuova edizione</span>
            </button>

            <button
              type="button"
              onClick={() => onPreviewConfig(draft)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-sm font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-[#ffd166]" aria-hidden="true" />
              <span>Anteprima</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 disabled:opacity-50 text-[#140c1f] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>
                {saving
                  ? 'Salvataggio…'
                  : isPinMode
                    ? 'Salva nella repository'
                    : isPublished
                      ? 'Salva modifiche'
                      : 'Salva e crea link'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-transparent hover:bg-white/[0.08] text-[#cfc3e3] hover:text-white text-sm cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Esci</span>
            </button>
          </div>
        </div>

        {/* PIN-only mode banner explaining repository save & optional Google cloud link */}
        {isPinMode && (
          <div className="rounded-2xl px-5 py-4 bg-[#ffd166]/10 border border-[#ffd166]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#fff1cc]">
              Accesso eseguito tramite PIN: clicca <strong>Salva nella repository</strong> per
              aggiornare definitivamente domande, opzioni, indizi e posizioni in{' '}
              <span className="font-mono">src/data/defaultRooms.ts</span>. Per sfondi personalizzati
              e link condivisibili online su Firestore puoi collegare anche il tuo account Google.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-[#ffd166] hover:brightness-105 text-[#140c1f] font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Collega Google</span>
            </button>
          </div>
        )}

        {/* Status feedback */}
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border ${
              feedback.kind === 'ok'
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                : 'bg-[#ff4f9a]/12 border-[#ff4f9a]/40 text-[#ffb3ca]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* One-click sync banner if admin has pre-existing saved edits not yet published to global app root */}
        {isAdmin && isPublished && !hasCustomMaster && !isLegacyEdition(draft) && (
          <div className="rounded-2xl px-5 py-4 bg-[#ff5c97]/12 border border-[#ff5c97]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#ffe3ee]">
              Le modifiche di questa edizione sono salvate nel link studenti, ma non risultano
              ancora applicate come versione definitiva dell’app principale.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handlePublishAsGlobalMaster()}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-[#ffd166] hover:brightness-105 text-[#140c1f] font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rendi definitiva nell’app</span>
            </button>
          </div>
        )}

        {/* Legacy edition upgrade callout when viewing an outdated 5-stage saved document */}
        {isLegacyEdition(draft) && (
          <div className="rounded-2xl px-5 py-4 bg-[#ffd166]/10 border border-[#ffd166]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#fff1cc]">
              Questa edizione risale a una versione precedente ({draft.rooms.length} stage) e non
              corrisponde ai {DEFAULT_ROOMS.length} stage attuali dell’app.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleUpgradeLegacySession()}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-[#ffd166] hover:brightness-105 text-[#140c1f] font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Aggiorna ai {DEFAULT_ROOMS.length} stage attuali</span>
            </button>
          </div>
        )}

        {/* Shareable student link & standalone HTML export */}
        <section className="bg-[#161024] border border-white/12 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm font-semibold text-white">
              Condivisione e pacchetto HTML completo
            </h2>
            {isPublished ? (
              <p className="text-xs sm:text-sm font-mono text-[#ffd166] truncate" title={shareUrl}>
                {shareUrl}
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-[#cfc3e3]">
                Clicca &ldquo;Salva e crea link&rdquo; per pubblicare il link online oppure scarica
                subito il file HTML autonomo pronto anche offline.
              </p>
            )}
            {exportingHtml && exportProgress && (
              <p className="text-xs text-[#ffd166] pt-0.5">{exportProgress}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!isPublished}
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-white text-[#140c1f] hover:bg-[#fff2cf] disabled:opacity-35 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Link copiato</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copia link</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={exportingHtml}
              onClick={() => void handleExportCompleteHtml()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-gradient-to-r from-[#ffd166] via-[#ff8c69] to-[#ff5c97] hover:brightness-110 disabled:opacity-50 text-[#140c1f] font-bold text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{exportingHtml ? 'Creazione HTML…' : 'Scarica HTML completo'}</span>
            </button>
          </div>
        </section>

        {/* Shared hidden image picker used by cover, stage editor, and the 14-stage grid */}
        <input
          ref={slotFileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleSlotFileSelected}
          className="hidden"
        />

        {/* Primary workspace switcher: Questions vs all 14 stage backgrounds */}
        <nav
          aria-label="Sezioni Area docente"
          className="flex flex-wrap items-center gap-2 border-b border-white/12 pb-3"
        >
          <button
            type="button"
            onClick={() => setEditorTab('questions')}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
              editorTab === 'questions'
                ? 'bg-[#ffd166] text-[#140c1f] border-[#ffd166]'
                : 'bg-[#161024] text-[#cfc3e3] border-white/12 hover:text-white hover:border-white/30'
            }`}
          >
            <ListChecks className="w-4 h-4" aria-hidden="true" />
            <span>Domande e indizi</span>
          </button>
          <button
            type="button"
            onClick={() => setEditorTab('backgrounds')}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border tabular-nums ${
              editorTab === 'backgrounds'
                ? 'bg-[#ffd166] text-[#140c1f] border-[#ffd166]'
                : 'bg-[#161024] text-[#cfc3e3] border-white/12 hover:text-white hover:border-white/30'
            }`}
          >
            <Images className="w-4 h-4" aria-hidden="true" />
            <span>Sfondi dei {draft.rooms.length} stage</span>
          </button>
        </nav>

        {editorTab === 'backgrounds' ? (
          <StageBackgroundsGrid
            heroImageUrl={draft.customHeroImageUrl ?? ''}
            rooms={draft.rooms}
            busySlots={busySlots}
            isAdmin={isAdmin}
            isPublished={isPublished}
            onPickImage={triggerPickBackground}
            onRestoreImage={(slotId) => void handleRestoreBackground(slotId)}
            onEditStageQuestions={(idx) => {
              setActiveRoomIdx(idx);
              setActiveChallengeIdx(0);
              setEditorTab('questions');
            }}
          />
        ) : (
          <>
            {/* General settings */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="cfg-title" className="block text-xs font-medium text-[#cfc3e3]">
              Titolo copertina
            </label>
            <input
              id="cfg-title"
              type="text"
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={draft.title}
              onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
              className="w-full h-11 px-3.5 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
            />
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label htmlFor="cfg-subtitle" className="block text-xs font-medium text-[#cfc3e3]">
              Sottotitolo / classe
            </label>
            <input
              id="cfg-subtitle"
              type="text"
              maxLength={SCHEMA_LIMITS.SUBTITLE_MAX}
              value={draft.subtitle}
              onChange={(e) => updateDraft((p) => ({ ...p, subtitle: e.target.value }))}
              className="w-full h-11 px-3.5 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="cfg-penalty" className="block text-xs font-medium text-[#cfc3e3]">
              Penalità (secondi)
            </label>
            <input
              id="cfg-penalty"
              type="number"
              min={SCHEMA_LIMITS.MIN_PENALTY_SECONDS}
              max={SCHEMA_LIMITS.MAX_PENALTY_SECONDS}
              value={draft.penaltySeconds}
              onChange={(e) =>
                updateDraft((p) => ({ ...p, penaltySeconds: Number(e.target.value) || 30 }))
              }
              className="w-full h-11 px-3.5 rounded-lg bg-[#161024] border border-white/15 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#ffd166]"
            />
          </div>

          <div className="md:col-span-2 flex items-end">
            <label className="w-full h-11 px-3 rounded-lg bg-[#161024] border border-white/15 flex items-center gap-2.5 text-xs text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.allowStudySheet}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, allowStudySheet: e.target.checked }))
                }
                className="w-4 h-4 accent-[#ff6b9d] rounded cursor-pointer"
              />
              <span>Scheda ripasso</span>
            </label>
          </div>

          {/* Opening cover slide background replacement */}
          <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#161024] border border-white/12 rounded-xl p-3.5 sm:p-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-24 sm:w-28 aspect-video rounded-lg overflow-hidden border border-white/15 bg-[#0d0914] shrink-0">
                <img
                  src={draft.customHeroImageUrl || HERO_IMAGE_URL}
                  alt="Anteprima sfondo copertina"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-white">
                  Sfondo copertina iniziale
                </p>
                <p className="text-xs text-[#bfb2d4]">
                  {draft.customHeroImageUrl
                    ? 'Immagine personalizzata attiva (sostituisce la copertina predefinita al salvataggio).'
                    : 'JPG, PNG o WebP ottimizzati automaticamente; la nuova immagine sostituisce la precedente.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={Boolean(busySlots[HERO_BG_SLOT])}
                onClick={() => triggerPickBackground(HERO_BG_SLOT)}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs sm:text-sm font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-[#ffd166]" aria-hidden="true" />
                <span>
                  {busySlots[HERO_BG_SLOT] ? 'Salvataggio…' : 'Sostituisci copertina'}
                </span>
              </button>
              {draft.customHeroImageUrl && (
                <button
                  type="button"
                  disabled={Boolean(busySlots[HERO_BG_SLOT])}
                  onClick={() => void handleRestoreBackground(HERO_BG_SLOT)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg hover:bg-white/[0.08] text-xs font-medium text-[#cfc3e3] hover:text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ripristina</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Room selector (compact dropdown + arrows for quick 14-room jump + scrollable tabs) */}
        <div className="space-y-3 border-b border-white/12 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1 max-w-md">
              <button
                type="button"
                disabled={activeRoomIdx <= 0}
                onClick={() => {
                  setActiveRoomIdx((i) => Math.max(0, i - 1));
                  setActiveChallengeIdx(0);
                }}
                aria-label="Stage precedente"
                className="w-9 h-9 shrink-0 rounded-lg bg-[#161024] hover:bg-white/[0.1] disabled:opacity-35 border border-white/15 flex items-center justify-center text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <select
                aria-label="Seleziona stage da modificare"
                value={activeRoomIdx}
                onChange={(e) => {
                  setActiveRoomIdx(Number(e.target.value));
                  setActiveChallengeIdx(0);
                }}
                className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#161024] border border-white/20 text-sm font-medium text-white tabular-nums focus:outline-none focus:border-[#ffd166]"
              >
                {draft.rooms.map((room, idx) => (
                  <option key={room.id} value={idx}>
                    Stage {String(idx + 1).padStart(2, '0')}/{draft.rooms.length} — {room.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={activeRoomIdx >= draft.rooms.length - 1}
                onClick={() => {
                  setActiveRoomIdx((i) => Math.min(draft.rooms.length - 1, i + 1));
                  setActiveChallengeIdx(0);
                }}
                aria-label="Stage successivo"
                className="w-9 h-9 shrink-0 rounded-lg bg-[#161024] hover:bg-white/[0.1] disabled:opacity-35 border border-white/15 flex items-center justify-center text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="hidden sm:block text-xs text-[#cfc3e3] tabular-nums shrink-0">
              {draft.rooms.length} stage ·{' '}
              {draft.rooms.reduce((sum, r) => sum + r.challenges.length, 0)} prove totali
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {draft.rooms.map((room, idx) => {
              const active = idx === activeRoomIdx;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setActiveRoomIdx(idx);
                    setActiveChallengeIdx(0);
                  }}
                  title={room.title}
                  className={`h-8 px-2.5 rounded-lg text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[#ffd166] text-[#140c1f] border-[#ffd166]'
                      : 'bg-[#161024] text-[#cfc3e3] border-white/12 hover:text-white hover:border-white/30'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected room editor */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Room metadata, hotspot click map, challenge list */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="room-title" className="block text-xs text-[#cfc3e3]">
                    Titolo stage
                  </label>
                  <input
                    id="room-title"
                    type="text"
                    maxLength={SCHEMA_LIMITS.ROOM_TITLE_MAX}
                    value={currentRoom.title}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        rooms: p.rooms.map((r, i) =>
                          i === activeRoomIdx ? { ...r, title: e.target.value } : r,
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="room-location" className="block text-xs text-[#cfc3e3]">
                    Ambientazione
                  </label>
                  <input
                    id="room-location"
                    type="text"
                    maxLength={SCHEMA_LIMITS.ROOM_LOCATION_MAX}
                    value={currentRoom.location}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        rooms: p.rooms.map((r, i) =>
                          i === activeRoomIdx ? { ...r, location: e.target.value } : r,
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="room-image" className="block text-xs text-[#cfc3e3]">
                  Sfondo stage
                </label>
                <select
                  id="room-image"
                  value={currentRoom.imageKey}
                  onChange={(e) => {
                    const nextKey = e.target.value as RoomImageKey;
                    const slotId = currentRoom.id;
                    updateDraft((p) => ({
                      ...p,
                      rooms: p.rooms.map((r, i) =>
                        i === activeRoomIdx
                          ? { ...r, imageKey: nextKey, customImageUrl: '' }
                          : r,
                      ),
                    }));
                    setPendingBgSlots((prev) => new Set(prev).add(slotId));
                  }}
                  className="w-full h-10 px-3 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                >
                  {ALL_ROOM_IMAGE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {ROOM_IMAGE_LABELS[key]}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busySlots[currentRoom.id])}
                    onClick={() => triggerPickBackground(currentRoom.id)}
                    className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#ffd166]" aria-hidden="true" />
                    <span>
                      {busySlots[currentRoom.id]
                        ? 'Salvataggio…'
                        : 'Carica nuovo sfondo (sostituisce)'}
                    </span>
                  </button>
                  {currentRoom.customImageUrl && (
                    <button
                      type="button"
                      disabled={Boolean(busySlots[currentRoom.id])}
                      onClick={() => void handleRestoreBackground(currentRoom.id)}
                      className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg hover:bg-white/[0.08] text-xs font-medium text-[#ffd166] hover:underline cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ripristina predefinito</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="room-intro" className="block text-xs text-[#cfc3e3]">
                  Breve consegna iniziale
                </label>
                <textarea
                  id="room-intro"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.ROOM_INTRO_MAX}
                  value={currentRoom.intro}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      rooms: p.rooms.map((r, i) =>
                        i === activeRoomIdx ? { ...r, intro: e.target.value } : r,
                      ),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#161024] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                />
              </div>
            </div>

            {/* Interactive hotspot & stage-header placement mini-preview */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#cfc3e3]">
                  Posizionamento sullo sfondo (clicca o trascina)
                </span>
                <div
                  role="group"
                  aria-label="Elemento da posizionare sullo sfondo"
                  className="inline-flex rounded-lg bg-[#161024] border border-white/15 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setPlacementTarget('challenge')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      placementTarget === 'challenge'
                        ? 'bg-[#ff5c97] text-[#140c1f]'
                        : 'text-[#cfc3e3] hover:text-white'
                    }`}
                  >
                    Prova {activeChallengeIdx + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlacementTarget('header')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      placementTarget === 'header'
                        ? 'bg-[#ffd166] text-[#140c1f]'
                        : 'text-[#cfc3e3] hover:text-white'
                    }`}
                  >
                    Riquadro stage
                  </button>
                </div>
              </div>

              <div
                onPointerDown={handlePreviewPointerDown}
                onPointerMove={handlePreviewPointerMove}
                onPointerUp={handlePreviewPointerUp}
                onPointerCancel={handlePreviewPointerUp}
                className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/15 cursor-crosshair select-none touch-none"
              >
                <img
                  src={currentRoom.customImageUrl || ROOM_IMAGE_MAP[currentRoom.imageKey]}
                  alt={`Anteprima ${currentRoom.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover pointer-events-none"
                />

                {/* Miniature preview of the stage header overlay card */}
                {(() => {
                  const hasCustomHeader =
                    typeof currentRoom.headerX === 'number' &&
                    typeof currentRoom.headerY === 'number';
                  const hx = hasCustomHeader ? (currentRoom.headerX as number) : 0;
                  const hy = hasCustomHeader ? (currentRoom.headerY as number) : 0;
                  return (
                    <div className="absolute inset-2 z-10 pointer-events-none">
                      <div
                        style={{
                          left: `${hx}%`,
                          top: `${hy}%`,
                          transform: `translate(-${hx}%, -${hy}%)`,
                        }}
                        className={`absolute max-w-[58%] rounded-md px-2 py-1 bg-[#120b1d]/84 backdrop-blur-sm border transition-colors ${
                          placementTarget === 'header'
                            ? 'border-[#ffd166] ring-2 ring-[#ffd166]/45 shadow-lg'
                            : 'border-white/30 opacity-85'
                        }`}
                      >
                        <p className="text-[8px] leading-tight font-medium text-[#ffd166] truncate">
                          Stage {String(activeRoomIdx + 1).padStart(2, '0')} · {currentRoom.location}
                        </p>
                        <p className="text-[11px] leading-tight font-display text-white truncate">
                          {currentRoom.title}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Challenge hotspots */}
                {currentRoom.challenges.map((ch, idx) => {
                  const selected = idx === activeChallengeIdx;
                  return (
                    <span
                      key={ch.id}
                      style={{ left: `${ch.x}%`, top: `${ch.y}%` }}
                      className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full font-mono text-xs font-bold flex items-center justify-center border-2 pointer-events-none ${
                        selected && placementTarget === 'challenge'
                          ? 'bg-[#ff5c97] border-white text-[#140c1f] scale-110 shadow-lg'
                          : selected
                            ? 'bg-[#ff5c97]/80 border-white/80 text-[#140c1f]'
                            : 'bg-[#140c1f]/85 border-[#ffd166] text-[#ffd166]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-mono text-[#bfb2d4] tabular-nums">
                  {placementTarget === 'header'
                    ? typeof currentRoom.headerX === 'number' &&
                      typeof currentRoom.headerY === 'number'
                      ? `Riquadro stage · Posizione sullo sfondo: X ${currentRoom.headerX}% · Y ${currentRoom.headerY}%`
                      : 'Riquadro stage · Posizione predefinita (alto a sinistra)'
                    : `Prova ${activeChallengeIdx + 1} · Posizione sul quadro: X ${currentChallenge.x}% · Y ${currentChallenge.y}%`}
                </p>

                {typeof currentRoom.headerX === 'number' &&
                  typeof currentRoom.headerY === 'number' && (
                    <button
                      type="button"
                      onClick={handleResetHeaderPosition}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#ffd166] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Ripristina riquadro</span>
                    </button>
                  )}
              </div>
            </div>

            {/* Challenge selector list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Prove nello stage ({currentRoom.challenges.length}/{SCHEMA_LIMITS.MAX_CHALLENGES})
                </h3>
                <button
                  type="button"
                  disabled={currentRoom.challenges.length >= SCHEMA_LIMITS.MAX_CHALLENGES}
                  onClick={handleAddChallenge}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#ffd166] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Aggiungi prova</span>
                </button>
              </div>

              <div className="divide-y divide-white/8 border border-white/12 rounded-xl overflow-hidden bg-[#161024]">
                {currentRoom.challenges.map((ch, idx) => {
                  const active = idx === activeChallengeIdx;
                  return (
                    <div
                      key={ch.id}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                        active ? 'bg-[#ff5c97]/16' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveChallengeIdx(idx)}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <p className="text-sm font-medium text-white truncate">
                          {idx + 1}. {ch.label}
                        </p>
                        <p className="text-xs text-[#bfb2d4] truncate">{ch.question}</p>
                      </button>
                      {currentRoom.challenges.length > SCHEMA_LIMITS.MIN_CHALLENGES && (
                        <button
                          type="button"
                          onClick={() => handleRemoveChallenge(idx)}
                          aria-label={`Elimina prova ${ch.label}`}
                          className="p-1.5 rounded-md text-[#bfb2d4] hover:text-[#ff85ae] hover:bg-white/8 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Active challenge detail editor */}
          <div className="lg:col-span-7 bg-[#161024] border border-white/12 rounded-2xl p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-7 space-y-1.5">
                <label htmlFor="ch-label" className="block text-xs font-medium text-[#cfc3e3]">
                  Nome punto cliccabile (prova {activeChallengeIdx + 1})
                </label>
                <input
                  id="ch-label"
                  type="text"
                  maxLength={SCHEMA_LIMITS.CHALLENGE_LABEL_MAX}
                  value={currentChallenge.label}
                  onChange={(e) => updateCurrentChallenge({ label: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <label htmlFor="ch-type" className="block text-xs font-medium text-[#cfc3e3]">
                  Tipo risposta
                </label>
                <select
                  id="ch-type"
                  value={currentChallenge.type}
                  onChange={(e) => {
                    const nextType = e.target.value as ChallengeType;
                    updateCurrentChallenge({
                      type: nextType,
                      options:
                        nextType === 'choice' && currentChallenge.options.every((o) => !o.trim())
                          ? ['Opzione A', 'Opzione B', 'Opzione C', 'Opzione D']
                          : currentChallenge.options,
                      acceptedAnswers:
                        nextType === 'text' && currentChallenge.acceptedAnswers.length === 0
                          ? ['risposta']
                          : currentChallenge.acceptedAnswers,
                    });
                  }}
                  className="w-full h-11 px-3 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                >
                  <option value="choice">Scelta multipla (A–D)</option>
                  <option value="text">Risposta aperta breve</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ch-question" className="block text-xs font-medium text-[#cfc3e3]">
                Domanda
              </label>
              <textarea
                id="ch-question"
                rows={3}
                maxLength={SCHEMA_LIMITS.QUESTION_MAX}
                value={currentChallenge.question}
                onChange={(e) => updateCurrentChallenge({ question: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white leading-relaxed focus:outline-none focus:border-[#ffd166]"
              />
            </div>

            {currentChallenge.type === 'choice' ? (
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#cfc3e3]">
                  Opzioni di risposta (seleziona quella corretta)
                </p>
                {OPTION_LETTERS.map((letter, idx) => (
                  <div key={letter} className="flex items-center gap-3">
                    <label className="flex items-center gap-2 shrink-0 cursor-pointer">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={currentChallenge.correctIndex === idx}
                        onChange={() => updateCurrentChallenge({ correctIndex: idx })}
                        className="w-4 h-4 accent-emerald-400 cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-[#ffd166] w-4">
                        {letter}
                      </span>
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.OPTION_MAX}
                      value={currentChallenge.options[idx] ?? ''}
                      onChange={(e) => {
                        const next = [...currentChallenge.options];
                        next[idx] = e.target.value;
                        updateCurrentChallenge({ options: next });
                      }}
                      className="flex-1 h-10 px-3 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white focus:outline-none focus:border-[#ffd166]"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="ch-answers" className="block text-xs font-medium text-[#cfc3e3]">
                  Risposte corrette accettate (separate da virgola)
                </label>
                <input
                  id="ch-answers"
                  type="text"
                  value={currentChallenge.acceptedAnswers.join(', ')}
                  onChange={(e) =>
                    updateCurrentChallenge({
                      acceptedAnswers: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .slice(0, SCHEMA_LIMITS.ACCEPTED_ANSWERS_MAX),
                    })
                  }
                  placeholder="es. ipconfig /all, ipconfig/all"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0f0a19] border border-white/15 font-mono text-sm text-white focus:outline-none focus:border-[#ffd166]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="ch-hint" className="block text-xs font-medium text-[#ffd166]">
                Indizio visibile allo studente su richiesta
              </label>
              <textarea
                id="ch-hint"
                rows={2}
                maxLength={SCHEMA_LIMITS.HINT_MAX}
                value={currentChallenge.hint}
                onChange={(e) => updateCurrentChallenge({ hint: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white leading-relaxed focus:outline-none focus:border-[#ffd166]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ch-explanation" className="block text-xs font-medium text-[#cfc3e3]">
                Spiegazione mostrata dopo la risposta esatta
              </label>
              <textarea
                id="ch-explanation"
                rows={2}
                maxLength={SCHEMA_LIMITS.EXPLANATION_MAX}
                value={currentChallenge.explanation}
                onChange={(e) => updateCurrentChallenge({ explanation: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0a19] border border-white/15 text-sm text-white leading-relaxed focus:outline-none focus:border-[#ffd166]"
              />
            </div>
          </div>
        </section>

          </>
        )}

        {/* Quiet bottom utility actions (inline confirmation, no browser alerts) */}
        <footer className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#bfb2d4]">
          <div className="flex flex-wrap items-center gap-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ripristina i 14 stage originali dal PDF</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-[#ffd166]">
                Confermi il ripristino nella bozza?
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="font-bold underline cursor-pointer"
                >
                  Sì, ripristina
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-white/75 hover:text-white cursor-pointer"
                >
                  Annulla
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Esporta backup (.json)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {isPublished &&
              (!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-[#ff8fb1] hover:text-[#ffb8ce] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Elimina questa edizione</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 text-[#ff9bb8]">
                  Il link smetterà di funzionare. Procedere?
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeleteSession}
                    className="font-bold underline cursor-pointer"
                  >
                    Elimina
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-white/75 hover:text-white cursor-pointer"
                  >
                    Annulla
                  </button>
                </span>
              ))}
          </div>
        </footer>
      </div>
    </main>
  );
}
