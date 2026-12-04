/**
 * Client-side image optimization that preserves alpha transparency (PNG/WEBP)
 * and keeps uploaded profile pictures compact enough for fast Canvas rendering
 * and LocalStorage project persistence.
 */
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

export async function processProfileImageFile(
  file: File,
  maxDimension = 640
): Promise<{ dataUrl: string; width: number; height: number; fileName: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type) && !ALLOWED_EXTENSIONS.test(file.name)) {
    throw new Error('Please upload a JPG, PNG, or WEBP image.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image file is larger than 25 MB. Please choose a smaller image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    if (!srcW || !srcH) {
      throw new Error('Could not read image dimensions.');
    }

    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Always export as PNG or WebP with alpha support so transparent PNGs never lose alpha
    const preferWebP = file.type === 'image/jpeg' && targetW * targetH > 200_000;
    const dataUrl = preferWebP
      ? canvas.toDataURL('image/webp', 0.9)
      : canvas.toDataURL('image/png');

    return {
      dataUrl,
      width: targetW,
      height: targetH,
      fileName: file.name,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

export function formatFollowerNumber(count: number, commaFormat: boolean): string {
  const safe = Math.max(0, Math.round(Number.isFinite(count) ? count : 0));
  if (!commaFormat) return String(safe);
  return safe.toLocaleString('en-US');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
