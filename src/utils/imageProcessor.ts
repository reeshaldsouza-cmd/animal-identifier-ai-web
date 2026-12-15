export interface ProcessedImage {
  previewDataUrl: string;
  uploadBase64: string;
  mimeType: string;
  thumbnailDataUrl: string;
  fileName: string;
  fileSizeLabel: string;
}

const MAX_UPLOAD_DIMENSION = 1280;
const MAX_THUMBNAIL_DIMENSION = 240;
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const IMAGE_DECODE_TIMEOUT_MS = 8_000;

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file. Please try again.'));
    reader.onabort = () => reject(new Error('Reading the selected file was interrupted. Please try again.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Timed out while preparing the image preview.'));
      }
    }, IMAGE_DECODE_TIMEOUT_MS);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(new Error('Browser could not decode this image format for preview.'));
      }
    };
    img.src = objectUrl;
  });
}

function renderResizedJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): string {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    throw new Error('Image dimensions could not be read.');
  }
  const scale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image canvas.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (!dataUrl || !dataUrl.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Canvas could not encode this image.');
  }
  return dataUrl;
}

export async function processImageFile(file: File): Promise<ProcessedImage> {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = IMAGE_EXTENSIONS.test(file.name);

  if (!isImageMime && !isImageExt) {
    throw new Error(
      'That file does not look like a photo. Please choose a JPG, PNG, WebP, or phone camera image.',
    );
  }

  if (file.size === 0) {
    throw new Error('The selected file appears to be empty. Please choose another photo.');
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error(
      `This photo is ${formatBytes(file.size)}, which is larger than our 15 MB limit. Please choose a smaller photo.`,
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(objectUrl);
    const resizedDataUrl = renderResizedJpeg(img, MAX_UPLOAD_DIMENSION, 0.82);
    const thumbnailDataUrl = renderResizedJpeg(img, MAX_THUMBNAIL_DIMENSION, 0.72);
    const uploadBase64 = resizedDataUrl.split(',')[1] ?? '';

    if (uploadBase64.length < 64) {
      throw new Error('Encoded image data was unexpectedly empty.');
    }

    return {
      previewDataUrl: resizedDataUrl,
      uploadBase64,
      mimeType: 'image/jpeg',
      thumbnailDataUrl,
      fileName: file.name || 'animal-photo.jpg',
      fileSizeLabel: formatBytes(file.size),
    };
  } catch {
    // Graceful fallback for formats browsers cannot draw to canvas (e.g., HEIC on desktop Chrome)
    const rawDataUrl = await readBlobAsDataUrl(file);
    const commaIdx = rawDataUrl.indexOf(',');
    const uploadBase64 = commaIdx >= 0 ? rawDataUrl.slice(commaIdx + 1) : rawDataUrl;
    if (uploadBase64.length < 64) {
      throw new Error('Could not read image data from this file. Please try another photo.');
    }
    const guessedMime =
      file.type || (file.name.toLowerCase().endsWith('.heic') ? 'image/heic' : 'image/jpeg');

    return {
      previewDataUrl: rawDataUrl,
      uploadBase64,
      mimeType: guessedMime,
      thumbnailDataUrl: '',
      fileName: file.name || 'animal-photo',
      fileSizeLabel: formatBytes(file.size),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processSampleImageUrl(
  imageUrl: string,
  label: string,
): Promise<ProcessedImage> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Could not load the sample photo. Please try uploading your own photo.');
  }
  const blob = await response.blob();
  const safeName = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
  const file = new File([blob], safeName, { type: blob.type || 'image/jpeg' });
  return processImageFile(file);
}
