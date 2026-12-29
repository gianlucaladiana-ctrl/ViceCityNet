import { SCHOOL_LOGO_URL, TEACHER_SIGNATURE_URL } from '../types/escape';

export interface DiplomaData {
  studentName: string;
  gameTitle: string;
  subtitle: string;
  elapsedFormatted: string;
  completedAt: Date;
  totalRooms: number;
  totalChallenges: number;
  mistakes: number;
  hintsUsed: number;
}

/**
 * Weighted final outcome factoring both mistakes (weight 2) and hints used (weight 1).
 * "Con lode" requires zero mistakes and zero hints.
 */
export function getDiplomaOutcome(mistakes: number, hintsUsed = 0): string {
  const safeMistakes = Math.max(0, mistakes);
  const safeHints = Math.max(0, hintsUsed);
  if (safeMistakes === 0 && safeHints === 0) return 'Con lode';
  const penaltyPoints = safeMistakes * 2 + safeHints;
  if (penaltyPoints <= 4) return 'Ottimo';
  if (penaltyPoints <= 10) return 'Distinto';
  if (penaltyPoints <= 18) return 'Buono';
  return 'Completato';
}

export function formatItalianDateShort(date: Date): string {
  return date.toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatItalianDateLong(date: Date): string {
  const dayMonthYear = date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dayMonthYear} · ore ${time}`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Wraps raw JPEG bytes in a valid single-page A4 landscape PDF 1.4 document (841.89 x 595.28 pt). */
function buildSinglePageJpegPdf(jpegBytes: Uint8Array, widthPx: number, heightPx: number): Blob {
  const encoder = new TextEncoder();
  const pageW = 841.89;
  const pageH = 595.28;
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    cursor += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };

  // Header + binary marker
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(cursor);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page content stream
  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('endstream\nendobj\n');

  // Cross-reference table
  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (const offset of offsets) {
    pushStr(`${String(offset).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  );

  const combined = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of chunks) {
    combined.set(chunk, pos);
    pos += chunk.length;
  }

  return new Blob([combined], { type: 'application/pdf' });
}

