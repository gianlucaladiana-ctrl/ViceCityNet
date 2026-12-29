import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const HOST = '0.0.0.0';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 8;
const ID_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;
const ALLOWED_IMAGE_KEYS = new Set<string>([
  'city_highway',
  'duo_highway_overpass',
  'server_datacenter',
  'duo_fiber_tower',
  'palms_apartments',
  'duo_apt_vestibule',
  'hotel_lobby',
  'duo_intercom_gate',
  'skyline_garage',
  'duo_security_booth',
  'duo_concierge_desk',
  'penthouse_exit',
  'addressing',
  'devices',
  'paradigms',
  'protocols',
  'finale',
]);

type SanitizedChallenge = {
  id: string;
  label: string;
  type: 'choice' | 'text';
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
  x: number;
  y: number;
};

type SanitizedRoom = {
  id: string;
  title: string;
  location: string;
  topic: string;
  intro: string;
  imageKey: string;
  headerX?: number;
  headerY?: number;
  challenges: SanitizedChallenge[];
};

type SanitizedDefaults = {
  config: {
    title: string;
    subtitle: string;
    penaltySeconds: number;
    allowStudySheet: boolean;
  };
  rooms: SanitizedRoom[];
};

type ClaimedPinRecord = {
  saltHex: string;
  hashHex: string;
};

let claimedPin: ClaimedPinRecord | null = null;
const activeSessions = new Map<string, number>();
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function getEnvPin(): string {
  return (process.env.TEACHER_PIN ?? '').trim();
}

