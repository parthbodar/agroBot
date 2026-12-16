/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ProcessedCropImage {
  data: string;
  mimeType: string;
  preview: string;
  firestorePreview?: string;
}

export class CameraCaptureError extends Error {
  code: 'PERMISSION_DENIED' | 'UNAVAILABLE' | 'CAPTURE_FAILED';

  constructor(
    message: string,
    code: 'PERMISSION_DENIED' | 'UNAVAILABLE' | 'CAPTURE_FAILED' = 'CAPTURE_FAILED'
  ) {
    super(message);
    this.name = 'CameraCaptureError';
    this.code = code;
  }
}

function getCapacitorContext(): { isNative: boolean; Camera: any | null } {
  if (typeof window === 'undefined') {
    return { isNative: false, Camera: null };
  }
  const cap = (window as any).Capacitor;
  const isNative = Boolean(
    cap?.isNativePlatform?.() ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'ionic:'
  );
  const Camera = cap?.Plugins?.Camera || null;
  return { isNative, Camera };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

function renderResizedJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): string {
  const width = img.naturalWidth || img.width || 1;
  const height = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context is unavailable.');
  }
  // Fill white behind transparent PNG/WebP before JPEG encoding
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/jpeg', quality);
}

function inferMimeType(dataUrl: string, fallbackMimeType?: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,/i);
  if (match && match[1] && match[1].startsWith('image/')) {
    return match[1];
  }
  if (fallbackMimeType && fallbackMimeType.startsWith('image/')) {
    return fallbackMimeType;
  }
  return 'image/jpeg';
}

export async function compressDataUrl(
  rawDataUrl: string,
  fallbackMimeType?: string
): Promise<ProcessedCropImage> {
  if (!rawDataUrl || typeof rawDataUrl !== 'string') {
    throw new Error('Selected photo was empty. Please try capturing again.');
  }

  const normalizedInput = rawDataUrl.startsWith('data:')
    ? rawDataUrl
    : `data:${fallbackMimeType && fallbackMimeType.startsWith('image/') ? fallbackMimeType : 'image/jpeg'};base64,${rawDataUrl}`;

  try {
    const img = await loadImageElement(normalizedInput);
    const aiPreview = renderResizedJpeg(img, 1280, 0.82);
    const thumbPreview = renderResizedJpeg(img, 420, 0.6);

    return {
      data: aiPreview.split(',')[1] || '',
      mimeType: 'image/jpeg',
      preview: aiPreview,
      firestorePreview: thumbPreview,
    };
  } catch {
    const mimeType = inferMimeType(normalizedInput, fallbackMimeType);
    const base64Part = normalizedInput.includes(',')
      ? normalizedInput.split(',')[1]
      : normalizedInput;

    if (!base64Part) {
      throw new Error('Could not read the selected image. Please choose a JPG or PNG photo.');
    }

    return {
      data: base64Part,
      mimeType,
      preview: normalizedInput,
      firestorePreview: normalizedInput.length <= 250_000 ? normalizedInput : undefined,
    };
  }
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image data.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read selected image file.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressImageFile(file: File | Blob): Promise<ProcessedCropImage> {
  const dataUrl = await readBlobAsDataUrl(file);
  const mimeHint = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
  return compressDataUrl(dataUrl, mimeHint);
}

function isUserCancelledCameraError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('cancel') ||
    msg.includes('user cancelled') ||
    msg.includes('no image picked')
  );
}

function isCameraPermissionError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('permission') ||
    msg.includes('denied') ||
    msg.includes('not granted') ||
    msg.includes('access')
  );
}

