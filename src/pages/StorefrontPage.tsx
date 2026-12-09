import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  MapPin,
  ShoppingBag,
  Search,
  Sparkles,
  Tag,
  MessageCircle,
  Clock,
  Lock,
  ArrowUpDown,
  ShieldCheck,
  PackageCheck,
  Zap,
  ChevronRight,
  ChevronLeft,
  ArrowUp,
  Check,
} from 'lucide-react';
import {
  CATEGORY_SHOWCASE_IMAGES,
  formatIQD,
  formatNumber,
  getDiscountPercent,
  getEffectivePrice,
  hasActiveDiscount,
  normalizeCategory,
  parseSizesList,
  sortSizesList,
} from '../lib/format';
import { getHeroBannerUrl, STORE_CONFIG, supabase } from '../lib/supabase';
import { CATEGORIES, CartItem, CategoryKey, LUXURY_BRANDS, Product } from '../types/product';
import { GoldParticles } from '../components/GoldParticles';
import { ProductCard } from '../components/ProductCard';
import { ProductModal } from '../components/ProductModal';
import { CartDrawer } from '../components/CartDrawer';
import { StoreLogo } from '../components/StoreLogo';
import { FeaturedSpotlight } from '../components/FeaturedSpotlight';
import { InstagramButton } from '../components/SocialLinks';

interface StorefrontPageProps {
  onNavigateAdmin: () => void;
}

type FilterTab = 'all' | 'offers' | CategoryKey;
type SortOption = 'newest' | 'discounts' | 'price_asc' | 'price_desc';

const CART_STORAGE_KEY = 'mustafa_brand_cart_v1';
const ITEMS_PER_PAGE = 16;
const HERO_FALLBACK_IMG = '/src/assets/images/hero_luxury_atelier_1796746357494.jpg';
const DEFAULT_SHOE_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45', '46'];

function buildPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function StorefrontPage({ onNavigateAdmin }: StorefrontPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedShoeSize, setSelectedShoeSize] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [heroSrc, setHeroSrc] = useState<string>(() => getHeroBannerUrl());
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    let cancelled = false;
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from(STORE_CONFIG.PRODUCTS_TABLE)
          .select(
            'id, name, code, barcode, category, brand, stock_qty, price, discount_price, quality_note, description, image_url, image_url_2, specs, is_active, created_at, updated_at'
          )
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (error) {
          throw error;
        }

        if (!cancelled) {
          setProducts((data as Product[]) || []);
        }
      } catch {
        // Keep public storefront calm with empty list on fetch issues (diagnostics stay in /admin)
        if (!cancelled) {
          setProducts([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchProducts();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (loading || products.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (!codeParam) return;
    const matched = products.find(
      (p) => p.code.trim().toLowerCase() === codeParam.trim().toLowerCase()
    );
    if (matched) {
      setSelectedProduct(matched);
    }
  }, [loading, products]);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (activeTab !== 'shoes' && selectedShoeSize !== 'all') {
      setSelectedShoeSize('all');
    }
  }, [activeTab, selectedShoeSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedBrand, selectedShoeSize, searchQuery, sortBy, inStockOnly]);

  const discountedProducts = useMemo(
    () =>
      products
        .filter((p) => hasActiveDiscount(p))
        .sort(
          (a, b) =>
            getDiscountPercent(b.price, b.discount_price) -
            getDiscountPercent(a.price, a.discount_price)
        ),
    [products]
  );

  const availableBrands = useMemo(() => {
    const map = new Map<string, string>();
    LUXURY_BRANDS.forEach((b) => map.set(b.toLowerCase(), b));
    products.forEach((p) => {
      const trimmed = p.brand?.trim();
      if (trimmed && !map.has(trimmed.toLowerCase())) {
        map.set(trimmed.toLowerCase(), trimmed);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const dynamicShoeSizes = useMemo(() => {
    const collected: string[] = [];
    products.forEach((p) => {
      if (normalizeCategory(p.category) !== 'shoes') return;
      parseSizesList(p.specs).forEach((sz) => collected.push(sz));
    });
    if (collected.length === 0) return DEFAULT_SHOE_SIZES;
    return sortSizesList(collected, 'shoes');
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (activeTab === 'offers' && !hasActiveDiscount(p)) return false;
      if (activeTab !== 'all' && activeTab !== 'offers') {
        if (normalizeCategory(p.category) !== activeTab) return false;
      }

      if (selectedBrand !== 'all' && p.brand?.toLowerCase() !== selectedBrand.toLowerCase()) {
        return false;
      }

      if (inStockOnly && p.stock_qty <= 0) {
        return false;
      }

      if (activeTab === 'shoes' && selectedShoeSize !== 'all') {
        const sizesArray = parseSizesList(p.specs);
        if (sizesArray.length > 0) {
          if (!sizesArray.includes(selectedShoeSize)) return false;
        } else {
          const escaped = selectedShoeSize.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const standaloneRegex = new RegExp(`(?:^|[^0-9.])${escaped}(?:$|[^0-9.])`);
          if (!standaloneRegex.test(p.name || '')) {
            return false;
          }
        }
      }

      if (q) {
        const hay = `${p.name} ${p.code} ${p.brand} ${p.barcode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'discounts') {
      sorted.sort((a, b) => {
        const discA = hasActiveDiscount(a) ? getDiscountPercent(a.price, a.discount_price) : -1;
        const discB = hasActiveDiscount(b) ? getDiscountPercent(b.price, b.discount_price) : -1;
        return discB - discA;
      });
    } else if (sortBy === 'price_asc') {
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    }

    return sorted;
  }, [products, activeTab, selectedBrand, selectedShoeSize, searchQuery, sortBy, inStockOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, safePage]);

  const paginationItems = useMemo(
    () => buildPaginationItems(safePage, totalPages),
    [safePage, totalPages]
  );

  const handleAddToCart = (product: Product, selectedSize?: string) => {
    if (product.stock_qty <= 0) return;
    const normalizedSize = selectedSize?.trim() || undefined;

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && item.selectedSize === normalizedSize
      );
      if (existing) {
        const nextQty = Math.min(product.stock_qty, existing.quantity + 1);
        return prev.map((item) =>
          item.product.id === product.id && item.selectedSize === normalizedSize
            ? { ...item, product, quantity: nextQty }
            : item
        );
      }
      return [...prev, { product, quantity: 1, selectedSize: normalizedSize }];
    });

    setAddedToast(normalizedSize ? `${product.name} (${normalizedSize})` : product.name);
    window.setTimeout(() => {
      setAddedToast((curr) => (curr?.startsWith(product.name) ? null : curr));
    }, 2400);
  };

  const handleUpdateCartQty = (
    productId: string,
    selectedSize: string | undefined,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId || item.selectedSize !== selectedSize) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(item.product.stock_qty || 99, next) };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveCartItem = (productId: string, selectedSize: string | undefined) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.selectedSize === selectedSize))
    );
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartAmount = cart.reduce(
    (sum, item) => sum + getEffectivePrice(item.product) * item.quantity,
    0
  );

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBrandQuickFilter = (brand: string) => {
    setSelectedBrand(brand);
    setActiveTab('all');
    setCurrentPage(1);
    scrollToSection('catalog');
  };

  const handlePageChange = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
    scrollToSection('catalog');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F8F7F4]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/15 bg-[#0A0A0B]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Store Logo */}
          <a href="#hero" className="whitespace-nowrap shrink-0">
            <StoreLogo size="md" />
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#F8F7F4]/75 md:flex">
            <a
              href="#hero"
              className="transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            >
              سەرەکی
            </a>
            <a
              href="#offers"
              className="transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            >
              داشکاندنەکان
            </a>
            <a
              href="#catalog"
              className="transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            >
              کۆڵێکشن
            </a>
            <a
              href="#about"
              className="transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            >
              دەربارەمان
            </a>
            <a
              href="#contact"
              className="transition-colors hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            >
              پەیوەندی
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-4 py-2 text-xs font-semibold text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0B] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
            <span>سەبەتە</span>
            <span className="font-tabular rounded bg-[#D4AF37] px-1.5 py-0.5 text-[11px] font-bold text-[#0A0A0B]">
              {totalCartItems}
            </span>
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section id="hero" className="relative overflow-hidden border-b border-white/10">
        <GoldParticles />

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          {/* Right Column (RTL Start): Authentic Story & Direct CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            <p className="text-sm font-medium tracking-wide text-[#D4AF37]">
              فرۆشگای براندە جیهانییە ڕەسەنەکان لە کوردستان
            </p>

            <h1 className="mt-4 text-3xl font-bold leading-[1.3] text-[#F8F7F4] sm:text-5xl">
              هەموو کاڵاکان <span className="text-[#D4AF37]">١٠٠٪ براندی جیهانی</span> و ڕەسەنن
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#F8F7F4]/75">
              لە <span dir="ltr" className="font-luxury text-[#F8F7F4]">Mustafa Brand</span>،
              جلوبەرگ، پێڵاو، بۆن، کاتژمێر و بەرهەمەکانی جوانکاری پیاوان لە براندە جیهانییەکانەوە
              بە ١٠٠٪ ئەسڵی (Original) و بەردەستبوونی ڕاستەوخۆ پێشکەش دەکرێن.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('offers');
                  scrollToSection(discountedProducts.length > 0 ? 'offers' : 'catalog');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#0A0A0B] transition-all hover:bg-[#E8CC6D] whitespace-nowrap shrink-0"
              >
                <Tag className="h-4 w-4" />
                <span>داشکاندنەکان ببینە</span>
              </button>

              <a
                href={STORE_CONFIG.HERO_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-5 py-2.5 text-sm font-medium text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap shrink-0"
              >
                <MapPin className="h-4 w-4 text-[#D4AF37]" />
                <span>شوێنمان لەسەر نەخشە</span>
              </a>

              <InstagramButton label="ئینستاگرام" />
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-white/10 pt-6">
              <div>
                <p className="font-tabular text-2xl font-bold text-[#D4AF37]">100%</p>
                <p className="mt-1 text-xs text-[#F8F7F4]/60">براندی ڕەسەن</p>
              </div>
              <div>
                <p className="font-tabular text-2xl font-bold text-[#F8F7F4]">5</p>
                <p className="mt-1 text-xs text-[#F8F7F4]/60">بەشی سەرەکی</p>
              </div>
              <div>
                <p dir="ltr" className="font-tabular text-2xl font-bold text-[#F8F7F4] text-right">
                  100+
                </p>
                <p className="mt-1 text-xs text-[#F8F7F4]/60">براندی جیهانی</p>
              </div>
            </div>
          </motion.div>

          {/* Left Column (RTL End): Floating 3D Glass/Gold Luxury Hero Visual */}
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex lg:col-span-6"
          >
            <div className="pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[#D4AF37]/15 via-transparent to-[#D4AF37]/10 blur-xl" />
            <div className="relative flex w-full flex-col rounded-2xl border border-[#D4AF37]/35 bg-[#131317]/75 p-2.5 shadow-[0_24px_70px_-15px_rgba(212,175,55,0.2)] backdrop-blur-md">
              <div className="relative h-72 w-full flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#0A0A0B] sm:h-96 lg:h-full">
                <img
                  src={heroSrc}
                  alt="Mustafa Brand Authentic Global Brands"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (heroSrc !== HERO_FALLBACK_IMG) {
                      setHeroSrc(HERO_FALLBACK_IMG);
                    }
                  }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/85 via-[#0A0A0B]/15 to-transparent" />
                <div className="absolute right-5 bottom-5 left-5 flex items-end justify-between gap-4">
                  <div>
                    <p dir="ltr" className="font-luxury text-lg font-medium text-[#F8F7F4]">
                      100% Authentic Global Brands
                    </p>
                    <p className="mt-0.5 text-xs text-[#D4AF37]">
                      جلوبەرگ · پێڵاو · بۆن · کاتژمێر · جوانکاری
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Infinite Luxury Brand Marquee */}
      <section aria-label="Luxury Brands" className="border-b border-white/10 bg-[#131317]/70 py-5">
        <div dir="ltr" className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#0A0A0B] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#0A0A0B] to-transparent" />
          <div
            dir="ltr"
            className="mustafa-marquee-track flex w-max items-center gap-12"
          >
            {[...availableBrands, ...availableBrands].map((brand, idx) => (
              <button
                key={`${brand}-${idx}`}
                type="button"
                onClick={() => handleBrandQuickFilter(brand)}
                className="group flex shrink-0 items-center gap-12 text-[#F8F7F4]/80 transition-colors hover:text-[#D4AF37] whitespace-nowrap"
              >
                <span className="font-luxury text-lg tracking-[0.18em] uppercase whitespace-nowrap md:text-xl">
                  {brand}
                </span>
                <span className="text-xs text-[#D4AF37]/60" aria-hidden="true">
                  ◆
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured 3D Spotlight Carousel */}
      {!loading && products.length > 0 && (
        <FeaturedSpotlight
          products={products}
          onSelect={setSelectedProduct}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Special Offers Spotlight Section */}
      {discountedProducts.length > 0 && (
        <section id="offers" className="border-b border-white/10 bg-[#0A0A0B] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#DC2626]">
                  <Sparkles className="h-4 w-4" />
                  <span>ئۆفەرە تایبەتەکان</span>
                </div>
                <h2 className="mt-2 text-2xl font-bold text-[#F8F7F4] sm:text-3xl">
                  داشکاندنەکان (Special Offers)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('offers');
                  scrollToSection('catalog');
                }}
                className="text-sm font-medium text-[#D4AF37] transition-colors hover:text-[#E8CC6D]"
              >
                بینینی هەموو داشکاندنەکان ←
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {discountedProducts.slice(0, 6).map((product, index) => (
                <ProductCard
                  key={`offer-${product.id}`}
                  product={product}
                  index={index}
                  onSelect={setSelectedProduct}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Section */}
      <section id="catalog" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 border-b border-white/10 pb-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-[#F8F7F4] sm:text-3xl">
                  کۆڵێکشنی کاڵاکان
                </h2>
                <p className="mt-1.5 text-sm text-[#F8F7F4]/60">
                  هەموو بەرهەمەکان ١٠٠٪ براندی جیهانی و ئەسڵین — ڕاستەوخۆ لە کۆگای فرۆشگاوە
                </p>
              </div>
              <p className="font-tabular text-xs text-[#F8F7F4]/55">
                {filteredProducts.length} کاڵا نیشان دەدرێت
              </p>
            </div>

            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'all'
                    ? 'bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                    : 'border border-white/10 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/40 hover:text-[#F8F7F4]'
                }`}
              >
                هەمووی
              </button>

              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveTab(cat.key)}
                  className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === cat.key
                      ? 'bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                      : 'border border-white/10 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/40 hover:text-[#F8F7F4]'
                  }`}
                >
                  {cat.labelKu}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setActiveTab('offers')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'offers'
                    ? 'bg-[#DC2626] text-[#F8F7F4] font-semibold'
                    : 'border border-[#DC2626]/40 bg-[#131317] text-[#FCA5A5] hover:border-[#DC2626]'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>داشکاندنەکان</span>
              </button>
            </div>

            {/* Search, Brand Filter, Sort & In-Stock Toggle Bar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#F8F7F4]/45" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="گەڕان بە ناوی کاڵا، کۆد، یان براند..."
                  className="w-full min-h-[42px] rounded-lg border border-white/15 bg-[#131317] py-2.5 pr-10 pl-4 text-sm text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:items-center">
                <select
                  aria-label="فلتەری براند"
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className="min-h-[42px] rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none lg:w-48"
                >
                  <option value="all">هەموو براندەکان</option>
                  {availableBrands.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>

                <div className="relative lg:w-48">
                  <ArrowUpDown className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#D4AF37]/75" />
                  <select
                    aria-label="ڕیزکردن"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="w-full min-h-[42px] rounded-lg border border-white/15 bg-[#131317] py-2.5 pr-10 pl-3.5 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="newest">نوێترین کاڵاکان</option>
                    <option value="discounts">داشکاندنەکان سەرەتا</option>
                    <option value="price_asc">نرخ: کەم بۆ زۆر</option>
                    <option value="price_desc">نرخ: زۆر بۆ کەم</option>
                  </select>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={inStockOnly}
                  onClick={() => setInStockOnly((prev) => !prev)}
                  className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    inStockOnly
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                      : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50 hover:text-[#F8F7F4]'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      inStockOnly
                        ? 'border-[#0A0A0B]/30 bg-[#0A0A0B] text-[#D4AF37]'
                        : 'border-white/25 bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span>تەنها بەردەستەکان</span>
                </button>
              </div>
            </div>

            {/* Shoe Size Filter Pills (Visible exclusively when Shoes tab is active) */}
            {activeTab === 'shoes' && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
                <span className="ml-1 text-xs font-medium text-[#D4AF37]">قەبارەی پێڵاو:</span>
                <button
                  type="button"
                  onClick={() => setSelectedShoeSize('all')}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    selectedShoeSize === 'all'
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                      : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                  }`}
                >
                  هەموو قیاسەکان
                </button>
                {dynamicShoeSizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedShoeSize(size)}
                    className={`min-h-[38px] min-w-[42px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 font-tabular text-xs font-semibold transition-colors ${
                      selectedShoeSize === size
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                        : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 5 Visual Department Showcase Strip */}
          {activeTab === 'all' && selectedBrand === 'all' && !searchQuery.trim() && !inStockOnly && (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {CATEGORIES.map((cat) => (
                <button
                  key={`showcase-${cat.key}`}
                  type="button"
                  onClick={() => setActiveTab(cat.key)}
                  className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#131317] text-right transition-all hover:border-[#D4AF37]/60"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={CATEGORY_SHOWCASE_IMAGES[cat.key]}
                      alt={cat.labelEn}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/90 via-[#0A0A0B]/25 to-transparent" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <p dir="ltr" className="font-luxury text-xs text-[#D4AF37] text-left">
                      {cat.labelEn}
                    </p>
                    <p className="text-sm font-semibold text-[#F8F7F4]">{cat.labelKu}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Product Grid States (Strict calm public UX — no raw errors or Admin links) */}
          <div className="mt-10">
            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="skeleton-shimmer overflow-hidden rounded-xl border border-white/10 bg-[#131317]"
                  >
                    <div className="aspect-[4/3] bg-[#0E0E11]" />
                    <div className="space-y-3 p-5">
                      <div className="h-3 w-1/3 rounded bg-white/10" />
                      <div className="h-5 w-3/4 rounded bg-white/10" />
                      <div className="h-8 w-full rounded bg-white/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#131317] px-6 py-14 text-center">
                {products.length > 0 &&
                (activeTab !== 'all' ||
                  selectedBrand !== 'all' ||
                  selectedShoeSize !== 'all' ||
                  searchQuery.trim() ||
                  inStockOnly) ? (
                  <>
                    <p className="text-lg font-semibold text-[#F8F7F4]">هیچ کاڵایەک بەم فلتەرە نەدۆزرایەوە</p>
                    <p className="mt-2 text-sm text-[#F8F7F4]/60">
                      تکایە فلتەرەکان یان وشەی گەڕانەکە بگۆڕە بۆ بینینی کاڵای زیاتر.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('all');
                        setSelectedBrand('all');
                        setSelectedShoeSize('all');
                        setSearchQuery('');
                        setInStockOnly(false);
                      }}
                      className="mt-6 rounded-lg border border-[#D4AF37]/40 px-5 py-2.5 text-sm font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10"
                    >
                      پاککردنەوەی فلتەرەکان
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mx-auto max-w-xl text-base font-medium leading-relaxed text-[#F8F7F4]">
                      کاڵاکان بەم زووانە لێرە دەبینن — بۆ پرسیار و داواکاری لە واتساپ یان ئینستاگرام
                      پەیوەندیمان پێوە بکەن
                    </p>
                    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                      <a
                        href={STORE_CONFIG.WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>پەیوەندی لە واتساپ</span>
                      </a>
                      <InstagramButton label="ئینستاگرام" />
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {paginatedProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      index={index}
                      onSelect={setSelectedProduct}
                      onAddToCart={handleAddToCart}
                    />
                  ))}
                </div>

                {/* Luxury Gold Catalog Pagination */}
                <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row">
                  <p className="font-tabular text-xs text-[#F8F7F4]/65">
                    لاپەڕە {formatNumber(safePage)} لە {formatNumber(totalPages)} (کۆی{' '}
                    {formatNumber(filteredProducts.length)} کاڵا)
                  </p>

                  {totalPages > 1 && (
                    <nav aria-label="لاپەڕەبەندی" className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => handlePageChange(safePage - 1)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2 text-xs font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        <span>پێشوو</span>
                      </button>

                      {paginationItems.map((item, idx) =>
                        item === 'ellipsis' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 font-tabular text-xs text-[#F8F7F4]/45"
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            key={`page-${item}`}
                            type="button"
                            onClick={() => handlePageChange(item)}
                            aria-current={item === safePage ? 'page' : undefined}
                            className={`min-h-[40px] min-w-[40px] shrink-0 rounded-lg border px-3 py-2 font-tabular text-xs font-semibold transition-colors ${
                              item === safePage
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                                : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                            }`}
                          >
                            {formatNumber(item)}
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => handlePageChange(safePage + 1)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2 text-xs font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <span>دواتر</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </nav>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* About & 3 Honest Trust Pillars Section */}
      <section id="about" className="border-t border-white/10 bg-[#131317]/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-[#D4AF37]">دەربارەی Mustafa Brand</p>
              <h2 className="mt-2 text-2xl font-bold text-[#F8F7F4] sm:text-3xl">
                ١٠٠٪ براندی جیهانی و ڕەسەن، بە دڵنیایی تەواو
              </h2>
              <p className="mt-4 leading-relaxed text-[#F8F7F4]/75">
                فرۆشگای Mustafa Brand تایبەتە بە دابینکردنی کاڵا ڕەسەنەکانی براندە جیهانییەکانی
                پیاوان لە کوردستان. هەموو بەرهەمەکان لە کۆگای فرۆشگاکەدا ئامادەن و بە ڕوونی و
                ڕاستگۆیی تەواو پێشکەشی کڕیاران دەکرێن.
              </p>
            </div>

            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div className="flex items-center gap-5 rounded-2xl border border-[#D4AF37]/25 bg-[#131317] p-5">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-07_at_9.33.50_PM_20122059.jpeg"
                  alt="Mustafa Brand Emblem"
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 rounded-xl border border-white/10 object-cover"
                />
                <div>
                  <p dir="ltr" className="font-luxury text-lg font-semibold text-[#F8F7F4]">
                    Mustafa Brand
                  </p>
                  <p className="mt-1 text-xs text-[#D4AF37]">١٠٠٪ براندی جیهانی و ئەسڵی</p>
                  <p className="mt-1 text-xs text-[#F8F7F4]/60">{STORE_CONFIG.WORKING_HOURS_KU}</p>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Honest Trust / Strategy Pillars */}
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#131317] p-6">
              <ShieldCheck className="h-6 w-6 text-[#D4AF37]" />
              <h3 className="mt-3 text-base font-bold text-[#F8F7F4]">
                ١٠٠٪ براندی ڕەسەن و باوەڕپێکراو
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#F8F7F4]/65">
                هەموو بەرهەمەکان ئەسڵین و بە دڵنیاییەوە پێشکەش دەکرێن.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#131317] p-6">
              <PackageCheck className="h-6 w-6 text-[#D4AF37]" />
              <h3 className="mt-3 text-base font-bold text-[#F8F7F4]">بەردەستبوونی ڕاستەوخۆ</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#F8F7F4]/65">
                ژمارەی کاڵاکان ڕاستەوخۆ لەگەڵ کۆگای فرۆشگاکە هاوتان.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#131317] p-6">
              <Zap className="h-6 w-6 text-[#D4AF37]" />
              <h3 className="mt-3 text-base font-bold text-[#F8F7F4]">داواکاری خێرا و گەیاندن</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#F8F7F4]/65">
                هەڵبژاردنی ئاسان و ناردنی ڕاستەوخۆ بۆ واتساپ.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer & Contact Section */}
      <footer
        id="contact"
        className={`border-t border-[#D4AF37]/20 bg-[#0A0A0B] pt-14 ${
          totalCartItems > 0 ? 'pb-24 md:pb-14' : 'pb-14'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
            <div>
              <StoreLogo size="md" />
              <p className="mt-4 text-sm leading-relaxed text-[#F8F7F4]/65">
                فرۆشگای براندە جیهانییە ڕەسەنەکانی پیاوان لە کوردستان — هەموو کاڵاکان ١٠٠٪ Original.
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <h3 className="font-semibold text-[#D4AF37]">کاتەکانی کارکردن و پەیوەندی</h3>
              <div className="flex items-center gap-2.5 text-[#F8F7F4]/75">
                <Clock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span>{STORE_CONFIG.WORKING_HOURS_KU}</span>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={STORE_CONFIG.WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>گفتوگۆ لە واتساپ</span>
                </a>

                <InstagramButton label="ئینستاگرام" />

                <a
                  href={STORE_CONFIG.FOOTER_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#131317] px-4 py-2 text-xs font-medium text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                >
                  <MapPin className="h-4 w-4 text-[#D4AF37]" />
                  <span>بینینی شوێن لەسەر Google Maps</span>
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between md:items-end">
              <div className="text-sm text-[#F8F7F4]/60 md:text-left">
                <p>© {new Date().getFullYear()} Mustafa Brand</p>
                <p className="mt-1 text-xs">هەموو مافەکان پارێزراون</p>
              </div>

              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateAdmin();
                }}
                className="mt-6 inline-flex items-center gap-1.5 text-xs text-[#F8F7F4]/35 transition-colors hover:text-[#D4AF37]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>بەشی بەڕێوەبەر</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Back-to-Top Gold Button (Safe above mobile sticky cart & opposite left Cart button) */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="گەڕانەوە بۆ سەرەوە"
        className={`fixed right-5 z-40 inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D4AF37]/70 bg-[#131317]/95 px-4 py-2 text-xs font-semibold text-[#D4AF37] shadow-[0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-200 hover:bg-[#D4AF37] hover:text-[#0A0A0B] ${
          totalCartItems > 0 ? 'bottom-20 md:bottom-5' : 'bottom-5'
        } ${
          showBackToTop
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp className="h-3.5 w-3.5" />
        <span>گەڕانەوە بۆ سەرەوە</span>
      </button>

      {/* Floating Cart Button (Desktop, or Mobile when cart is empty) */}
      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        aria-label="کردنەوەی سەبەتە"
        className={`fixed bottom-5 left-5 z-40 h-13 w-13 items-center justify-center rounded-full border border-[#D4AF37] bg-[#131317] text-[#F8F7F4] shadow-[0_10px_30px_rgba(0,0,0,0.65)] transition-transform hover:scale-105 active:scale-95 ${
          totalCartItems > 0 ? 'hidden md:flex' : 'flex'
        }`}
      >
        <ShoppingBag className="h-5 w-5 text-[#D4AF37]" />
        {totalCartItems > 0 && (
          <span className="font-tabular absolute -top-1.5 -right-1.5 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#DC2626] px-1.5 text-xs font-bold text-[#F8F7F4]">
            {totalCartItems}
          </span>
        )}
      </button>

      {/* Sticky Mobile Cart Bar */}
      {totalCartItems > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D4AF37]/35 bg-[#0A0A0B]/95 px-4 py-2.5 backdrop-blur-md md:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/40 bg-[#131317] text-[#D4AF37]">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[#F8F7F4]/65">
                  <span className="font-tabular font-bold text-[#F8F7F4]">{totalCartItems}</span> کاڵا لە سەبەتەدا
                </p>
                <p dir="ltr" className="font-tabular text-sm font-bold text-[#D4AF37] truncate text-right">
                  {formatIQD(totalCartAmount)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="min-h-[40px] rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D] whitespace-nowrap shrink-0"
            >
              تەواوکردنی داواکاری
            </button>
          </div>
        </div>
      )}

      {/* Subtle Add-to-Cart Toast */}
      {addedToast && (
        <div
          dir="ltr"
          className="fixed bottom-20 left-5 z-40 rounded-lg border border-[#D4AF37]/45 bg-[#131317] px-4 py-2.5 text-xs text-[#F8F7F4] shadow-xl"
        >
          <span className="font-semibold text-[#D4AF37]">Added:</span> {addedToast}
        </div>
      )}

      {/* Product Detail Modal */}
      <ProductModal
        product={selectedProduct}
        allProducts={products}
        onClose={() => {
          setSelectedProduct(null);
          if (window.location.search.includes('code=')) {
            const url = new URL(window.location.href);
            url.searchParams.delete('code');
            window.history.replaceState({}, '', url.pathname + url.search);
          }
        }}
        onSelectProduct={setSelectedProduct}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
      />
    </div>
  );
}
