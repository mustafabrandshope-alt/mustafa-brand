import { getCategoryStoragePath, STORE_CONFIG, supabase } from './supabase';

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
  productId: string,
  slot: 1 | 2 = 1
): Promise<string> {
  const webpBlob = await compressImageToWebP(file, MAX_DIMENSION, WEBP_QUALITY);
  const fallbackId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const safeId =
    (productId || fallbackId)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallbackId;

  const uniqueTimestamp = Date.now();
  const filePath = `products/${safeId}_img${slot}_${uniqueTimestamp}.webp`;

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(filePath, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی وێنە: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return `${data.publicUrl}?v=${uniqueTimestamp}`;
}

export async function uploadProductColorImage(
  file: File,
  productId: string
): Promise<string> {
  const webpBlob = await compressImageToWebP(file, MAX_DIMENSION, WEBP_QUALITY);
  const fallbackId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const safeId =
    (productId || fallbackId)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallbackId;

  const uniqueTimestamp = Date.now();
  const filePath = `products/${safeId}_color_${uniqueTimestamp}.webp`;

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(filePath, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی وێنەی ڕەنگ: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return `${data.publicUrl}?v=${uniqueTimestamp}`;
}

export async function uploadStoreLogo(file: File): Promise<string> {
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

export async function uploadHeroSlide(file: File, slideIndex: 1 | 2 | 3): Promise<string> {
  const webpBlob = await compressImageToWebP(file, 1600, 0.85);
  const path = STORE_CONFIG.HERO_SLIDE_PATHS[slideIndex];

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(path, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '60',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی سلایدی ${slideIndex}: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(path);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadCategoryImage(file: File, category: string): Promise<string> {
  const webpBlob = await compressImageToWebP(file, 900, 0.85);
  const path = getCategoryStoragePath(category);

  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .upload(path, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '60',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`هەڵە لە بارکردنی وێنەی بەش: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(STORE_CONFIG.STORAGE_BUCKET)
    .getPublicUrl(path);

  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function removeBrandAsset(path: string): Promise<void> {
  if (!path) return;
  await supabase.storage.from(STORE_CONFIG.STORAGE_BUCKET).remove([path]);
}

export async function removeProductImageIfOwned(imageUrl?: string | null): Promise<void> {
  if (!imageUrl) return;
  const marker = `/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return;

  const storagePath = decodeURIComponent(imageUrl.slice(idx + marker.length).split('?')[0]);
  const protectedPaths: string[] = [
    STORE_CONFIG.LOGO_STORAGE_PATH,
    STORE_CONFIG.HERO_STORAGE_PATH,
    ...Object.values(STORE_CONFIG.HERO_SLIDE_PATHS),
    ...Object.values(STORE_CONFIG.CATEGORY_IMAGE_PATHS),
  ];

  if (
    !storagePath ||
    protectedPaths.includes(storagePath) ||
    storagePath.startsWith('brand/cat_') ||
    storagePath === 'product_1.webp' ||
    storagePath === 'product_2.webp'
  ) {
    return;
  }

  await supabase.storage.from(STORE_CONFIG.STORAGE_BUCKET).remove([storagePath]);
}
