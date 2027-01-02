export type CategoryKey = 'perfume' | 'clothes' | 'shoes' | 'watch' | 'cosmetic';
export type PerfumeGender = 'men' | 'women' | 'unisex';

export interface PerfumeSpecs {
  top_notes?: string;
  heart_notes?: string;
  base_notes?: string;
  season?: string;
  gender?: PerfumeGender | string;
  volume_ml?: string;
}

export interface ProductColorVariant {
  name: string;
  hex: string;
  image_url: string;
}

export type FitScale = 'standard' | 'large_cut' | 'small_cut';

export interface ApparelSpecs {
  sub_type?: string;
  bag_size?: string;
  sizes?: string[] | string;
  no_size?: boolean;
  material_fit?: string;
  fit_scale?: FitScale | string;
  fit_note?: string;
  colors?: ProductColorVariant[];
}

export const CLOTHES_SUB_TYPE_OPTIONS = [
  'بلوز و تیشێرت',
  'قەمیس',
  'قەمسەڵە و چاکەت',
  'پانتۆڵ',
  'گۆڕەوی',
  'کڵاو',
] as const;

export const ACCESSORIES_SUB_TYPE_OPTIONS = [
  'کڵاو',
  'قەڵەم و دیاری',
  'چاویلکە',
  'پشتوێن و جزدان',
] as const;

export const BAG_SUB_TYPE_OPTIONS = [
  'جانتای دەستی',
  'جانتای شان',
  'جانتای گەورە (Tote)',
  'کڵاچ / بۆنەکان',
  'جانتای پشت',
] as const;

export const BAG_SIZE_OPTIONS = ['بچووک', 'مامناوەند', 'گەورە'] as const;

export interface WatchSpecs {
  case_size?: string;
  strap_type?: string;
  water_resistance?: string;
}

export interface CosmeticSpecs {
  cosmetic_type?: string;
  skin_type?: string;
  ingredients?: string;
  usage_guide?: string;
  expiry_date?: string;
}

export const COSMETIC_TYPE_OPTIONS = [
  'پێست و کرێم',
  'قژ و ڕیش',
  'ددان و ناودەم',
  'دژە خۆر',
  'شۆردن و لەش',
  'بۆنخۆشکەر',
] as const;

export const SKIN_TYPE_OPTIONS = [
  'هەموو جۆرەکان',
  'چەور',
  'وشک',
  'هەستیار',
  'تێکەڵ',
] as const;

export type ProductSpecs = PerfumeSpecs & ApparelSpecs & WatchSpecs & CosmeticSpecs;

export interface Product {
  id: string;
  name: string;
  code: string;
  barcode?: string | null;
  category: CategoryKey | string;
  brand: string;
  stock_qty: number;
  price: number;
  discount_price?: number | null;
  quality_note?: string | null;
  description?: string | null;
  image_url?: string | null;
  image_url_2?: string | null;
  specs?: ProductSpecs | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  selectedColorImage?: string;
}

export type OrderStatus =
  | 'نوێ'
  | 'لە ئامادەکردندایە'
  | 'نێردرا بۆ گەیاندن'
  | 'گەیشت'
  | 'گەڕایەوە';

export const ORDER_STATUSES: OrderStatus[] = [
  'نوێ',
  'لە ئامادەکردندایە',
  'نێردرا بۆ گەیاندن',
  'گەیشت',
  'گەڕایەوە',
];

export interface OrderLineItem {
  product_id: string;
  name: string;
  code: string;
  brand: string;
  selected_size?: string | null;
  selected_color?: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  city: string;
  address: string;
  notes: string;
  items: OrderLineItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  status: OrderStatus | string;
  created_at: string;
}

export interface CityDeliveryOption {
  name: string;
  nameAr: string;
  nameEn: string;
  fee: number;
}

