import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  MapPin,
  MessageCircle,
  Clock,
  ChevronRight,
  ChevronLeft,
  Check,
  Sun,
  Moon,
  SlidersHorizontal,
  Tag,
  X,
  Info,
  Truck,
  Sparkles,
  Scale,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Bell,
} from 'lucide-react';
import {
  formatIQD,
  formatNumber,
  getCategoryLabel,
  getDiscountPercent,
  getEffectivePrice,
  getProductSubType,
  hasActiveDiscount,
  isAccessoriesCategory,
  isBagCategory,
  matchesProductSearch,
  normalizeCategory,
  normalizeFitScale,
  normalizePerfumeVolume,
  parseSizesList,
  sortPerfumeVolumes,
  sortSizesList,
  SupportedLang,
} from '../lib/format';
import {
  LANG_STORAGE_KEY,
  normalizePerfumeGender,
  THEME_STORAGE_KEY,
  ThemeMode,
  TRANSLATIONS,
} from '../lib/i18n';
import {
  DEFAULT_STORE_SETTINGS,
  fetchStoreSettings,
  getCachedStoreSettings,
  getResolvedCategories,
  getResolvedCategoryImage,
  resolveHeroSlideUrls,
  resolveStoreFeatures,
} from '../lib/storeSettings';
import {
  buildWhatsAppUrl,
  HERO_SLIDE_FALLBACKS,
  STORE_CONFIG,
  supabase,
} from '../lib/supabase';
import {
  CartItem,
  LUXURY_BRANDS,
  PERFUME_VOLUME_OPTIONS,
  Product,
  StoreSettingsData,
} from '../types/product';
import { ProductCard } from '../components/ProductCard';
import { ProductModal } from '../components/ProductModal';
import { CartDrawer } from '../components/CartDrawer';
import { WishlistDrawer } from '../components/WishlistDrawer';
import { BrandMonogramMark, StoreLogo } from '../components/StoreLogo';
import { InstagramButton, InstagramIcon, TikTokIcon } from '../components/SocialLinks';
import { SeasonalParticles } from '../components/SeasonalParticles';
import { StorefrontHeader } from '../components/StorefrontHeader';
import { MobileBottomBar } from '../components/MobileBottomBar';
import { MonogramImage } from '../components/MonogramImage';
import {
  HelpMeChooseModal,
  matchesPriceRange,
  PriceRangeKey,
} from '../components/HelpMeChooseModal';
import { CompareModal } from '../components/CompareModal';

interface StorefrontPageProps {
  onNavigateAdmin: () => void;
}

type FilterTab = 'all' | 'offers' | string;
type SortOption = 'newest' | 'discounts' | 'price_asc' | 'price_desc';

const CART_STORAGE_KEY = 'mustafa_brand_cart_v1';
const WISHLIST_STORAGE_KEY = 'mustafa_brand_wishlist_v1';
const RECENTLY_VIEWED_STORAGE_KEY = 'mustafa_brand_recently_viewed_v1';
const DEFAULT_SHOE_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45', '46'];

