import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ALL_ROOM_IMAGE_KEYS,
  Challenge,
  EscapeRoomConfig,
  Room,
  RoomImageKey,
  SCHEMA_LIMITS,
} from '../types/escape';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  estimateJsonBytes,
  isValidBackgroundImageUrl,
  isValidCustomImageUrl,
  MAX_EDITION_BYTES,
} from './imageUpload';

const COLLECTION = 'escapeRooms';
const BG_SUBCOLLECTION = 'backgrounds';
const GLOBAL_BG_COLLECTION = 'stageBackgrounds';
const GLOBAL_DEFAULTS_COLLECTION = 'globalDefaults';
const GLOBAL_MAIN_DOC_ID = 'main';
const SLOT_ID_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;
const VALID_IMAGE_KEYS: RoomImageKey[] = ALL_ROOM_IMAGE_KEYS;

export const HERO_BG_SLOT = 'hero';
export const ADMIN_EMAIL = 'gladian@hotmail.it';

export function isValidBgSlotId(slotId: string): boolean {
  return SLOT_ID_PATTERN.test(slotId);
}

function clampStr(value: string, max: number, fallback = ''): string {
  const trimmed = String(value ?? '').trim();
  const base = trimmed.length > 0 ? trimmed : fallback;
  return base.slice(0, max);
}

