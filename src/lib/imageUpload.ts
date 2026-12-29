const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_DATA_URL_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
] as const;

/** Legacy inline image limit on parent escapeRooms documents (mirrors firestore.rules). */
export const MAX_CUSTOM_IMAGE_CHARS = 200_000;
/** Dedicated per-stage background document limit (mirrors firestore.rules). */
export const MAX_BACKGROUND_DOC_CHARS = 650_000;
export const MAX_EDITION_BYTES = 900_000;

export function isValidCustomImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value === '') return true;
  if (value.length < 24 || value.length > MAX_CUSTOM_IMAGE_CHARS) return false;
  return SAFE_DATA_URL_PREFIXES.some((prefix) => value.startsWith(prefix));
}

export function isValidBackgroundImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length < 24 || value.length > MAX_BACKGROUND_DOC_CHARS) return false;
  return SAFE_DATA_URL_PREFIXES.some((prefix) => value.startsWith(prefix));
}

export function estimateJsonBytes(value: unknown): number {
  try {
    return new Blob([JSON.stringify(value)]).size;
  } catch {
    return JSON.stringify(value).length;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossibile leggere il file immagine selezionato.'));
      }
    };
    reader.onerror = () => reject(new Error('Errore durante la lettura del file.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Formato immagine non supportato o file danneggiato.'));
    img.src = src;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp;base64,')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export interface OptimizeImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
}

/**
 * Resizes and compresses a teacher-uploaded background photo to crisp HD WebP/JPEG
 * sized safely for its own dedicated Firestore background document.
 */
export async function optimizeBackgroundImage(
  file: File,
  options: OptimizeImageOptions = {},
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Seleziona un’immagine in formato JPG, PNG o WebP.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Il file selezionato supera i 25 MB. Scegli un’immagine più leggera.');
  }

  const maxWidth = options.maxWidth ?? 1440;
  const maxHeight = options.maxHeight ?? 810;
  const targetCap = Math.max(
    40_000,
    Math.min(options.maxChars ?? 420_000, MAX_BACKGROUND_DOC_CHARS),
  );

  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawUrl);
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    throw new Error('Impossibile determinare le dimensioni dell’immagine.');
  }

  const scales = [1, 0.88, 0.76, 0.64, 0.52, 0.42];
  const qualities = [0.84, 0.76, 0.68, 0.58, 0.48];

  const baseScale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Elaborazione immagine non disponibile in questo browser.');
  }

  let smallest = '';
  for (const s of scales) {
    const w = Math.max(480, Math.round(img.naturalWidth * baseScale * s));
    const h = Math.max(270, Math.round(img.naturalHeight * baseScale * s));
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const q of qualities) {
      const candidate = encodeCanvas(canvas, q);
      if (!smallest || candidate.length < smallest.length) {
        smallest = candidate;
      }
      if (candidate.length <= targetCap && isValidBackgroundImageUrl(candidate)) {
        return candidate;
      }
    }
  }

  if (smallest && isValidBackgroundImageUrl(smallest)) {
    return smallest;
  }

  throw new Error(
    'Impossibile comprimere questa immagine entro il limite consentito. Prova con un file JPG o WebP più leggero.',
  );
}
