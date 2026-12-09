import { STORE_CONFIG, supabase } from './supabase';

const MAX_DIMENSION = 1000;
const WEBP_QUALITY = 0.8;

export async function compressImageToWebP(
  file: File,
  maxDim = MAX_DIMENSION,
  quality = WEBP_QUALITY
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);

        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('نەتوانرا وێنەکە بکرێتە WebP'));
              return;
            }
            resolve(blob);
          },
          'image/webp',
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('فایلی وێنەکە نادروستە'));
    };

    img.src = objectUrl;
  });
}

export async function uploadProductImage(
  file: File,
  productCode: string,
  slot: 1 | 2 = 1
): Promise<string> {
  const webpBlob = await compressImageToWebP(file, MAX_DIMENSION, WEBP_QUALITY);
  const safeCode =
    (productCode || `item-${Date.now()}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;

  const filePath = `${safeCode}_${slot}.webp`;

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(filePath, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی وێنە: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadStoreLogo(file: File): Promise<string> {
  // Compress to max 600px @ 0.9 WebP while preserving alpha transparency
  const webpBlob = await compressImageToWebP(file, 600, 0.9);

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(STORE_CONFIG.LOGO_STORAGE_PATH, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '60',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی لۆگۆ: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(STORE_CONFIG.LOGO_STORAGE_PATH);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadHeroBanner(file: File): Promise<string> {
  // Compress to max 1600px @ 0.85 WebP for crisp Hero display
  const webpBlob = await compressImageToWebP(file, 1600, 0.85);

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(STORE_CONFIG.HERO_STORAGE_PATH, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '60',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی وێنەی سەرەکی: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(STORE_CONFIG.HERO_STORAGE_PATH);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function removeProductImageIfOwned(imageUrl?: string | null): Promise<void> {
  if (!imageUrl) return;
  const marker = `/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return;

  const storagePath = decodeURIComponent(imageUrl.slice(idx + marker.length).split('?')[0]);
  if (
    !storagePath ||
    storagePath === STORE_CONFIG.LOGO_STORAGE_PATH ||
    storagePath === STORE_CONFIG.HERO_STORAGE_PATH
  ) {
    return;
  }

  await supabase.storage.from(STORE_CONFIG.STORAGE_BUCKET).remove([storagePath]);
}