function clampNum(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sanitizeId(raw: string, fallbackPrefix: string, index: number): string {
  const cleaned = String(raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (cleaned.length >= 2) return cleaned;
  return `${fallbackPrefix}-${index + 1}`;
}

export function generateSessionId(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = 'vn6-';
  for (let i = 0; i < bytes.length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function sanitizeRooms(rooms: Room[], options?: { stripInlineImages?: boolean }): Room[] {
  const stripInline = Boolean(options?.stripInlineImages);
  return rooms.slice(0, SCHEMA_LIMITS.MAX_ROOMS).map((room, rIdx) => {
    const imageKey: RoomImageKey = VALID_IMAGE_KEYS.includes(room.imageKey)
      ? room.imageKey
      : VALID_IMAGE_KEYS[rIdx % VALID_IMAGE_KEYS.length];

    const challenges: Challenge[] = (room.challenges ?? [])
      .slice(0, SCHEMA_LIMITS.MAX_CHALLENGES)
      .map((ch, cIdx) => {
        const type = ch.type === 'text' ? 'text' : 'choice';
        const rawOptions = Array.isArray(ch.options) ? ch.options : [];
        const optionsList = Array.from({ length: SCHEMA_LIMITS.OPTIONS_COUNT }, (_, i) =>
          clampStr(
            rawOptions[i] ?? '',
            SCHEMA_LIMITS.OPTION_MAX,
            type === 'choice' ? `Opzione ${i + 1}` : '',
          ),
        );
        const acceptedAnswers = (Array.isArray(ch.acceptedAnswers) ? ch.acceptedAnswers : [])
          .map((a) => clampStr(a, SCHEMA_LIMITS.ANSWER_MAX))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.ACCEPTED_ANSWERS_MAX);

        if (type === 'text' && acceptedAnswers.length === 0) {
          acceptedAnswers.push('risposta');
        }

        return {
          id: sanitizeId(ch.id, `r${rIdx + 1}-c`, cIdx),
          label: clampStr(ch.label, SCHEMA_LIMITS.CHALLENGE_LABEL_MAX, `Prova ${cIdx + 1}`),
          type,
          question: clampStr(ch.question, SCHEMA_LIMITS.QUESTION_MAX, 'Inserisci la domanda'),
          options: optionsList,
          correctIndex: clampNum(ch.correctIndex, 0, SCHEMA_LIMITS.OPTIONS_COUNT - 1, 0),
          acceptedAnswers,
          hint: clampStr(ch.hint, SCHEMA_LIMITS.HINT_MAX, 'Rileggi il riepilogo del capitolo.'),
          explanation: clampStr(ch.explanation, SCHEMA_LIMITS.EXPLANATION_MAX, ''),
          x: clampNum(ch.x, 8, 92, 20 + ((cIdx * 20) % 65)),
          y: clampNum(ch.y, 18, 82, 45 + ((cIdx * 11) % 30)),
        };
      });

    const retainedUrl =
      !stripInline && isValidBackgroundImageUrl(room.customImageUrl) ? room.customImageUrl : '';

    const hasHeaderPos =
      typeof room.headerX === 'number' &&
      Number.isFinite(room.headerX) &&
      typeof room.headerY === 'number' &&
      Number.isFinite(room.headerY);

    return {
      id: sanitizeId(room.id, 'room', rIdx),
      title: clampStr(room.title, SCHEMA_LIMITS.ROOM_TITLE_MAX, `Stage ${rIdx + 1}`),
      location: clampStr(room.location, SCHEMA_LIMITS.ROOM_LOCATION_MAX, `Settore ${rIdx + 1}`),
      topic: clampStr(room.topic, SCHEMA_LIMITS.ROOM_TOPIC_MAX, 'Reti di calcolatori'),
      intro: clampStr(room.intro, SCHEMA_LIMITS.ROOM_INTRO_MAX, ''),
      imageKey,
      customImageUrl: retainedUrl,
      ...(hasHeaderPos
        ? {
            headerX: clampNum(room.headerX as number, 0, 100, 0),
            headerY: clampNum(room.headerY as number, 0, 100, 0),
          }
        : {}),
      challenges:
        challenges.length >= SCHEMA_LIMITS.MIN_CHALLENGES
          ? challenges
          : [
              {
                id: `r${rIdx + 1}-c1`,
                label: 'Prova 1',
                type: 'choice',
                question: 'Inserisci la domanda',
                options: ['Opzione 1', 'Opzione 2', 'Opzione 3', 'Opzione 4'],
                correctIndex: 0,
                acceptedAnswers: [],
                hint: 'Aggiungi un indizio utile.',
                explanation: '',
                x: 50,
                y: 50,
              },
            ],
    };
  });
}

function docToConfig(id: string, data: Record<string, unknown>): EscapeRoomConfig {
  const rooms = Array.isArray(data.rooms) ? sanitizeRooms(data.rooms as Room[]) : [];
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    title: clampStr(String(data.title ?? ''), SCHEMA_LIMITS.TITLE_MAX, 'VICE CITY NET VI'),
    subtitle: clampStr(String(data.subtitle ?? ''), SCHEMA_LIMITS.SUBTITLE_MAX, ''),
    penaltySeconds: clampNum(
      Number(data.penaltySeconds ?? 30),
      SCHEMA_LIMITS.MIN_PENALTY_SECONDS,
      SCHEMA_LIMITS.MAX_PENALTY_SECONDS,
      30,
    ),
    allowStudySheet: Boolean(data.allowStudySheet),
    customHeroImageUrl: isValidCustomImageUrl(data.customHeroImageUrl)
      ? data.customHeroImageUrl
      : '',
    rooms,
  };
}

async function readBackgroundSlotMap(
  slotIds: string[],
  makeRef: (slotId: string) => DocumentReference,
): Promise<Record<string, string>> {
  const uniqueSlots = Array.from(new Set(slotIds.filter(isValidBgSlotId)));
  const entries = await Promise.all(
    uniqueSlots.map(async (slotId) => {
      try {
        const snap = await getDoc(makeRef(slotId));
        if (!snap.exists()) return [slotId, ''] as const;
        const data = snap.data() as Record<string, unknown>;
        const imageUrl = isValidBackgroundImageUrl(data.imageUrl) ? data.imageUrl : '';
        return [slotId, imageUrl] as const;
      } catch {
        return [slotId, ''] as const;
      }
    }),
  );

  const map: Record<string, string> = {};
  for (const [slotId, url] of entries) {
    if (url) map[slotId] = url;
  }
  return map;
}

export function applyBackgroundMapToConfig(
  config: EscapeRoomConfig,
  bgMap: Record<string, string>,
): EscapeRoomConfig {
  return {
    ...config,
    customHeroImageUrl: bgMap[HERO_BG_SLOT] ?? config.customHeroImageUrl ?? '',
    rooms: config.rooms.map((room) => ({
      ...room,
      customImageUrl: bgMap[room.id] ?? room.customImageUrl ?? '',
    })),
  };
}

export async function fetchGlobalDefaultBackgrounds(
  roomIds: string[],
): Promise<Record<string, string>> {
  return readBackgroundSlotMap([HERO_BG_SLOT, ...roomIds], (slotId) =>
    doc(db, GLOBAL_BG_COLLECTION, slotId),
  );
}

export async function fetchGlobalMasterConfig(
  fallback: EscapeRoomConfig,
): Promise<{ config: EscapeRoomConfig; hasCustomMaster: boolean }> {
  const masterRef = doc(db, GLOBAL_DEFAULTS_COLLECTION, GLOBAL_MAIN_DOC_ID);
  const fallbackIds = fallback.rooms.map((r) => r.id);

  const [masterSnap, initialBgMap] = await Promise.all([
    getDoc(masterRef).catch(() => null),
    fetchGlobalDefaultBackgrounds(fallbackIds).catch(() => ({} as Record<string, string>)),
  ]);

  let base = fallback;
  let hasCustomMaster = false;
  if (masterSnap?.exists()) {
    const parsed = docToConfig(fallback.id, masterSnap.data() as Record<string, unknown>);
    if (parsed.rooms.length > 0) {
      base = parsed;
      hasCustomMaster = true;
    }
  }

  const missingIds = base.rooms.map((r) => r.id).filter((id) => !fallbackIds.includes(id));
  const extraBgMap =
    missingIds.length > 0
      ? await readBackgroundSlotMap(missingIds, (slotId) =>
          doc(db, GLOBAL_BG_COLLECTION, slotId),
        ).catch(() => ({} as Record<string, string>))
      : {};

  return {
    config: applyBackgroundMapToConfig(base, { ...initialBgMap, ...extraBgMap }),
    hasCustomMaster,
  };
}

export async function saveGlobalMasterConfig(
  config: EscapeRoomConfig,
  adminUid: string,
  options?: { syncCustomBackgrounds?: boolean },
): Promise<void> {
  const fullRooms = sanitizeRooms(config.rooms);
  const fullHero = isValidBackgroundImageUrl(config.customHeroImageUrl)
    ? config.customHeroImageUrl
    : '';

  const baseFields = {
    title: clampStr(config.title, SCHEMA_LIMITS.TITLE_MAX, 'VICE CITY NET VI'),
    subtitle: clampStr(
      config.subtitle,
      SCHEMA_LIMITS.SUBTITLE_MAX,
      'Escape Room · Reti di calcolatori',
    ),
    penaltySeconds: clampNum(
      config.penaltySeconds,
      SCHEMA_LIMITS.MIN_PENALTY_SECONDS,
      SCHEMA_LIMITS.MAX_PENALTY_SECONDS,
      30,
    ),
    allowStudySheet: Boolean(config.allowStudySheet),
    customHeroImageUrl: '',
    rooms: sanitizeRooms(fullRooms, { stripInlineImages: true }),
    updatedAt: serverTimestamp(),
  };

  if (estimateJsonBytes({ ...baseFields, ownerId: adminUid, updatedAt: 0 }) > MAX_EDITION_BYTES) {
    throw new Error('EDITION_TOO_LARGE');
  }

  const path = `${GLOBAL_DEFAULTS_COLLECTION}/${GLOBAL_MAIN_DOC_ID}`;
  const ref = doc(db, GLOBAL_DEFAULTS_COLLECTION, GLOBAL_MAIN_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ...baseFields,
        ownerId: adminUid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  if (options?.syncCustomBackgrounds) {
    const bgSync: Promise<void>[] = [];
    if (fullHero) {
      bgSync.push(
        saveStageBackground({
          sessionId: null,
          ownerId: adminUid,
          slotId: HERO_BG_SLOT,
          imageUrl: fullHero,
          alsoSaveAsGlobalDefault: true,
        }),
      );
    }
    for (const room of fullRooms) {
      if (room.customImageUrl && isValidBackgroundImageUrl(room.customImageUrl)) {
        bgSync.push(
          saveStageBackground({
            sessionId: null,
            ownerId: adminUid,
            slotId: room.id,
            imageUrl: room.customImageUrl,
            alsoSaveAsGlobalDefault: true,
          }),
        );
      }
    }
    await Promise.all(bgSync);
  }
}

export async function resetGlobalMasterConfig(): Promise<void> {
  const path = `${GLOBAL_DEFAULTS_COLLECTION}/${GLOBAL_MAIN_DOC_ID}`;
  try {
    const ref = doc(db, GLOBAL_DEFAULTS_COLLECTION, GLOBAL_MAIN_DOC_ID);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const legacyInlineSlots = new Map<string, Set<string>>();

async function hydrateEditionBackgrounds(config: EscapeRoomConfig): Promise<EscapeRoomConfig> {
  const slotIds = [HERO_BG_SLOT, ...config.rooms.map((r) => r.id)];
  const bgMap = await readBackgroundSlotMap(slotIds, (slotId) =>
    doc(db, COLLECTION, config.id, BG_SUBCOLLECTION, slotId),
  );
  const pendingMigration = new Set<string>();
  if (config.customHeroImageUrl && !bgMap[HERO_BG_SLOT]) {
    pendingMigration.add(HERO_BG_SLOT);
  }
  for (const room of config.rooms) {
    if (room.customImageUrl && !bgMap[room.id]) {
      pendingMigration.add(room.id);
    }
  }
  if (pendingMigration.size > 0) {
    legacyInlineSlots.set(config.id, pendingMigration);
  } else {
    legacyInlineSlots.delete(config.id);
  }
  return applyBackgroundMapToConfig(config, bgMap);
}

async function upsertBackgroundDoc(
  ref: DocumentReference,
  ownerId: string,
  imageUrl: string,
  path: string,
): Promise<void> {
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        imageUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId,
        imageUrl,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStageBackground(params: {
  sessionId: string | null;
  ownerId: string;
  slotId: string;
  imageUrl: string;
  alsoSaveAsGlobalDefault?: boolean;
}): Promise<void> {
  const { sessionId, ownerId, slotId, imageUrl, alsoSaveAsGlobalDefault } = params;
  if (!isValidBgSlotId(slotId) || !isValidBackgroundImageUrl(imageUrl)) {
    throw new Error('Immagine non valida o formato non supportato.');
  }

  const tasks: Promise<void>[] = [];
  if (sessionId && SCHEMA_LIMITS.ID_PATTERN.test(sessionId)) {
    const path = `${COLLECTION}/${sessionId}/${BG_SUBCOLLECTION}/${slotId}`;
    tasks.push(
      upsertBackgroundDoc(
        doc(db, COLLECTION, sessionId, BG_SUBCOLLECTION, slotId),
        ownerId,
        imageUrl,
        path,
      ),
    );
  }
  if (alsoSaveAsGlobalDefault) {
    const globalPath = `${GLOBAL_BG_COLLECTION}/${slotId}`;
    tasks.push(
      upsertBackgroundDoc(doc(db, GLOBAL_BG_COLLECTION, slotId), ownerId, imageUrl, globalPath),
    );
  }
  await Promise.all(tasks);
}

export async function removeStageBackground(params: {
  sessionId: string | null;
  slotId: string;
  alsoRemoveFromGlobalDefault?: boolean;
}): Promise<void> {
  const { sessionId, slotId, alsoRemoveFromGlobalDefault } = params;
  if (!isValidBgSlotId(slotId)) return;

  const tasks: Promise<void>[] = [];
  if (sessionId && SCHEMA_LIMITS.ID_PATTERN.test(sessionId)) {
    const path = `${COLLECTION}/${sessionId}/${BG_SUBCOLLECTION}/${slotId}`;
    tasks.push(
      deleteDoc(doc(db, COLLECTION, sessionId, BG_SUBCOLLECTION, slotId)).catch((error) => {
        handleFirestoreError(error, OperationType.DELETE, path);
      }),
    );
  }
  if (alsoRemoveFromGlobalDefault) {
    const globalPath = `${GLOBAL_BG_COLLECTION}/${slotId}`;
    tasks.push(
      deleteDoc(doc(db, GLOBAL_BG_COLLECTION, slotId)).catch((error) => {
        handleFirestoreError(error, OperationType.DELETE, globalPath);
      }),
    );
  }
  await Promise.all(tasks);
}

async function deleteAllSubcollectionBackgrounds(sessionId: string): Promise<void> {
  const subPath = `${COLLECTION}/${sessionId}/${BG_SUBCOLLECTION}`;
  try {
    const snap = await getDocs(query(collection(db, COLLECTION, sessionId, BG_SUBCOLLECTION), limit(25)));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, subPath);
  }
}

export async function fetchEscapeRoomById(sessionId: string): Promise<EscapeRoomConfig | null> {
  if (!SCHEMA_LIMITS.ID_PATTERN.test(sessionId)) {
    return null;
  }
  const path = `${COLLECTION}/${sessionId}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION, sessionId));
    if (!snap.exists()) return null;
    const config = docToConfig(snap.id, snap.data() as Record<string, unknown>);
    if (config.rooms.length === 0) return null;
    return await hydrateEditionBackgrounds(config);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listTeacherEscapeRooms(ownerId: string): Promise<EscapeRoomConfig[]> {
  try {
    const q = query(collection(db, COLLECTION), where('ownerId', '==', ownerId), limit(20));
    const snap = await getDocs(q);
    const baseList = snap.docs.map((d) => docToConfig(d.id, d.data() as Record<string, unknown>));
    return await Promise.all(baseList.map((cfg) => hydrateEditionBackgrounds(cfg)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION);
  }
}

export async function createTeacherEscapeRoom(
  config: EscapeRoomConfig,
  options?: { alsoSaveAsGlobalDefault?: boolean },
): Promise<EscapeRoomConfig> {
  const id = SCHEMA_LIMITS.ID_PATTERN.test(config.id) ? config.id : generateSessionId();
  const fullRooms = sanitizeRooms(config.rooms);
  const fullHero = isValidBackgroundImageUrl(config.customHeroImageUrl)
    ? config.customHeroImageUrl
    : '';

  // Keep parent edition document compact; each background image lives in its own subcollection doc.
  const payload = {
    ownerId: config.ownerId,
    title: clampStr(config.title, SCHEMA_LIMITS.TITLE_MAX, 'VICE CITY NET VI'),
    subtitle: clampStr(config.subtitle, SCHEMA_LIMITS.SUBTITLE_MAX, 'Escape Room · Reti di calcolatori'),
    penaltySeconds: clampNum(
      config.penaltySeconds,
      SCHEMA_LIMITS.MIN_PENALTY_SECONDS,
      SCHEMA_LIMITS.MAX_PENALTY_SECONDS,
      30,
    ),
    allowStudySheet: Boolean(config.allowStudySheet),
    customHeroImageUrl: '',
    rooms: sanitizeRooms(fullRooms, { stripInlineImages: true }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (estimateJsonBytes({ ...payload, createdAt: 0, updatedAt: 0 }) > MAX_EDITION_BYTES) {
    throw new Error('EDITION_TOO_LARGE');
  }

  const path = `${COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, COLLECTION, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const alsoGlobal = Boolean(options?.alsoSaveAsGlobalDefault);
  const bgWrites: Promise<void>[] = [];
  if (fullHero) {
    bgWrites.push(
      saveStageBackground({
        sessionId: id,
        ownerId: payload.ownerId,
        slotId: HERO_BG_SLOT,
        imageUrl: fullHero,
        alsoSaveAsGlobalDefault: alsoGlobal,
      }),
    );
  }
  for (const room of fullRooms) {
    if (room.customImageUrl && isValidBackgroundImageUrl(room.customImageUrl)) {
      bgWrites.push(
        saveStageBackground({
          sessionId: id,
          ownerId: payload.ownerId,
          slotId: room.id,
          imageUrl: room.customImageUrl,
          alsoSaveAsGlobalDefault: alsoGlobal,
        }),
      );
    }
  }
  await Promise.all(bgWrites);

  return {
    id,
    ownerId: payload.ownerId,
    title: payload.title,
    subtitle: payload.subtitle,
    penaltySeconds: payload.penaltySeconds,
    allowStudySheet: payload.allowStudySheet,
    customHeroImageUrl: fullHero,
    rooms: fullRooms,
  };
}

export async function updateTeacherEscapeRoom(
  config: EscapeRoomConfig,
  options?: {
    dirtyBgSlots?: string[];
    resetAllBackgrounds?: boolean;
    alsoSaveAsGlobalDefault?: boolean;
  },
): Promise<EscapeRoomConfig> {
  const fullRooms = sanitizeRooms(config.rooms);
  const fullHero = isValidBackgroundImageUrl(config.customHeroImageUrl)
    ? config.customHeroImageUrl
    : '';
  const alsoGlobal = Boolean(options?.alsoSaveAsGlobalDefault);

  const legacySlots = legacyInlineSlots.get(config.id);
  const slotsToSync = Array.from(
    new Set([...(options?.dirtyBgSlots ?? []), ...(legacySlots ? Array.from(legacySlots) : [])]),
  );

  // Sync dedicated background docs only when requested (or migrating legacy inline images).
  if (options?.resetAllBackgrounds) {
    await deleteAllSubcollectionBackgrounds(config.id);
    if (alsoGlobal) {
      await Promise.all(
        [HERO_BG_SLOT, ...fullRooms.map((r) => r.id)].map((slotId) =>
          removeStageBackground({
            sessionId: null,
            slotId,
            alsoRemoveFromGlobalDefault: true,
          }),
        ),
      );
    }
    legacyInlineSlots.delete(config.id);
  } else if (slotsToSync.length > 0) {
    const slotMap = new Map<string, string>();
    slotMap.set(HERO_BG_SLOT, fullHero);
    for (const room of fullRooms) {
      slotMap.set(room.id, room.customImageUrl ?? '');
    }
    await Promise.all(
      slotsToSync.map((slotId) => {
        const url = slotMap.get(slotId) ?? '';
        return url
          ? saveStageBackground({
              sessionId: config.id,
              ownerId: config.ownerId,
              slotId,
              imageUrl: url,
              alsoSaveAsGlobalDefault: alsoGlobal,
            })
          : removeStageBackground({
              sessionId: config.id,
              slotId,
              alsoRemoveFromGlobalDefault: alsoGlobal,
            });
      }),
    );
    legacyInlineSlots.delete(config.id);
  }

  const payload = {
    title: clampStr(config.title, SCHEMA_LIMITS.TITLE_MAX, 'VICE CITY NET VI'),
    subtitle: clampStr(config.subtitle, SCHEMA_LIMITS.SUBTITLE_MAX, 'Escape Room · Reti di calcolatori'),
    penaltySeconds: clampNum(
      config.penaltySeconds,
      SCHEMA_LIMITS.MIN_PENALTY_SECONDS,
      SCHEMA_LIMITS.MAX_PENALTY_SECONDS,
      30,
    ),
    allowStudySheet: Boolean(config.allowStudySheet),
    customHeroImageUrl: '',
    rooms: sanitizeRooms(fullRooms, { stripInlineImages: true }),
    updatedAt: serverTimestamp(),
  };

  if (estimateJsonBytes({ ...payload, updatedAt: 0 }) > MAX_EDITION_BYTES) {
    throw new Error('EDITION_TOO_LARGE');
  }

  const path = `${COLLECTION}/${config.id}`;
  try {
    await updateDoc(doc(db, COLLECTION, config.id), payload);
    return {
      ...config,
      title: payload.title,
      subtitle: payload.subtitle,
      penaltySeconds: payload.penaltySeconds,
      allowStudySheet: payload.allowStudySheet,
      customHeroImageUrl: fullHero,
      rooms: fullRooms,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherEscapeRoom(sessionId: string): Promise<void> {
  await deleteAllSubcollectionBackgrounds(sessionId);
  const path = `${COLLECTION}/${sessionId}`;
  try {
    await deleteDoc(doc(db, COLLECTION, sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function buildShareLink(sessionId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('session', sessionId);
  return url.toString();
}