export async function captureNativeCameraPhoto(): Promise<{
  handled: boolean;
  image?: ProcessedCropImage;
  cancelled?: boolean;
}> {
  const { isNative, Camera } = getCapacitorContext();
  if (!isNative || !Camera?.getPhoto) {
    return { handled: false };
  }

  try {
    if (typeof Camera.checkPermissions === 'function' && typeof Camera.requestPermissions === 'function') {
      const current = await Camera.checkPermissions().catch(() => null);
      if (current && current.camera !== 'granted') {
        const requested = await Camera.requestPermissions({ permissions: ['camera'] });
        if (requested?.camera === 'denied') {
          throw new CameraCaptureError(
            'Camera permission is denied. Enable Camera access for AgroBot in your phone Settings and try again.',
            'PERMISSION_DENIED'
          );
        }
      }
    }

    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: false,
      resultType: 'dataUrl',
      source: 'CAMERA',
      width: 1600,
      height: 1600,
      correctOrientation: true,
    });

    if (photo?.dataUrl) {
      const compressed = await compressDataUrl(photo.dataUrl, photo.format ? `image/${photo.format}` : 'image/jpeg');
      return { handled: true, image: compressed };
    }

    if (photo?.webPath) {
      const resp = await fetch(photo.webPath);
      const blob = await resp.blob();
      const compressed = await compressImageFile(blob);
      return { handled: true, image: compressed };
    }

    return { handled: true, cancelled: true };
  } catch (err) {
    if (err instanceof CameraCaptureError) {
      throw err;
    }
    if (isUserCancelledCameraError(err)) {
      return { handled: true, cancelled: true };
    }
    if (isCameraPermissionError(err)) {
      throw new CameraCaptureError(
        'Camera permission was denied. Enable Camera permission for AgroBot in your phone Settings.',
        'PERMISSION_DENIED'
      );
    }
    // Fall back to standard WebView file/camera input if native plugin invocation failed
    return { handled: false };
  }
}

export async function pickNativeGalleryPhotos(): Promise<{
  handled: boolean;
  images?: ProcessedCropImage[];
  cancelled?: boolean;
}> {
  const { isNative, Camera } = getCapacitorContext();
  if (!isNative || !Camera) {
    return { handled: false };
  }

  try {
    if (typeof Camera.checkPermissions === 'function' && typeof Camera.requestPermissions === 'function') {
      const current = await Camera.checkPermissions().catch(() => null);
      if (current && current.photos !== 'granted' && current.photos !== 'limited') {
        const requested = await Camera.requestPermissions({ permissions: ['photos'] });
        if (requested?.photos === 'denied') {
          throw new CameraCaptureError(
            'Photo library permission is denied. Enable Photos & Media access for AgroBot in your phone Settings.',
            'PERMISSION_DENIED'
          );
        }
      }
    }

    if (typeof Camera.pickImages === 'function') {
      const picked = await Camera.pickImages({
        quality: 85,
        limit: 4,
        width: 1600,
        height: 1600,
        correctOrientation: true,
      });
      const photos = Array.isArray(picked?.photos) ? picked.photos : [];
      if (photos.length === 0) {
        return { handled: true, cancelled: true };
      }

      const compressedImages: ProcessedCropImage[] = [];
      for (const item of photos) {
        if (item?.dataUrl) {
          compressedImages.push(
            await compressDataUrl(item.dataUrl, item.format ? `image/${item.format}` : 'image/jpeg')
          );
        } else if (item?.webPath) {
          const resp = await fetch(item.webPath);
          const blob = await resp.blob();
          compressedImages.push(await compressImageFile(blob));
        }
      }
      return { handled: true, images: compressedImages };
    }

    return { handled: false };
  } catch (err) {
    if (err instanceof CameraCaptureError) {
      throw err;
    }
    if (isUserCancelledCameraError(err)) {
      return { handled: true, cancelled: true };
    }
    if (isCameraPermissionError(err)) {
      throw new CameraCaptureError(
        'Photo library permission was denied. Enable Photos & Media access for AgroBot in your phone Settings.',
        'PERMISSION_DENIED'
      );
    }
    return { handled: false };
  }
}

export function buildFirestoreImageThumbnails(
  images?: ProcessedCropImage[]
): { preview: string; mimeType: string }[] | null {
  if (!images || images.length === 0) {
    return null;
  }

  const MAX_TOTAL_BYTES = 450_000;
  let runningBytes = 0;
  const result: { preview: string; mimeType: string }[] = [];

  for (const img of images.slice(0, 6)) {
    const candidate = img.firestorePreview || img.preview;
    if (!candidate || candidate.length > 260_000) {
      continue;
    }
    if (runningBytes + candidate.length > MAX_TOTAL_BYTES) {
      break;
    }
    runningBytes += candidate.length;
    result.push({
      preview: candidate,
      mimeType: img.mimeType || 'image/jpeg',
    });
  }

  return result.length > 0 ? result : null;
}
