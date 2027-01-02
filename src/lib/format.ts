import {
  CATEGORIES,
  CategoryKey,
  FitScale,
  Product,
  ProductColorVariant,
  ProductSpecs,
  StoreCategory,
} from '../types/product';

export type SupportedLang = 'ku' | 'ar' | 'en';

export function formatIQD(amount: number, lang: SupportedLang = 'ku'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const unit = lang === 'en' ? 'IQD' : lang === 'ar' ? 'د.ع' : 'د.ع';
  return `${safe.toLocaleString('en-US')} ${unit}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('en-US');
}

export function hasActiveDiscount(product: Pick<Product, 'price' | 'discount_price'>): boolean {
  return (
    typeof product.discount_price === 'number' &&
    product.discount_price > 0 &&
    product.discount_price < product.price
  );
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'discount_price'>): number {
  return hasActiveDiscount(product) ? (product.discount_price as number) : product.price;
}

export function getDiscountPercent(price: number, discountPrice?: number | null): number {
  if (!discountPrice || discountPrice <= 0 || price <= 0 || discountPrice >= price) {
    return 0;
  }
  return Math.round(((price - discountPrice) / price) * 100);
}

export function slugifyCategoryKey(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]+/g, '')
    .replace(/^[_-]+|[_-]+$/g, '');
}

export function getCategoryLabel(
  category: string,
  lang: SupportedLang = 'ku',
  categoriesList?: StoreCategory[]
): string {
  const normalized = normalizeCategory(category);
  const pool = categoriesList && categoriesList.length > 0 ? categoriesList : CATEGORIES;
  const found =
    pool.find((c) => c.key.toLowerCase() === normalized.toLowerCase()) ||
    CATEGORIES.find((c) => c.key.toLowerCase() === normalized.toLowerCase());
  if (!found) return category || (lang === 'en' ? 'Collection' : 'گشتی');
  if (lang === 'en') return found.labelEn || found.labelKu || found.key;
  if (lang === 'ar') return found.labelAr || found.labelKu || found.labelEn || found.key;
  return found.labelKu || found.labelEn || found.key;
}

export function normalizeCategory(raw: string): string {
  const val = (raw || '').trim().toLowerCase();
  if (!val) return 'clothes';
  if (val === 'perfume' || val === 'perfumes' || val === 'fragrance' || val === 'بۆن') return 'perfume';
  if (val === 'clothes' || val === 'clothing' || val === 'apparel' || val === 'menswear' || val === 'جلوبەرگ') return 'clothes';
  if (val === 'shoes' || val === 'shoe' || val === 'footwear' || val === 'پێڵاو') return 'shoes';
  if (val === 'watch' || val === 'watches' || val === 'timepiece' || val === 'کاتژمێر') return 'watch';
  if (val === 'cosmetic' || val === 'cosmetics' || val === 'skincare' || val === 'grooming' || val === 'جوانکاری') return 'cosmetic';
  return slugifyCategoryKey(val) || val;
}

export function isAccessoriesCategory(raw?: string | null): boolean {
  const val = (raw || '').trim().toLowerCase();
  return (
    val === 'accessories' ||
    val === 'accessory' ||
    val === 'ئێکسسوارات' ||
    val === 'اكسسوارات' ||
    val === 'إكسسوارات'
  );
}

export function isBagCategory(raw?: string | null): boolean {
  const val = (raw || '').trim().toLowerCase();
  return (
    val === 'bags' ||
    val === 'bag' ||
    val === 'handbag' ||
    val === 'handbags' ||
    val.includes('جانتا') ||
    val.includes('حقيب') ||
    val.includes('حقائب')
  );
}

export function getProductSubType(product: Pick<Product, 'category' | 'specs'>): string {
  const cat = normalizeCategory(product.category);
  if (cat === 'cosmetic') {
    return (product.specs?.cosmetic_type || product.specs?.sub_type || '').trim();
  }
  return (product.specs?.sub_type || '').trim();
}

export function normalizeFitScale(raw?: string | null): FitScale {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'large_cut' || val === 'large' || val === 'wide' || val === 'extra_wide') {
    return 'large_cut';
  }
  if (val === 'small_cut' || val === 'small' || val === 'narrow' || val === 'slim') {
    return 'small_cut';
  }
  return 'standard';
}

export function isFreeSizeProduct(
  product?: Pick<Product, 'category' | 'specs'> | null
): boolean {
  if (!product) return false;
  const cat = normalizeCategory(product.category);
  if (cat !== 'clothes' && cat !== 'shoes') return false;
  if (product.specs?.no_size === true) return true;
  const sizes = parseSizesList(product.specs);
  if (sizes.length > 0) return false;
  const st = (product.specs?.sub_type || '').trim();
  return st === 'کڵاو' || st === 'گۆڕەوی';
}

export function getStockBadge(
  qty: number,
  lang: SupportedLang = 'ku'
): {
  label: string;
  tone: 'available' | 'low' | 'out';
} {
  if (qty <= 0) {
    return {
      label: lang === 'en' ? 'Out of Stock' : lang === 'ar' ? 'نفذت الكمية' : 'نەماوە لە کۆگادا',
      tone: 'out',
    };
  }
  if (qty === 1 || qty === 2) {
    return {
      label:
        lang === 'en'
          ? `Only ${qty} left`
          : lang === 'ar'
          ? `متبقي ${qty} فقط`
          : `تەنها ${qty} دانە ماوە`,
      tone: 'low',
    };
  }
  return {
    label: lang === 'en' ? 'In Stock' : lang === 'ar' ? 'متوفر' : 'بەردەستە',
    tone: 'available',
  };
}

export function parseSizesList(specs?: ProductSpecs | null): string[] {
  const raw = specs?.sizes;
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/[,،/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseColorVariants(specs?: ProductSpecs | null): ProductColorVariant[] {
  const raw = specs?.colors;
  if (!Array.isArray(raw)) return [];
  const result: ProductColorVariant[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const imageUrl = typeof item.image_url === 'string' ? item.image_url.trim() : '';
    const rawHex = typeof item.hex === 'string' ? item.hex.trim() : '';
    const hex = /^#[0-9a-fA-F]{3,8}$/.test(rawHex) ? rawHex : '#111111';
    if (!name && !imageUrl) continue;
    result.push({ name, hex, image_url: imageUrl });
  }
  return result;
}

export function normalizePerfumeVolume(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:ml)?$/i);
  if (match) return `${match[1]}ml`;
  return trimmed;
}

export function parseVolumeNumber(vol: string): number {
  const match = vol.match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : Number.MAX_SAFE_INTEGER;
}

export function sortPerfumeVolumes(volumes: string[]): string[] {
  const seen = new Map<string, string>();
  volumes.forEach((v) => {
    const norm = normalizePerfumeVolume(v);
    if (!norm) return;
    const key = norm.toLowerCase();
    if (!seen.has(key)) seen.set(key, norm);
  });
  return Array.from(seen.values()).sort((a, b) => parseVolumeNumber(a) - parseVolumeNumber(b));
}

const CLOTHES_ORDER = new Map<string, number>([
  ['xxs', 0],
  ['xs', 1],
  ['s', 2],
  ['m', 3],
  ['l', 4],
  ['xl', 5],
  ['xxl', 6],
  ['2xl', 6],
  ['3xl', 7],
  ['xxxl', 7],
  ['4xl', 8],
]);

export function sortSizesList(sizes: string[], category?: CategoryKey | string): string[] {
  const seen = new Map<string, string>();
  sizes.forEach((s) => {
    const trimmed = s.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  });

  const unique = Array.from(seen.values());
  const isNumeric = (v: string) => /^\d+(\.\d+)?$/.test(v);

  return unique.sort((a, b) => {
    const numA = isNumeric(a);
    const numB = isNumeric(b);

    if (category === 'shoes' || (numA && numB)) {
      if (numA && numB) return parseFloat(a) - parseFloat(b);
      if (numA) return -1;
      if (numB) return 1;
      return a.localeCompare(b);
    }

    const ordA = CLOTHES_ORDER.get(a.toLowerCase());
    const ordB = CLOTHES_ORDER.get(b.toLowerCase());
    if (ordA !== undefined && ordB !== undefined) return ordA - ordB;
    if (ordA !== undefined) return -1;
    if (ordB !== undefined) return 1;
    if (numA && numB) return parseFloat(a) - parseFloat(b);
    return a.localeCompare(b);
  });
}

export const CATEGORY_SHOWCASE_IMAGES: Record<CategoryKey, string> = {
  perfume: '/src/assets/images/luxury_perfume_flacon_1796746358394.jpg',
  clothes: '/src/assets/images/luxury_menswear_tailoring_1796746358969.jpg',
  shoes: '/src/assets/images/luxury_leather_shoes_1796746359229.jpg',
  watch: '/src/assets/images/luxury_swiss_watch_1796746358362.jpg',
  cosmetic: '/src/assets/images/luxury_mens_cosmetics_1796746359284.jpg',
};

export function matchesProductSearch(product: Product, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const terms = trimmed.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const sizesText = parseSizesList(product.specs).join(' ');
  const rawVol = product.specs?.volume_ml || '';
  const normVol = normalizePerfumeVolume(rawVol);

  const haystack = [
    product.name,
    product.brand,
    product.code,
    product.barcode || '',
    product.category,
    getCategoryLabel(product.category, 'ku'),
    getCategoryLabel(product.category, 'ar'),
    getCategoryLabel(product.category, 'en'),
    sizesText,
    rawVol,
    normVol,
    product.specs?.sub_type || '',
    product.specs?.bag_size || '',
    product.specs?.material_fit || '',
    product.specs?.cosmetic_type || '',
    product.specs?.skin_type || '',
  ]
    .join(' ')
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

export function getExpiryStatus(
  expiryDate?: string | null
): { status: 'expired' | 'soon' | 'ok'; daysLeft: number; label: string } | null {
  const raw = (expiryDate || '').trim();
  if (!raw) return null;

  let target: Date | null = null;
  if (/^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split('-').map(Number);
    target = new Date(y, m, 0, 23, 59, 59); // end of month
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    target = new Date(y, m - 1, d, 23, 59, 59);
  } else {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) target = parsed;
  }

  if (!target) return null;

  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return { status: 'expired', daysLeft, label: `بەسەرچووە (${raw})` };
  }
  if (daysLeft <= 60) {
    return { status: 'soon', daysLeft, label: `نزیکە لە بەسەرچوون (${raw})` };
  }
  return { status: 'ok', daysLeft, label: raw };
}

