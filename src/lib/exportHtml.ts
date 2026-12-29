import { STUDY_SHEET_ITEMS } from '../data/defaultRooms';
import {
  EscapeRoomConfig,
  HERO_IMAGE_URL,
  MUSIC_URL,
  ROOM_IMAGE_MAP,
  SCHOOL_LOGO_URL,
  TEACHER_SIGNATURE_URL,
} from '../types/escape';

interface ExportBundlePayload {
  config: EscapeRoomConfig;
  assets: {
    logo: string;
    signature: string;
    cover: string;
    victoryFallback: string;
    music: string;
    imagesByKey: Record<string, string>;
  };
  studySheet: typeof STUDY_SHEET_ITEMS;
}

function escapeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtmlAttrOrText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossibile leggere i dati del file.'));
      }
    };
    reader.onerror = () => reject(new Error('Errore durante la conversione in Base64.'));
    reader.readAsDataURL(blob);
  });
}

async function fetchAsRawDataUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    if (!res.ok) return '';
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  } catch {
    return '';
  }
}

function optimizeImageElementToJpegDataUrl(
  img: HTMLImageElement,
  maxWidth = 1440,
  maxHeight = 810,
  quality = 0.82,
): string {
  const ratio = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * ratio));
  const h = Math.max(1, Math.round(img.naturalHeight * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#0d0914';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

async function inlineOptimizedImage(urlOrDataUrl: string): Promise<string> {
  if (!urlOrDataUrl) return '';
  if (urlOrDataUrl.startsWith('data:image/')) {
    return urlOrDataUrl;
  }

  try {
    const res = await fetch(urlOrDataUrl);
    if (!res.ok) return '';
    const blob = await res.blob();

    // Small files (< 220 KB) can be embedded directly without lossy re-encoding
    if (blob.size <= 220_000) {
      return await blobToDataUrl(blob);
    }

    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = objectUrl;
      });
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const optimized = optimizeImageElementToJpegDataUrl(img, 1440, 810, 0.82);
        if (optimized) return optimized;
      }
      return await blobToDataUrl(blob);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return '';
  }
}

