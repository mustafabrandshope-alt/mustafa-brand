import { CATEGORY_SHOWCASE_IMAGES, slugifyCategoryKey } from './format';
import { getHeroSlideUrl, STORE_CONFIG, supabase } from './supabase';
import {
  CATEGORIES,
  CategoryKey,
  CITY_DELIVERY_OPTIONS,
  StoreCategory,
  StoreFeaturesConfig,
  StoreSettingsData,
} from '../types/product';

export const DEFAULT_STORE_FEATURES: Required<StoreFeaturesConfig> = {
  smart_finder: true,
  compare: true,
  size_finder: true,
  recently_viewed: true,
  whatsapp_inquiry: true,
  share_button: true,
  show_discounts: true,
  show_new_arrivals: true,
  buy_now_button: true,
};

export function resolveStoreFeatures(
  settings?: StoreSettingsData | null
): Required<StoreFeaturesConfig> {
  const f = settings?.features || {};
  return {
    smart_finder: f.smart_finder ?? DEFAULT_STORE_FEATURES.smart_finder,
    compare: f.compare ?? DEFAULT_STORE_FEATURES.compare,
    size_finder: f.size_finder ?? DEFAULT_STORE_FEATURES.size_finder,
    recently_viewed: f.recently_viewed ?? DEFAULT_STORE_FEATURES.recently_viewed,
    whatsapp_inquiry: f.whatsapp_inquiry ?? DEFAULT_STORE_FEATURES.whatsapp_inquiry,
    share_button: f.share_button ?? DEFAULT_STORE_FEATURES.share_button,
    show_discounts:
      f.show_discounts ??
      (settings?.show_offers_banner !== undefined
        ? settings.show_offers_banner
        : DEFAULT_STORE_FEATURES.show_discounts),
    show_new_arrivals:
      f.show_new_arrivals ??
      (settings?.show_new_arrivals !== undefined
        ? settings.show_new_arrivals
        : DEFAULT_STORE_FEATURES.show_new_arrivals),
    buy_now_button: f.buy_now_button ?? DEFAULT_STORE_FEATURES.buy_now_button,
  };
}

export const SETTINGS_CACHE_KEY = 'mustafa_settings_cache';

export function buildDefaultDeliveryFees(): Record<string, number> {
  const fees: Record<string, number> = {};
  CITY_DELIVERY_OPTIONS.forEach((city) => {
    fees[city.name] = city.fee;
  });
  return fees;
}

export const DEFAULT_STORE_SETTINGS: Required<
  Pick<
    StoreSettingsData,
    | 'default_theme'
    | 'products_per_page'
    | 'show_offers_banner'
    | 'show_categories_section'
    | 'whatsapp_number'
    | 'instagram_url'
    | 'maps_url'
    | 'working_hours'
  >
> &
  StoreSettingsData = {
  default_theme: 'light',
  products_per_page: 8,
  show_offers_banner: true,
  show_categories_section: true,
  show_new_arrivals: true,
  seasonal_effect: 'auto',
  features: { ...DEFAULT_STORE_FEATURES },
  categories: CATEGORIES.map((c) => ({ ...c })),
  hero_slides: {
    1: { caption: '', link_category: 'none', disabled: false },
    2: { caption: '', link_category: 'none', disabled: false },
    3: { caption: '', link_category: 'none', disabled: false },
  },
  cat_images: { ...CATEGORY_SHOWCASE_IMAGES },
  whatsapp_number: STORE_CONFIG.WHATSAPP_NUMBER,
  instagram_url: STORE_CONFIG.INSTAGRAM_URL,
  tiktok_url: '',
  live_notify_channel_url: '',
  is_tiktok_live: false,
  live_message_ku: 'ئێستا لە تیکتۆک لە لایڤداین! وەرە ناو پەخشی ڕاستەوخۆ',
  live_message_ar: 'نحن الآن في بث مباشر على تيك توك! انضم إلينا الآن',
  live_message_en: 'We are LIVE on TikTok right now! Join the stream',
  maps_url: STORE_CONFIG.FOOTER_MAPS_URL,
  working_hours: STORE_CONFIG.WORKING_HOURS_KU,
  delivery_fees: buildDefaultDeliveryFees(),
  delivery_note_ku:
    'ناردنی داواکارییەکان هەموو ڕۆژانی پێنجشەممە ئەنجام دەدرێت؛ زۆربەی شارەکان ڕۆژی شەممە دەگاتە دەستتان، و بۆ ناوچە دوورەکان ڕۆژی یەکشەممە یان دووشەممە. پارەدان لە کاتی وەرگرتن یان لە ڕێگەی FIB.',
  delivery_note_ar:
    'يتم إرسال الطلبات كل يوم خميس؛ تصل إلى أغلب المناطق يوم السبت، وللمناطق البعيدة يوم الأحد أو الاثنين. الدفع عند الاستلام أو عبر FIB.',
  delivery_note_en:
    'Orders are dispatched every Thursday; arriving in most areas on Saturday, or Sunday/Monday for farther locations. Payment via Cash on Delivery or FIB.',
};

