import { createClient } from '@supabase/supabase-js';

export const STORE_CONFIG = {
  RAW_SUPABASE_URL: 'https://cwwjxvykqhfrnjztdqxa.supabase.co/rest/v1/L',
  SUPABASE_ANON_KEY: 'sb_publishable_ETwQDlA1MxqAclR4q0eitg_78ZDMzF2',
  WHATSAPP_URL: 'https://wa.me/9647508351952',
  WHATSAPP_NUMBER: '9647508351952',
  INSTAGRAM_URL: 'https://www.instagram.com/mstafa.brand?jplx=djdwYmdtdnA2NTdi',
  HERO_MAPS_URL: 'https://maps.app.goo.gl/SekTz4TL5s79rSC66',
  FOOTER_MAPS_URL: 'https://maps.app.goo.gl/tfQCsUGghHyx5dVA9',
  WORKING_HOURS_KU: 'هەموو ڕۆژێک: ١:٠٠ی نیوەڕۆ – ٩:٠٠ی شەو',
  STORAGE_BUCKET: 'product-images',
  LOGO_STORAGE_PATH: 'brand/logo.webp',
  HERO_STORAGE_PATH: 'brand/hero.webp',
  PRODUCTS_TABLE: 'products',
  ORDERS_TABLE: 'orders',
} as const;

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

export function getProductShareUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?code=${encodeURIComponent(code.trim())}`;
}

export function getOutOfStockNotifyUrl(productName: string, productCode: string): string {
  const text = `سڵاو، تکایە ئاگادارم بکەنەوە کاتێک کاڵای [${productName} - ${productCode}] گەیشتەوە`;
  return `${STORE_CONFIG.WHATSAPP_URL}?text=${encodeURIComponent(text)}`;
}

export const supabase = createClient(SUPABASE_BASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
