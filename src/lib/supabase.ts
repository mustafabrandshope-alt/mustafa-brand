import { createClient } from '@supabase/supabase-js';

export const STORE_CONFIG = {
  RAW_SUPABASE_URL: 'https://cwwjxvykqhfrnjztdqxa.supabase.co/rest/v1/L',
  SUPABASE_ANON_KEY: 'sb_publishable_ETwQDlA1MxqAclR4q0eitg_78ZDMzF2',
  WHATSAPP_URL: 'https://wa.me/9647508351952',
  WHATSAPP_NUMBER: '9647508351952',
  INSTAGRAM_URL: 'https://www.instagram.com/mustafa__.brand?hvrq=djdwYmdtdnA2NTdi',
  HERO_MAPS_URL: 'https://maps.app.goo.gl/SekTz4TL5s79rSC66',
  FOOTER_MAPS_URL: 'https://maps.app.goo.gl/tfQCsUGghHyx5dVA9',
  WORKING_HOURS_KU: 'هەموو ڕۆژێک: ١:٠٠ی نیوەڕۆ – ٩:٠٠ی شەو',
  STORAGE_BUCKET: 'product-images',
  LOGO_STORAGE_PATH: 'brand/logo.webp',
  HERO_STORAGE_PATH: 'brand/hero.webp',
  HERO_SLIDE_PATHS: {
    1: 'brand/hero_1.webp',
    2: 'brand/hero_2.webp',
    3: 'brand/hero_3.webp',
  } as const,
  CATEGORY_IMAGE_PATHS: {
    clothes: 'brand/cat_clothes.webp',
    shoes: 'brand/cat_shoes.webp',
    perfume: 'brand/cat_perfume.webp',
    watch: 'brand/cat_watch.webp',
    cosmetic: 'brand/cat_cosmetic.webp',
  } as const,
  PRODUCTS_TABLE: 'products',
  ORDERS_TABLE: 'orders',
  STORE_SETTINGS_TABLE: 'store_settings',
} as const;

export const HERO_SLIDE_FALLBACKS: Record<1 | 2 | 3, string> = {
  1: '/src/assets/images/hero_luxury_atelier_1796746357494.jpg',
  2: '/src/assets/images/luxury_menswear_tailoring_1796746358969.jpg',
  3: '/src/assets/images/luxury_perfume_flacon_1796746358394.jpg',
};

function resolveSupabaseOrigin(rawUrl: string): string {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return rawUrl.replace(/\/rest\/v1.*$/i, '');
  }
}

export const SUPABASE_BASE_URL = resolveSupabaseOrigin(STORE_CONFIG.RAW_SUPABASE_URL);

export function getStoreLogoUrl(cacheBust?: number): string {
  const base = `${SUPABASE_BASE_URL}/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/${STORE_CONFIG.LOGO_STORAGE_PATH}`;
  return cacheBust ? `${base}?v=${cacheBust}` : base;
}

export function getHeroBannerUrl(cacheBust?: number): string {
  const base = `${SUPABASE_BASE_URL}/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/${STORE_CONFIG.HERO_STORAGE_PATH}`;
  return cacheBust ? `${base}?v=${cacheBust}` : base;
}

export function getHeroSlideUrl(slideIndex: 1 | 2 | 3, cacheBust?: number): string {
  const path = STORE_CONFIG.HERO_SLIDE_PATHS[slideIndex];
  const base = `${SUPABASE_BASE_URL}/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/${path}`;
  return cacheBust ? `${base}?v=${cacheBust}` : base;
}

export function getCategoryStoragePath(category: string): string {
  const known = STORE_CONFIG.CATEGORY_IMAGE_PATHS as Record<string, string>;
  if (known[category]) return known[category];
  const safe = category
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '') || 'custom';
  return `brand/cat_${safe}.webp`;
}

export function getCategoryStorageImageUrl(category: string, cacheBust?: number): string {
  const path = getCategoryStoragePath(category);
  const base = `${SUPABASE_BASE_URL}/storage/v1/object/public/${STORE_CONFIG.STORAGE_BUCKET}/${path}`;
  return cacheBust ? `${base}?v=${cacheBust}` : base;
}

export function buildWhatsAppUrl(whatsappNumber?: string): string {
  const cleaned = (whatsappNumber || STORE_CONFIG.WHATSAPP_NUMBER).replace(/[^\d]/g, '');
  const target = cleaned || STORE_CONFIG.WHATSAPP_NUMBER;
  return `https://wa.me/${target}`;
}

export function getProductShareUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?code=${encodeURIComponent(code.trim())}`;
}

export function getOutOfStockNotifyUrl(
  productName: string,
  productCode: string,
  whatsappNumber?: string
): string {
  const text = `سڵاو، تکایە ئاگادارم بکەنەوە کاتێک کاڵای [${productName} - ${productCode}] گەیشتەوە`;
  return `${buildWhatsAppUrl(whatsappNumber)}?text=${encodeURIComponent(text)}`;
}

export function getProductInquiryUrl(
  productName: string,
  productCode: string,
  lang: 'ku' | 'ar' | 'en' = 'ku',
  whatsappNumber?: string
): string {
  const text =
    lang === 'en'
      ? `Hello Mustafa Brand, I have a question about: ${productName} (${productCode})`
      : lang === 'ar'
      ? `مرحباً Mustafa Brand، لدي استفسار حول المنتج: ${productName} (${productCode})`
      : `سڵاو Mustafa Brand، پرسیارێکم هەیە لەسەر کاڵای: ${productName} (${productCode})`;
  return `${buildWhatsAppUrl(whatsappNumber)}?text=${encodeURIComponent(text)}`;
}

export const supabase = createClient(SUPABASE_BASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