export async function downloadCompleteProjectHtml(
  config: EscapeRoomConfig,
  onProgress?: (label: string) => void,
): Promise<void> {
  onProgress?.('Ottimizzazione immagini e sfondi…');

  const coverUrl = config.customHeroImageUrl || HERO_IMAGE_URL;
  const uniqueUrls = new Set<string>([coverUrl, ROOM_IMAGE_MAP.penthouse_exit]);
  for (const room of config.rooms) {
    const src = room.customImageUrl || ROOM_IMAGE_MAP[room.imageKey] || ROOM_IMAGE_MAP.city_highway;
    uniqueUrls.add(src);
  }

  const imageCache = new Map<string, string>();
  const urlList = Array.from(uniqueUrls);
  for (let i = 0; i < urlList.length; i += 1) {
    const u = urlList[i];
    onProgress?.(`Inclusione immagini (${i + 1}/${urlList.length})…`);
    const inlined = await inlineOptimizedImage(u);
    if (inlined) {
      imageCache.set(u, inlined);
    }
  }

  onProgress?.('Inclusione logo, firma e colonna sonora…');
  const [logoDataUrl, signatureDataUrl, musicDataUrl] = await Promise.all([
    fetchAsRawDataUrl(SCHOOL_LOGO_URL),
    fetchAsRawDataUrl(TEACHER_SIGNATURE_URL),
    fetchAsRawDataUrl(MUSIC_URL),
  ]);

  const imagesByKey: Record<string, string> = {};
  const exportedRooms = config.rooms.map((room) => {
    const originalSrc =
      room.customImageUrl || ROOM_IMAGE_MAP[room.imageKey] || ROOM_IMAGE_MAP.city_highway;
    const inlined = imageCache.get(originalSrc) || '';
    const assetKey = `room_${room.id}`;
    if (inlined) {
      imagesByKey[assetKey] = inlined;
    }
    return {
      ...room,
      customImageUrl: inlined ? assetKey : '',
    };
  });

  const payload: ExportBundlePayload = {
    config: {
      id: config.id || 'standalone',
      ownerId: '',
      title: config.title || 'VICE CITY NET VI',
      subtitle: config.subtitle || 'La Città delle Reti · Escape Room',
      penaltySeconds: config.penaltySeconds || 30,
      allowStudySheet: Boolean(config.allowStudySheet),
      customHeroImageUrl: '',
      rooms: exportedRooms,
    },
    assets: {
      logo: logoDataUrl,
      signature: signatureDataUrl,
      cover: imageCache.get(coverUrl) || '',
      victoryFallback: imageCache.get(ROOM_IMAGE_MAP.penthouse_exit) || '',
      music: musicDataUrl,
      imagesByKey,
    },
    studySheet: STUDY_SHEET_ITEMS,
  };

  onProgress?.('Generazione file HTML completo…');
  const html = buildStandaloneHtmlDocument(payload);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug =
    (config.title || 'vice-city-net-vi')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'vice-city-net-vi';

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = `${slug}-completo-${dateStamp}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

function buildStandaloneHtmlDocument(payload: ExportBundlePayload): string {
  const safePageTitle = escapeHtmlAttrOrText(
    `${payload.config.title || 'VICE CITY NET VI'} — Escape Room Reti`,
  );
  const safeMetaDesc = escapeHtmlAttrOrText(
    payload.config.subtitle ||
      "Escape room interattiva sulle Reti di calcolatori per l'ITET de Viti de Marco.",
  );
  const serializedPayload = escapeJsonForInlineScript(payload);

  return `<!doctype html>
<html lang="it">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safePageTitle}</title>
  <meta name="description" content="${safeMetaDesc}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --font-display: "Anton", Impact, "Arial Narrow", sans-serif;
      --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      --bg-dark: #0d0914;
      --bg-card: #161024;
      --gold: #ffd166;
      --coral: #ff8c69;
      --pink: #ff5c97;
      --ink: #f8f5fc;
      --muted: #cfc3e3;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: var(--bg-dark);
      color: var(--ink);
      font-family: var(--font-sans);
      -webkit-font-smoothing: antialiased;
    }
    button, input { font-family: inherit; }
    .hidden { display: none !important; }
    .sr-only {
      position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
      overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
    }
    .font-display { font-family: var(--font-display); }
    .font-mono { font-family: var(--font-mono); }
    .tabular-nums { font-variant-numeric: tabular-nums; }

    /* TopBar */
    .topbar {
      position: fixed; top: 0; left: 0; right: 0; z-index: 40;
      padding: 10px 16px; pointer-events: none;
    }
    .topbar-inner {
      max-width: 1440px; margin: 0 auto;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .logo-btn {
      pointer-events: auto; flex-shrink: 0;
      background: rgba(255,255,255,0.95); border: 0; border-radius: 6px;
      padding: 4px 8px; box-shadow: 0 4px 16px rgba(13,9,20,0.45);
      cursor: pointer; display: inline-flex; align-items: center;
      transition: transform .15s ease;
    }
    .logo-btn:hover { background: #fff; }
    .logo-btn:active { transform: scale(0.98); }
    .logo-btn img { height: 22px; width: auto; display: block; object-fit: contain; }
    .logo-fallback { font-size: 12px; font-weight: 700; color: #2b4c7e; white-space: nowrap; }
    .topbar-center {
      display: none; min-width: 0;
      background: rgba(20,12,31,0.72); backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.1); border-radius: 8px;
      padding: 6px 14px; font-size: 13px; font-weight: 500;
      color: rgba(255,255,255,0.95); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    @media (min-width: 960px) { .topbar-center { display: block; } }
    .topbar-actions {
      pointer-events: auto; display: flex; align-items: center; gap: 8px; flex-shrink: 0;
    }
    .tb-btn {
      display: inline-flex; align-items: center; gap: 6px;
      height: 36px; padding: 0 12px; border-radius: 8px;
      background: rgba(20,12,31,0.82); backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.16); color: #fff;
      font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap;
      transition: background .15s ease, color .15s ease;
    }
    .tb-btn:hover { background: #1f1430; }
    .tb-btn.is-off { color: rgba(255,255,255,0.62); border-color: rgba(255,255,255,0.1); }
    .tb-btn .tb-label { display: none; }
    @media (min-width: 640px) {
      .logo-btn img { height: 24px; }
      .tb-btn .tb-label { display: inline; }
    }
    .strike-label { text-decoration: line-through; text-decoration-color: rgba(255,255,255,0.6); }

    /* Title Screen */
    .title-screen {
      position: relative; min-height: 100vh; width: 100%; overflow: hidden;
      display: flex; flex-direction: column; justify-content: flex-end;
      background: #110a1d;
    }
    .hero-bg {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; object-position: center 26%;
      filter: contrast(1.05) saturate(1.07); user-select: none;
    }
    .hero-fallback {
      position: absolute; inset: 0;
      background: linear-gradient(135deg, #2a1746 0%, #8b3a72 52%, #f4976c 100%);
    }
    .scrim-left {
      position: absolute; inset: 0;
      background: linear-gradient(90deg, rgba(14,8,24,0.88) 0%, rgba(14,8,24,0.34) 42%, transparent 100%);
    }
    .scrim-bottom {
      position: absolute; inset: 0;
      background: linear-gradient(0deg, rgba(13,9,20,0.92) 0%, rgba(13,9,20,0.18) 38%, transparent 100%);
    }
    .title-content {
      position: relative; z-index: 10; width: 100%; max-width: 1440px; margin: 0 auto;
      padding: 84px 24px 36px;
    }
    @media (min-width: 640px) { .title-content { padding: 84px 44px 42px; } }
    .title-stack { max-width: 512px; display: flex; flex-direction: column; gap: 16px; }
    .vice-logo-wrap { width: 250px; }
    @media (min-width: 640px) { .vice-logo-wrap { width: 300px; } }
    .title-sub {
      margin: 8px 0 0; font-size: 17px; font-weight: 600; color: #fff7ee;
      text-shadow: 0 2px 12px rgba(13,9,20,0.98);
    }
    .title-desc {
      margin: 0; font-size: 14px; line-height: 1.6; color: #f2ebf9;
      text-shadow: 0 2px 8px rgba(13,9,20,0.96);
    }
    .title-form { display: flex; flex-direction: column; gap: 12px; max-width: 448px; }
    .text-input {
      width: 100%; height: 44px; padding: 0 16px; border-radius: 12px;
      background: rgba(20,13,33,0.88); border: 1px solid rgba(255,255,255,0.25);
      color: #fff; font-size: 15px; outline: none;
    }
    .text-input:focus { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(255,209,102,0.25); }
    .btn-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .btn-primary {
      display: inline-flex; align-items: center; justify-content: center; gap: 9px;
      height: 44px; padding: 0 24px; border: 0; border-radius: 12px;
      background: linear-gradient(90deg, #ffd166 0%, #ff8c69 50%, #ff5c97 100%);
      color: #140c1f; font-weight: 700; font-size: 15px; cursor: pointer;
      box-shadow: 0 10px 28px rgba(255,92,151,0.38); white-space: nowrap;
      transition: filter .15s ease, transform .1s ease;
    }
    .btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
    .btn-primary:disabled { opacity: 0.42; cursor: not-allowed; box-shadow: none; }
    .btn-secondary {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      height: 44px; padding: 0 18px; border-radius: 12px;
      background: rgba(20,13,33,0.88); border: 1px solid rgba(255,255,255,0.25);
      color: #fff; font-weight: 600; font-size: 14px; cursor: pointer; white-space: nowrap;
    }
    .btn-secondary:hover { background: #24183a; }
    .title-meta {
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
      font-size: 13px; color: #efe7f8; text-shadow: 0 1px 6px rgba(13,9,20,0.95);
    }

    /* Playing Stage */
    .stage-main {
      min-height: 100vh; width: 100%; background: var(--bg-dark);
      display: flex; flex-direction: column; padding-top: 56px;
    }
    .progress-track { width: 100%; height: 4px; background: rgba(255,255,255,0.1); overflow: hidden; }
    .progress-fill {
      height: 100%; background: linear-gradient(90deg, #ffd166, #ff8c69, #ff5c97);
      transition: width .3s ease;
    }
    .stage-viewport {
      position: relative; flex: 1; min-height: 420px; width: 100%;
      overflow: hidden; background: #140c1f;
    }
    .stage-img {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; object-position: center;
      filter: contrast(1.04) saturate(1.04); user-select: none;
    }
    .edge-grad-bottom {
      position: absolute; left: 0; right: 0; bottom: 0; height: 112px; pointer-events: none;
      background: linear-gradient(0deg, rgba(13,9,20,0.78) 0%, transparent 100%);
    }
    .edge-grad-top {
      position: absolute; left: 0; right: 0; top: 0; height: 96px; pointer-events: none;
      background: linear-gradient(180deg, rgba(13,9,20,0.45) 0%, transparent 100%);
    }
    .stage-header-wrap {
      position: relative; z-index: 10; max-width: 1440px; margin: 0 auto;
      padding: 16px 16px 0; pointer-events: none;
    }
    @media (min-width: 640px) { .stage-header-wrap { padding: 20px 32px 0; } }
    .stage-header-custom-wrap {
      position: absolute; inset: 14px; z-index: 10; pointer-events: none;
    }
    @media (min-width: 640px) { .stage-header-custom-wrap { inset: 20px; } }
    .stage-header-card {
      display: inline-block; max-width: 520px;
      background: rgba(18,11,29,0.78); backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.16); border-radius: 12px;
      padding: 10px 16px; box-shadow: 0 10px 28px rgba(0,0,0,0.45);
    }
    .stage-header-card.is-custom {
      position: absolute; width: max-content; max-width: min(520px, 100%);
    }
    .stage-kicker { margin: 0; font-size: 12px; font-weight: 500; color: var(--gold); }
    .stage-title {
      margin: 2px 0 0; font-family: var(--font-display);
      font-size: clamp(22px, 3vw, 30px); letter-spacing: .02em; color: #fff; line-height: 1.1;
    }
    .stage-intro {
      margin: 4px 0 0; font-size: 13px; color: rgba(239,232,247,0.95); line-height: 1.38;
      display: none;
    }
    @media (min-width: 640px) { .stage-intro { display: block; } }

    .hotspots-layer { position: absolute; inset: 0; z-index: 20; }
    .hotspot-btn {
      position: absolute; transform: translate(-50%, -50%);
      display: flex; flex-direction: column; align-items: center;
      background: transparent; border: 0; padding: 0; cursor: pointer;
    }
    .hotspot-ring-wrap {
      position: relative; width: 46px; height: 46px;
      display: flex; align-items: center; justify-content: center;
    }
    @keyframes hotspot-ring {
      0% { transform: scale(1); opacity: 0.72; }
      70% { transform: scale(1.48); opacity: 0; }
      100% { transform: scale(1.48); opacity: 0; }
    }
    .hotspot-pulse {
      position: absolute; inset: 0; border-radius: 999px;
      background: rgba(255,209,102,0.65);
      animation: hotspot-ring 2.2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
    }
    .hotspot-circle {
      position: relative; width: 44px; height: 44px; border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
      font-family: var(--font-mono); font-weight: 700; font-size: 15px;
      background: rgba(20,12,31,0.92); border: 2px solid var(--gold); color: var(--gold);
      box-shadow: 0 8px 24px rgba(13,9,20,0.85);
      transition: transform .2s ease, background .2s ease, color .2s ease, box-shadow .2s ease;
    }
    .hotspot-btn:hover .hotspot-circle {
      transform: scale(1.1); background: var(--gold); color: #140c1f;
      box-shadow: 0 0 20px 6px rgba(255,209,102,0.48), 0 8px 24px rgba(13,9,20,0.85);
    }
    .hotspot-circle.solved {
      background: #10b981; border-color: #fff; color: #071f15;
    }
    .hotspot-btn:hover .hotspot-circle.solved {
      background: #10b981; color: #071f15;
      box-shadow: 0 0 18px 5px rgba(52,211,153,0.42), 0 8px 24px rgba(13,9,20,0.85);
    }
    .hotspot-label {
      margin-top: 6px; padding: 2px 10px; border-radius: 6px;
      background: rgba(18,11,29,0.92); border: 1px solid rgba(255,255,255,0.18);
      color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap;
      box-shadow: 0 4px 14px rgba(0,0,0,0.75);
    }

    /* Transient stage passed banner */
    .cleared-overlay {
      position: absolute; inset: 0; z-index: 30;
      display: flex; align-items: center; justify-content: center;
      pointer-events: none; padding: 24px;
    }
    .cleared-card {
      background: rgba(17,10,29,0.86); backdrop-filter: blur(10px);
      border: 1px solid rgba(255,209,102,0.4); border-radius: 16px;
      padding: 24px 34px; text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.72);
    }
    .gta-stamp-gold {
      margin: 0; font-family: var(--font-display); letter-spacing: .04em;
      text-transform: uppercase; line-height: 1;
      background: linear-gradient(180deg, #fff3c4 0%, #ffc966 48%, #f08c3a 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 4px 0 #140c1f) drop-shadow(0 12px 28px rgba(0,0,0,0.7));
    }
    .gta-stamp-penalty {
      margin: 0; font-family: var(--font-display); letter-spacing: .06em;
      text-transform: uppercase; line-height: 1;
      background: linear-gradient(180deg, #ffd6e0 0%, #ff5c8a 52%, #dc264f 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 5px 0 #140c1f) drop-shadow(0 14px 36px rgba(220,38,79,0.55));
    }

    /* Bottom Dock */
    .stage-dock {
      width: 100%; background: #130c20; border-top: 1px solid rgba(255,255,255,0.12);
      padding: 14px 16px;
    }
    @media (min-width: 640px) { .stage-dock { padding: 14px 32px; } }
    .dock-inner {
      max-width: 1440px; margin: 0 auto;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
    }
    .dock-pills { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .dock-pill {
      display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px;
      border-radius: 8px; border: 1px solid rgba(255,255,255,0.15);
      background: rgba(255,255,255,0.05); color: #fff; font-size: 13px; font-weight: 500;
      cursor: pointer; white-space: nowrap;
    }
    .dock-pill:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,209,102,0.6); }
    .dock-pill.solved {
      background: rgba(16,185,129,0.14); border-color: rgba(52,211,153,0.42); color: #a7f3d0;
    }
    .dock-nav { display: flex; align-items: center; gap: 10px; margin-left: auto; }
    .dock-prev {
      display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 16px;
      border-radius: 12px; border: 0; background: rgba(255,255,255,0.06); color: #fff;
      font-size: 14px; font-weight: 500; cursor: pointer;
    }
    .dock-prev:hover { background: rgba(255,255,255,0.12); }

    /* Modals */
    .modal-backdrop {
      position: fixed; inset: 0; z-index: 50;
      display: flex; align-items: center; justify-content: center;
      padding: 16px; background: rgba(11,6,19,0.82); backdrop-filter: blur(10px);
      overflow-y: auto;
    }
    .modal-card {
      width: 100%; max-width: 672px; background: var(--bg-card);
      border: 1px solid rgba(255,255,255,0.15); border-radius: 16px;
      box-shadow: 0 24px 64px rgba(0,0,0,0.68); padding: 24px;
      display: flex; flex-direction: column; gap: 20px; margin: auto;
    }
    @media (min-width: 640px) { .modal-card { padding: 32px; } }
    .modal-wide { max-width: 780px; max-height: 85vh; padding: 0; overflow: hidden; }
    .modal-diploma { max-width: 900px; padding: 0; overflow: hidden; }
    .modal-head {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
    }
    .icon-close {
      width: 38px; height: 38px; border-radius: 8px; border: 0;
      background: rgba(255,255,255,0.08); color: #fff;
      display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;
    }
    .icon-close:hover { background: rgba(255,255,255,0.16); }
    .option-list { display: flex; flex-direction: column; gap: 10px; }
    .option-btn {
      width: 100%; text-align: left; display: flex; align-items: flex-start; gap: 14px;
      padding: 14px 16px; border-radius: 12px; min-height: 52px;
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.12);
      color: #ece4f7; cursor: pointer; font-size: 15px; line-height: 1.4;
    }
    .option-btn:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.25); }
    .option-btn.selected {
      background: rgba(255,92,151,0.18); border-color: #ff7aa8; color: #fff;
    }
    .option-letter {
      width: 28px; height: 28px; border-radius: 6px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      font-family: var(--font-mono); font-size: 12px; font-weight: 700;
      background: rgba(255,255,255,0.1); color: var(--gold); margin-top: 1px;
    }
    .option-btn.selected .option-letter { background: var(--pink); color: #140c1f; }
    .hint-box {
      background: #231938; border: 1px solid rgba(255,255,255,0.12);
      border-radius: 12px; padding: 14px 16px;
    }
    .solved-box {
      background: rgba(16,185,129,0.12); border: 1px solid rgba(52,211,153,0.36);
      border-radius: 12px; padding: 18px; display: flex; flex-direction: column; gap: 8px;
    }
    .modal-foot {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 12px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.1);
    }
    .btn-hint {
      display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px;
      border-radius: 12px; border: 0; background: rgba(255,255,255,0.06);
      color: var(--gold); font-size: 14px; font-weight: 500; cursor: pointer;
    }
    .btn-hint:hover { background: rgba(255,255,255,0.12); }

    /* Penalty Overlay */
    .penalty-overlay {
      position: fixed; inset: 0; z-index: 100;
      display: flex; align-items: center; justify-content: center; padding: 24px;
      background: rgba(11,6,19,0.93); backdrop-filter: blur(14px); user-select: none;
    }
    .penalty-inner {
      max-width: 440px; width: 100%; text-align: center;
      display: flex; flex-direction: column; gap: 22px; align-items: center;
    }
    .hourglass-wrap {
      width: 148px; height: 198px;
      transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
      will-change: transform;
    }
    .penalty-bar-track {
      width: 100%; height: 10px; border-radius: 999px;
      background: rgba(255,255,255,0.12); overflow: hidden;
    }
    .penalty-bar-fill {
      height: 100%; border-radius: 999px;
      background: linear-gradient(90deg, #ff4f9a, #ff8c69, #ffd166);
      transition: width 75ms linear;
    }

    /* Study Sheet rows */
    .study-row {
      padding: 12px 24px; border-bottom: 1px solid rgba(255,255,255,0.08);
      display: grid; grid-template-columns: 1fr; gap: 4px;
    }
    @media (min-width: 640px) {
      .study-row { grid-template-columns: 3fr 5fr 4fr; gap: 16px; align-items: baseline; }
    }

    /* Victory Screen */
    .victory-screen {
      position: relative; min-height: 100vh; width: 100%; overflow: hidden;
      display: flex; align-items: center; justify-content: center;
      padding: 96px 16px 48px;
    }
    .victory-card {
      position: relative; z-index: 10; width: 100%; max-width: 780px;
      background: rgba(22,16,36,0.94); border: 1px solid rgba(255,255,255,0.15);
      border-radius: 16px; padding: 28px; box-shadow: 0 24px 70px rgba(0,0,0,0.72);
      display: flex; flex-direction: column; gap: 24px;
    }
    .metrics-grid {
      display: grid; grid-template-columns: repeat(2, 1fr);
      border-top: 1px solid rgba(255,255,255,0.12);
      border-bottom: 1px solid rgba(255,255,255,0.12);
      padding: 16px 0; gap: 12px;
    }
    @media (min-width: 640px) {
      .metrics-grid { grid-template-columns: repeat(5, 1fr); gap: 0; }
      .metrics-cell + .metrics-cell { border-left: 1px solid rgba(255,255,255,0.12); }
    }
    .metrics-cell { text-align: center; padding: 6px 10px; }
    .stage-summary-list {
      list-style: none; margin: 0; padding: 0 4px 0 0;
      max-height: 224px; overflow-y: auto;
    }
    .stage-summary-item {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 14px;
    }

    /* Diploma Sheet & Print */
    .diploma-sheet {
      position: relative; width: 100%; background: #fffdf8; color: #1b112d;
      border: 6px solid #1b112d; padding: 8px;
    }
    .diploma-inner {
      position: relative; border: 2px solid #d49a2a; overflow: hidden;
      padding: 28px 20px; text-align: center;
      display: flex; flex-direction: column; gap: 16px;
    }
    @media (min-width: 640px) { .diploma-inner { padding: 36px 48px; } }
    .diploma-ribbon-top {
      position: absolute; top: 0; left: 0; right: 0; height: 10px;
      background: linear-gradient(90deg, #ffd166, #ff5c97, #5b2fa6);
    }
    .diploma-ribbon-bottom {
      position: absolute; bottom: 0; left: 0; right: 0; height: 8px;
      background: linear-gradient(90deg, #ffd166, #ff5c97, #5b2fa6);
    }
    .diploma-stats {
      display: grid; grid-template-columns: repeat(2, 1fr);
      background: #f6f1fc; border: 1px solid #ddd0ee; border-radius: 12px; padding: 12px 0;
    }
    @media (min-width: 640px) {
      .diploma-stats { grid-template-columns: repeat(5, 1fr); }
      .diploma-stat + .diploma-stat { border-left: 1px solid #d9cbe9; }
    }
    .diploma-stat { padding: 6px 10px; }

    @page { size: A4 landscape; margin: 8mm; }
    @media print {
      html, body {
        background: #fff !important; color: #1b112d !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .no-print { display: none !important; }
      .diploma-backdrop {
        position: static !important; background: #fff !important;
        backdrop-filter: none !important; padding: 0 !important; display: block !important;
      }
      .modal-diploma {
        max-width: none !important; border: 0 !important; box-shadow: none !important;
        background: #fff !important; border-radius: 0 !important;
      }
      .diploma-sheet-wrap { padding: 0 !important; background: #fff !important; }
      .diploma-sheet { box-shadow: none !important; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div id="app"></div>

  <script id="vc-bundle-data" type="application/json">${serializedPayload}</script>
  <script>
  (function () {
    'use strict';

    var BUNDLE = JSON.parse(document.getElementById('vc-bundle-data').textContent || '{}');
    var CONFIG = BUNDLE.config || { title: 'VICE CITY NET VI', subtitle: '', penaltySeconds: 30, allowStudySheet: true, rooms: [] };
    var ASSETS = BUNDLE.assets || {};
    var STUDY_ITEMS = BUNDLE.studySheet || [];
    var STORAGE_KEY = 'vicenet6_standalone_' + (CONFIG.id || 'default');
    var OPTION_LETTERS = ['A', 'B', 'C', 'D'];
    var FLIP_INTERVAL = 5;

    var SVG_NS = 'http://www.w3.org/2000/svg';

    function el(tag, attrs, children) {
      var node = document.createElement(tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          var v = attrs[k];
          if (v === undefined || v === null || v === false) return;
          if (k === 'className') node.className = v;
          else if (k === 'textContent') node.textContent = v;
          else if (k === 'style' && typeof v === 'object') {
            Object.keys(v).forEach(function (sk) { node.style[sk] = v[sk]; });
          } else if (k.indexOf('on') === 0 && typeof v === 'function') {
            node.addEventListener(k.slice(2).toLowerCase(), v);
          } else if (k === 'disabled') {
            node.disabled = Boolean(v);
          } else {
            node.setAttribute(k, String(v));
          }
        });
      }
      if (children !== undefined && children !== null) {
        var list = Array.isArray(children) ? children : [children];
        list.forEach(function (c) {
          if (c === undefined || c === null || c === false) return;
          if (typeof c === 'string' || typeof c === 'number') {
            node.appendChild(document.createTextNode(String(c)));
          } else {
            node.appendChild(c);
          }
        });
      }
      return node;
    }

    function svgEl(tag, attrs, children) {
      var node = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          if (attrs[k] !== undefined && attrs[k] !== null) {
            node.setAttribute(k, String(attrs[k]));
          }
        });
      }
      if (children) {
        (Array.isArray(children) ? children : [children]).forEach(function (c) {
          if (c) node.appendChild(c);
        });
      }
      return node;
    }

    function iconSvg(paths, color) {
      return svgEl('svg', {
        viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none',
        stroke: color || 'currentColor', 'stroke-width': '2',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
      }, paths.map(function (d) { return svgEl('path', { d: d }); }));
    }

    var ICONS = {
      music: function (c) { return iconSvg(['M9 18V5l12-2v13', 'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'], c); },
      volOn: function (c) { return iconSvg(['M11 5L6 9H2v6h4l5 4V5z', 'M15.54 8.46a5 5 0 0 1 0 7.07', 'M19.07 4.93a10 10 0 0 1 0 14.14'], c); },
      volOff: function (c) { return iconSvg(['M11 5L6 9H2v6h4l5 4V5z', 'M22 9l-6 6', 'M16 9l6 6'], c); },
      book: function (c) { return iconSvg(['M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z', 'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z'], c); },
      home: function (c) { return iconSvg(['M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M9 22V12h6v10'], c); },
      play: function (c) { return iconSvg(['M5 3l14 9-14 9V3z'], c); },
      arrowR: function (c) { return iconSvg(['M5 12h14', 'M12 5l7 7-7 7'], c); },
      arrowL: function (c) { return iconSvg(['M19 12H5', 'M12 19l-7-7 7-7'], c); },
      check: function (c) { return iconSvg(['M20 6L9 17l-5-5'], c); },
      close: function (c) { return iconSvg(['M18 6L6 18', 'M6 6l12 12'], c); },
      help: function (c) { return iconSvg(['M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'], c); },
      send: function (c) { return iconSvg(['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'], c); },
      award: function (c) { return iconSvg(['M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M8.21 13.89L7 23l5-3 5 3-1.21-9.12'], c); },
      download: function (c) { return iconSvg(['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'], c); },
      printer: function (c) { return iconSvg(['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'], c); },
      retry: function (c) { return iconSvg(['M1 4v6h6', 'M3.51 15a9 9 0 1 0 2.13-9.36L1 10'], c); }
    };

    /* Sound & Music Engine */
    var Sound = (function () {
      var ctx = null;
      var sfxOn = true;
      var musicOn = true;
      var ducked = false;
      var audio = null;
      try {
        if (localStorage.getItem('vicenet6_sound') === 'off') sfxOn = false;
        if (localStorage.getItem('vicenet6_music') === 'off') musicOn = false;
      } catch (e) {}

      function getCtx() {
        if (!sfxOn) return null;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
        return ctx;
      }

      function tone(freq, startOffset, duration, type, gainVal, endFreq) {
        var c = getCtx();
        if (!c) return;
        var now = c.currentTime + startOffset;
        var osc = c.createOscillator();
        var gain = c.createGain();
        var filter = c.createBiquadFilter();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
        }
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(type === 'sawtooth' ? 1800 : 3200, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(filter); filter.connect(gain); gain.connect(c.destination);
        osc.start(now); osc.stop(now + duration + 0.02);
      }

      function getMusic() {
        if (!audio && ASSETS.music) {
          audio = new Audio(ASSETS.music);
          audio.loop = true;
          audio.volume = ducked ? 0.1 : 0.28;
        }
        return audio;
      }

      return {
        isSfxOn: function () { return sfxOn; },
        isMusicOn: function () { return musicOn; },
        setSfxOn: function (v) {
          sfxOn = v;
          try { localStorage.setItem('vicenet6_sound', v ? 'on' : 'off'); } catch (e) {}
          if (v) this.click();
        },
        ensureMusic: function () {
          if (!musicOn) return;
          var a = getMusic();
          if (a && a.paused) {
            a.volume = ducked ? 0.1 : 0.28;
            a.play().catch(function () {});
          }
        },
        setMusicOn: function (v) {
          musicOn = v;
          try { localStorage.setItem('vicenet6_music', v ? 'on' : 'off'); } catch (e) {}
          var a = getMusic();
          if (!a) return;
          if (v) {
            a.volume = ducked ? 0.1 : 0.28;
            a.play().catch(function () {});
          } else {
            a.pause();
          }
        },
        setDucked: function (d) {
          ducked = d;
          if (audio) audio.volume = d ? 0.1 : 0.28;
        },
        click: function () { tone(440, 0, 0.07, 'triangle', 0.09, 660); tone(880, 0.04, 0.09, 'sine', 0.07); },
        open: function () { tone(240, 0, 0.14, 'triangle', 0.08, 420); tone(480, 0.06, 0.14, 'sine', 0.06, 620); },
        close: function () { tone(360, 0, 0.1, 'triangle', 0.06, 210); },
        hint: function () { tone(587.33, 0, 0.16, 'sine', 0.08); tone(880, 0.09, 0.24, 'sine', 0.07); },
        correct: function () {
          tone(392, 0, 0.18, 'triangle', 0.11);
          tone(493.88, 0.09, 0.2, 'triangle', 0.11);
          tone(587.33, 0.18, 0.28, 'sine', 0.12);
          tone(783.99, 0.26, 0.42, 'sine', 0.09);
        },
        roomCleared: function () {
          [261.63, 329.63, 392.0, 523.25, 659.25].forEach(function (n, i) {
            tone(n, i * 0.07, 0.9, i < 2 ? 'sawtooth' : 'triangle', i < 2 ? 0.055 : 0.075);
          });
          tone(130.81, 0, 1.05, 'sine', 0.12);
          tone(783.99, 0.42, 0.85, 'sine', 0.08);
        },
        victory: function () {
          [
            [261.63, 0, 0.4], [329.63, 0.12, 0.4], [392, 0.24, 0.45], [523.25, 0.38, 0.9],
            [440, 0.68, 0.4], [523.25, 0.88, 1.25], [659.25, 0.92, 1.25], [783.99, 0.98, 1.3]
          ].forEach(function (s) { tone(s[0], s[1], s[2], 'triangle', 0.085); });
          tone(130.81, 0.88, 1.4, 'sine', 0.14);
        },
        penaltyStart: function () {
          tone(175, 0, 0.45, 'sawtooth', 0.12, 54);
          tone(110, 0.04, 0.85, 'sine', 0.18, 40);
          tone(155.56, 0.16, 0.55, 'triangle', 0.08, 72);
        },
        hourglassFlip: function () {
          tone(280, 0, 0.09, 'triangle', 0.06, 460);
          tone(420, 0.08, 0.11, 'sine', 0.045, 310);
        },
        penaltyEnd: function () {
          tone(440, 0, 0.14, 'sine', 0.08);
          tone(659.25, 0.11, 0.28, 'sine', 0.09);
        }
      };
    })();

    /* ViceCityLogo SVG Builder */
    function buildViceCityLogo(title) {
      var GLYPHS = {
        v: 'M 0 0 H 20.5 L 27 36 L 33.5 0 H 54 L 40.5 49.5 C 39.2 54 36.2 56 31.2 56 H 22.8 C 17.8 56 14.8 54 13.5 49.5 Z',
        i: 'M 0 -16 H 22 V -4 H 0 Z M 0 0 H 22 V 56 H 0 Z',
        iTight: 'M 0 -10.5 H 22 V -2.5 H 0 Z M 0 0 H 22 V 56 H 0 Z',
        c: 'M 14 0 H 49 V 17 H 21.5 C 19.8 17 19 17.8 19 19.5 V 36.5 C 19 38.2 19.8 39 21.5 39 H 49 V 56 H 14 C 5.5 56 0 50.5 0 42 V 14 C 0 5.5 5.5 0 14 0 Z',
        e: 'M 14 0 H 37 C 45.5 0 51 5.5 51 14 V 33 H 21 C 19.5 33 19 33.6 19 35 V 39 C 19 40.4 19.5 41 21 41 H 51 V 56 H 14 C 5.5 56 0 50.5 0 42 V 14 C 0 5.5 5.5 0 14 0 Z M 20.5 13 H 31.5 C 32.6 13 33.2 13.7 33.2 14.8 V 20.2 C 33.2 21.3 32.6 22 31.5 22 H 20.5 C 19.4 22 18.8 21.3 18.8 20.2 V 14.8 C 18.8 13.7 19.4 13 20.5 13 Z',
        t: 'M 4 -9 H 24 V 0 H 47 V 16 H 24 V 37 C 24 39 25 40 27 40 H 47 V 56 H 17 C 9 56 4 50.5 4 42 V 16 H 0 V 0 H 4 Z',
        n: 'M 0 0 H 37 C 45.5 0 52 5.5 52 14 V 56 H 32 V 19 C 32 17 31 16 29.5 16 H 22.5 C 21 16 20 17 20 19 V 56 H 0 Z',
        y: 'M 0 0 H 19 V 36.5 C 19 38.2 20 39 21.5 39 H 30.5 C 32 39 33 38.2 33 36.5 V 0 H 52 V 63 C 52 70.8 46.5 76 38.5 76 H 5 V 62 H 31 C 32.2 62 33 61.2 33 60 V 55 H 13.5 C 5.5 55 0 49.5 0 41.5 Z'
      };
      var V_SHAPE = 'M 19 15 H 121 L 157 120 L 193 15 H 295 L 157 289 Z';
      var I_SHAPE = 'M 308 15 H 401 V 289 H 308 Z';

      function wordGroup() {
        return svgEl('g', {}, [
          svgEl('g', { transform: 'translate(106, 50) scale(1.24, 1)' }, [
            svgEl('path', { d: GLYPHS.v }),
            svgEl('path', { d: GLYPHS.i, transform: 'translate(57, 0)' }),
            svgEl('path', { d: GLYPHS.c, transform: 'translate(82, 0)' }),
            svgEl('path', { d: GLYPHS.e, transform: 'translate(134, 0)', 'fill-rule': 'evenodd' })
          ]),
          svgEl('g', { transform: 'translate(154, 120) scale(1.24, 1)' }, [
            svgEl('path', { d: GLYPHS.c }),
            svgEl('path', { d: GLYPHS.iTight, transform: 'translate(52, 0)' }),
            svgEl('path', { d: GLYPHS.t, transform: 'translate(77, 0)' }),
            svgEl('path', { d: GLYPHS.y, transform: 'translate(127, 0)' })
          ]),
          svgEl('g', { transform: 'translate(116, 188) scale(1.24, 1)' }, [
            svgEl('path', { d: GLYPHS.n }),
            svgEl('path', { d: GLYPHS.e, transform: 'translate(55, 0)', 'fill-rule': 'evenodd' }),
            svgEl('path', { d: GLYPHS.t, transform: 'translate(109, 0)' })
          ])
        ]);
      }

      var normalized = (title || '').trim().replace(/\\s+/g, ' ').toLowerCase();
      var isDefault = normalized === 'vice city net vi';

      var grad = svgEl('linearGradient', {
        id: 'vcGrad', x1: '78', y1: '14', x2: '352', y2: '292', gradientUnits: 'userSpaceOnUse'
      }, [
        svgEl('stop', { offset: '0%', 'stop-color': '#416ef5' }),
        svgEl('stop', { offset: '25%', 'stop-color': '#7c6af5' }),
        svgEl('stop', { offset: '48%', 'stop-color': '#d756d5' }),
        svgEl('stop', { offset: '68%', 'stop-color': '#ff689d' }),
        svgEl('stop', { offset: '86%', 'stop-color': '#ff955e' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#ffc350' })
      ]);

      var filter = svgEl('filter', { id: 'vcShadow', x: '-15%', y: '-15%', width: '130%', height: '135%' }, [
        svgEl('feDropShadow', { dx: '0', dy: '5', stdDeviation: '4', 'flood-color': '#180121', 'flood-opacity': '0.52' })
      ]);

      var fgGroup;
      if (isDefault) {
        fgGroup = svgEl('g', {}, [
          svgEl('g', {
            filter: 'url(#vcShadow)', fill: '#20012a', stroke: '#20012a',
            'stroke-width': '15.5', 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
          }, [wordGroup()]),
          svgEl('g', { fill: '#ffffff' }, [wordGroup()])
        ]);
      } else {
        var words = (title || 'VICE CITY NET VI').trim().split(/\\s+/).filter(Boolean);
        if (words.length > 1 && /^[IVX]{1,4}$/i.test(words[words.length - 1])) words = words.slice(0, -1);
        var lines = words.length <= 3 ? words.map(function (w) { return w.toLowerCase(); }) : [
          words.slice(0, Math.ceil(words.length / 3)).join(' ').toLowerCase(),
          words.slice(Math.ceil(words.length / 3), Math.ceil((words.length * 2) / 3)).join(' ').toLowerCase(),
          words.slice(Math.ceil((words.length * 2) / 3)).join(' ').toLowerCase()
        ];
        var offsets = [{ x: 112, y: 112 }, { x: 152, y: 176 }, { x: 124, y: 240 }];
        fgGroup = svgEl('g', { filter: 'url(#vcShadow)', 'font-family': 'var(--font-display)' }, lines.map(function (line, idx) {
          var pos = offsets[idx] || { x: 124, y: 176 };
          var fs = line.length > 9 ? 52 : line.length > 6 ? 62 : 72;
          var t = svgEl('text', {
            x: pos.x, y: pos.y, 'font-size': fs, 'letter-spacing': '-0.02em',
            fill: '#ffffff', stroke: '#20012a', 'stroke-width': '16',
            'stroke-linejoin': 'round', 'paint-order': 'stroke fill'
          });
          t.textContent = line;
          return t;
        }));
      }

      var svg = svgEl('svg', {
        viewBox: '0 0 420 318',
        style: 'width:100%;height:auto;overflow:visible;filter:drop-shadow(0 14px 30px rgba(12,4,24,0.82))',
        role: 'img', 'aria-hidden': 'true'
      }, [
        svgEl('defs', {}, [grad, filter]),
        svgEl('g', {}, [
          svgEl('path', { d: V_SHAPE, fill: 'none', stroke: '#22012e', 'stroke-width': '21', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '7' }),
          svgEl('path', { d: I_SHAPE, fill: 'none', stroke: '#22012e', 'stroke-width': '21', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '4' }),
          svgEl('path', { d: V_SHAPE, fill: 'none', stroke: '#ffffff', 'stroke-width': '10.5', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '7' }),
          svgEl('path', { d: I_SHAPE, fill: 'none', stroke: '#ffffff', 'stroke-width': '10.5', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '4' }),
          svgEl('path', { d: V_SHAPE, fill: 'url(#vcGrad)' }),
          svgEl('path', { d: I_SHAPE, fill: 'url(#vcGrad)' })
        ]),
        fgGroup
      ]);

      return el('div', { className: 'vice-logo-wrap' }, [
        el('h1', { className: 'sr-only', textContent: title }),
        svg
      ]);
    }

    /* Helpers */
    function formatDuration(totalSec) {
      var s = Math.max(0, Math.floor(totalSec));
      var h = Math.floor(s / 3600);
      var m = Math.floor((s % 3600) / 60);
      var sec = s % 60;
      var pad = function (n) { return String(n).padStart(2, '0'); };
      return h > 0 ? pad(h) + ':' + pad(m) + ':' + pad(sec) : pad(m) + ':' + pad(sec);
    }

    function formatDateShort(date) {
      return date.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
    }

    function formatDateLong(date) {
      return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) +
        ' · ore ' + date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    }

    function getDiplomaOutcome(mistakes, hintsUsed) {
      var m = Math.max(0, mistakes || 0);
      var h = Math.max(0, hintsUsed || 0);
      if (m === 0 && h === 0) return 'Con lode';
      var pts = m * 2 + h;
      if (pts <= 4) return 'Ottimo';
      if (pts <= 10) return 'Distinto';
      if (pts <= 18) return 'Buono';
      return 'Completato';
    }

    function normalizeAnswer(raw) {
      return String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/\\s+/g, ' ');
    }

    function hashSeed(input) {
      var h = 2166136261 >>> 0;
      for (var i = 0; i < input.length; i += 1) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h;
    }

    function buildShuffledIndices(count, seedKey) {
      var order = [];
      for (var i = 0; i < count; i += 1) order.push(i);
      var s = hashSeed(seedKey) || 1;
      for (var j = order.length - 1; j > 0; j -= 1) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        var k = s % (j + 1);
        var tmp = order[j]; order[j] = order[k]; order[k] = tmp;
      }
      return order;
    }

    /* PDF Generator (100% standalone Canvas -> JPEG -> PDF 1.4) */
    function buildSinglePageJpegPdf(jpegBytes, widthPx, heightPx) {
      var encoder = new TextEncoder();
      var pageW = 841.89;
      var pageH = 595.28;
      var contentStream = 'q\\n' + pageW + ' 0 0 ' + pageH + ' 0 0 cm\\n/Im0 Do\\nQ\\n';
      var contentBytes = encoder.encode(contentStream);
      var chunks = [];
      var offsets = [];
      var cursor = 0;
      function pushStr(str) { var b = encoder.encode(str); chunks.push(b); cursor += b.length; }
      function pushBytes(b) { chunks.push(b); cursor += b.length; }

      chunks.push(new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34,0x0a,0x25,0xe2,0xe3,0xcf,0xd3,0x0a]));
      cursor += 15;

      offsets.push(cursor); pushStr('1 0 obj\\n<< /Type /Catalog /Pages 2 0 R >>\\nendobj\\n');
      offsets.push(cursor); pushStr('2 0 obj\\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\\nendobj\\n');
      offsets.push(cursor); pushStr('3 0 obj\\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW + ' ' + pageH + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\\nendobj\\n');
      offsets.push(cursor); pushStr('4 0 obj\\n<< /Type /XObject /Subtype /Image /Width ' + widthPx + ' /Height ' + heightPx + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>\\nstream\\n');
      pushBytes(jpegBytes);
      pushStr('\\nendstream\\nendobj\\n');
      offsets.push(cursor); pushStr('5 0 obj\\n<< /Length ' + contentBytes.length + ' >>\\nstream\\n');
      pushBytes(contentBytes);
      pushStr('endstream\\nendobj\\n');

      var xrefOffset = cursor;
      pushStr('xref\\n0 ' + (offsets.length + 1) + '\\n');
      pushStr('0000000000 65535 f \\n');
      offsets.forEach(function (off) { pushStr(String(off).padStart(10, '0') + ' 00000 n \\n'); });
      pushStr('trailer\\n<< /Size ' + (offsets.length + 1) + ' /Root 1 0 R >>\\nstartxref\\n' + xrefOffset + '\\n%%EOF');

      var out = new Uint8Array(cursor);
      var pos = 0;
      chunks.forEach(function (ch) { out.set(ch, pos); pos += ch.length; });
      return new Blob([out], { type: 'application/pdf' });
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }

    function downloadDiplomaPdf(data) {
      return new Promise(function (resolve) {
        var W = 2480, H = 1754;
        var canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        var ctx = canvas.getContext('2d');
        if (!ctx) { resolve(); return; }

        function renderWithLogo(logoImg) {
          ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H);
          var g1 = ctx.createRadialGradient(180, 140, 20, 180, 140, 620);
          g1.addColorStop(0, 'rgba(255,209,102,0.14)'); g1.addColorStop(1, 'rgba(255,209,102,0)');
          ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
          var g2 = ctx.createRadialGradient(W - 180, 140, 20, W - 180, 140, 620);
          g2.addColorStop(0, 'rgba(255,92,151,0.12)'); g2.addColorStop(1, 'rgba(255,92,151,0)');
          ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

          ctx.strokeStyle = '#1b112d'; ctx.lineWidth = 14; ctx.strokeRect(72, 72, W - 144, H - 144);
          ctx.strokeStyle = '#d49a2a'; ctx.lineWidth = 4; ctx.strokeRect(102, 102, W - 204, H - 204);

          var rg = ctx.createLinearGradient(104, 0, W - 104, 0);
          rg.addColorStop(0, '#ffd166'); rg.addColorStop(0.35, '#ff8c69');
          rg.addColorStop(0.7, '#ff5c97'); rg.addColorStop(1, '#5b2fa6');
          ctx.fillStyle = rg;
          ctx.fillRect(104, 104, W - 208, 22); ctx.fillRect(104, H - 126, W - 208, 16);

          ctx.strokeStyle = '#1b112d'; ctx.lineWidth = 6;
          [[130,152,1,1],[W-130,152,-1,1],[130,H-152,1,-1],[W-130,H-152,-1,-1]].forEach(function (c) {
            ctx.beginPath(); ctx.moveTo(c[0], c[1] + c[3] * 46); ctx.lineTo(c[0], c[1]);
            ctx.lineTo(c[0] + c[2] * 46, c[1]); ctx.stroke();
          });

          if (logoImg && logoImg.naturalWidth > 0) {
            var sc = Math.min(148 / logoImg.naturalHeight, 580 / logoImg.naturalWidth);
            var lw = logoImg.naturalWidth * sc, lh = logoImg.naturalHeight * sc;
            ctx.drawImage(logoImg, (W - lw) / 2, 178, lw, lh);
          } else {
            ctx.fillStyle = '#2b4c7e'; ctx.font = '700 42px "Plus Jakarta Sans", Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.fillText('ITET de Viti de Marco', W / 2, 265);
          }

          ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#53456b'; ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('ISTITUTO TECNICO ECONOMICO TECNOLOGICO  ·  TRIGGIANO - VALENZANO', W / 2, 378);

          ctx.fillStyle = '#1b112d'; ctx.font = '400 94px "Anton", Impact, Arial Black, sans-serif';
          ctx.fillText((data.gameTitle || 'VICE CITY NET VI').toUpperCase(), W / 2, 502);

          ctx.fillStyle = '#b46f0e'; ctx.font = '700 32px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('DIPLOMA DI COMPLETAMENTO', W / 2, 578);
          ctx.strokeStyle = '#d49a2a'; ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W/2 - 470, 567); ctx.lineTo(W/2 - 265, 567);
          ctx.moveTo(W/2 + 265, 567); ctx.lineTo(W/2 + 470, 567);
          ctx.stroke();

          ctx.fillStyle = '#4e4166'; ctx.font = '500 34px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('Si certifica che', W / 2, 690);

          var safeName = (data.studentName || 'Squadra Reti').trim() || 'Squadra Reti';
          var nameSize = 104;
          while (nameSize > 48) {
            ctx.font = '700 ' + nameSize + 'px "Plus Jakarta Sans", Georgia, serif';
            if (ctx.measureText(safeName).width <= W - 460) break;
            nameSize -= 4;
          }
          ctx.fillStyle = '#160d26'; ctx.fillText(safeName, W / 2, 818);

          var ng = ctx.createLinearGradient(W/2 - 520, 0, W/2 + 520, 0);
          ng.addColorStop(0, 'rgba(212,154,42,0)'); ng.addColorStop(0.2, '#d49a2a');
          ng.addColorStop(0.8, '#d49a2a'); ng.addColorStop(1, 'rgba(212,154,42,0)');
          ctx.strokeStyle = ng; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(W/2 - 520, 856); ctx.lineTo(W/2 + 520, 856); ctx.stroke();

          ctx.fillStyle = '#2d2140'; ctx.font = '400 34px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('ha superato con successo l’Escape Room didattica sulle Reti di calcolatori,', W / 2, 938);
          ctx.font = '600 34px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('completando tutti i ' + data.totalRooms + ' stage e risolvendo correttamente tutte le ' + data.totalChallenges + ' prove.', W / 2, 992);

          var bx = 180, by = 1068, bw = W - 360, bh = 216;
          drawRoundedRect(ctx, bx, by, bw, bh, 24);
          ctx.fillStyle = '#f6f1fc'; ctx.fill();
          ctx.strokeStyle = '#ddd0ee'; ctx.lineWidth = 3; ctx.stroke();

          var metrics = [
            { l: 'TEMPO IMPIEGATO', v: data.elapsedFormatted },
            { l: 'DATA', v: formatDateShort(data.completedAt) },
            { l: 'ERRORI', v: String(data.mistakes) },
            { l: 'INDIZI USATI', v: String(data.hintsUsed) },
            { l: 'VALUTAZIONE', v: getDiplomaOutcome(data.mistakes, data.hintsUsed) }
          ];
          var colW = bw / metrics.length;
          metrics.forEach(function (m, idx) {
            var cx = bx + colW * idx + colW / 2;
            if (idx > 0) {
              ctx.strokeStyle = '#d9cbe9'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(bx + colW * idx, by + 40); ctx.lineTo(bx + colW * idx, by + bh - 40); ctx.stroke();
            }
            ctx.fillStyle = '#62527d'; ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
            ctx.fillText(m.l, cx, by + 82);
            ctx.fillStyle = '#1b112d'; ctx.font = '700 44px "JetBrains Mono", monospace';
            ctx.fillText(m.v, cx, by + 154);
          });

          ctx.textAlign = 'center'; ctx.fillStyle = '#6e5e89'; ctx.font = '500 21px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('Valutazione calcolata in base agli errori commessi e agli indizi utilizzati.', W / 2, by + bh + 38);

          var fy = 1528;
          ctx.textAlign = 'left'; ctx.fillStyle = '#4e4166'; ctx.font = '500 26px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('Triggiano - Valenzano, ' + formatDateLong(data.completedAt), 240, fy - 12);
          ctx.fillStyle = '#73638d'; ctx.font = '500 22px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(data.subtitle || 'La Città delle Reti · Dipartimento di Informatica', 240, fy + 26);

          var sx = W / 2, sy = 1482;
          var sg = ctx.createLinearGradient(sx - 96, sy - 96, sx + 96, sy + 96);
          sg.addColorStop(0, '#ffd166'); sg.addColorStop(0.5, '#ff8c69'); sg.addColorStop(1, '#ff5c97');
          ctx.beginPath(); ctx.arc(sx, sy, 96, 0, Math.PI * 2); ctx.fillStyle = sg; ctx.fill();
          ctx.beginPath(); ctx.arc(sx, sy, 82, 0, Math.PI * 2); ctx.fillStyle = '#1b112d'; ctx.fill();
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(sx, sy, 72, 0, Math.PI * 2); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; ctx.font = '400 32px "Anton", Impact, sans-serif';
          ctx.fillText(data.totalRooms + '/' + data.totalRooms, sx, sy - 4);
          ctx.fillStyle = '#fff'; ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('STAGE', sx, sy + 24);
          ctx.fillStyle = '#ff9bc0'; ctx.font = '700 15px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('SUPERATI', sx, sy + 46);

          var sigLineY = fy - 52;
          ctx.strokeStyle = '#2d2140'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(W - 660, sigLineY); ctx.lineTo(W - 240, sigLineY); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillStyle = '#4e4166'; ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText('Il/La Docente', W - 450, sigLineY + 34);

          if (sigImg && sigImg.naturalWidth > 0 && sigImg.naturalHeight > 0) {
            var sigSc = Math.min(360 / sigImg.naturalWidth, 78 / sigImg.naturalHeight);
            var sw = sigImg.naturalWidth * sigSc, sh = sigImg.naturalHeight * sigSc;
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.drawImage(sigImg, W - 450 - sw / 2, sigLineY + 46, sw, sh);
            ctx.restore();
          }

          var b64 = canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
          var bin = atob(b64);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
          var pdfBlob = buildSinglePageJpegPdf(bytes, W, H);
          var url = URL.createObjectURL(pdfBlob);
          var a = document.createElement('a');
          var slug = safeName.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'Studente';
          a.href = url; a.download = 'Diploma_VICE_CITY_NET_VI_' + slug + '.pdf';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          resolve();
        }

        var loadOptImg = function (src) {
          return new Promise(function (res) {
            if (!src) { res(null); return; }
            var im = new Image();
            im.onload = function () { res(im); };
            im.onerror = function () { res(null); };
            im.src = src;
          });
        };

        var sigImg = null;
        Promise.all([loadOptImg(ASSETS.logo), loadOptImg(ASSETS.signature)]).then(function (imgs) {
          sigImg = imgs[1];
          renderWithLogo(imgs[0]);
        });
      });
    }

    /* App State */
    function loadProgress() {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        var p = JSON.parse(raw);
        if (!p || !Array.isArray(p.solvedIds)) return null;
        if (!Array.isArray(p.hintsUsedIds)) p.hintsUsedIds = [];
        return p;
      } catch (e) { return null; }
    }

    function saveProgress(p) {
      try {
        if (p) localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
        else localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }

    var state = {
      screen: 'TITLE',
      progress: loadProgress(),
      activeChallengeId: null,
      justPenalized: false,
      showStudySheet: false,
      showClearedBanner: false,
      showDiplomaModal: false,
      diplomaNameDraft: '',
      penaltyEndsAt: null,
      shuffleSeed: Math.floor(Math.random() * 1e9) + 1
    };

    var penaltyTimer = null;
    var clearedTimer = null;
    var penaltyLastFlip = 0;

    function startPenalty() {
      var totalSec = Math.max(5, Number(CONFIG.penaltySeconds) || 30);
      state.penaltyEndsAt = Date.now() + totalSec * 1000;
      penaltyLastFlip = 0;
      Sound.setDucked(true);
      Sound.penaltyStart();
      if (state.progress) {
        state.progress.mistakes += 1;
        state.progress.totalPenaltySeconds += totalSec;
        saveProgress(state.progress);
      }
      render();
      if (penaltyTimer) clearInterval(penaltyTimer);
      penaltyTimer = setInterval(function () {
        if (!state.penaltyEndsAt) { clearInterval(penaltyTimer); return; }
        var left = Math.max(0, state.penaltyEndsAt - Date.now());
        var elapsed = Math.max(0, totalSec - left / 1000);
        var maxFlips = Math.max(0, Math.ceil(totalSec / FLIP_INTERVAL) - 1);
        var flip = Math.min(maxFlips, Math.floor(elapsed / FLIP_INTERVAL));
        if (flip > penaltyLastFlip && left > 0) {
          penaltyLastFlip = flip;
          Sound.hourglassFlip();
        }
        updatePenaltyDom(left, totalSec);
        if (left <= 0) {
          clearInterval(penaltyTimer);
          penaltyTimer = null;
          state.penaltyEndsAt = null;
          state.justPenalized = true;
          Sound.setDucked(false);
          Sound.penaltyEnd();
          render();
        }
      }, 60);
    }

    function blockPenaltyKeys(e) {
      if (state.penaltyEndsAt) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener('keydown', blockPenaltyKeys, true);
    window.addEventListener('keyup', blockPenaltyKeys, true);

    function updatePenaltyDom(leftMs, totalSec) {
      var overlay = document.getElementById('penalty-overlay-node');
      if (!overlay) return;
      var remCeil = Math.ceil(leftMs / 1000);
      var elapsed = Math.min(totalSec, Math.max(0, totalSec - leftMs / 1000));
      var pct = totalSec > 0 ? (elapsed / totalSec) * 100 : 100;
      var maxFlips = Math.max(0, Math.ceil(totalSec / FLIP_INTERVAL) - 1);
      var flipIndex = Math.min(maxFlips, Math.floor(elapsed / FLIP_INTERVAL));
      var deg = flipIndex * 180;
      var cycleElapsed = elapsed - flipIndex * FLIP_INTERVAL;
      var cycleProg = Math.min(1, Math.max(0, cycleElapsed / FLIP_INTERVAL));
      var nextFlipIn = Math.max(1, Math.ceil(FLIP_INTERVAL - (cycleElapsed % FLIP_INTERVAL)));
      var isInverted = flipIndex % 2 === 1;
      var topFill = 1 - cycleProg;
      var botFill = cycleProg;
      var aFill = isInverted ? botFill : topFill;
      var bFill = isInverted ? topFill : botFill;

      var hgWrap = document.getElementById('hg-rot-wrap');
      if (hgWrap) hgWrap.style.transform = 'rotate(' + deg + 'deg)';
      var rectA = document.getElementById('hg-sand-a');
      if (rectA) {
        rectA.setAttribute('y', isInverted ? '26' : String(94 - 68 * aFill));
        rectA.setAttribute('height', String(68 * aFill));
      }
      var rectB = document.getElementById('hg-sand-b');
      if (rectB) {
        rectB.setAttribute('y', isInverted ? '96' : String(164 - 68 * bFill));
        rectB.setAttribute('height', String(68 * bFill));
      }
      var stream = document.getElementById('hg-stream');
      if (stream) {
        stream.style.display = (leftMs > 200 && cycleElapsed > 0.35) ? '' : 'none';
        stream.setAttribute('y1', isInverted ? '93' : '95');
        stream.setAttribute('y2', isInverted ? '28' : '162');
      }
      var clockEl = document.getElementById('penalty-clock');
      if (clockEl) {
        clockEl.textContent = String(Math.floor(remCeil / 60)).padStart(2, '0') + ':' + String(remCeil % 60).padStart(2, '0');
      }
      var barEl = document.getElementById('penalty-bar-fill');
      if (barEl) barEl.style.width = (100 - pct) + '%';
      var hintEl = document.getElementById('penalty-flip-hint');
      if (hintEl) {
        hintEl.textContent = remCeil > FLIP_INTERVAL
          ? 'Rotazione clessidra ogni 5 secondi · prossimo giro tra ' + nextFlipIn + 's'
          : 'Ultimi secondi prima di riprendere la prova';
      }
    }

    function renderTopBar() {
      var rooms = CONFIG.rooms || [];
      var curRoom = state.progress ? rooms[state.progress.currentRoomIndex] : null;
      var solvedSet = new Set(state.progress ? state.progress.solvedIds : []);
      var centerText = '';
      if (state.screen === 'PLAYING' && curRoom) {
        var rSolved = curRoom.challenges.filter(function (c) { return solvedSet.has(c.id); }).length;
        centerText = 'Stage ' + String(state.progress.currentRoomIndex + 1).padStart(2, '0') + '/' +
          String(rooms.length).padStart(2, '0') + ' · ' + curRoom.title + ' · ' +
          rSolved + '/' + curRoom.challenges.length + ' prove';
      } else if (state.screen === 'VICTORY' && state.progress) {
        centerText = CONFIG.title + ' · Completata da ' + state.progress.playerName;
      }

      var musicOn = Sound.isMusicOn();
      var sfxOn = Sound.isSfxOn();

      var logoNode = ASSETS.logo
        ? el('img', { src: ASSETS.logo, alt: 'ITET de Viti de Marco' })
        : el('span', { className: 'logo-fallback', textContent: 'ITET de Viti de Marco' });

      return el('header', { className: 'topbar no-print' }, [
        el('div', { className: 'topbar-inner' }, [
          el('button', {
            type: 'button', className: 'logo-btn',
            'aria-label': 'Torna alla pagina iniziale',
            onclick: function () { Sound.click(); state.screen = 'TITLE'; state.activeChallengeId = null; render(); }
          }, [logoNode]),

          centerText ? el('div', { className: 'topbar-center tabular-nums', textContent: centerText }) : null,

          el('div', { className: 'topbar-actions' }, [
            el('button', {
              type: 'button', className: 'tb-btn' + (musicOn ? '' : ' is-off'),
              onclick: function () { Sound.setMusicOn(!Sound.isMusicOn()); render(); }
            }, [
              ICONS.music(musicOn ? '#ff85ae' : 'rgba(255,255,255,0.5)'),
              el('span', { className: 'tb-label' + (musicOn ? '' : ' strike-label'), textContent: 'Musica' })
            ]),
            el('button', {
              type: 'button', className: 'tb-btn' + (sfxOn ? '' : ' is-off'),
              onclick: function () { Sound.setSfxOn(!Sound.isSfxOn()); render(); }
            }, [
              sfxOn ? ICONS.volOn('#ffd166') : ICONS.volOff('rgba(255,255,255,0.5)'),
              el('span', { className: 'tb-label', textContent: sfxOn ? 'Audio' : 'Muto' })
            ]),
            CONFIG.allowStudySheet ? el('button', {
              type: 'button', className: 'tb-btn',
              onclick: function () { Sound.open(); state.showStudySheet = true; render(); }
            }, [
              ICONS.book('#ff85ae'),
              el('span', { className: 'tb-label', textContent: 'Ripasso' })
            ]) : null,
            state.screen !== 'TITLE' ? el('button', {
              type: 'button', className: 'tb-btn',
              onclick: function () { Sound.click(); state.screen = 'TITLE'; state.activeChallengeId = null; render(); }
            }, [
              ICONS.home('#ffffff'),
              el('span', { className: 'tb-label', textContent: 'Menu' })
            ]) : null
          ])
        ])
      ]);
    }

    function renderTitleScreen() {
      var rooms = CONFIG.rooms || [];
      var totalChallenges = rooms.reduce(function (sum, r) { return sum + (r.challenges ? r.challenges.length : 0); }, 0);
      var hasSaved = Boolean(state.progress && !state.progress.finishedAt && state.progress.solvedIds.length < totalChallenges);
      var nameInput = el('input', {
        type: 'text', maxLength: '40', className: 'text-input',
        placeholder: 'Nome studente o squadra (opzionale)',
        value: state.progress ? state.progress.playerName : ''
      });
      nameInput.value = state.progress ? state.progress.playerName : '';

      var form = el('form', {
        className: 'title-form',
        onsubmit: function (e) {
          e.preventDefault();
          Sound.ensureMusic();
          Sound.click();
          state.progress = {
            playerName: nameInput.value.trim() || 'Squadra Reti',
            currentRoomIndex: 0,
            solvedIds: [],
            hintsUsedIds: [],
            mistakes: 0,
            totalPenaltySeconds: 0,
            startedAt: Date.now(),
            finishedAt: null
          };
          state.shuffleSeed = Math.floor(Math.random() * 1e9) + 1;
          state.activeChallengeId = null;
          state.justPenalized = false;
          state.screen = 'PLAYING';
          saveProgress(state.progress);
          render();
        }
      }, [
        nameInput,
        el('div', { className: 'btn-row' }, [
          el('button', { type: 'submit', className: 'btn-primary' }, [
            ICONS.play('#140c1f'),
            el('span', { textContent: hasSaved ? 'Nuova partita' : 'Inizia missione' }),
            ICONS.arrowR('#140c1f')
          ]),
          hasSaved ? el('button', {
            type: 'button', className: 'btn-secondary',
            onclick: function () {
              Sound.ensureMusic(); Sound.click();
              state.screen = 'PLAYING'; render();
            }
          }, [
            ICONS.retry('#ffd166'),
            el('span', { textContent: 'Riprendi' })
          ]) : null
        ])
      ]);

      return el('main', { className: 'title-screen' }, [
        ASSETS.cover
          ? el('img', { src: ASSETS.cover, alt: CONFIG.title, className: 'hero-bg' })
          : el('div', { className: 'hero-fallback' }),
        el('div', { className: 'scrim-left' }),
        el('div', { className: 'scrim-bottom' }),
        el('div', { className: 'title-content' }, [
          el('div', { className: 'title-stack' }, [
            el('div', {}, [
              buildViceCityLogo(CONFIG.title || 'VICE CITY NET VI'),
              el('p', { className: 'title-sub', textContent: CONFIG.subtitle || 'La Città delle Reti · Escape Room' })
            ]),
            el('p', {
              className: 'title-desc',
              textContent: 'Attraversa ' + rooms.length + ' ambienti di ' + (CONFIG.title || 'VICE CITY NET VI') +
                ', apri le prove e risolvi gli enigmi su router, switch, indirizzi IP, subnet mask, MAC, DHCP, NAT, Client-Server, P2P e protocolli TCP/IP. Ogni errore blocca il sistema per ' +
                (CONFIG.penaltySeconds || 30) + ' secondi.'
            }),
            form,
            el('div', { className: 'title-meta tabular-nums' }, [
              el('span', { textContent: rooms.length + ' stage' }),
              el('span', { textContent: '·' }),
              el('span', { textContent: totalChallenges + ' prove' }),
              el('span', { textContent: '·' }),
              el('span', { textContent: 'Penalità ' + (CONFIG.penaltySeconds || 30) + 's per errore' })
            ])
          ])
        ])
      ]);
    }

    function renderStageScreen() {
      var rooms = CONFIG.rooms || [];
      var p = state.progress;
      var idx = Math.min(Math.max(0, p.currentRoomIndex), rooms.length - 1);
      var room = rooms[idx];
      var solvedSet = new Set(p.solvedIds);
      var solvedCount = room.challenges.filter(function (c) { return solvedSet.has(c.id); }).length;
      var allSolved = solvedCount === room.challenges.length && room.challenges.length > 0;
      var isLast = idx === rooms.length - 1;
      var progressPct = rooms.length > 0 ? Math.round(((idx + (allSolved ? 1 : 0)) / rooms.length) * 100) : 0;
      var roomImg = (room.customImageUrl && ASSETS.imagesByKey && ASSETS.imagesByKey[room.customImageUrl]) || '';

      function openChallenge(ch) {
        Sound.open();
        state.activeChallengeId = ch.id;
        state.justPenalized = false;
        render();
      }

      var hotspots = room.challenges.map(function (ch, cIdx) {
        var solved = solvedSet.has(ch.id);
        return el('button', {
          type: 'button', className: 'hotspot-btn',
          style: { left: ch.x + '%', top: ch.y + '%' },
          'aria-label': 'Prova ' + (cIdx + 1) + ': ' + ch.label + (solved ? ' (completata)' : ''),
          onclick: function () { openChallenge(ch); }
        }, [
          el('span', { className: 'hotspot-ring-wrap' }, [
            !solved ? el('span', { className: 'hotspot-pulse' }) : null,
            el('span', { className: 'hotspot-circle' + (solved ? ' solved' : '') }, [
              solved ? ICONS.check('#071f15') : String(cIdx + 1)
            ])
          ]),
          el('span', { className: 'hotspot-label', textContent: ch.label })
        ]);
      });

      var dockPills = room.challenges.map(function (ch, cIdx) {
        var solved = solvedSet.has(ch.id);
        return el('button', {
          type: 'button', className: 'dock-pill' + (solved ? ' solved' : ''),
          onclick: function () { openChallenge(ch); }
        }, [
          solved ? ICONS.check('#6ee7b7') : el('span', { className: 'font-mono', textContent: (cIdx + 1) + '.' }),
          el('span', { textContent: ch.label })
        ]);
      });

      var nextLabel = isLast
        ? (allSolved ? 'Completa fuga' : 'Risolvi ' + (room.challenges.length - solvedCount) + ' per uscire')
        : (allSolved ? 'Stage successivo' : 'Risolvi ' + (room.challenges.length - solvedCount) + ' per proseguire');

      return el('main', { className: 'stage-main' }, [
        el('div', { className: 'progress-track' }, [
          el('div', { className: 'progress-fill', style: { width: Math.max(4, progressPct) + '%' } })
        ]),
        el('div', { className: 'stage-viewport' }, [
          roomImg
            ? el('img', { src: roomImg, alt: room.title, className: 'stage-img' })
            : el('div', { className: 'hero-fallback' }),
          el('div', { className: 'edge-grad-bottom' }),
          el('div', { className: 'edge-grad-top' }),
          (function () {
            var hasCustom = typeof room.headerX === 'number' && typeof room.headerY === 'number';
            var hx = hasCustom ? Math.min(100, Math.max(0, room.headerX)) : 0;
            var hy = hasCustom ? Math.min(100, Math.max(0, room.headerY)) : 0;
            var card = el('div', {
              className: 'stage-header-card' + (hasCustom ? ' is-custom' : ''),
              style: hasCustom ? { left: hx + '%', top: hy + '%', transform: 'translate(-' + hx + '%, -' + hy + '%)' } : null
            }, [
              el('p', {
                className: 'stage-kicker tabular-nums',
                textContent: 'Stage ' + String(idx + 1).padStart(2, '0') + ' di ' + String(rooms.length).padStart(2, '0') +
                  ' · ' + room.location + ' · ' + solvedCount + '/' + room.challenges.length + ' risolte'
              }),
              el('h1', { className: 'stage-title', textContent: room.title }),
              room.intro ? el('p', { className: 'stage-intro', textContent: room.intro }) : null
            ]);
            return el('div', { className: hasCustom ? 'stage-header-custom-wrap' : 'stage-header-wrap' }, [card]);
          })(),
          el('div', { className: 'hotspots-layer' }, hotspots),
          state.showClearedBanner && allSolved ? el('div', { className: 'cleared-overlay' }, [
            el('div', { className: 'cleared-card' }, [
              el('p', { className: 'gta-stamp-gold', style: { fontSize: '48px' }, textContent: 'Stage superato' }),
              el('p', {
                style: { margin: '8px 0 0', fontSize: '15px', color: 'rgba(255,255,255,0.95)' },
                textContent: isLast ? 'Tutti i controlli sbloccati. Avvia la fuga finale.' : 'Accesso sbloccato verso il prossimo ambiente.'
              })
            ])
          ]) : null
        ]),
        el('section', { className: 'stage-dock' }, [
          el('div', { className: 'dock-inner' }, [
            el('div', { className: 'dock-pills' }, dockPills),
            el('div', { className: 'dock-nav' }, [
              idx > 0 ? el('button', {
                type: 'button', className: 'dock-prev',
                onclick: function () {
                  Sound.click();
                  state.progress.currentRoomIndex -= 1;
                  state.activeChallengeId = null;
                  state.showClearedBanner = false;
                  saveProgress(state.progress);
                  render();
                }
              }, [ICONS.arrowL('#ffffff'), el('span', { textContent: 'Precedente' })]) : null,
              el('button', {
                type: 'button', className: 'btn-primary', disabled: !allSolved,
                onclick: function () {
                  if (!allSolved) return;
                  if (isLast) {
                    Sound.victory();
                    state.progress.finishedAt = state.progress.finishedAt || Date.now();
                    state.screen = 'VICTORY';
                  } else {
                    Sound.click();
                    state.progress.currentRoomIndex += 1;
                  }
                  state.activeChallengeId = null;
                  state.showClearedBanner = false;
                  saveProgress(state.progress);
                  render();
                }
              }, [
                el('span', { textContent: nextLabel }),
                allSolved ? ICONS.arrowR('#140c1f') : null
              ])
            ])
          ])
        ])
      ]);
    }

    function renderChallengeModal() {
      if (!state.activeChallengeId || !state.progress) return null;
      var rooms = CONFIG.rooms || [];
      var idx = state.progress.currentRoomIndex;
      var room = rooms[idx];
      if (!room) return null;
      var chIndex = room.challenges.findIndex(function (c) { return c.id === state.activeChallengeId; });
      if (chIndex === -1) return null;
      var ch = room.challenges[chIndex];

      var solvedSet = new Set(state.progress.solvedIds);
      var isSolved = solvedSet.has(ch.id);
      var hintsSet = new Set(state.progress.hintsUsedIds);
      var hintOpen = hintsSet.has(ch.id);
      var selectedOrigIdx = null;

      var optionOrder = buildShuffledIndices(ch.options.length, state.shuffleSeed + ':' + ch.id);
      var dispCorrect = optionOrder.indexOf(ch.correctIndex);
      if (dispCorrect < 0) dispCorrect = 0;

      function closeModal() {
        Sound.close();
        state.activeChallengeId = null;
        state.justPenalized = false;
        render();
      }

      var bodyNode;
      if (isSolved) {
        bodyNode = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '18px' } }, [
          el('div', { className: 'solved-box' }, [
            el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', color: '#6ee7b7', fontWeight: '600', fontSize: '14px' } }, [
              ICONS.check('#6ee7b7'),
              el('span', { textContent: 'Risposta corretta' })
            ]),
            el('p', {
              style: { margin: '0', fontSize: '14px', fontWeight: '600', color: '#fff' },
              textContent: ch.type === 'choice'
                ? (OPTION_LETTERS[dispCorrect] + '. ' + ch.options[ch.correctIndex])
                : (ch.acceptedAnswers[0] || '')
            }),
            ch.explanation ? el('p', {
              style: { margin: '4px 0 0', fontSize: '14px', lineHeight: '1.5', color: '#e6dff2' },
              textContent: ch.explanation
            }) : null
          ]),
          el('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, [
            el('button', { type: 'button', className: 'btn-primary', onclick: closeModal, textContent: 'Torna allo stage' })
          ])
        ]);
      } else {
        var submitBtn = el('button', { type: 'submit', className: 'btn-primary', disabled: true }, [
          el('span', { textContent: 'Verifica risposta' }),
          ICONS.send('#140c1f')
        ]);

        var hintContainer = el('div', { className: 'hint-box' + (hintOpen ? '' : ' hidden') }, [
          el('p', { style: { margin: '0 0 4px', fontSize: '12px', fontWeight: '600', color: '#ffd166' }, textContent: 'Indizio' }),
          el('p', { style: { margin: '0', fontSize: '14px', lineHeight: '1.5', color: '#f0e9fa' }, textContent: ch.hint })
        ]);

        var hintBtnLabel = el('span', { textContent: hintOpen ? 'Nascondi indizio' : 'Mostra indizio' });
        var hintBtn = el('button', {
          type: 'button', className: 'btn-hint',
          onclick: function () {
            var nowOpen = hintContainer.classList.contains('hidden');
            if (nowOpen) {
              hintContainer.classList.remove('hidden');
              hintBtnLabel.textContent = 'Nascondi indizio';
              Sound.hint();
              if (state.progress.hintsUsedIds.indexOf(ch.id) === -1) {
                state.progress.hintsUsedIds.push(ch.id);
                saveProgress(state.progress);
              }
            } else {
              hintContainer.classList.add('hidden');
              hintBtnLabel.textContent = 'Mostra indizio';
            }
          }
        }, [ICONS.help('#ffd166'), hintBtnLabel]);

        var inputArea;
        var openInput = null;
        if (ch.type === 'choice') {
          var optButtons = [];
          inputArea = el('div', { className: 'option-list' }, optionOrder.map(function (origIdx, dispIdx) {
            var btn = el('button', {
              type: 'button', className: 'option-btn',
              onclick: function () {
                selectedOrigIdx = origIdx;
                optButtons.forEach(function (b) { b.classList.remove('selected'); });
                btn.classList.add('selected');
                submitBtn.disabled = false;
              }
            }, [
              el('span', { className: 'option-letter', textContent: OPTION_LETTERS[dispIdx] }),
              el('span', { textContent: ch.options[origIdx] })
            ]);
            optButtons.push(btn);
            return btn;
          }));
        } else {
          openInput = el('input', {
            type: 'text', autocomplete: 'off', className: 'text-input font-mono',
            placeholder: 'Digita qui…',
            oninput: function () { submitBtn.disabled = !openInput.value.trim(); }
          });
          inputArea = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, [
            el('label', { style: { fontSize: '14px', fontWeight: '500', color: '#dfd4ee' }, textContent: 'Inserisci la risposta esatta' }),
            openInput,
            el('p', { style: { margin: '0', fontSize: '12px', color: '#bfb2d4' }, textContent: 'Maiuscole, minuscole ed eventuali spazi extra non influenzano la verifica.' })
          ]);
        }

        bodyNode = el('form', {
          style: { display: 'flex', flexDirection: 'column', gap: '18px' },
          onsubmit: function (e) {
            e.preventDefault();
            var ok = false;
            if (ch.type === 'choice') {
              if (selectedOrigIdx === null) return;
              ok = selectedOrigIdx === ch.correctIndex;
            } else {
              var norm = normalizeAnswer(openInput.value);
              if (!norm) return;
              ok = (ch.acceptedAnswers || []).some(function (a) { return normalizeAnswer(a) === norm; });
            }
            if (ok) {
              if (state.progress.solvedIds.indexOf(ch.id) === -1) {
                state.progress.solvedIds.push(ch.id);
              }
              state.justPenalized = false;
              var nowSolvedSet = new Set(state.progress.solvedIds);
              var roomDone = room.challenges.every(function (rc) { return nowSolvedSet.has(rc.id); });
              if (roomDone) {
                Sound.roomCleared();
                state.showClearedBanner = true;
                if (clearedTimer) clearTimeout(clearedTimer);
                clearedTimer = setTimeout(function () { state.showClearedBanner = false; render(); }, 5400);
              } else {
                Sound.correct();
              }
              saveProgress(state.progress);
              render();
            } else {
              startPenalty();
            }
          }
        }, [
          inputArea,
          hintContainer,
          el('div', { className: 'modal-foot' }, [hintBtn, submitBtn])
        ]);
      }

      return el('div', { className: 'modal-backdrop', onclick: closeModal }, [
        el('div', {
          className: 'modal-card',
          onclick: function (e) { e.stopPropagation(); }
        }, [
          el('div', { className: 'modal-head' }, [
            el('div', {}, [
              el('p', {
                style: { margin: '0 0 4px', fontSize: '13px', color: '#d9cbe6' },
                textContent: 'Stage ' + (idx + 1) + ': ' + room.title + ' · Prova ' + (chIndex + 1) + ' di ' + room.challenges.length
              }),
              el('h2', { className: 'font-display', style: { margin: '0', fontSize: '28px', color: '#fff' }, textContent: ch.label })
            ]),
            el('button', { type: 'button', className: 'icon-close', onclick: closeModal, 'aria-label': 'Chiudi' }, [ICONS.close('#ffffff')])
          ]),
          el('div', { style: { paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.1)' } }, [
            el('p', { style: { margin: '0', fontSize: '17px', lineHeight: '1.55', color: '#faf7ff' }, textContent: ch.question }),
            state.justPenalized && !isSolved ? el('p', {
              style: { margin: '12px 0 0', fontSize: '13px', color: '#ffd166', background: 'rgba(255,209,102,0.1)', border: '1px solid rgba(255,209,102,0.28)', borderRadius: '10px', padding: '10px 14px' },
              textContent: 'Penalità terminata. Rileggi con calma la domanda e consulta l’indizio prima di inviare una nuova risposta.'
            }) : null
          ]),
          bodyNode
        ])
      ]);
    }

    function renderPenaltyOverlay() {
      if (!state.penaltyEndsAt) return null;
      var totalSec = Math.max(5, Number(CONFIG.penaltySeconds) || 30);
      var leftMs = Math.max(0, state.penaltyEndsAt - Date.now());
      var remCeil = Math.ceil(leftMs / 1000);

      var hgSvg = svgEl('svg', { viewBox: '0 0 140 190', style: 'width:100%;height:100%;filter:drop-shadow(0 14px 30px rgba(255,79,154,0.35))', 'aria-hidden': 'true' }, [
        svgEl('defs', {}, [
          svgEl('linearGradient', { id: 'hgF', x1: '0', y1: '0', x2: '1', y2: '1' }, [
            svgEl('stop', { offset: '0%', 'stop-color': '#ffe08a' }),
            svgEl('stop', { offset: '50%', 'stop-color': '#ff8c69' }),
            svgEl('stop', { offset: '100%', 'stop-color': '#ff4f9a' })
          ]),
          svgEl('linearGradient', { id: 'hgS', x1: '0', y1: '0', x2: '0', y2: '1' }, [
            svgEl('stop', { offset: '0%', 'stop-color': '#ffd166' }),
            svgEl('stop', { offset: '55%', 'stop-color': '#ff7b89' }),
            svgEl('stop', { offset: '100%', 'stop-color': '#ff4f9a' })
          ]),
          svgEl('clipPath', { id: 'bulbAClip' }, [svgEl('path', { d: 'M 32 26 L 108 26 C 108 58 84 82 70 93 C 56 82 32 58 32 26 Z' })]),
          svgEl('clipPath', { id: 'bulbBClip' }, [svgEl('path', { d: 'M 70 97 C 84 108 108 132 108 164 L 32 164 C 32 132 56 108 70 97 Z' })])
        ]),
        svgEl('rect', { x: '20', y: '20', width: '6', height: '150', rx: '3', fill: 'url(#hgF)', opacity: '0.85' }),
        svgEl('rect', { x: '114', y: '20', width: '6', height: '150', rx: '3', fill: 'url(#hgF)', opacity: '0.85' }),
        svgEl('path', { d: 'M 30 24 L 110 24 C 110 58 86 83 72 95 C 86 107 110 132 110 166 L 30 166 C 30 132 54 107 68 95 C 54 83 30 58 30 24 Z', fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,232,245,0.55)', 'stroke-width': '2.5' }),
        svgEl('g', { 'clip-path': 'url(#bulbAClip)' }, [svgEl('rect', { id: 'hg-sand-a', x: '28', y: '26', width: '84', height: '68', fill: 'url(#hgS)' })]),
        svgEl('g', { 'clip-path': 'url(#bulbBClip)' }, [svgEl('rect', { id: 'hg-sand-b', x: '28', y: '164', width: '84', height: '0', fill: 'url(#hgS)' })]),
        svgEl('line', { id: 'hg-stream', x1: '70', y1: '95', x2: '70', y2: '162', stroke: '#ffd166', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-dasharray': '6 4' }),
        svgEl('rect', { x: '14', y: '10', width: '112', height: '14', rx: '5', fill: 'url(#hgF)' }),
        svgEl('rect', { x: '14', y: '166', width: '112', height: '14', rx: '5', fill: 'url(#hgF)' })
      ]);

      var node = el('div', { id: 'penalty-overlay-node', className: 'penalty-overlay' }, [
        el('div', { className: 'penalty-inner' }, [
          el('div', {}, [
            el('h2', { className: 'gta-stamp-penalty', style: { fontSize: '64px' }, textContent: 'Penalità' }),
            el('p', {
              style: { margin: '8px 0 0', fontSize: '15px', color: '#ebdceb', lineHeight: '1.5' },
              textContent: 'Risposta errata. Operatività bloccata fino al termine del conteggio per poter riprendere con gli indizi.'
            })
          ]),
          el('div', { id: 'hg-rot-wrap', className: 'hourglass-wrap' }, [hgSvg]),
          el('div', { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: '10px' } }, [
            el('div', {
              id: 'penalty-clock', className: 'font-mono tabular-nums',
              style: { fontSize: '60px', fontWeight: '700', color: '#fff', letterSpacing: '0.05em' },
              textContent: String(Math.floor(remCeil / 60)).padStart(2, '0') + ':' + String(remCeil % 60).padStart(2, '0')
            }),
            el('div', { className: 'penalty-bar-track' }, [
              el('div', { id: 'penalty-bar-fill', className: 'penalty-bar-fill', style: { width: '100%' } })
            ]),
            el('p', { id: 'penalty-flip-hint', style: { margin: '0', fontSize: '13px', color: '#d9cbe6' }, textContent: 'Rotazione clessidra ogni 5 secondi' })
          ])
        ])
      ]);
      setTimeout(function () { updatePenaltyDom(leftMs, totalSec); }, 0);
      return node;
    }

    function renderStudySheetModal() {
      if (!state.showStudySheet) return null;
      var closeSheet = function () { Sound.close(); state.showStudySheet = false; render(); };
      return el('div', { className: 'modal-backdrop', onclick: closeSheet }, [
        el('div', { className: 'modal-card modal-wide', onclick: function (e) { e.stopPropagation(); } }, [
          el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)' } }, [
            el('div', {}, [
              el('h2', { className: 'font-display', style: { margin: '0', fontSize: '26px', color: '#fff' }, textContent: 'Scheda di ripasso rapido' }),
              el('p', { style: { margin: '2px 0 0', fontSize: '13px', color: '#cfc3e3' }, textContent: 'Sintesi dei concetti principali sulle Reti di calcolatori' })
            ]),
            el('button', { type: 'button', className: 'icon-close', onclick: closeSheet }, [ICONS.close('#ffffff')])
          ]),
          el('div', { style: { overflowY: 'auto', paddingBottom: '12px' } }, STUDY_ITEMS.map(function (it) {
            return el('div', { className: 'study-row' }, [
              el('span', { style: { fontWeight: '600', fontSize: '14px', color: '#ffd166' }, textContent: it.term }),
              el('span', { style: { fontSize: '14px', color: '#fff' }, textContent: it.summary }),
              el('span', { style: { fontSize: '12px', color: '#cfc3e3' }, textContent: it.detail })
            ]);
          }))
        ])
      ]);
    }

    function renderVictoryAndDiploma() {
      var rooms = CONFIG.rooms || [];
      var p = state.progress;
      var finishedAt = p.finishedAt || Date.now();
      var completedDate = new Date(finishedAt);
      var elapsedSec = Math.max(1, Math.round((finishedAt - p.startedAt) / 1000));
      var elapsedFmt = formatDuration(elapsedSec);
      var totalChallenges = rooms.reduce(function (s, r) { return s + r.challenges.length; }, 0);
      var hintsCount = p.hintsUsedIds.length;
      var outcome = getDiplomaOutcome(p.mistakes, hintsCount);

      var lastRoom = rooms[rooms.length - 1];
      var bgImg = (lastRoom && lastRoom.customImageUrl && ASSETS.imagesByKey && ASSETS.imagesByKey[lastRoom.customImageUrl]) || ASSETS.victoryFallback || ASSETS.cover;

      var victoryEl = el('main', { className: 'victory-screen' + (state.showDiplomaModal ? ' no-print' : '') }, [
        bgImg ? el('img', { src: bgImg, alt: 'Vittoria', className: 'hero-bg', style: { objectPosition: 'center' } }) : el('div', { className: 'hero-fallback' }),
        el('div', { style: { position: 'absolute', inset: '0', background: 'rgba(13,9,20,0.72)', backdropFilter: 'blur(2px)' } }),
        el('div', { className: 'victory-card' }, [
          el('div', { style: { textAlign: 'center' } }, [
            el('p', { style: { margin: '0 0 6px', fontSize: '14px', fontWeight: '500', color: '#ffd166' }, textContent: CONFIG.title + ' · ' + p.playerName + ' · ' + formatDateShort(completedDate) }),
            el('h1', { className: 'gta-stamp-gold', style: { fontSize: 'clamp(40px, 6vw, 66px)' }, textContent: 'Missione completata' }),
            el('p', { style: { margin: '10px auto 0', maxWidth: '560px', fontSize: '15px', color: '#e3daf0' }, textContent: 'Hai superato tutti i ' + rooms.length + ' stage e risolto correttamente tutte le ' + totalChallenges + ' prove sulle Reti di calcolatori.' })
          ]),
          el('div', {}, [
            el('div', { className: 'metrics-grid' }, [
              ['Tempo totale', elapsedFmt],
              ['Errori', String(p.mistakes)],
              ['Penalità', formatDuration(p.totalPenaltySeconds)],
              ['Indizi usati', String(hintsCount)],
              ['Valutazione', outcome]
            ].map(function (m, i) {
              return el('div', { className: 'metrics-cell' }, [
                el('div', { style: { fontSize: '12px', color: i === 4 ? '#ffd166' : '#cfc3e3' }, textContent: m[0] }),
                el('div', { className: 'font-mono tabular-nums', style: { fontSize: '22px', fontWeight: '700', color: i === 4 ? '#ffd166' : '#fff', marginTop: '4px' }, textContent: m[1] })
              ]);
            })),
            el('p', { style: { margin: '8px 0 0', textAlign: 'center', fontSize: '11px', color: '#bfb2d4' }, textContent: 'La valutazione finale tiene conto sia degli errori commessi sia degli indizi utilizzati.' })
          ]),
          el('ul', { className: 'stage-summary-list' }, rooms.map(function (r, idx) {
            return el('li', { className: 'stage-summary-item' }, [
              el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', minWidth: '0' } }, [
                ICONS.check('#34d399'),
                el('span', { style: { fontWeight: '500', color: '#fff' }, textContent: String(idx + 1).padStart(2, '0') + '. ' + r.title })
              ]),
              el('span', { className: 'font-mono', style: { fontSize: '12px', color: '#6ee7b7' }, textContent: r.challenges.length + '/' + r.challenges.length })
            ]);
          })),
          el('div', { style: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' } }, [
            el('button', {
              type: 'button', className: 'btn-primary',
              onclick: function () { Sound.open(); state.diplomaNameDraft = p.playerName; state.showDiplomaModal = true; render(); }
            }, [ICONS.award('#140c1f'), el('span', { textContent: 'Diploma finale PDF' })]),
            el('button', {
              type: 'button', className: 'btn-secondary',
              onclick: function () {
                Sound.click();
                state.progress = {
                  playerName: p.playerName, currentRoomIndex: 0, solvedIds: [], hintsUsedIds: [],
                  mistakes: 0, totalPenaltySeconds: 0, startedAt: Date.now(), finishedAt: null
                };
                state.showDiplomaModal = false;
                state.screen = 'PLAYING';
                saveProgress(state.progress);
                render();
              }
            }, [ICONS.retry('#ffd166'), el('span', { textContent: 'Gioca di nuovo' })]),
            el('button', {
              type: 'button', className: 'btn-secondary',
              onclick: function () { Sound.click(); state.showDiplomaModal = false; state.screen = 'TITLE'; render(); }
            }, [ICONS.home('#ffffff'), el('span', { textContent: 'Torna alla home' })])
          ])
        ])
      ]);

      if (!state.showDiplomaModal) return [victoryEl];

      var nameDisplay = el('p', {
        style: { margin: '0', fontSize: '30px', fontWeight: '700', color: '#160d26', borderBottom: '2px solid rgba(212,154,42,0.7)', display: 'inline-block', padding: '0 24px 6px', minWidth: '220px' },
        textContent: state.diplomaNameDraft || p.playerName
      });
      var nameInput = el('input', {
        type: 'text', maxLength: '60', className: 'text-input',
        value: state.diplomaNameDraft || p.playerName,
        placeholder: 'Inserisci nome e cognome o squadra',
        oninput: function () {
          state.diplomaNameDraft = nameInput.value;
          nameDisplay.textContent = nameInput.value.trim() || 'Squadra Reti';
        }
      });
      nameInput.value = state.diplomaNameDraft || p.playerName;

      var closeDiploma = function () { Sound.close(); state.showDiplomaModal = false; render(); };

      var diplomaModal = el('div', { className: 'modal-backdrop diploma-backdrop', onclick: closeDiploma }, [
        el('div', { className: 'modal-card modal-diploma', onclick: function (e) { e.stopPropagation(); } }, [
          el('div', { className: 'no-print', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)' } }, [
            el('div', {}, [
              el('h2', { style: { margin: '0', fontSize: '16px', fontWeight: '700', color: '#fff' }, textContent: 'Diploma finale' }),
              el('p', { style: { margin: '2px 0 0', fontSize: '12px', color: '#cfc3e3' }, textContent: 'Verifica o completa il nome prima di scaricare il PDF o stampare.' })
            ]),
            el('button', { type: 'button', className: 'icon-close', onclick: closeDiploma }, [ICONS.close('#ffffff')])
          ]),
          el('div', { className: 'no-print', style: { padding: '14px 20px', background: '#110b1d', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' } }, [
            el('div', { style: { flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: '10px' } }, [
              el('span', { style: { fontSize: '12px', fontWeight: '500', color: '#d8cae8', whiteSpace: 'nowrap' }, textContent: 'Nome sul diploma' }),
              nameInput
            ]),
            el('div', { style: { display: 'flex', gap: '8px' } }, [
              el('button', {
                type: 'button', className: 'btn-primary',
                onclick: function () {
                  downloadDiplomaPdf({
                    studentName: state.diplomaNameDraft.trim() || 'Squadra Reti',
                    gameTitle: CONFIG.title || 'VICE CITY NET VI',
                    subtitle: CONFIG.subtitle || '',
                    elapsedFormatted: elapsedFmt,
                    completedAt: completedDate,
                    totalRooms: rooms.length,
                    totalChallenges: totalChallenges,
                    mistakes: p.mistakes,
                    hintsUsed: hintsCount
                  });
                }
              }, [ICONS.download('#140c1f'), el('span', { textContent: 'Scarica PDF' })]),
              el('button', {
                type: 'button', className: 'btn-secondary',
                onclick: function () { window.print(); }
              }, [ICONS.printer('#ffd166'), el('span', { textContent: 'Stampa' })])
            ])
          ]),
          el('div', { className: 'diploma-sheet-wrap', style: { padding: '20px', background: '#0d0914' } }, [
            el('article', { className: 'diploma-sheet' }, [
              el('div', { className: 'diploma-inner' }, [
                el('div', { className: 'diploma-ribbon-top' }),
                el('div', { className: 'diploma-ribbon-bottom' }),
                el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' } }, [
                  ASSETS.logo
                    ? el('img', { src: ASSETS.logo, alt: 'ITET de Viti de Marco', style: { height: '50px', width: 'auto', objectFit: 'contain' } })
                    : el('span', { style: { fontSize: '16px', fontWeight: '700', color: '#2b4c7e' }, textContent: 'ITET de Viti de Marco' }),
                  el('p', { style: { margin: '0', fontSize: '11px', fontWeight: '600', letterSpacing: '0.14em', color: '#53456b', textTransform: 'uppercase' }, textContent: 'Istituto Tecnico Economico Tecnologico · Triggiano - Valenzano' })
                ]),
                el('div', {}, [
                  el('p', { className: 'font-display', style: { margin: '0', fontSize: '40px', color: '#1b112d', textTransform: 'uppercase', lineHeight: '1' }, textContent: CONFIG.title || 'VICE CITY NET VI' }),
                  el('p', { style: { margin: '6px 0 0', fontSize: '13px', fontWeight: '700', letterSpacing: '0.2em', color: '#b46f0e', textTransform: 'uppercase' }, textContent: 'Diploma di completamento' })
                ]),
                el('div', {}, [
                  el('p', { style: { margin: '0 0 6px', fontSize: '13px', color: '#4e4166' }, textContent: 'Si certifica che' }),
                  nameDisplay,
                  el('p', { style: { margin: '10px auto 0', maxWidth: '620px', fontSize: '13px', lineHeight: '1.55', color: '#2d2140' }, textContent: 'ha superato con successo l’Escape Room didattica sulle Reti di calcolatori, completando tutti i ' + rooms.length + ' stage e risolvendo correttamente tutte le ' + totalChallenges + ' prove.' })
                ]),
                el('div', {}, [
                  el('div', { className: 'diploma-stats' }, [
                    ['Tempo', elapsedFmt],
                    ['Data', formatDateShort(completedDate)],
                    ['Errori', String(p.mistakes)],
                    ['Indizi usati', String(hintsCount)],
                    ['Valutazione', outcome]
                  ].map(function (st) {
                    return el('div', { className: 'diploma-stat' }, [
                      el('div', { style: { fontSize: '10px', fontWeight: '700', letterSpacing: '0.08em', color: '#62527d', textTransform: 'uppercase' }, textContent: st[0] }),
                      el('div', { className: 'font-mono tabular-nums', style: { fontSize: '18px', fontWeight: '700', color: '#1b112d', marginTop: '3px' }, textContent: st[1] })
                    ]);
                  })),
                  el('p', { style: { margin: '6px 0 0', fontSize: '11px', color: '#6e5e89' }, textContent: 'Valutazione calcolata in base agli errori commessi e agli indizi utilizzati.' })
                ]),
                el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', paddingTop: '12px', fontSize: '12px', color: '#4e4166' } }, [
                  el('div', { style: { textAlign: 'left' } }, [
                    el('div', { style: { fontWeight: '600' }, textContent: 'Triggiano - Valenzano, ' + formatDateLong(completedDate) }),
                    el('div', { style: { fontSize: '11px', color: '#73638d' }, textContent: CONFIG.subtitle || 'La Città delle Reti · Dipartimento di Informatica' })
                  ]),
                  el('div', { style: { width: '64px', height: '64px', borderRadius: '999px', background: 'linear-gradient(135deg, #ffd166, #ff8c69, #ff5c97)', padding: '4px' } }, [
                    el('div', { style: { width: '100%', height: '100%', borderRadius: '999px', background: '#1b112d', border: '1px solid #ffd166', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' } }, [
                      el('span', { className: 'font-display', style: { fontSize: '14px', color: '#ffd166', lineHeight: '1' }, textContent: rooms.length + '/' + rooms.length }),
                      el('span', { style: { fontSize: '8px', fontWeight: '700', color: '#fff', textTransform: 'uppercase', marginTop: '2px' }, textContent: 'Superati' })
                    ])
                  ]),
                  el('div', { style: { width: '192px', textAlign: 'center', paddingTop: '4px', display: 'flex', flexDirection: 'column', alignItems: 'center' } }, [
                    el('div', { style: { width: '100%', borderTop: '1px solid #2d2140', paddingTop: '4px', fontWeight: '600' }, textContent: 'Il/La Docente' }),
                    ASSETS.signature
                      ? el('img', { src: ASSETS.signature, alt: 'Firma del docente', style: { marginTop: '4px', height: '38px', width: 'auto', maxWidth: '100%', objectFit: 'contain', mixBlendMode: 'multiply' } })
                      : null
                  ])
                ])
              ])
            ])
          ])
        ])
      ]);

      return [victoryEl, diplomaModal];
    }

    function render() {
      var root = document.getElementById('app');
      if (!root) return;
      root.innerHTML = '';

      root.appendChild(renderTopBar());

      if (state.screen === 'TITLE' || !state.progress) {
        root.appendChild(renderTitleScreen());
      } else if (state.screen === 'PLAYING') {
        root.appendChild(renderStageScreen());
      } else if (state.screen === 'VICTORY') {
        renderVictoryAndDiploma().forEach(function (node) { root.appendChild(node); });
      }

      var chModal = renderChallengeModal();
      if (chModal) root.appendChild(chModal);

      var studyModal = renderStudySheetModal();
      if (studyModal) root.appendChild(studyModal);

      var penOverlay = renderPenaltyOverlay();
      if (penOverlay) root.appendChild(penOverlay);
    }

    render();
  })();
  </script>
</body>
</html>`;
}