export function StorefrontPage({ onNavigateAdmin }: StorefrontPageProps) {
  const [hasExplicitThemeChoice] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' || saved === 'dark';
    } catch {
      return false;
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [lang, setLang] = useState<SupportedLang>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'ar' || saved === 'en' || saved === 'ku') return saved;
    } catch {
      // Ignore storage read errors
    }
    return 'ku';
  });

  const t = TRANSLATIONS[lang];
  const isRtl = t.dir === 'rtl';

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dir = TRANSLATIONS[lang].dir;
    root.lang = TRANSLATIONS[lang].htmlLang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, [lang]);

  const handleThemeToggle = (nextTheme?: ThemeMode) => {
    const target = nextTheme ?? (theme === 'light' ? 'dark' : 'light');
    setTheme(target);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, target);
    } catch {
      // Ignore storage errors
    }
  };

  const [initialCachedSettings] = useState<StoreSettingsData | null>(() =>
    getCachedStoreSettings()
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeSettings, setStoreSettings] = useState<StoreSettingsData>(
    () => initialCachedSettings ?? DEFAULT_STORE_SETTINGS
  );
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(
    () => initialCachedSettings === null
  );

  const resolvedCategories = useMemo(
    () => getResolvedCategories(storeSettings),
    [storeSettings]
  );

  const features = useMemo(
    () => resolveStoreFeatures(storeSettings),
    [storeSettings]
  );

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedShoeSize, setSelectedShoeSize] = useState<string>('all');
  const [shoeWideOnly, setShoeWideOnly] = useState(false);
  const [selectedClothesSize, setSelectedClothesSize] = useState<string>('all');
  const [selectedPerfumeGender, setSelectedPerfumeGender] = useState<string>('all');
  const [selectedPerfumeVolume, setSelectedPerfumeVolume] = useState<string>('all');
  const [selectedSubType, setSelectedSubType] = useState<string>('all');
  const [selectedBagGender, setSelectedBagGender] = useState<string>('all');
  const [selectedCosmeticType, setSelectedCosmeticType] = useState<string>('all');
  const [selectedCosmeticGender, setSelectedCosmeticGender] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedPriceRange, setSelectedPriceRange] = useState<PriceRangeKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // 3-Slide Hero State
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroSlideDir, setHeroSlideDir] = useState<1 | -1>(1);
  const [heroInteractionTick, setHeroInteractionTick] = useState(0);
  const [heroDragX, setHeroDragX] = useState(0);
  const [heroSlideUrls, setHeroSlideUrls] = useState<[string, string, string]>(() =>
    initialCachedSettings ? resolveHeroSlideUrls(initialCachedSettings) : ['', '', '']
  );
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const heroTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const heroDidSwipeRef = useRef(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [preselectedColor, setPreselectedColor] = useState<string | undefined>(undefined);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [isFinderOpen, setIsFinderOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isDeliveryInfoOpen, setIsDeliveryInfoOpen] = useState(false);
  const [isMobileSettingsOpen, setIsMobileSettingsOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);
  const [isLiveBannerDismissed, setIsLiveBannerDismissed] = useState(false);
  const prevIsLiveRef = useRef<boolean>(Boolean(initialCachedSettings?.is_tiktok_live));
  const toastTimerRef = useRef<number | null>(null);
  const adminTapCountRef = useRef(0);
  const adminTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (adminTapTimerRef.current !== null) {
        window.clearTimeout(adminTapTimerRef.current);
      }
    };
  }, []);

  const handleCopyrightTap = () => {
    adminTapCountRef.current += 1;
    if (adminTapTimerRef.current !== null) {
      window.clearTimeout(adminTapTimerRef.current);
    }
    if (adminTapCountRef.current >= 5) {
      adminTapCountRef.current = 0;
      onNavigateAdmin();
      return;
    }
    adminTapTimerRef.current = window.setTimeout(() => {
      adminTapCountRef.current = 0;
    }, 2500);
  };

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 6)
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        RECENTLY_VIEWED_STORAGE_KEY,
        JSON.stringify(recentlyViewedIds.slice(0, 6))
      );
    } catch {
      // Ignore storage errors
    }
  }, [recentlyViewedIds]);

  useEffect(() => {
    const prodId = selectedProduct?.id;
    if (!prodId) return;
    setRecentlyViewedIds((prev) =>
      [prodId, ...prev.filter((id) => id !== prodId)].slice(0, 6)
    );
  }, [selectedProduct?.id]);

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      setLoading(true);

      const settingsPromise = fetchStoreSettings()
        .then((settingsRes) => {
          if (cancelled) return;
          setStoreSettings((prev) =>
            JSON.stringify(prev) === JSON.stringify(settingsRes) ? prev : settingsRes
          );
          const resolvedSlides = resolveHeroSlideUrls(settingsRes);
          setHeroSlideUrls((prev) =>
            prev[0] === resolvedSlides[0] &&
            prev[1] === resolvedSlides[1] &&
            prev[2] === resolvedSlides[2]
              ? prev
              : resolvedSlides
          );
          if (!hasExplicitThemeChoice && settingsRes.default_theme) {
            setTheme(settingsRes.default_theme);
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoadingSettings(false);
        });

      const productsPromise = (async () => {
        try {
          const productsRes = await supabase
            .from(STORE_CONFIG.PRODUCTS_TABLE)
            .select(
              'id, name, code, barcode, category, brand, stock_qty, price, discount_price, quality_note, description, image_url, image_url_2, specs, is_active, created_at, updated_at'
            )
            .eq('is_active', true)
            .order('created_at', { ascending: false });

          if (cancelled) return;
          if (!productsRes.error && productsRes.data) {
            setProducts((productsRes.data as Product[]) || []);
          } else {
            setProducts([]);
          }
        } catch {
          if (!cancelled) setProducts([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();

      await Promise.all([settingsPromise, productsPromise]);
    };

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [hasExplicitThemeChoice]);

  useEffect(() => {
    let cancelled = false;

    const silentRefreshSettings = () => {
      if (cancelled) return;
      fetchStoreSettings()
        .then((settingsRes) => {
          if (cancelled) return;
          setStoreSettings((prev) =>
            JSON.stringify(prev) === JSON.stringify(settingsRes) ? prev : settingsRes
          );
        })
        .catch(() => {
          // Silent background refresh
        });
    };

    const settingsPollId = window.setInterval(silentRefreshSettings, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') silentRefreshSettings();
    };
    window.addEventListener('focus', silentRefreshSettings);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(settingsPollId);
      window.removeEventListener('focus', silentRefreshSettings);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const isNowLive = Boolean(storeSettings.is_tiktok_live);
    if (isNowLive && !prevIsLiveRef.current) {
      setIsLiveBannerDismissed(false);
    }
    prevIsLiveRef.current = isNowLive;
  }, [storeSettings.is_tiktok_live]);

  useEffect(() => {
    const rawLogo = storeSettings.logo_url?.trim();
    const primaryIcon = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (!primaryIcon) return;

    if (rawLogo) {
      const bust = storeSettings.logo_updated_at;
      const href = bust
        ? `${rawLogo}${rawLogo.includes('?') ? '&' : '?'}v=${bust}`
        : rawLogo;
      const lower = rawLogo.toLowerCase();
      primaryIcon.type = lower.includes('.svg')
        ? 'image/svg+xml'
        : lower.includes('.webp')
        ? 'image/webp'
        : 'image/png';
      primaryIcon.href = href;
    } else {
      primaryIcon.type = 'image/svg+xml';
      primaryIcon.href = '/favicon.svg';
    }
  }, [storeSettings.logo_url, storeSettings.logo_updated_at]);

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

  const activeHeroIndices = useMemo(() => {
    const slides: (0 | 1 | 2)[] = [0, 1, 2];
    const enabled = slides.filter((idx) => {
      const slideNum = (idx + 1) as 1 | 2 | 3;
      return !storeSettings.hero_slides?.[slideNum]?.disabled;
    });
    return enabled.length > 0 ? enabled : slides;
  }, [storeSettings.hero_slides]);

  useEffect(() => {
    if (isHeroPaused || activeHeroIndices.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroSlideDir(1);
      setHeroSlideIdx((prev) => {
        const pos = activeHeroIndices.indexOf(prev as 0 | 1 | 2);
        const nextPos = pos === -1 ? 0 : (pos + 1) % activeHeroIndices.length;
        return activeHeroIndices[nextPos];
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isHeroPaused, activeHeroIndices, heroSlideIdx, heroInteractionTick]);

  const isBagTab = isBagCategory(activeTab);
  const isClothesOrAccessoriesTab =
    activeTab === 'clothes' || isAccessoriesCategory(activeTab) || isBagTab;

  useEffect(() => {
    if (activeTab !== 'shoes') {
      if (selectedShoeSize !== 'all') setSelectedShoeSize('all');
      if (shoeWideOnly) setShoeWideOnly(false);
    }
    if (activeTab !== 'clothes' && selectedClothesSize !== 'all') {
      setSelectedClothesSize('all');
    }
    if (activeTab !== 'perfume') {
      if (selectedPerfumeGender !== 'all') setSelectedPerfumeGender('all');
      if (selectedPerfumeVolume !== 'all') setSelectedPerfumeVolume('all');
    }
    if (!isClothesOrAccessoriesTab && selectedSubType !== 'all') {
      setSelectedSubType('all');
    }
    if (!isBagTab && selectedBagGender !== 'all') {
      setSelectedBagGender('all');
    }
    if (activeTab !== 'cosmetic') {
      if (selectedCosmeticType !== 'all') setSelectedCosmeticType('all');
      if (selectedCosmeticGender !== 'all') setSelectedCosmeticGender('all');
    }
  }, [
    activeTab,
    isClothesOrAccessoriesTab,
    isBagTab,
    selectedShoeSize,
    shoeWideOnly,
    selectedClothesSize,
    selectedPerfumeGender,
    selectedPerfumeVolume,
    selectedSubType,
    selectedBagGender,
    selectedCosmeticType,
    selectedCosmeticGender,
  ]);

  const itemsPerPage = storeSettings.products_per_page || 8;

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    selectedBrand,
    selectedShoeSize,
    shoeWideOnly,
    selectedClothesSize,
    selectedPerfumeGender,
    selectedPerfumeVolume,
    selectedSubType,
    selectedBagGender,
    selectedCosmeticType,
    selectedCosmeticGender,
    selectedPriceRange,
    searchQuery,
    sortBy,
    inStockOnly,
    itemsPerPage,
  ]);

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

  const maxDiscountPct = useMemo(() => {
    if (discountedProducts.length === 0) return 0;
    return getDiscountPercent(
      discountedProducts[0].price,
      discountedProducts[0].discount_price
    );
  }, [discountedProducts]);

  const newArrivalProducts = useMemo(() => {
    const inStockSorted = [...products]
      .filter((p) => p.is_active !== false && p.stock_qty > 0)
      .sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeB - timeA;
      });

    const withPhotos = inStockSorted.filter((p) => Boolean(p.image_url && p.image_url.trim()));
    if (withPhotos.length >= 4) {
      return withPhotos.slice(0, 4);
    }

    const pickedIds = new Set(withPhotos.map((p) => p.id));
    const withoutPhotos = inStockSorted.filter((p) => !pickedIds.has(p.id));
    return [...withPhotos, ...withoutPhotos].slice(0, 4);
  }, [products]);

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

  const hasExtraWideShoes = useMemo(
    () =>
      products.some(
        (p) =>
          p.is_active !== false &&
          normalizeCategory(p.category) === 'shoes' &&
          normalizeFitScale(p.specs?.fit_scale) === 'large_cut'
      ),
    [products]
  );

  const dynamicClothesSizes = useMemo(() => {
    const collected: string[] = [];
    products.forEach((p) => {
      if (p.is_active === false) return;
      if (normalizeCategory(p.category) !== 'clothes') return;
      parseSizesList(p.specs).forEach((sz) => collected.push(sz));
    });
    if (collected.length === 0) return [];
    return sortSizesList(collected, 'clothes');
  }, [products]);

  const perfumeFiltersMeta = useMemo(() => {
    const volumes: string[] = [];
    let hasUnisex = false;
    products.forEach((p) => {
      if (normalizeCategory(p.category) !== 'perfume') return;
      if (p.specs?.volume_ml) {
        const norm = normalizePerfumeVolume(p.specs.volume_ml);
        if (norm) volumes.push(norm);
      }
      if (normalizePerfumeGender(p.specs?.gender) === 'unisex') {
        hasUnisex = true;
      }
    });
    return {
      volumes:
        volumes.length > 0 ? sortPerfumeVolumes(volumes) : [...PERFUME_VOLUME_OPTIONS],
      hasUnisex,
    };
  }, [products]);

  const cosmeticFiltersMeta = useMemo(() => {
    const typeSet = new Set<string>();
    let hasMen = false;
    let hasWomen = false;
    let hasUnisex = false;
    products.forEach((p) => {
      if (p.is_active === false) return;
      if (normalizeCategory(p.category) !== 'cosmetic') return;
      const cType = getProductSubType(p);
      if (cType) typeSet.add(cType);
      const g = normalizePerfumeGender(p.specs?.gender);
      if (g === 'men') hasMen = true;
      if (g === 'women') hasWomen = true;
      if (g === 'unisex') hasUnisex = true;
    });
    return {
      types: Array.from(typeSet),
      hasMen,
      hasWomen,
      hasUnisex,
      hasAnyGender: hasMen || hasWomen || hasUnisex,
    };
  }, [products]);

  const bagFiltersMeta = useMemo(() => {
    let hasMen = false;
    let hasWomen = false;
    let hasUnisex = false;
    products.forEach((p) => {
      if (p.is_active === false) return;
      if (!isBagCategory(p.category)) return;
      const g = normalizePerfumeGender(p.specs?.gender);
      if (g === 'men') hasMen = true;
      if (g === 'women') hasWomen = true;
      if (g === 'unisex') hasUnisex = true;
    });
    return {
      hasMen,
      hasWomen,
      hasUnisex,
      hasAnyGender: hasMen || hasWomen || hasUnisex,
    };
  }, [products]);

  const activeCategorySubTypes = useMemo(() => {
    if (!isClothesOrAccessoriesTab && activeTab !== 'cosmetic') return [];
    const typeSet = new Set<string>();
    products.forEach((p) => {
      if (p.is_active === false) return;
      if (isBagTab) {
        if (!isBagCategory(p.category)) return;
      } else if (normalizeCategory(p.category) !== activeTab) {
        return;
      }
      const st = getProductSubType(p);
      if (st) typeSet.add(st);
    });
    return Array.from(typeSet);
  }, [products, activeTab, isClothesOrAccessoriesTab, isBagTab]);

  useEffect(() => {
    if (
      isClothesOrAccessoriesTab &&
      selectedSubType !== 'all' &&
      !activeCategorySubTypes.includes(selectedSubType)
    ) {
      setSelectedSubType('all');
    }
    if (
      activeTab === 'cosmetic' &&
      selectedCosmeticType !== 'all' &&
      !cosmeticFiltersMeta.types.includes(selectedCosmeticType)
    ) {
      setSelectedCosmeticType('all');
    }
  }, [
    isClothesOrAccessoriesTab,
    activeTab,
    activeCategorySubTypes,
    selectedSubType,
    cosmeticFiltersMeta.types,
    selectedCosmeticType,
  ]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      const normCat = normalizeCategory(p.category);
      if (activeTab === 'offers' && !hasActiveDiscount(p)) return false;
      if (activeTab !== 'all' && activeTab !== 'offers') {
        if (normCat !== activeTab) return false;
      }

      if (selectedBrand !== 'all' && p.brand?.toLowerCase() !== selectedBrand.toLowerCase()) {
        return false;
      }

      if (inStockOnly && p.stock_qty <= 0) {
        return false;
      }

      if (selectedPriceRange !== 'all' && !matchesPriceRange(getEffectivePrice(p), selectedPriceRange)) {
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

      if (activeTab === 'shoes' && shoeWideOnly) {
        if (normalizeFitScale(p.specs?.fit_scale) !== 'large_cut') return false;
      }

      if (activeTab === 'clothes' && selectedClothesSize !== 'all') {
        const sizesArray = parseSizesList(p.specs);
        const targetNorm = selectedClothesSize.trim().toLowerCase();
        if (!sizesArray.some((sz) => sz.trim().toLowerCase() === targetNorm)) {
          return false;
        }
      }

      if (activeTab === 'perfume') {
        if (selectedPerfumeGender !== 'all') {
          const g = normalizePerfumeGender(p.specs?.gender);
          if (g !== selectedPerfumeGender) return false;
        }
        if (selectedPerfumeVolume !== 'all') {
          const vol = normalizePerfumeVolume(p.specs?.volume_ml);
          if (vol.toLowerCase() !== selectedPerfumeVolume.toLowerCase()) {
            return false;
          }
        }
      }

      if (isClothesOrAccessoriesTab && selectedSubType !== 'all') {
        const st = getProductSubType(p);
        if (st !== selectedSubType) return false;
      }

      if (isBagTab && selectedBagGender !== 'all') {
        const g = normalizePerfumeGender(p.specs?.gender);
        if (g !== selectedBagGender) return false;
      }

      if (activeTab === 'cosmetic') {
        if (selectedCosmeticType !== 'all') {
          const cType = getProductSubType(p);
          if (cType !== selectedCosmeticType) return false;
        }
        if (selectedCosmeticGender !== 'all') {
          const g = normalizePerfumeGender(p.specs?.gender);
          if (g !== selectedCosmeticGender) return false;
        }
      }

      if (q && !matchesProductSearch(p, q)) {
        return false;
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
  }, [
    products,
    activeTab,
    isClothesOrAccessoriesTab,
    isBagTab,
    selectedBrand,
    selectedShoeSize,
    shoeWideOnly,
    selectedClothesSize,
    selectedPerfumeGender,
    selectedPerfumeVolume,
    selectedSubType,
    selectedBagGender,
    selectedCosmeticType,
    selectedCosmeticGender,
    selectedPriceRange,
    searchQuery,
    sortBy,
    inStockOnly,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, safePage, itemsPerPage]);

  const paginationItems = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    if (safePage > 3) pages.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    if (safePage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedBrand !== 'all') count += 1;
    if (selectedPriceRange !== 'all') count += 1;
    if (sortBy !== 'newest') count += 1;
    if (inStockOnly) count += 1;
    if (activeTab === 'shoes' && selectedShoeSize !== 'all') count += 1;
    if (activeTab === 'shoes' && shoeWideOnly) count += 1;
    if (activeTab === 'clothes' && selectedClothesSize !== 'all') count += 1;
    if (activeTab === 'perfume' && selectedPerfumeGender !== 'all') count += 1;
    if (activeTab === 'perfume' && selectedPerfumeVolume !== 'all') count += 1;
    if (isClothesOrAccessoriesTab && selectedSubType !== 'all') count += 1;
    if (isBagTab && selectedBagGender !== 'all') count += 1;
    if (activeTab === 'cosmetic' && selectedCosmeticType !== 'all') count += 1;
    if (activeTab === 'cosmetic' && selectedCosmeticGender !== 'all') count += 1;
    return count;
  }, [
    selectedBrand,
    selectedPriceRange,
    sortBy,
    inStockOnly,
    activeTab,
    isClothesOrAccessoriesTab,
    isBagTab,
    selectedShoeSize,
    shoeWideOnly,
    selectedClothesSize,
    selectedPerfumeGender,
    selectedPerfumeVolume,
    selectedSubType,
    selectedBagGender,
    selectedCosmeticType,
    selectedCosmeticGender,
  ]);

  const wishlistedProducts = useMemo(() => {
    const idSet = new Set(wishlistIds);
    return products.filter((p) => idSet.has(p.id));
  }, [products, wishlistIds]);

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const recentlyViewedProducts = useMemo(() => {
    if (recentlyViewedIds.length === 0 || products.length === 0) return [];
    const byId = new Map<string, Product>();
    products.forEach((p) => {
      if (p.is_active !== false) byId.set(p.id, p);
    });
    return recentlyViewedIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, 6);
  }, [products, recentlyViewedIds]);

  const liveDeliveryNote = useMemo(() => {
    if (lang === 'en') {
      return (
        storeSettings.delivery_note_en?.trim() ||
        DEFAULT_STORE_SETTINGS.delivery_note_en ||
        ''
      );
    }
    if (lang === 'ar') {
      return (
        storeSettings.delivery_note_ar?.trim() ||
        DEFAULT_STORE_SETTINGS.delivery_note_ar ||
        ''
      );
    }
    return (
      storeSettings.delivery_note_ku?.trim() ||
      DEFAULT_STORE_SETTINGS.delivery_note_ku ||
      ''
    );
  }, [
    lang,
    storeSettings.delivery_note_ku,
    storeSettings.delivery_note_ar,
    storeSettings.delivery_note_en,
  ]);

  const compareProducts = useMemo(() => {
    const byId = new Map<string, Product>();
    products.forEach((p) => byId.set(p.id, p));
    return compareIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p)).slice(0, 2);
  }, [products, compareIds]);

  const compareSet = useMemo(() => new Set(compareIds), [compareIds]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  }, []);

  const handleToggleCompare = useCallback(
    (product: Product) => {
      if (compareIds.includes(product.id)) {
        setCompareIds((prev) => prev.filter((id) => id !== product.id));
        return;
      }
      if (compareIds.length >= 2) {
        setInfoToast(t.compareLimitToast);
        window.setTimeout(() => setInfoToast(null), 2400);
        return;
      }
      const next = [...compareIds, product.id];
      setCompareIds(next);
      if (next.length === 2) {
        setSelectedProduct(null);
        setPreselectedColor(undefined);
        setIsCompareOpen(true);
      }
    },
    [compareIds, t.compareLimitToast]
  );

  const handleRemoveCompare = useCallback(
    (productId: string) => {
      const next = compareIds.filter((id) => id !== productId);
      setCompareIds(next);
      if (next.length === 0) setIsCompareOpen(false);
    },
    [compareIds]
  );

  const openProductModal = useCallback((product: Product, colorName?: string) => {
    setSelectedProduct(product);
    setPreselectedColor(colorName?.trim() || undefined);
  }, []);

  const upsertCartItem = useCallback(
    (
      product: Product,
      selectedSize?: string,
      selectedColor?: string,
      selectedColorImage?: string
    ) => {
      if (product.stock_qty <= 0) return null;
      const normalizedSize = selectedSize?.trim() || undefined;
      const normalizedColor = selectedColor?.trim() || undefined;
      const normalizedColorImage = selectedColorImage?.trim() || undefined;

      setCart((prev) => {
        const existing = prev.find(
          (item) =>
            item.product.id === product.id &&
            item.selectedSize === normalizedSize &&
            item.selectedColor === normalizedColor
        );
        if (existing) {
          const nextQty = Math.min(product.stock_qty, existing.quantity + 1);
          return prev.map((item) =>
            item.product.id === product.id &&
            item.selectedSize === normalizedSize &&
            item.selectedColor === normalizedColor
              ? {
                  ...item,
                  product,
                  quantity: nextQty,
                  selectedColorImage: normalizedColorImage ?? item.selectedColorImage,
                }
              : item
          );
        }
        return [
          ...prev,
          {
            product,
            quantity: 1,
            selectedSize: normalizedSize,
            selectedColor: normalizedColor,
            selectedColorImage: normalizedColorImage,
          },
        ];
      });

      return { normalizedSize, normalizedColor };
    },
    []
  );

  const handleAddToCart = useCallback(
    (
      product: Product,
      selectedSize?: string,
      selectedColor?: string,
      selectedColorImage?: string
    ) => {
      const added = upsertCartItem(product, selectedSize, selectedColor, selectedColorImage);
      if (!added) return;

      const metaParts = [added.normalizedColor, added.normalizedSize].filter(Boolean);
      setAddedToast(
        metaParts.length > 0 ? `${product.name} (${metaParts.join(' • ')})` : product.name
      );
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setAddedToast(null);
        toastTimerRef.current = null;
      }, 4000);
    },
    [upsertCartItem]
  );

  const handleBuyNow = useCallback(
    (
      product: Product,
      selectedSize?: string,
      selectedColor?: string,
      selectedColorImage?: string
    ) => {
      const added = upsertCartItem(product, selectedSize, selectedColor, selectedColorImage);
      if (!added) return;

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setAddedToast(null);
      setCartInitialStep('checkout');
      setIsCartOpen(true);
    },
    [upsertCartItem]
  );

  const handleUpdateCartQty = (
    productId: string,
    selectedSize: string | undefined,
    selectedColor: string | undefined,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id !== productId ||
            item.selectedSize !== selectedSize ||
            item.selectedColor !== selectedColor
          ) {
            return item;
          }
          const next = item.quantity + delta;
          if (next <= 0) return null;
          return { ...item, quantity: Math.min(item.product.stock_qty || 99, next) };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveCartItem = (
    productId: string,
    selectedSize: string | undefined,
    selectedColor: string | undefined
  ) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.selectedSize === selectedSize &&
            item.selectedColor === selectedColor
          )
      )
    );
  };

  const resetAllFilters = () => {
    setActiveTab('all');
    setSelectedBrand('all');
    setSelectedShoeSize('all');
    setShoeWideOnly(false);
    setSelectedClothesSize('all');
    setSelectedPerfumeGender('all');
    setSelectedPerfumeVolume('all');
    setSelectedSubType('all');
    setSelectedBagGender('all');
    setSelectedCosmeticType('all');
    setSelectedCosmeticGender('all');
    setSelectedPriceRange('all');
    setSearchQuery('');
    setSortBy('newest');
    setInStockOnly(false);
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleToggleMobileSearch = useCallback(() => {
    setIsMobileSearchOpen((prev) => !prev);
  }, []);

  const handleCloseMobileSearch = useCallback(() => {
    setIsMobileSearchOpen(false);
  }, []);

  const handleViewAllSearchResults = useCallback(() => {
    setActiveTab('all');
    setSelectedBrand('all');
    setSelectedShoeSize('all');
    setSelectedPerfumeGender('all');
    setSelectedPerfumeVolume('all');
    setInStockOnly(false);
    setIsMobileSearchOpen(false);
    scrollToSection('catalog');
  }, [scrollToSection]);

  const handleCycleLang = useCallback(() => {
    setLang((prev) => (prev === 'ku' ? 'ar' : prev === 'ar' ? 'en' : 'ku'));
  }, []);

  const handleHeaderThemeToggle = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleOpenWishlist = useCallback(() => setIsWishlistOpen(true), []);
  const handleOpenCart = useCallback(() => {
    setCartInitialStep('bag');
    setIsCartOpen(true);
  }, []);
  const handleBrowseSize = useCallback(
    (size: string, category: 'clothes' | 'shoes') => {
      setSelectedProduct(null);
      setPreselectedColor(undefined);
      setActiveTab(category);
      setSelectedBrand('all');
      setSelectedSubType('all');
      setSelectedPriceRange('all');
      setSearchQuery('');
      if (category === 'clothes') {
        setSelectedClothesSize(size);
      } else {
        setSelectedShoeSize(size);
        setShoeWideOnly(false);
      }
      window.setTimeout(() => {
        scrollToSection('catalog');
      }, 60);
    },
    [scrollToSection]
  );
  const handleOpenMobileSettings = useCallback(() => setIsMobileSettingsOpen(true), []);
  const handleScrollHome = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const handleBrowseCategories = useCallback(() => {
    scrollToSection(
      storeSettings.show_categories_section !== false ? 'categories' : 'catalog'
    );
  }, [scrollToSection, storeSettings.show_categories_section]);
  const handleSelectHeaderTab = useCallback(
    (tab: FilterTab) => {
      setActiveTab(tab);
      scrollToSection('catalog');
    },
    [scrollToSection]
  );

  const handlePageChange = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
    scrollToSection('catalog');
  };

  const handleSlideImageError = (idx: 0 | 1 | 2) => {
    const slideNum = (idx + 1) as 1 | 2 | 3;
    const fallback = HERO_SLIDE_FALLBACKS[slideNum];
    setHeroSlideUrls((prev) => {
      if (prev[idx] === fallback) return prev;
      const next: [string, string, string] = [...prev];
      next[idx] = fallback;
      return next;
    });
  };

  const effectiveSlideIdx = activeHeroIndices.includes(heroSlideIdx as 0 | 1 | 2)
    ? (heroSlideIdx as 0 | 1 | 2)
    : activeHeroIndices[0];
  const activeSlideNum = (effectiveSlideIdx + 1) as 1 | 2 | 3;
  const activeSlideMeta = storeSettings.hero_slides?.[activeSlideNum];
  const slideLinkTarget = activeSlideMeta?.link_category;
  const hasSlideLink = Boolean(slideLinkTarget && slideLinkTarget !== 'none');

  const stepHeroSlide = (direction: 1 | -1) => {
    if (activeHeroIndices.length <= 1) return;
    const currentEffective = activeHeroIndices.includes(heroSlideIdx as 0 | 1 | 2)
      ? (heroSlideIdx as 0 | 1 | 2)
      : activeHeroIndices[0];
    const pos = activeHeroIndices.indexOf(currentEffective);
    const targetPos =
      pos === -1
        ? 0
        : (pos + direction + activeHeroIndices.length) % activeHeroIndices.length;
    setHeroSlideDir(direction);
    setHeroSlideIdx(activeHeroIndices[targetPos]);
    setHeroInteractionTick((n) => n + 1);
  };

  const selectHeroSlide = (targetIdx: 0 | 1 | 2) => {
    setHeroSlideDir(targetIdx >= effectiveSlideIdx ? 1 : -1);
    setHeroSlideIdx(targetIdx);
    setHeroInteractionTick((n) => n + 1);
  };

  const handleSlideClick = () => {
    if (heroDidSwipeRef.current) {
      heroDidSwipeRef.current = false;
      return;
    }
    if (!hasSlideLink || !slideLinkTarget || slideLinkTarget === 'none') return;
    setActiveTab(slideLinkTarget);
    scrollToSection('catalog');
  };

  const DirectionChevron = isRtl ? ChevronLeft : ChevronRight;

  const liveWhatsAppUrl = buildWhatsAppUrl(storeSettings.whatsapp_number);
  const liveInstagramUrl = storeSettings.instagram_url || STORE_CONFIG.INSTAGRAM_URL;
  const liveMapsUrl = storeSettings.maps_url || STORE_CONFIG.FOOTER_MAPS_URL;
  const liveWorkingHours = storeSettings.working_hours || t.workingHours;

  const currentSectionTitle =
    activeTab === 'all'
      ? t.collectionTitle
      : activeTab === 'offers'
      ? t.offers
      : getCategoryLabel(activeTab, lang, resolvedCategories);

  return (
    <div
      id="top"
      dir={t.dir}
      className="min-h-screen bg-[#F3F4F6] text-[#111111] transition-colors duration-200 dark:bg-[#09090B] dark:text-white"
    >
      <SeasonalParticles mode={storeSettings.seasonal_effect} theme={theme} />
      <StorefrontHeader
        t={t}
        lang={lang}
        isRtl={isRtl}
        theme={theme}
        activeTab={activeTab}
        categories={resolvedCategories}
        searchQuery={searchQuery}
        isMobileSearchOpen={isMobileSearchOpen}
        wishlistCount={wishlistIds.length}
        totalCartItems={totalCartItems}
        logoUrl={storeSettings.logo_url}
        logoUpdatedAt={storeSettings.logo_updated_at}
        products={products}
        onSearchChange={setSearchQuery}
        onToggleMobileSearch={handleToggleMobileSearch}
        onCloseMobileSearch={handleCloseMobileSearch}
        onSetLang={setLang}
        onCycleLang={handleCycleLang}
        onToggleTheme={handleHeaderThemeToggle}
        onOpenWishlist={handleOpenWishlist}
        onOpenCart={handleOpenCart}
        onSelectTab={handleSelectHeaderTab}
        onSelectProduct={setSelectedProduct}
        onViewAllResults={handleViewAllSearchResults}
      />

      <main className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 md:pt-[108px]">
        {/* Pulsing TikTok LIVE Top Banner (only when is_tiktok_live is ON) */}
        {(() => {
          const isLive = Boolean(storeSettings.is_tiktok_live);
          if (!isLive || isLiveBannerDismissed) return null;
          const rawTikTok = storeSettings.tiktok_url?.trim() || '';
          const safeTikTokUrl = /^https?:\/\//i.test(rawTikTok) ? rawTikTok : '';
          const liveMsg =
            lang === 'en'
              ? storeSettings.live_message_en?.trim() ||
                DEFAULT_STORE_SETTINGS.live_message_en ||
                ''
              : lang === 'ar'
              ? storeSettings.live_message_ar?.trim() ||
                DEFAULT_STORE_SETTINGS.live_message_ar ||
                ''
              : storeSettings.live_message_ku?.trim() ||
                DEFAULT_STORE_SETTINGS.live_message_ku ||
                '';

          return (
            <div className="mt-2 sm:mt-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DC2626]/40 bg-[#111111] px-3.5 py-2.5 text-white shadow-lg dark:border-[#EF4444]/45 dark:bg-[#191113]">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    dir="ltr"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#DC2626] px-2.5 py-1 text-[10px] font-bold tracking-wider text-white"
                  >
                    <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                    <span>LIVE</span>
                  </span>
                  <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-white sm:text-[13px]">
                    {liveMsg}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {safeTikTokUrl && (
                    <a
                      href={safeTikTokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#111111] transition-transform hover:scale-[1.02] active:scale-95"
                    >
                      <TikTokIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.watchLiveBtn}</span>
                      {isRtl ? (
                        <ArrowLeft className="h-3 w-3 shrink-0" />
                      ) : (
                        <ArrowRight className="h-3 w-3 shrink-0" />
                      )}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsLiveBannerDismissed(true)}
                    aria-label="Close"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Clean Pure-Image 3-Slide Hero Banner (Balanced Aspect Ratio, No Cropping) */}
        <section
          aria-label="Hero Carousel"
          onMouseEnter={() => setIsHeroPaused(true)}
          onMouseLeave={() => setIsHeroPaused(false)}
          className="mt-2 sm:mt-3"
        >
          <div
            onClick={handleSlideClick}
            onTouchStart={(e) => {
              const touch = e.touches[0];
              if (!touch) return;
              heroTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
              heroDidSwipeRef.current = false;
              setIsHeroPaused(true);
            }}
            onTouchMove={(e) => {
              if (!heroTouchStartRef.current || activeHeroIndices.length <= 1) return;
              const touch = e.touches[0];
              if (!touch) return;
              const dx = touch.clientX - heroTouchStartRef.current.x;
              const dy = touch.clientY - heroTouchStartRef.current.y;
              if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
                setHeroDragX(Math.max(-96, Math.min(96, dx * 0.45)));
              }
            }}
            onTouchEnd={(e) => {
              if (!heroTouchStartRef.current) return;
              const touch = e.changedTouches[0];
              const dx = touch ? touch.clientX - heroTouchStartRef.current.x : 0;
              const dy = touch ? touch.clientY - heroTouchStartRef.current.y : 0;
              if (
                activeHeroIndices.length > 1 &&
                Math.abs(dx) > 40 &&
                Math.abs(dx) > Math.abs(dy)
              ) {
                heroDidSwipeRef.current = true;
                stepHeroSlide(dx < 0 ? 1 : -1);
              }
              heroTouchStartRef.current = null;
              setHeroDragX(0);
              setIsHeroPaused(false);
            }}
            onTouchCancel={() => {
              heroTouchStartRef.current = null;
              setHeroDragX(0);
              setIsHeroPaused(false);
            }}
            className={`touch-pan-y group relative aspect-[16/10] w-full max-h-[480px] select-none overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#EFEFF1] sm:aspect-[16/9] md:aspect-[2.1/1] dark:border-[#27272A] dark:bg-[#141417] ${
              !isLoadingSettings && hasSlideLink ? 'cursor-pointer' : ''
            }`}
          >
            {isLoadingSettings ? (
              <div className="h-full w-full animate-pulse bg-zinc-200 dark:bg-zinc-800" />
            ) : (
              <>
                <motion.div
                  animate={{ x: heroDragX }}
                  transition={{ duration: heroDragX === 0 ? 0.22 : 0, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  <AnimatePresence mode="wait" custom={heroSlideDir}>
                    <motion.div
                      key={`hero-slide-${effectiveSlideIdx}`}
                      custom={heroSlideDir}
                      initial={{ opacity: 0.45, x: heroSlideDir * 28 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0.45, x: heroSlideDir * -28 }}
                      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0"
                    >
                      <img
                        src={heroSlideUrls[effectiveSlideIdx]}
                        alt={`Mustafa Brand Banner ${activeSlideNum}`}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        decoding="async"
                        onError={() => handleSlideImageError(effectiveSlideIdx)}
                        className="h-full w-full object-cover object-center"
                      />
                    </motion.div>
                  </AnimatePresence>
                </motion.div>

                {/* Optional Subtle Caption ONLY if explicitly entered in /admin */}
                {activeSlideMeta?.caption?.trim() && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-4">
                    <span className="rounded-full bg-[#111111]/85 px-3.5 py-1 text-[11px] font-medium text-white">
                      {activeSlideMeta.caption.trim()}
                    </span>
                  </div>
                )}

                {/* Subtle Desktop Prev/Next Arrows on Hover */}
                {activeHeroIndices.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepHeroSlide(-1);
                      }}
                      aria-label="Previous slide"
                      className="absolute top-1/2 left-3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#111111] opacity-0 transition-all group-hover:opacity-100 hover:bg-white sm:flex dark:bg-[#111114]/95 dark:text-white dark:hover:bg-[#111114]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stepHeroSlide(1);
                      }}
                      aria-label="Next slide"
                      className="absolute top-1/2 right-3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#111111] opacity-0 transition-all group-hover:opacity-100 hover:bg-white sm:flex dark:bg-[#111114]/95 dark:text-white dark:hover:bg-[#111114]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          {/* 3 Clean Indicator Dots Centered Below */}
          {!isLoadingSettings && activeHeroIndices.length > 1 && (
            <div className="mt-2.5 flex items-center justify-center gap-2">
              {activeHeroIndices.map((idx) => (
                <button
                  key={`hero-dot-${idx}`}
                  type="button"
                  onClick={() => selectHeroSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-200 ${
                    effectiveSlideIdx === idx
                      ? 'w-5 bg-[#111111] dark:bg-white'
                      : 'w-2 bg-[#D4D4D8] hover:bg-[#A1A1AA] dark:bg-[#27272A] dark:hover:bg-[#52525B]'
                  }`}
                />
              ))}
            </div>
          )}
        </section>

        {/* High-Contrast Editorial Special Discounts Banner (Shown only when discounted items exist) */}
        {features.show_discounts && discountedProducts.length > 0 && (
          <section aria-label={t.specialOffersTitle} className="mt-4 sm:mt-6">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#111114] via-[#1C1C22] to-[#111114] p-4 text-white shadow-md sm:p-6 dark:from-white dark:via-zinc-100 dark:to-white dark:text-[#111114]">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -top-16 h-48 w-48 rounded-full bg-[#DC2626]/20 blur-3xl dark:bg-[#DC2626]/12 ${
                  isRtl ? '-left-16' : '-right-16'
                }`}
              />

              <div className="relative flex flex-col gap-3.5 sm:gap-4">
                {/* Balanced Top Row */}
                <div className="flex w-full flex-row items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex min-w-0 flex-1 flex-col items-start text-start">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#FCA5A5] dark:text-[#DC2626]">
                      <Tag className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{t.specialOffersTitle}</span>
                    </span>

                    <h2 className="font-luxury mt-0.5 whitespace-nowrap text-lg font-bold leading-tight tracking-tight sm:text-3xl">
                      {maxDiscountPct > 0
                        ? t.offersHeadline(maxDiscountPct)
                        : t.specialOffersTitle}
                    </h2>

                    <p className="mt-0.5 text-[11px] font-medium text-zinc-300 sm:text-sm dark:text-zinc-600">
                      {t.offersCountLine(formatNumber(discountedProducts.length))}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('offers');
                      scrollToSection('catalog');
                    }}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#111114] transition-colors hover:bg-zinc-200 whitespace-nowrap sm:min-h-[38px] sm:gap-1.5 sm:px-5 sm:py-2 sm:text-xs dark:bg-[#111114] dark:text-white dark:hover:bg-zinc-800"
                  >
                    <span>{t.viewOffers}</span>
                    <DirectionChevron className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Adaptive Discounted Product Preview Cards (1 = Full Spotlight, 2 = 2-col, 3+ = 3-col) */}
                {discountedProducts.length === 1 ? (
                  (() => {
                    const item = discountedProducts[0];
                    const pct = getDiscountPercent(item.price, item.discount_price);
                    const salePrice = getEffectivePrice(item);
                    const hasPhoto = Boolean(item.image_url && item.image_url.trim());

                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        aria-label={item.name}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl bg-white p-3 text-start text-[#111114] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 dark:bg-[#F4F4F5] dark:ring-1 dark:ring-zinc-200"
                      >
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white sm:h-20 sm:w-20 dark:bg-[#F4F4F5]">
                          {hasPhoto ? (
                            <img
                              src={item.image_url!}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-contain brightness-[1.05] mix-blend-multiply transition-transform duration-200 group-hover:scale-105 dark:brightness-100"
                            />
                          ) : (
                            <BrandMonogramMark className="h-8 w-10 text-[#111114]/45" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            dir="ltr"
                            className={`w-full truncate text-sm font-bold text-[#111114] sm:text-base ${
                              isRtl ? 'text-right' : 'text-left'
                            }`}
                          >
                            {item.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-baseline gap-2">
                            <span
                              dir="ltr"
                              className="font-tabular text-sm font-extrabold text-[#111114] sm:text-base"
                            >
                              {formatIQD(salePrice, lang)}
                            </span>
                            <span
                              dir="ltr"
                              className="font-tabular text-xs font-medium text-[#111114] line-through opacity-50"
                            >
                              {formatIQD(item.price, lang)}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {pct > 0 && (
                            <span
                              dir="ltr"
                              className="rounded-lg bg-[#DC2626] px-2.5 py-1 font-tabular text-xs font-bold leading-none text-white shadow-xs sm:text-sm"
                            >
                              -{pct}%
                            </span>
                          )}
                          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-[#111114] transition-transform duration-200 group-hover:scale-105">
                            <DirectionChevron className="h-4 w-4" />
                          </span>
                        </div>
                      </button>
                    );
                  })()
                ) : (
                  <div
                    className={`grid gap-2.5 ${
                      discountedProducts.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                    }`}
                  >
                    {discountedProducts.slice(0, 3).map((item) => {
                      const pct = getDiscountPercent(item.price, item.discount_price);
                      const salePrice = getEffectivePrice(item);
                      const hasPhoto = Boolean(item.image_url && item.image_url.trim());

                      return (
                        <button
                          key={`offer-preview-${item.id}`}
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          aria-label={item.name}
                          className="group relative flex flex-col items-start overflow-hidden rounded-xl bg-white p-2 text-start text-[#111114] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:p-2.5 dark:bg-[#F4F4F5] dark:ring-1 dark:ring-zinc-200"
                        >
                          {pct > 0 && (
                            <span
                              dir="ltr"
                              className={`absolute top-1.5 z-10 rounded-md bg-[#DC2626] px-1.5 py-0.5 font-tabular text-[10px] font-bold leading-none text-white shadow-xs ${
                                isRtl ? 'right-1.5' : 'left-1.5'
                              }`}
                            >
                              -{pct}%
                            </span>
                          )}

                          <div className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg bg-white sm:h-24 dark:bg-[#F4F4F5]">
                            {hasPhoto ? (
                              <img
                                src={item.image_url!}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-contain brightness-[1.05] mix-blend-multiply transition-transform duration-200 group-hover:scale-105 dark:brightness-100"
                              />
                            ) : (
                              <BrandMonogramMark className="h-7 w-9 text-[#111114]/45" />
                            )}
                          </div>

                          <p
                            dir="ltr"
                            className={`mt-1.5 w-full truncate text-[11px] font-bold text-[#111114] sm:text-xs ${
                              isRtl ? 'text-right' : 'text-left'
                            }`}
                          >
                            {item.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            <span
                              dir="ltr"
                              className="font-tabular text-[11px] font-extrabold text-[#DC2626] sm:text-xs"
                            >
                              {formatIQD(salePrice, lang)}
                            </span>
                            <span
                              dir="ltr"
                              className="font-tabular text-[11px] font-medium text-[#111114] line-through opacity-50"
                            >
                              {formatIQD(item.price, lang)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Shop by Category: Unified SHEIN-Style 5-Column Circular Grid */}
        {storeSettings.show_categories_section !== false && (
          <section id="categories" aria-label={t.shopByCategory} className="mt-7 scroll-mt-20 sm:mt-9 md:scroll-mt-28">
            <div className="mb-4 flex items-center gap-4 sm:mb-5">
              <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
              <h2 className="font-luxury text-lg font-bold tracking-tight text-[#111111] dark:text-white sm:text-2xl whitespace-nowrap">
                {t.shopByCategory}
              </h2>
              <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
            </div>

            <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-x-2 gap-y-3.5 sm:gap-x-5 sm:gap-y-5">
              {resolvedCategories.map((cat) => {
                const isSelected = activeTab === cat.key;
                const catLabel = getCategoryLabel(cat.key, lang, resolvedCategories);
                const catImg = getResolvedCategoryImage(cat.key, storeSettings);
                const initialChar = (catLabel || cat.key).trim().charAt(0).toUpperCase();

                return (
                  <button
                    key={`cat-circle-${cat.key}`}
                    type="button"
                    onClick={() => {
                      setActiveTab(cat.key);
                      scrollToSection('catalog');
                    }}
                    className="group flex w-[18%] min-w-[56px] flex-col items-center text-center focus:outline-none sm:w-24"
                  >
                    <div
                      className={`mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border bg-white shadow-sm transition-all duration-200 sm:h-20 sm:w-20 dark:bg-[#F4F4F5] ${
                        isLoadingSettings ? 'p-0' : 'p-1.5'
                      } ${
                        isSelected
                          ? 'border-[#111111] ring-2 ring-[#111111] ring-offset-2 ring-offset-[#F3F4F6] dark:border-white dark:ring-white dark:ring-offset-[#09090B]'
                          : 'border-zinc-200 group-hover:border-zinc-400 dark:border-zinc-700 dark:group-hover:border-zinc-400'
                      }`}
                    >
                      {isLoadingSettings ? (
                        <div className="h-full w-full animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
                      ) : catImg ? (
                        <img
                          src={catImg}
                          alt={catLabel}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain brightness-[1.05] mix-blend-multiply transition-transform duration-200 group-hover:scale-105 dark:brightness-100"
                        />
                      ) : (
                        <span className="font-luxury text-lg font-bold text-[#111114] sm:text-2xl">
                          {initialChar}
                        </span>
                      )}
                    </div>

                    <span
                      className={`mt-1.5 w-full text-center text-[11px] font-semibold leading-tight sm:text-sm ${
                        isSelected
                          ? 'text-[#111111] dark:text-white'
                          : 'text-[#3F3F46] group-hover:text-[#111111] dark:text-zinc-300 dark:group-hover:text-white'
                      }`}
                    >
                      {catLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* New Arrivals Showcase (4 Newest In-Stock Items With Photos, Home View Only) */}
        {features.show_new_arrivals &&
          activeTab === 'all' &&
          !searchQuery.trim() &&
          (loading || newArrivalProducts.length > 0) && (
            <section id="new-arrivals" aria-label={t.newArrivalsTitle} className="mt-7 sm:mt-10">
              <div className="mb-3 flex items-center gap-4">
                <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
                <h2 className="font-luxury text-lg font-bold tracking-tight text-[#111111] dark:text-white sm:text-2xl whitespace-nowrap">
                  {t.newArrivalsTitle}
                </h2>
                <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
              </div>

              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => scrollToSection('catalog')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#52525B] transition-colors hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white whitespace-nowrap"
                >
                  <span>{t.viewAll}</span>
                  <DirectionChevron className="h-3.5 w-3.5" />
                </button>
              </div>

              {loading ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={`na-skel-${idx}`}
                      className="skeleton-shimmer overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#141417]"
                    >
                      <div className="aspect-square w-full bg-white dark:bg-[#F4F4F5]" />
                      <div className="space-y-2.5 p-2.5 sm:p-3">
                        <div className="h-4 w-1/2 rounded bg-[#E4E4E7] dark:bg-[#27272A]" />
                        <div className="h-3 w-3/4 rounded bg-[#E4E4E7] dark:bg-[#27272A]" />
                        <div className="h-9 w-full rounded-full bg-[#E4E4E7] dark:bg-[#27272A]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                  {newArrivalProducts.map((product) => (
                    <ProductCard
                      key={`na-${product.id}`}
                      product={product}
                      categories={resolvedCategories}
                      lang={lang}
                      isWishlisted={wishlistSet.has(product.id)}
                      onSelect={openProductModal}
                      onAddToCart={handleAddToCart}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

        {/* Main 4-Column Product Grid (Centered Line-Flanked Title + Single Slim Filter Button) */}
        <section id="catalog" className="scroll-mt-20 py-7 sm:py-10 md:scroll-mt-28">
          <div className="mb-3 flex items-center gap-4">
            <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
            <h2 className="font-luxury text-lg font-bold tracking-tight text-[#111111] dark:text-white sm:text-2xl whitespace-nowrap">
              {currentSectionTitle}
            </h2>
            <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-tabular text-xs font-medium text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                {t.itemsShown(filteredProducts.length)}
              </span>
              {(activeTab !== 'all' || activeFilterCount > 0 || searchQuery.trim()) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:text-white whitespace-nowrap"
                >
                  <X className="h-3 w-3" />
                  <span>{t.clearFilters}</span>
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {features.smart_finder && (
                <button
                  type="button"
                  onClick={() => setIsFinderOpen(true)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[#111111]/15 bg-[#111111] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] dark:border-white/15 dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.helpMeChoose}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(true)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-1.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:hover:border-white whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{t.filterShort}</span>
                {activeFilterCount > 0 && (
                  <span className="font-tabular flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold text-white dark:bg-white dark:text-[#09090B]">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Compact Scrollable Sub-Type Filter Pills for Clothes, Accessories & Cosmetic */}
          {(isClothesOrAccessoriesTab || activeTab === 'cosmetic') &&
            activeCategorySubTypes.length > 0 && (
              <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() =>
                    activeTab === 'cosmetic'
                      ? setSelectedCosmeticType('all')
                      : setSelectedSubType('all')
                  }
                  className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                    (activeTab === 'cosmetic' ? selectedCosmeticType : selectedSubType) === 'all'
                      ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                      : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                  }`}
                >
                  {t.cosmeticAllTypes}
                </button>
                {activeCategorySubTypes.map((st) => {
                  const isActive =
                    (activeTab === 'cosmetic' ? selectedCosmeticType : selectedSubType) === st;
                  return (
                    <button
                      key={`inline-subtype-${activeTab}-${st}`}
                      type="button"
                      onClick={() =>
                        activeTab === 'cosmetic'
                          ? setSelectedCosmeticType(isActive ? 'all' : st)
                          : setSelectedSubType(isActive ? 'all' : st)
                      }
                      className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                          : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            )}

          {/* Dynamic Clothing Size Filter Pills right below Sub-Type bar */}
          {activeTab === 'clothes' && dynamicClothesSizes.length > 0 && (
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                {t.clothesSizeLabel}:
              </span>
              <button
                type="button"
                onClick={() => setSelectedClothesSize('all')}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  selectedClothesSize === 'all'
                    ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                    : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                }`}
              >
                {t.allSizes}
              </button>
              {dynamicClothesSizes.map((sz) => {
                const isActive = selectedClothesSize === sz;
                return (
                  <button
                    key={`inline-clothes-sz-${sz}`}
                    type="button"
                    dir="ltr"
                    onClick={() => setSelectedClothesSize(isActive ? 'all' : sz)}
                    className={`min-h-[32px] min-w-[38px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                        : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          )}

          {/* Optional Inline Shoe Size + Extra Wide Filter Pills when shoes has Extra Wide items */}
          {activeTab === 'shoes' && hasExtraWideShoes && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => {
                  setSelectedShoeSize('all');
                  setShoeWideOnly(false);
                }}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  selectedShoeSize === 'all' && !shoeWideOnly
                    ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                    : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                }`}
              >
                {t.allSizes}
              </button>
              <button
                type="button"
                onClick={() => setShoeWideOnly((prev) => !prev)}
                className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  shoeWideOnly
                    ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-[#09090B]'
                    : 'border-amber-500/45 bg-amber-50 text-amber-900 hover:border-amber-600 dark:border-amber-400/35 dark:bg-amber-950/35 dark:text-amber-200 dark:hover:border-amber-300'
                }`}
              >
                {t.extraWideFilterLabel}
              </button>
              {dynamicShoeSizes.map((size) => {
                const isActive = selectedShoeSize === size;
                return (
                  <button
                    key={`inline-shoe-sz-${size}`}
                    type="button"
                    dir="ltr"
                    onClick={() => setSelectedShoeSize(isActive ? 'all' : size)}
                    className={`min-h-[32px] min-w-[38px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                        : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          )}

          {/* 4-Column Desktop / 2-Column Mobile Grid */}
          <div className="mt-5">
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                {Array.from({ length: itemsPerPage }).map((_, idx) => (
                  <div
                    key={idx}
                    className="skeleton-shimmer overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#141417]"
                  >
                    <div className="aspect-square w-full bg-white dark:bg-[#F4F4F5]" />
                    <div className="space-y-2.5 p-2.5 sm:p-3">
                      <div className="h-4 w-1/2 rounded bg-[#E4E4E7] dark:bg-[#27272A]" />
                      <div className="h-3 w-3/4 rounded bg-[#E4E4E7] dark:bg-[#27272A]" />
                      <div className="h-9 w-full rounded-full bg-[#E4E4E7] dark:bg-[#27272A]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#E4E4E7] bg-white px-6 py-14 text-center dark:border-[#27272A] dark:bg-[#141417]">
                {products.length > 0 &&
                (activeTab !== 'all' ||
                  activeFilterCount > 0 ||
                  searchQuery.trim()) ? (
                  <>
                    <p className="text-base font-bold">{t.emptyFilterTitle}</p>
                    <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      {t.emptyFilterDesc}
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-5 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#09090B]"
                    >
                      {t.clearFilters}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mx-auto max-w-md text-sm font-medium leading-relaxed">
                      {t.emptyStoreMsg}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <a
                        href={liveWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#09090B]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>{t.whatsappContact}</span>
                      </a>
                      <InstagramButton label={t.instagram} href={liveInstagramUrl} />
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categories={resolvedCategories}
                      lang={lang}
                      isWishlisted={wishlistSet.has(product.id)}
                      onSelect={openProductModal}
                      onAddToCart={handleAddToCart}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>

                {/* ONE Sleek Compact Pagination Row (< 1 2 3 >) */}
                {totalPages > 1 && (
                  <div className="mt-9 flex justify-center">
                    <nav
                      aria-label="Pagination"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2 py-1.5 shadow-xs dark:border-[#27272A] dark:bg-[#141417]"
                    >
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => handlePageChange(safePage - 1)}
                        aria-label={t.prevPage}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#EFEFF1] disabled:cursor-not-allowed disabled:opacity-35 dark:text-white dark:hover:bg-[#27272A]"
                      >
                        {isRtl ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronLeft className="h-4 w-4" />
                        )}
                      </button>

                      {paginationItems.map((item, idx) =>
                        item === 'ellipsis' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-1.5 font-tabular text-xs text-[#71717A] dark:text-[#A1A1AA]"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={`page-${item}`}
                            type="button"
                            onClick={() => handlePageChange(item)}
                            className={`flex h-8 min-w-[32px] items-center justify-center rounded-full px-2 font-tabular text-xs font-semibold transition-colors ${
                              safePage === item
                                ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                                : 'text-[#52525B] hover:bg-[#EFEFF1] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:bg-[#27272A] dark:hover:text-white'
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
                        aria-label={t.nextPage}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#EFEFF1] disabled:cursor-not-allowed disabled:opacity-35 dark:text-white dark:hover:bg-[#27272A]"
                      >
                        {isRtl ? (
                          <ChevronLeft className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    </nav>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Compact Recently Viewed Strip (ONLY when 2+ products have been viewed) */}
        {features.recently_viewed && recentlyViewedProducts.length >= 2 && (
          <section
            aria-label={t.recentlyViewedTitle}
            className="border-t border-[#E4E4E7] py-6 dark:border-[#27272A]"
          >
            <div className="mb-3 flex items-center gap-3">
              <h2 className="font-luxury text-sm font-bold tracking-tight text-[#111111] dark:text-white whitespace-nowrap sm:text-base">
                {t.recentlyViewedTitle}
              </h2>
              <span className="h-px flex-1 bg-[#E4E4E7] dark:bg-[#27272A]" />
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {recentlyViewedProducts.map((item) => (
                <button
                  key={`rv-${item.id}`}
                  type="button"
                  onClick={() => openProductModal(item)}
                  className="group flex w-28 shrink-0 flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-1.5 text-left transition-all hover:border-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:hover:border-white sm:w-32"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-white p-1 dark:bg-[#F4F4F5]">
                    <MonogramImage
                      key={`rv-img-${item.id}-${item.image_url ?? ''}`}
                      imgKey={`rv-img-${item.id}-${item.image_url ?? ''}`}
                      src={item.image_url}
                      alt={item.name}
                      brand={item.brand}
                      category={item.category}
                      lang={lang}
                      fit="contain"
                      className="h-full w-full"
                      imgClassName="mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                  <p
                    dir="ltr"
                    className="mt-1.5 truncate px-0.5 font-latin text-[11px] font-medium text-[#111111] text-left dark:text-white"
                  >
                    {item.name}
                  </p>
                  <span
                    dir="ltr"
                    className="px-0.5 font-tabular text-[11px] font-bold text-[#52525B] text-left dark:text-[#A1A1AA]"
                  >
                    {formatIQD(getEffectivePrice(item), lang)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Ultra-Simple 3-Step Order Guide Strip */}
      <section className="border-t border-zinc-200/80 bg-[#FAFAFB] py-3.5 dark:border-zinc-800/80 dark:bg-[#0D0D10]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-2.5 gap-y-2 px-4 text-[11px] font-semibold text-[#3F3F46] dark:text-[#D4D4D8] sm:gap-x-4 sm:text-xs">
          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 shadow-2xs dark:border-zinc-800 dark:bg-[#141417]">
            {t.howToOrderStep1}
          </span>
          {isRtl ? (
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
          ) : (
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
          )}
          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 shadow-2xs dark:border-zinc-800 dark:bg-[#141417]">
            {t.howToOrderStep2}
          </span>
          {isRtl ? (
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
          ) : (
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
          )}
          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 shadow-2xs dark:border-zinc-800 dark:bg-[#141417]">
            {t.howToOrderStep3}
          </span>
        </div>
      </section>

      {/* Ultra-Slim Theme-Matched Footer */}
      <footer className="border-t border-zinc-200 bg-white pt-5 pb-6 text-[#111111] dark:border-zinc-800 dark:bg-[#111114] dark:text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 text-center sm:px-6">
          <StoreLogo
            size="sm"
            logoUrl={storeSettings.logo_url}
            cacheBust={storeSettings.logo_updated_at}
          />

          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{liveWorkingHours}</span>
          </p>

          {/* Sleek Compact Social & Contact Pill Buttons */}
          <div className="mt-3.5 flex w-full max-w-xl flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            <a
              href={liveMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-[#F4F4F5] px-3.5 py-1 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white whitespace-nowrap shrink-0 sm:px-4"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>{t.mapsShort}</span>
            </a>

            <a
              href={liveInstagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-[#F4F4F5] px-3.5 py-1 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white whitespace-nowrap shrink-0 sm:px-4"
            >
              <InstagramIcon className="h-3.5 w-3.5 shrink-0" />
              <span dir="ltr" className="font-latin">Instagram</span>
            </a>

            {(() => {
              const rawTikTok = storeSettings.tiktok_url?.trim() || '';
              if (!/^https?:\/\//i.test(rawTikTok)) return null;
              return (
                <a
                  href={rawTikTok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-[#F4F4F5] px-3.5 py-1 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white whitespace-nowrap shrink-0 sm:px-4"
                >
                  <TikTokIcon className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="font-latin">TikTok</span>
                </a>
              );
            })()}

            <a
              href={liveWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:border-[#27272A] hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap shrink-0 sm:px-4"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{t.whatsappContact}</span>
            </a>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {(() => {
              const rawChannel = storeSettings.live_notify_channel_url?.trim() || '';
              if (!/^https?:\/\//i.test(rawChannel)) return null;
              return (
                <a
                  href={rawChannel}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-[#F4F4F5] px-3.5 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white whitespace-nowrap"
                >
                  <Bell className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.notifyLiveChannelBtn}</span>
                </a>
              );
            })()}

            <button
              type="button"
              onClick={() => setIsDeliveryInfoOpen(true)}
              className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-[#F4F4F5] px-3.5 py-1 text-[11px] font-medium text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white whitespace-nowrap"
            >
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>{t.deliveryInfoBtn}</span>
            </button>
          </div>

          <span
            dir="ltr"
            onClick={handleCopyrightTap}
            className="mt-3.5 select-none font-tabular text-[11px] text-[#71717A] dark:text-[#A1A1AA]"
          >
            © 2026 Mustafa Brand
          </span>
        </div>
      </footer>

      <MobileBottomBar
        t={t}
        totalCartItems={totalCartItems}
        wishlistCount={wishlistIds.length}
        onScrollHome={handleScrollHome}
        onBrowse={handleBrowseCategories}
        onOpenCart={handleOpenCart}
        onOpenWishlist={handleOpenWishlist}
        onOpenSettings={handleOpenMobileSettings}
      />

      {/* Filter & Sort Drawer (Bottom sheet on Mobile / Slide-over on Desktop) */}
      <AnimatePresence>
        {isFilterDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              aria-label={t.filterAndSort}
              className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-3xl border-t border-[#E4E4E7] bg-white text-[#111111] shadow-2xl dark:border-[#27272A] dark:bg-[#141417] dark:text-white md:inset-y-0 md:max-h-none md:w-full md:max-w-sm md:rounded-none md:border-t-0 ${
                isRtl
                  ? 'md:left-0 md:right-auto md:border-r'
                  : 'md:right-0 md:left-auto md:border-l'
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4 dark:border-[#27272A]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  <h3 className="text-sm font-bold">{t.filterAndSort}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] dark:border-[#27272A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {/* Category Selector */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                    {t.categoryLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('all')}
                      className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                        activeTab === 'all'
                          ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                          : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {t.all}
                    </button>
                    {resolvedCategories.map((cat) => (
                      <button
                        key={`drawer-cat-${cat.key}`}
                        type="button"
                        onClick={() => setActiveTab(cat.key)}
                        className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                          activeTab === cat.key
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {getCategoryLabel(cat.key, lang, resolvedCategories)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setActiveTab('offers')}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                        activeTab === 'offers'
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#DC2626]/30 bg-[#EFEFF1] text-[#DC2626] dark:bg-[#09090B] dark:text-red-400'
                      }`}
                    >
                      <Tag className="h-3 w-3" />
                      <span>{t.offers}</span>
                    </button>
                  </div>
                </div>

                {/* Sort Select */}
                <div>
                  <label
                    htmlFor="drawer-sort"
                    className="mb-2 block text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]"
                  >
                    {t.sortLabel}
                  </label>
                  <select
                    id="drawer-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="min-h-[40px] w-full rounded-xl border border-[#E4E4E7] bg-[#EFEFF1] px-3.5 py-2 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:focus:border-white"
                  >
                    <option value="newest">{t.sortNewest}</option>
                    <option value="discounts">{t.sortDiscounts}</option>
                    <option value="price_asc">{t.sortPriceAsc}</option>
                    <option value="price_desc">{t.sortPriceDesc}</option>
                  </select>
                </div>

                {/* Brand Select */}
                <div>
                  <label
                    htmlFor="drawer-brand"
                    className="mb-2 block text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]"
                  >
                    {t.brandLabel}
                  </label>
                  <select
                    id="drawer-brand"
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#E4E4E7] bg-[#EFEFF1] px-3.5 py-2 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:focus:border-white"
                  >
                    <option value="all">{t.allBrands}</option>
                    {availableBrands.map((brand) => (
                      <option key={brand} value={brand}>
                        {brand}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Budget / Price Range Pills */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                    {t.budgetLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: 'all', label: t.priceAll },
                        { key: 'under_50k', label: t.priceUnder50k },
                        { key: '50k_100k', label: t.price50k100k },
                        { key: '100k_150k', label: t.price100k150k },
                        { key: 'over_150k', label: t.priceOver150k },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={`drawer-price-${opt.key}`}
                        type="button"
                        onClick={() => setSelectedPriceRange(opt.key)}
                        className={`min-h-[34px] rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                          selectedPriceRange === opt.key
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* In Stock Only Toggle */}
                <div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={inStockOnly}
                    onClick={() => setInStockOnly((prev) => !prev)}
                    className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                      inStockOnly
                        ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                        : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white'
                    }`}
                  >
                    <span>{t.inStockOnly}</span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        inStockOnly
                          ? 'border-white/40 bg-white text-[#111111] dark:border-[#09090B]/40 dark:bg-[#09090B] dark:text-white'
                          : 'border-[#A1A1AA] text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                  </button>
                </div>

                {/* Shoe Size Pills (when Shoes is selected) */}
                {activeTab === 'shoes' && (
                  <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <p className="mb-2.5 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      {t.shoeSize}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShoeSize('all');
                          setShoeWideOnly(false);
                        }}
                        className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                          selectedShoeSize === 'all' && !shoeWideOnly
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {t.allSizes}
                      </button>
                      {hasExtraWideShoes && (
                        <button
                          type="button"
                          onClick={() => setShoeWideOnly((prev) => !prev)}
                          className={`min-h-[34px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            shoeWideOnly
                              ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-[#09090B]'
                              : 'border-amber-500/45 bg-amber-50 text-amber-900 hover:border-amber-600 dark:border-amber-400/35 dark:bg-amber-950/35 dark:text-amber-200 dark:hover:border-amber-300'
                          }`}
                        >
                          {t.extraWideFilterLabel}
                        </button>
                      )}
                      {dynamicShoeSizes.map((size) => (
                        <button
                          key={`drawer-sz-${size}`}
                          type="button"
                          onClick={() => setSelectedShoeSize(size)}
                          className={`min-h-[34px] min-w-[38px] rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                            selectedShoeSize === size
                              ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                              : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Clothes Size Pills (when Clothes is selected in Filter Drawer) */}
                {activeTab === 'clothes' && dynamicClothesSizes.length > 0 && (
                  <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <p className="mb-2.5 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      {t.clothesSizeLabel}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedClothesSize('all')}
                        className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                          selectedClothesSize === 'all'
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {t.allSizes}
                      </button>
                      {dynamicClothesSizes.map((sz) => (
                        <button
                          key={`drawer-clothes-sz-${sz}`}
                          type="button"
                          dir="ltr"
                          onClick={() => setSelectedClothesSize(selectedClothesSize === sz ? 'all' : sz)}
                          className={`min-h-[34px] min-w-[38px] rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                            selectedClothesSize === sz
                              ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                              : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Perfume Gender & Volume Filters (when Perfume is selected) */}
                {activeTab === 'perfume' && (
                  <div className="space-y-4 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                        {t.perfumeGender}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { key: 'all', label: t.genderAll },
                            { key: 'men', label: t.genderMen },
                            { key: 'women', label: t.genderWomen },
                            ...(perfumeFiltersMeta.hasUnisex
                              ? [{ key: 'unisex', label: t.genderUnisex }]
                              : []),
                          ] as const
                        ).map((g) => (
                          <button
                            key={`drawer-gender-${g.key}`}
                            type="button"
                            onClick={() => setSelectedPerfumeGender(g.key)}
                            className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                              selectedPerfumeGender === g.key
                                ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                        {t.perfumeVolume}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPerfumeVolume('all')}
                          className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                            selectedPerfumeVolume === 'all'
                              ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                              : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {t.allVolumes}
                        </button>
                        {perfumeFiltersMeta.volumes.map((vol) => (
                          <button
                            key={`drawer-vol-${vol}`}
                            type="button"
                            dir="ltr"
                            onClick={() => setSelectedPerfumeVolume(vol)}
                            className={`min-h-[34px] rounded-full border px-3 py-1 font-tabular text-xs font-semibold transition-colors ${
                              selectedPerfumeVolume === vol
                                ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                            }`}
                          >
                            {vol}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-Type Filters for Clothes & Accessories */}
                {isClothesOrAccessoriesTab && activeCategorySubTypes.length > 0 && (
                  <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      {t.cosmeticType}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSubType('all')}
                        className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                          selectedSubType === 'all'
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {t.cosmeticAllTypes}
                      </button>
                      {activeCategorySubTypes.map((st) => (
                        <button
                          key={`drawer-subtype-${st}`}
                          type="button"
                          onClick={() => setSelectedSubType(st)}
                          className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                            selectedSubType === st
                              ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                              : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bag Gender Filter (when Bags is selected) */}
                {isBagTab && bagFiltersMeta.hasAnyGender && (
                  <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      {t.genderLabel}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { key: 'all', label: t.genderAll },
                          ...(bagFiltersMeta.hasWomen
                            ? [{ key: 'women', label: t.genderWomen }]
                            : []),
                          ...(bagFiltersMeta.hasMen
                            ? [{ key: 'men', label: t.genderMen }]
                            : []),
                          ...(bagFiltersMeta.hasUnisex
                            ? [{ key: 'unisex', label: t.genderUnisex }]
                            : []),
                        ] as const
                      ).map((g) => (
                        <button
                          key={`drawer-bag-gender-${g.key}`}
                          type="button"
                          onClick={() => setSelectedBagGender(g.key)}
                          className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                            selectedBagGender === g.key
                              ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                              : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cosmetic Sub-Type & Gender Filters (when Cosmetic is selected) */}
                {activeTab === 'cosmetic' &&
                  (cosmeticFiltersMeta.types.length > 0 || cosmeticFiltersMeta.hasAnyGender) && (
                    <div className="space-y-4 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                      {cosmeticFiltersMeta.types.length > 0 && (
                        <div>
                          <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                            {t.cosmeticType}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedCosmeticType('all')}
                              className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                                selectedCosmeticType === 'all'
                                  ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                  : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {t.cosmeticAllTypes}
                            </button>
                            {cosmeticFiltersMeta.types.map((cType) => (
                              <button
                                key={`drawer-cosmetic-type-${cType}`}
                                type="button"
                                onClick={() => setSelectedCosmeticType(cType)}
                                className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                                  selectedCosmeticType === cType
                                    ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                    : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                                }`}
                              >
                                {cType}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {cosmeticFiltersMeta.hasAnyGender && (
                        <div>
                          <p className="mb-2 text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                            {t.genderLabel}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(
                              [
                                { key: 'all', label: t.genderAll },
                                ...(cosmeticFiltersMeta.hasMen
                                  ? [{ key: 'men', label: t.genderMen }]
                                  : []),
                                ...(cosmeticFiltersMeta.hasWomen
                                  ? [{ key: 'women', label: t.genderWomen }]
                                  : []),
                                ...(cosmeticFiltersMeta.hasUnisex
                                  ? [{ key: 'unisex', label: t.genderUnisex }]
                                  : []),
                              ] as const
                            ).map((g) => (
                              <button
                                key={`drawer-cosmetic-gender-${g.key}`}
                                type="button"
                                onClick={() => setSelectedCosmeticGender(g.key)}
                                className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors ${
                                  selectedCosmeticGender === g.key
                                    ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                    : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]'
                                }`}
                              >
                                {g.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              <div className="flex items-center gap-2.5 border-t border-[#E4E4E7] p-4 dark:border-[#27272A]">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[42px] rounded-full border border-[#E4E4E7] px-4 py-2 text-xs font-semibold text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:text-white"
                >
                  {t.clearFilters}
                </button>
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="min-h-[42px] flex-1 rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                >
                  {t.applyFilters(filteredProducts.length)}
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Quick Language & Theme Bottom Sheet */}
      <AnimatePresence>
        {isMobileSettingsOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileSettingsOpen(false)}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm md:hidden"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl border-t border-[#E4E4E7] bg-white p-5 text-[#111111] shadow-2xl dark:border-[#27272A] dark:bg-[#141417] dark:text-white md:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">{t.settings}</h3>
                <button
                  type="button"
                  onClick={() => setIsMobileSettingsOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] dark:border-[#27272A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 pb-3">
                <div>
                  <p className="mb-2 text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    {t.languageLabel}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { code: 'ku', label: 'کوردی' },
                        { code: 'ar', label: 'عربي' },
                        { code: 'en', label: 'English' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={`mob-lang-${item.code}`}
                        type="button"
                        onClick={() => setLang(item.code)}
                        className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                          lang === item.code
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                            : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    {t.themeLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleThemeToggle('light')}
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                        theme === 'light'
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white'
                      }`}
                    >
                      <Sun className="h-4 w-4" />
                      <span>{t.lightMode}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeToggle('dark')}
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                        theme === 'dark'
                          ? 'border-white bg-white text-[#09090B]'
                          : 'border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white'
                      }`}
                    >
                      <Moon className="h-4 w-4" />
                      <span>{t.darkMode}</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Subtle Floating Compare Indicator Pill (ONLY when 1 or 2 items added) */}
      {features.compare &&
        compareProducts.length > 0 &&
        !selectedProduct &&
        !isCartOpen &&
        !isWishlistOpen &&
        !isCompareOpen && (
        <div
          className={`fixed bottom-20 z-40 inline-flex min-h-[42px] items-center gap-1 rounded-full border border-[#111111]/15 bg-[#111111] px-2 py-1 text-xs font-semibold text-white shadow-xl dark:border-white/20 dark:bg-white dark:text-[#09090B] md:bottom-6 ${
            isRtl ? 'right-4' : 'left-4'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsCompareOpen(true)}
            className="inline-flex min-h-[34px] items-center gap-2 rounded-full px-2.5 py-1 transition-opacity hover:opacity-85"
          >
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">
              {compareProducts.length === 1 ? t.comparePickOneMore : t.compareBtn}
            </span>
            <span
              dir="ltr"
              className="font-tabular rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold dark:bg-black/15"
            >
              {lang === 'en' ? `${compareProducts.length}/2` : compareProducts.length === 1 ? '١/٢' : '٢/٢'}
            </span>
          </button>
          {compareProducts.length === 1 && (
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                setIsCompareOpen(false);
              }}
              aria-label={t.compareClearAll}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white dark:text-zinc-600 dark:hover:bg-black/10 dark:hover:text-black"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Clear Floating Add-to-Cart Toast with Checkout CTA (4 seconds) */}
      {addedToast && (
        <div
          className={`fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-2xl border border-[#111111]/10 bg-[#111111] px-3.5 py-2.5 text-xs text-white shadow-2xl dark:border-white/15 dark:bg-white dark:text-[#09090B] sm:left-auto sm:right-auto sm:mx-0 md:bottom-6 ${
            isRtl ? 'sm:left-5' : 'sm:right-5'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-600" />
            <span className="truncate font-semibold">{t.addedToCartSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
                toastTimerRef.current = null;
              }
              setAddedToast(null);
              handleOpenCart();
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#111111] transition-transform active:scale-95 dark:bg-[#111111] dark:text-white"
          >
            <span>{t.completeOrderCta}</span>
            {isRtl ? (
              <ArrowLeft className="h-3 w-3 shrink-0" />
            ) : (
              <ArrowRight className="h-3 w-3 shrink-0" />
            )}
          </button>
        </div>
      )}

      {/* Subtle Info Toast (e.g. Compare limit) */}
      {infoToast && !addedToast && (
        <div
          className={`fixed bottom-20 z-[60] rounded-full border border-[#E4E4E7] bg-[#111111] px-4 py-2 text-xs font-semibold text-white shadow-xl dark:border-[#27272A] dark:bg-white dark:text-[#09090B] md:bottom-6 ${
            isRtl ? 'left-5' : 'right-5'
          }`}
        >
          {infoToast}
        </div>
      )}

      {/* Product Detail Modal */}
      <ProductModal
        product={selectedProduct}
        allProducts={products}
        categories={resolvedCategories}
        lang={lang}
        whatsappNumber={storeSettings.whatsapp_number}
        preselectedSize={
          activeTab === 'shoes' && selectedShoeSize !== 'all'
            ? selectedShoeSize
            : activeTab === 'clothes' && selectedClothesSize !== 'all'
            ? selectedClothesSize
            : undefined
        }
        preselectedColor={preselectedColor}
        isWishlisted={selectedProduct ? wishlistSet.has(selectedProduct.id) : false}
        isInCompare={selectedProduct ? compareSet.has(selectedProduct.id) : false}
        showSizeFinder={features.size_finder}
        showShareButton={features.share_button}
        showWhatsappInquiry={features.whatsapp_inquiry}
        showBuyNow={features.buy_now_button}
        onToggleWishlist={toggleWishlist}
        onToggleCompare={features.compare ? handleToggleCompare : undefined}
        onClose={() => {
          setSelectedProduct(null);
          setPreselectedColor(undefined);
          if (window.location.search.includes('code=')) {
            const url = new URL(window.location.href);
            url.searchParams.delete('code');
            window.history.replaceState({}, '', url.pathname + url.search);
          }
        }}
        onSelectProduct={(p) => openProductModal(p)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onBrowseSize={handleBrowseSize}
      />

      {/* Interactive Help Me Choose Modal */}
      {features.smart_finder && (
        <HelpMeChooseModal
          isOpen={isFinderOpen}
          products={products}
          categories={resolvedCategories}
          lang={lang}
          onClose={() => setIsFinderOpen(false)}
          onSelectProduct={(p) => openProductModal(p)}
        />
      )}

      {/* Side-by-Side 2-Product Compare Modal */}
      {features.compare && (
        <CompareModal
          isOpen={isCompareOpen}
          items={compareProducts}
          lang={lang}
          onClose={() => setIsCompareOpen(false)}
          onRemoveItem={handleRemoveCompare}
          onClearAll={() => {
            setCompareIds([]);
            setIsCompareOpen(false);
          }}
          onSelectProduct={(p) => openProductModal(p)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Slide-Over Wishlist Drawer */}
      <WishlistDrawer
        isOpen={isWishlistOpen}
        lang={lang}
        items={wishlistedProducts}
        onClose={() => setIsWishlistOpen(false)}
        onRemove={toggleWishlist}
        onSelectProduct={setSelectedProduct}
        onAddToCart={handleAddToCart}
      />

      {/* Delivery & Payment Info Modal */}
      <AnimatePresence>
        {isDeliveryInfoOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDeliveryInfoOpen(false)}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label={t.deliveryInfoModalTitle}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 text-[#111111] shadow-2xl dark:border-zinc-800 dark:bg-[#141417] dark:text-white"
              >
                <div className="flex items-center justify-between gap-3 border-b border-zinc-200/80 pb-3 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F4F5] dark:bg-[#1C1C21]">
                      <Truck className="h-4 w-4 text-[#111111] dark:text-white" />
                    </div>
                    <h3 className="text-sm font-bold">{t.deliveryInfoModalTitle}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDeliveryInfoOpen(false)}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 hover:border-[#111111] hover:text-[#111111] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#3F3F46] dark:text-[#D4D4D8]">
                  {liveDeliveryNote}
                </p>

                <button
                  type="button"
                  onClick={() => setIsDeliveryInfoOpen(false)}
                  className="mt-5 flex min-h-[42px] w-full items-center justify-center rounded-full bg-[#111111] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                >
                  {lang === 'en' ? 'Got it' : lang === 'ar' ? 'حسناً' : 'تێگەیشتم'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        initialStep={cartInitialStep}
        lang={lang}
        items={cart}
        deliveryFees={storeSettings.delivery_fees}
        deliveryNote={liveDeliveryNote}
        whatsappNumber={storeSettings.whatsapp_number}
        onClose={() => {
          setIsCartOpen(false);
          setCartInitialStep('bag');
        }}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
      />
    </div>
  );
}