export async function downloadDiplomaPdf(data: DiplomaData): Promise<void> {
  if (typeof document === 'undefined') return;
  if ('fonts' in document) {
    await document.fonts.ready.catch(() => undefined);
  }

  const W = 2480;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crisp ivory print-friendly background
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative twilight glow hints at top corners (lightweight for ink-friendly print)
  const topLeftGlow = ctx.createRadialGradient(180, 140, 20, 180, 140, 620);
  topLeftGlow.addColorStop(0, 'rgba(255, 209, 102, 0.14)');
  topLeftGlow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = topLeftGlow;
  ctx.fillRect(0, 0, W, H);

  const topRightGlow = ctx.createRadialGradient(W - 180, 140, 20, W - 180, 140, 620);
  topRightGlow.addColorStop(0, 'rgba(255, 92, 151, 0.12)');
  topRightGlow.addColorStop(1, 'rgba(255, 92, 151, 0)');
  ctx.fillStyle = topRightGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer deep indigo frame
  ctx.strokeStyle = '#1b112d';
  ctx.lineWidth = 14;
  ctx.strokeRect(72, 72, W - 144, H - 144);

  // Inner refined gold hairline border
  ctx.strokeStyle = '#d49a2a';
  ctx.lineWidth = 4;
  ctx.strokeRect(102, 102, W - 204, H - 204);

  // Top & bottom Vice City accent ribbon bars
  const ribbonGrad = ctx.createLinearGradient(104, 0, W - 104, 0);
  ribbonGrad.addColorStop(0, '#ffd166');
  ribbonGrad.addColorStop(0.35, '#ff8c69');
  ribbonGrad.addColorStop(0.7, '#ff5c97');
  ribbonGrad.addColorStop(1, '#5b2fa6');
  ctx.fillStyle = ribbonGrad;
  ctx.fillRect(104, 104, W - 208, 22);
  ctx.fillRect(104, H - 126, W - 208, 16);

  // Corner brackets
  const cornerLen = 46;
  ctx.strokeStyle = '#1b112d';
  ctx.lineWidth = 6;
  const corners: Array<[number, number, number, number]> = [
    [130, 152, 1, 1],
    [W - 130, 152, -1, 1],
    [130, H - 152, 1, -1],
    [W - 130, H - 152, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  }

  // Load school logo and teacher signature in parallel
  const [logo, signature] = await Promise.all([
    loadImage(SCHOOL_LOGO_URL),
    loadImage(TEACHER_SIGNATURE_URL),
  ]);
  if (logo && logo.naturalWidth > 0 && logo.naturalHeight > 0) {
    const maxLogoH = 148;
    const maxLogoW = 580;
    const scale = Math.min(maxLogoH / logo.naturalHeight, maxLogoW / logo.naturalWidth);
    const lw = logo.naturalWidth * scale;
    const lh = logo.naturalHeight * scale;
    ctx.drawImage(logo, (W - lw) / 2, 178, lw, lh);
  } else {
    ctx.fillStyle = '#2b4c7e';
    ctx.font = '700 42px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ITET de Viti de Marco', W / 2, 265);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Institutional eyebrow
  ctx.fillStyle = '#53456b';
  ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('ISTITUTO TECNICO ECONOMICO TECNOLOGICO  ·  TRIGGIANO - VALENZANO', W / 2, 378);

  // Brand title band
  const titleText = (data.gameTitle || 'VICE CITY NET VI').trim().toUpperCase();
  ctx.fillStyle = '#1b112d';
  ctx.font = '400 94px "Anton", Impact, Arial Black, sans-serif';
  ctx.fillText(titleText, W / 2, 502);

  // Subtitle + gold divider rules
  ctx.fillStyle = '#b46f0e';
  ctx.font = '700 32px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('DIPLOMA DI COMPLETAMENTO', W / 2, 578);

  ctx.strokeStyle = '#d49a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 470, 567);
  ctx.lineTo(W / 2 - 265, 567);
  ctx.moveTo(W / 2 + 265, 567);
  ctx.lineTo(W / 2 + 470, 567);
  ctx.stroke();

  // "Si certifica che"
  ctx.fillStyle = '#4e4166';
  ctx.font = '500 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Si certifica che', W / 2, 690);

  // Student name (auto-fit font size so long names never overflow)
  const safeName = data.studentName.trim() || 'Squadra Reti';
  let nameSize = 104;
  while (nameSize > 48) {
    ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", Georgia, serif`;
    if (ctx.measureText(safeName).width <= W - 460) break;
    nameSize -= 4;
  }
  ctx.fillStyle = '#160d26';
  ctx.fillText(safeName, W / 2, 818);

  // Gold underline beneath name
  const nameLineGrad = ctx.createLinearGradient(W / 2 - 520, 0, W / 2 + 520, 0);
  nameLineGrad.addColorStop(0, 'rgba(212, 154, 42, 0)');
  nameLineGrad.addColorStop(0.2, '#d49a2a');
  nameLineGrad.addColorStop(0.8, '#d49a2a');
  nameLineGrad.addColorStop(1, 'rgba(212, 154, 42, 0)');
  ctx.strokeStyle = nameLineGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 520, 856);
  ctx.lineTo(W / 2 + 520, 856);
  ctx.stroke();

  // Achievement citation
  ctx.fillStyle = '#2d2140';
  ctx.font = '400 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'ha superato con successo l’Escape Room didattica sulle Reti di calcolatori,',
    W / 2,
    938,
  );
  ctx.font = '600 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    `completando tutti i ${data.totalRooms} stage e risolvendo correttamente tutte le ${data.totalChallenges} prove.`,
    W / 2,
    992,
  );

  // 5-column structured metrics strip (including hints used)
  const boxX = 180;
  const boxY = 1068;
  const boxW = W - 360;
  const boxH = 216;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 24);
  ctx.fillStyle = '#f6f1fc';
  ctx.fill();
  ctx.strokeStyle = '#ddd0ee';
  ctx.lineWidth = 3;
  ctx.stroke();

  const metrics = [
    { label: 'TEMPO IMPIEGATO', value: data.elapsedFormatted },
    { label: 'DATA', value: formatItalianDateShort(data.completedAt) },
    { label: 'ERRORI', value: String(data.mistakes) },
    { label: 'INDIZI USATI', value: String(data.hintsUsed) },
    { label: 'VALUTAZIONE', value: getDiplomaOutcome(data.mistakes, data.hintsUsed) },
  ];
  const colW = boxW / metrics.length;
  metrics.forEach((m, idx) => {
    const centerX = boxX + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = '#d9cbe9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(boxX + colW * idx, boxY + 40);
      ctx.lineTo(boxX + colW * idx, boxY + boxH - 40);
      ctx.stroke();
    }
    ctx.fillStyle = '#62527d';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(m.label, centerX, boxY + 82);

    ctx.fillStyle = '#1b112d';
    ctx.font = '700 44px "JetBrains Mono", "Plus Jakarta Sans", monospace';
    ctx.fillText(m.value, centerX, boxY + 154);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6e5e89';
  ctx.font = '500 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Valutazione calcolata in base agli errori commessi e agli indizi utilizzati.', W / 2, boxY + boxH + 38);

  // Footer row: date/place left, vector completion seal center, teacher signature right
  const footerBaseY = 1528;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4e4166';
  ctx.font = '500 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`Triggiano - Valenzano, ${formatItalianDateLong(data.completedAt)}`, 240, footerBaseY - 12);
  ctx.fillStyle = '#73638d';
  ctx.font = '500 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    data.subtitle?.trim() || 'La Città delle Reti · Dipartimento di Informatica',
    240,
    footerBaseY + 26,
  );

  // Decorative circular seal emblem
  const sealX = W / 2;
  const sealY = 1482;
  ctx.save();
  ctx.beginPath();
  ctx.arc(sealX, sealY, 96, 0, Math.PI * 2);
  const sealGrad = ctx.createLinearGradient(sealX - 96, sealY - 96, sealX + 96, sealY + 96);
  sealGrad.addColorStop(0, '#ffd166');
  sealGrad.addColorStop(0.5, '#ff8c69');
  sealGrad.addColorStop(1, '#ff5c97');
  ctx.fillStyle = sealGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sealX, sealY, 82, 0, Math.PI * 2);
  ctx.fillStyle = '#1b112d';
  ctx.fill();

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '400 32px "Anton", Impact, sans-serif';
  ctx.fillText(`${data.totalRooms}/${data.totalRooms}`, sealX, sealY - 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('STAGE', sealX, sealY + 24);
  ctx.fillStyle = '#ff9bc0';
  ctx.font = '700 15px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('SUPERATI', sealX, sealY + 46);
  ctx.restore();

  // Signature block right (line, label, then handwritten signature underneath)
  const sigRightX = W - 240;
  const sigLeftX = sigRightX - 420;
  const sigCenterX = (sigLeftX + sigRightX) / 2;
  const sigLineY = footerBaseY - 52;
  ctx.strokeStyle = '#2d2140';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sigLeftX, sigLineY);
  ctx.lineTo(sigRightX, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#4e4166';
  ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Il/La Docente', sigCenterX, sigLineY + 34);

  if (signature && signature.naturalWidth > 0 && signature.naturalHeight > 0) {
    const maxSigW = 360;
    const maxSigH = 78;
    const sigScale = Math.min(maxSigW / signature.naturalWidth, maxSigH / signature.naturalHeight);
    const sw = signature.naturalWidth * sigScale;
    const sh = signature.naturalHeight * sigScale;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(signature, sigCenterX - sw / 2, sigLineY + 46, sw, sh);
    ctx.restore();
  }

  // Encode canvas to JPEG and embed into an A4 landscape PDF blob
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const base64 = dataUrl.split(',')[1];
  const jpegBytes = base64ToUint8Array(base64);
  const pdfBlob = buildSinglePageJpegPdf(jpegBytes, W, H);

  const slug = safeName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40) || 'Studente';

  const blobUrl = URL.createObjectURL(pdfBlob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = `Diploma_VICE_CITY_NET_VI_${slug}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}
