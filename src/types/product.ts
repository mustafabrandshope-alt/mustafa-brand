export type CategoryKey = 'perfume' | 'clothes' | 'shoes' | 'watch' | 'cosmetic';

export interface PerfumeSpecs {
  top_notes?: string;
  heart_notes?: string;
  base_notes?: string;
  season?: string;
}

export interface ApparelSpecs {
  sizes?: string[] | string;
  material_fit?: string;
}

export interface WatchSpecs {
  case_size?: string;
  strap_type?: string;
  water_resistance?: string;
}

export interface CosmeticSpecs {
  skin_type?: string;
  usage_guide?: string;
}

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
  fee: number;
}

export const CITY_DELIVERY_OPTIONS: CityDeliveryOption[] = [
  { name: 'هەولێر', fee: 3000 },
  { name: 'سلێمانی', fee: 5000 },
  { name: 'دهۆک', fee: 5000 },
  { name: 'کەرکووک', fee: 5000 },
  { name: 'هەڵەبجە', fee: 5000 },
  { name: 'شارەکانی تری عێراق', fee: 5000 },
];

export const CATEGORIES: { key: CategoryKey; labelKu: string; labelEn: string }[] = [
  { key: 'perfume', labelKu: 'بۆن', labelEn: 'Perfumes' },
  { key: 'clothes', labelKu: 'جلوبەرگ', labelEn: 'Menswear' },
  { key: 'shoes', labelKu: 'پێڵاو', labelEn: 'Footwear' },
  { key: 'watch', labelKu: 'کاتژمێر', labelEn: 'Timepieces' },
  { key: 'cosmetic', labelKu: 'جوانکاری', labelEn: 'Grooming' },
];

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