function getPinStatus(): { configured: boolean; mode: 'env' | 'claimed' | 'unset' } {
  if (getEnvPin().length > 0) {
    return { configured: true, mode: 'env' };
  }
  if (claimedPin !== null) {
    return { configured: true, mode: 'claimed' };
  }
  return { configured: false, mode: 'unset' };
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function hashPinWithSalt(pin: string, saltHex: string): Buffer {
  return crypto.scryptSync(pin, Buffer.from(saltHex, 'hex'), 32);
}

function verifyPin(candidate: string): boolean {
  const envPin = getEnvPin();
  if (envPin.length > 0) {
    return crypto.timingSafeEqual(sha256Digest(candidate), sha256Digest(envPin));
  }
  if (!claimedPin) {
    return false;
  }
  const actual = hashPinWithSalt(candidate, claimedPin.saltHex);
  const expected = Buffer.from(claimedPin.hashHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function pruneExpiredState(now: number): void {
  for (const [token, expiresAt] of activeSessions.entries()) {
    if (expiresAt <= now) activeSessions.delete(token);
  }
  for (const [ip, bucket] of rateLimitBuckets.entries()) {
    if (bucket.resetAt <= now) rateLimitBuckets.delete(ip);
  }
}

function checkRateLimit(req: Request): boolean {
  const now = Date.now();
  pruneExpiredState(now);
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const bucket = rateLimitBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function resetRateLimit(req: Request): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  rateLimitBuckets.delete(ip);
}

function issueSession(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(token, expiresAt);
  return { token, expiresAt };
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length >= 32 && token.length <= 128 ? token : null;
}

function isValidSessionToken(token: string | null): boolean {
  if (!token) return false;
  const expiresAt = activeSessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function validatePinInput(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 32) return null;
  return trimmed;
}

function readBoundedString(raw: unknown, min: number, max: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  return trimmed;
}

function readBoundedInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function validateAndSanitizeDefaultsPayload(
  body: unknown,
): { ok: true; data: SanitizedDefaults } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Dati non validi.' };
  }
  const obj = body as Record<string, unknown>;
  const title = readBoundedString(obj.title, 1, 100);
  const subtitle = readBoundedString(obj.subtitle ?? '', 0, 160);
  const penaltySeconds = readBoundedInt(obj.penaltySeconds, 5, 180);
  if (!title || subtitle === null || penaltySeconds === null || typeof obj.allowStudySheet !== 'boolean') {
    return { ok: false, error: 'Impostazioni generali non valide o fuori limite.' };
  }

  if (!Array.isArray(obj.rooms) || obj.rooms.length < 1 || obj.rooms.length > 16) {
    return { ok: false, error: 'Il numero di stage deve essere compreso tra 1 e 16.' };
  }

  const rooms: SanitizedRoom[] = [];
  for (let rIdx = 0; rIdx < obj.rooms.length; rIdx += 1) {
    const rawRoom = obj.rooms[rIdx];
    if (!rawRoom || typeof rawRoom !== 'object' || Array.isArray(rawRoom)) {
      return { ok: false, error: `Stage ${rIdx + 1} non valido.` };
    }
    const r = rawRoom as Record<string, unknown>;
    const id = typeof r.id === 'string' && ID_PATTERN.test(r.id) ? r.id : null;
    const roomTitle = readBoundedString(r.title, 1, 80);
    const location = readBoundedString(r.location, 1, 80);
    const topic = readBoundedString(r.topic, 1, 80);
    const intro = readBoundedString(r.intro ?? '', 0, 500);
    const imageKey =
      typeof r.imageKey === 'string' && ALLOWED_IMAGE_KEYS.has(r.imageKey) ? r.imageKey : null;
    if (!id || !roomTitle || !location || !topic || intro === null || !imageKey) {
      return { ok: false, error: `Dati non validi nello stage ${rIdx + 1}.` };
    }

    let headerX: number | undefined;
    let headerY: number | undefined;
    if (r.headerX !== undefined) {
      const parsedX = readBoundedInt(r.headerX, 0, 100);
      if (parsedX === null) return { ok: false, error: `Posizione titolo non valida nello stage ${rIdx + 1}.` };
      headerX = parsedX;
    }
    if (r.headerY !== undefined) {
      const parsedY = readBoundedInt(r.headerY, 0, 100);
      if (parsedY === null) return { ok: false, error: `Posizione titolo non valida nello stage ${rIdx + 1}.` };
      headerY = parsedY;
    }

    if (!Array.isArray(r.challenges) || r.challenges.length < 1 || r.challenges.length > 8) {
      return { ok: false, error: `Lo stage ${rIdx + 1} deve contenere tra 1 e 8 prove.` };
    }

    const challenges: SanitizedChallenge[] = [];
    for (let cIdx = 0; cIdx < r.challenges.length; cIdx += 1) {
      const rawCh = r.challenges[cIdx];
      if (!rawCh || typeof rawCh !== 'object' || Array.isArray(rawCh)) {
        return { ok: false, error: `Prova ${cIdx + 1} dello stage ${rIdx + 1} non valida.` };
      }
      const ch = rawCh as Record<string, unknown>;
      const chId = typeof ch.id === 'string' && ID_PATTERN.test(ch.id) ? ch.id : null;
      const label = readBoundedString(ch.label, 1, 60);
      const type = ch.type === 'choice' || ch.type === 'text' ? ch.type : null;
      const question = readBoundedString(ch.question, 1, 450);
      const hint = readBoundedString(ch.hint ?? '', 0, 350);
      const explanation = readBoundedString(ch.explanation ?? '', 0, 450);
      const correctIndex = readBoundedInt(ch.correctIndex, 0, 3);
      const x = readBoundedInt(ch.x, 0, 100);
      const y = readBoundedInt(ch.y, 0, 100);

      if (
        !chId ||
        !label ||
        !type ||
        !question ||
        hint === null ||
        explanation === null ||
        correctIndex === null ||
        x === null ||
        y === null
      ) {
        return { ok: false, error: `Dati non validi nella prova ${cIdx + 1} dello stage ${rIdx + 1}.` };
      }

      if (!Array.isArray(ch.options) || ch.options.length !== 4) {
        return { ok: false, error: `La prova ${cIdx + 1} dello stage ${rIdx + 1} deve avere 4 opzioni.` };
      }
      const optList: string[] = [];
      for (const rawOpt of ch.options) {
        const opt = readBoundedString(rawOpt ?? '', 0, 220);
        if (opt === null) {
          return { ok: false, error: `Un'opzione della prova ${cIdx + 1} dello stage ${rIdx + 1} supera 220 caratteri.` };
        }
        optList.push(opt);
      }

      if (!Array.isArray(ch.acceptedAnswers) || ch.acceptedAnswers.length > 6) {
        return { ok: false, error: `Risposte accettate non valide nella prova ${cIdx + 1} dello stage ${rIdx + 1}.` };
      }
      const acceptedAnswers: string[] = [];
      for (const rawAns of ch.acceptedAnswers) {
        const ans = readBoundedString(rawAns, 0, 80);
        if (ans === null) {
          return { ok: false, error: `Una risposta accettata della prova ${cIdx + 1} supera 80 caratteri.` };
        }
        if (ans.length > 0) acceptedAnswers.push(ans);
      }

      challenges.push({
        id: chId,
        label,
        type,
        question,
        options: [optList[0], optList[1], optList[2], optList[3]],
        correctIndex,
        acceptedAnswers,
        hint,
        explanation,
        x,
        y,
      });
    }

    const sanitizedRoom: SanitizedRoom = {
      id,
      title: roomTitle,
      location,
      topic,
      intro,
      imageKey,
      ...(headerX !== undefined ? { headerX } : {}),
      ...(headerY !== undefined ? { headerY } : {}),
      challenges,
    };
    rooms.push(sanitizedRoom);
  }

  return {
    ok: true,
    data: {
      config: {
        title,
        subtitle,
        penaltySeconds,
        allowStudySheet: obj.allowStudySheet,
      },
      rooms,
    },
  };
}

function safeJsonForTs(value: unknown): string {
  return JSON.stringify(value, null, 2)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function writeDefaultRoomsFile(data: SanitizedDefaults): Promise<void> {
  const dataDir = path.resolve(__dirname, 'src', 'data');
  const targetFile = path.resolve(dataDir, 'defaultRooms.ts');
  if (!targetFile.startsWith(dataDir + path.sep)) {
    throw new Error('INVALID_PATH');
  }

  const current = await fs.promises.readFile(targetFile, 'utf8');
  const configMarker = 'export const DEFAULT_CONFIG = ';
  const studyMarker = 'export const STUDY_SHEET_ITEMS: StudySheetItem[] = [';
  const configStart = current.indexOf(configMarker);
  const studyStart = current.indexOf(studyMarker);
  if (configStart === -1 || studyStart === -1 || studyStart <= configStart) {
    throw new Error('UNEXPECTED_FILE_STRUCTURE');
  }

  const prefix = current.slice(0, configStart);
  const suffix = current.slice(studyStart);
  const nextContent =
    `${prefix}` +
    `export const DEFAULT_CONFIG = ${safeJsonForTs(data.config)};\n\n` +
    `export const DEFAULT_ROOMS: Room[] = ${safeJsonForTs(data.rooms)};\n\n` +
    `${suffix}`;

  const tmpFile = path.resolve(
    dataDir,
    `.defaultRooms.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  if (!tmpFile.startsWith(dataDir + path.sep)) {
    throw new Error('INVALID_PATH');
  }
  try {
    await fs.promises.writeFile(tmpFile, nextContent, 'utf8');
    await fs.promises.rename(tmpFile, targetFile);
  } catch (err) {
    await fs.promises.unlink(tmpFile).catch(() => {});
    throw err;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use('/api/teacher/save-defaults', express.json({ limit: '256kb' }));
  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/teacher/pin-status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPinStatus());
  });

  app.post('/api/teacher/pin-setup', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Troppi tentativi. Riprova tra qualche minuto.' });
      return;
    }
    const status = getPinStatus();
    if (status.configured) {
      res.status(409).json({ error: 'Il PIN dell’Area docente è già configurato.' });
      return;
    }
    const pin = validatePinInput(req.body?.pin);
    if (!pin) {
      res.status(400).json({ error: 'Inserisci un PIN valido (almeno 4 caratteri).' });
      return;
    }
    const saltHex = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPinWithSalt(pin, saltHex).toString('hex');
    claimedPin = { saltHex, hashHex };
    resetRateLimit(req);
    const session = issueSession();
    res.status(201).json({ ...session, mode: 'claimed' });
  });

  app.post('/api/teacher/verify-pin', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Troppi tentativi errati. Riprova tra qualche minuto.' });
      return;
    }
    const status = getPinStatus();
    if (!status.configured) {
      res.status(409).json({ error: 'PIN non ancora configurato.', mode: 'unset' });
      return;
    }
    const pin = validatePinInput(req.body?.pin);
    if (!pin || !verifyPin(pin)) {
      res.status(401).json({ error: 'PIN non corretto.' });
      return;
    }
    resetRateLimit(req);
    const session = issueSession();
    res.json({ ...session, mode: status.mode });
  });

  app.get('/api/teacher/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = readBearerToken(req);
    if (!isValidSessionToken(token)) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, mode: getPinStatus().mode });
  });

  app.post('/api/teacher/save-defaults', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = readBearerToken(req);
    if (!isValidSessionToken(token)) {
      res.status(401).json({ error: 'Sessione PIN non valida o scaduta. Inserisci di nuovo il PIN docente.' });
      return;
    }
    if (process.env.NODE_ENV === 'production') {
      res.status(403).json({
        error:
          'Il salvataggio diretto su file sorgente è disponibile solo nell’ambiente di sviluppo. In produzione usa il salvataggio cloud con Google.',
      });
      return;
    }
    const validation = validateAndSanitizeDefaultsPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    try {
      await writeDefaultRoomsFile(validation.data);
      res.json({
        ok: true,
        roomsCount: validation.data.rooms.length,
        config: validation.data.config,
        rooms: validation.data.rooms,
      });
    } catch {
      res.status(503).json({
        error: 'Impossibile aggiornare src/data/defaultRooms.ts in questo ambiente.',
      });
    }
  });

  app.post('/api/teacher/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = readBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route non trovata.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build non disponibile.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