export const CITY_DELIVERY_OPTIONS: CityDeliveryOption[] = [
  { name: 'هەولێر', nameAr: 'أربيل', nameEn: 'Erbil', fee: 3000 },
  { name: 'سلێمانی', nameAr: 'السليمانية', nameEn: 'Sulaymaniyah', fee: 5000 },
  { name: 'دهۆک', nameAr: 'دهوك', nameEn: 'Duhok', fee: 5000 },
  { name: 'کەرکووک', nameAr: 'كركوك', nameEn: 'Kirkuk', fee: 5000 },
  { name: 'هەڵەبجە', nameAr: 'حلبجة', nameEn: 'Halabja', fee: 5000 },
  { name: 'شارەکانی تری عێراق', nameAr: 'مدن العراق الأخرى', nameEn: 'Other Iraqi Cities', fee: 5000 },
];

export interface StoreCategory {
  key: string;
  labelKu: string;
  labelAr: string;
  labelEn: string;
  image_url?: string;
}

export const CATEGORIES: StoreCategory[] = [
  { key: 'clothes', labelKu: 'جلوبەرگ', labelAr: 'الأزياء', labelEn: 'Clothes' },
  { key: 'shoes', labelKu: 'پێڵاو', labelAr: 'الأحذية', labelEn: 'Shoes' },
  { key: 'perfume', labelKu: 'بۆن', labelAr: 'العطور', labelEn: 'Perfumes' },
  { key: 'watch', labelKu: 'کاتژمێر', labelAr: 'الساعات', labelEn: 'Watches' },
  { key: 'cosmetic', labelKu: 'جوانکاری', labelAr: 'التجميل', labelEn: 'Cosmetics' },
];

export const PERFUME_VOLUME_OPTIONS = [
  '30ml',
  '50ml',
  '75ml',
  '90ml',
  '100ml',
  '125ml',
  '150ml',
  '200ml',
] as const;

export const LUXURY_BRANDS = [
  'Burberry',
  'Gucci',
  'Giorgio Armani',
  'Boss',
  'Tommy Hilfiger',
  'Emporio Armani',
  'Dolce & Gabbana',
  'Zara',
  'Paul & Shark',
  'Lacoste',
] as const;

export type SeasonalEffectMode = 'auto' | 'winter' | 'spring' | 'summer' | 'autumn' | 'off';

export interface HeroSlideSetting {
  caption?: string;
  link_category?: string;
  disabled?: boolean;
  image_url?: string;
}

export interface StoreFeaturesConfig {
  smart_finder?: boolean;
  compare?: boolean;
  size_finder?: boolean;
  recently_viewed?: boolean;
  whatsapp_inquiry?: boolean;
  share_button?: boolean;
  show_discounts?: boolean;
  show_new_arrivals?: boolean;
  buy_now_button?: boolean;
}

export interface StoreSettingsData {
  default_theme?: 'light' | 'dark';
  products_per_page?: 4 | 8 | 12 | 16;
  show_offers_banner?: boolean;
  show_categories_section?: boolean;
  show_new_arrivals?: boolean;
  seasonal_effect?: SeasonalEffectMode;
  features?: StoreFeaturesConfig;
  categories?: StoreCategory[];
  hero_slides?: {
    1?: HeroSlideSetting;
    2?: HeroSlideSetting;
    3?: HeroSlideSetting;
  };
  cat_images?: Record<string, string>;
  logo_url?: string;
  whatsapp_number?: string;
  instagram_url?: string;
  tiktok_url?: string;
  live_notify_channel_url?: string;
  is_tiktok_live?: boolean;
  live_message_ku?: string;
  live_message_ar?: string;
  live_message_en?: string;
  maps_url?: string;
  working_hours?: string;
  delivery_fees?: Record<string, number>;
  delivery_note_ku?: string;
  delivery_note_ar?: string;
  delivery_note_en?: string;
  logo_updated_at?: number;
  hero_updated_at?: {
    1?: number;
    2?: number;
    3?: number;
  };
}

