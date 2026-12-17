import { CATEGORY_SHOWCASE_IMAGES } from './format';
import { getHeroSlideUrl, STORE_CONFIG, supabase } from './supabase';
import {
  CITY_DELIVERY_OPTIONS,
  CategoryKey,
  StoreSettingsData,
} from '../types/product';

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
  hero_slides: {
    1: { caption: '', link_category: 'none', disabled: false },
    2: { caption: '', link_category: 'none', disabled: false },
    3: { caption: '', link_category: 'none', disabled: false },
  },
  cat_images: { ...CATEGORY_SHOWCASE_IMAGES },
  whatsapp_number: STORE_CONFIG.WHATSAPP_NUMBER,
  instagram_url: STORE_CONFIG.INSTAGRAM_URL,
  maps_url: STORE_CONFIG.FOOTER_MAPS_URL,
  working_hours: STORE_CONFIG.WORKING_HOURS_KU,
  delivery_fees: buildDefaultDeliveryFees(),
};

export function mergeStoreSettings(raw?: StoreSettingsData | null): StoreSettingsData {
  const safe = raw || {};
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...safe,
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

export function getResolvedCategoryImage(
  category: CategoryKey,
  settings?: StoreSettingsData | null
): string {
  const custom = settings?.cat_images?.[category]?.trim();
  return custom || CATEGORY_SHOWCASE_IMAGES[category];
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

