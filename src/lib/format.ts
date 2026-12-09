import { CATEGORIES, CategoryKey, Product, ProductSpecs } from '../types/product';

export function formatIQD(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')} د.ع`;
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

export function getCategoryLabel(category: string): string {
  const normalized = normalizeCategory(category);
  const found = CATEGORIES.find((c) => c.key === normalized);
  return found ? found.labelKu : category || 'گشتی';
}

export function normalizeCategory(raw: string): CategoryKey {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'perfume' || val === 'perfumes' || val === 'fragrance' || val === 'بۆن') return 'perfume';
  if (val === 'clothes' || val === 'clothing' || val === 'apparel' || val === 'menswear' || val === 'جلوبەرگ') return 'clothes';
  if (val === 'shoes' || val === 'shoe' || val === 'footwear' || val === 'پێڵاو') return 'shoes';
  if (val === 'watch' || val === 'watches' || val === 'timepiece' || val === 'کاتژمێر') return 'watch';
  if (val === 'cosmetic' || val === 'cosmetics' || val === 'skincare' || val === 'grooming' || val === 'جوانکاری') return 'cosmetic';
  return 'clothes';
}

export function getStockBadge(qty: number): {
  label: string;
  tone: 'available' | 'low' | 'out';
} {
  if (qty <= 0) {
    return { label: 'نەماوە لە کۆگادا', tone: 'out' };
  }
  if (qty === 1 || qty === 2) {
    return { label: `تەنها ${qty} دانە ماوە!`, tone: 'low' };
  }
  return { label: 'بەردەستە', tone: 'available' };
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
