import { validateCoverImageUrl } from '@/lib/storage/libraryStorage';

export const MAX_COVER_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_COVER_DIMENSION_PX = 480;
export const MAX_COVER_DATA_URL_LENGTH = 360_000;

export const ALLOWED_COVER_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export type CoverImageErrorCode =
  | 'invalidFile'
  | 'fileTooLarge'
  | 'imageDecode'
  | 'invalidUrl';

export class CoverImageError extends Error {
  readonly code: CoverImageErrorCode;

  constructor(code: CoverImageErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'CoverImageError';
    this.code = code;
  }
}

export { validateCoverImageUrl };

function isSupportedImageFile(file: File): boolean {
  if (file.type && ALLOWED_COVER_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  return /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new CoverImageError('imageDecode'));
      }
    };
    img.onerror = () => reject(new CoverImageError('imageDecode'));
    img.src = objectUrl;
  });
}

function renderCompressedDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): string {
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new CoverImageError('imageDecode');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp') && webp.length <= MAX_COVER_DATA_URL_LENGTH) {
    return webp;
  }

  const jpeg = canvas.toDataURL('image/jpeg', quality);
  if (jpeg.startsWith('data:image/jpeg')) {
    return jpeg;
  }

  return webp;
}

/** Validate, downscale, and encode a local image file as a compact data URL for localStorage. */
export async function processCoverImageFile(file: File): Promise<string> {
  if (!isSupportedImageFile(file)) {
    throw new CoverImageError('invalidFile');
  }
  if (file.size > MAX_COVER_INPUT_BYTES) {
    throw new CoverImageError('fileTooLarge');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);

    const attempts: readonly [number, number][] = [
      [MAX_COVER_DIMENSION_PX, 0.84],
      [320, 0.76],
      [240, 0.68],
    ];

    for (const [maxDim, quality] of attempts) {
      const dataUrl = renderCompressedDataUrl(img, maxDim, quality);
      if (dataUrl.length <= MAX_COVER_DATA_URL_LENGTH) {
        return dataUrl;
      }
    }

    throw new CoverImageError('fileTooLarge');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