function sanitizeCategoriesList(raw?: StoreCategory[] | null): StoreCategory[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return CATEGORIES.map((c) => ({ ...c }));
  }

  const seen = new Set<string>();
  const cleaned: StoreCategory[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const key = slugifyCategoryKey(String(item.key || ''));
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const builtIn = CATEGORIES.find((c) => c.key === key);
    cleaned.push({
      key,
      labelKu: String(item.labelKu || '').trim() || builtIn?.labelKu || key,
      labelAr: String(item.labelAr || '').trim() || builtIn?.labelAr || String(item.labelKu || key).trim(),
      labelEn: String(item.labelEn || '').trim() || builtIn?.labelEn || key,
      ...(item.image_url?.trim() ? { image_url: item.image_url.trim() } : {}),
    });
  }

  return cleaned.length > 0 ? cleaned : CATEGORIES.map((c) => ({ ...c }));
}

export function mergeStoreSettings(raw?: StoreSettingsData | null): StoreSettingsData {
  const safe = raw || {};
  const rawInstagramUrl = safe.instagram_url?.trim();
  const normalizedInstagramUrl =
    !rawInstagramUrl || /instagram\.com\/mstafa\.brand/i.test(rawInstagramUrl)
      ? STORE_CONFIG.INSTAGRAM_URL
      : rawInstagramUrl;
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...safe,
    instagram_url: normalizedInstagramUrl,
    features: resolveStoreFeatures(safe),
    categories: sanitizeCategoriesList(safe.categories),
    hero_slides: {
      1: { ...DEFAULT_STORE_SETTINGS.hero_slides?.[1], ...(safe.hero_slides?.[1] || {}) },
      2: { ...DEFAULT_STORE_SETTINGS.hero_slides?.[2], ...(safe.hero_slides?.[2] || {}) },
      3: { ...DEFAULT_STORE_SETTINGS.hero_slides?.[3], ...(safe.hero_slides?.[3] || {}) },
    },
    cat_images: {
      ...CATEGORY_SHOWCASE_IMAGES,
      ...(safe.cat_images || {}),
    },
    delivery_fees: {
      ...buildDefaultDeliveryFees(),
      ...(safe.delivery_fees || {}),
    },
  };
}

export function getCachedStoreSettings(): StoreSettingsData | null {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreSettingsData | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return mergeStoreSettings(parsed);
  } catch {
    return null;
  }
}

export function setCachedStoreSettings(settings: StoreSettingsData): void {
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

export async function fetchStoreSettings(): Promise<StoreSettingsData> {
  try {
    const { data, error } = await supabase
      .from(STORE_CONFIG.STORE_SETTINGS_TABLE)
      .select('data')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return getCachedStoreSettings() ?? mergeStoreSettings(null);
    }

    if (!data) {
      return mergeStoreSettings(null);
    }

    const merged = mergeStoreSettings((data as { data?: StoreSettingsData }).data);
    setCachedStoreSettings(merged);
    return merged;
  } catch {
    return getCachedStoreSettings() ?? mergeStoreSettings(null);
  }
}

export async function saveStoreSettings(settings: StoreSettingsData): Promise<void> {
  const { error } = await supabase
    .from(STORE_CONFIG.STORE_SETTINGS_TABLE)
    .upsert(
      {
        id: 1,
        data: settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

  if (error) {
    throw error;
  }

  setCachedStoreSettings(mergeStoreSettings(settings));
}

export function getResolvedCategories(settings?: StoreSettingsData | null): StoreCategory[] {
  return sanitizeCategoriesList(settings?.categories);
}

export function getResolvedCategoryImage(
  category: string,
  settings?: StoreSettingsData | null
): string {
  const catObj = settings?.categories?.find((c) => c.key === category);
  if (catObj?.image_url?.trim()) return catObj.image_url.trim();
  const custom = settings?.cat_images?.[category]?.trim();
  if (custom) return custom;
  if (category in CATEGORY_SHOWCASE_IMAGES) {
    return CATEGORY_SHOWCASE_IMAGES[category as CategoryKey];
  }
  return '';
}

export function resolveHeroSlideUrls(
  settings?: StoreSettingsData | null
): [string, string, string] {
  const resolveOne = (idx: 1 | 2 | 3): string => {
    const explicitUrl = settings?.hero_slides?.[idx]?.image_url?.trim();
    if (explicitUrl) return explicitUrl;
    return getHeroSlideUrl(idx, settings?.hero_updated_at?.[idx]);
  };
  return [resolveOne(1), resolveOne(2), resolveOne(3)];
}

