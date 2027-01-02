import { useEffect, useMemo, useState, FormEvent } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  Plus,
  FileSpreadsheet,
  Download,
  Search,
  LogOut,
  ArrowRight,
  Loader2,
  Tag,
  Pencil,
  Trash2,
  Lock,
  AlertCircle,
  Check,
  Copy,
  Package,
  ShoppingBag,
  Phone,
  MapPin,
  Palette,
  Eye,
  EyeOff,
  Minus,
  ChevronLeft,
  ChevronRight,
  X,
  Printer,
  Truck,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  CATEGORY_SHOWCASE_IMAGES,
  formatIQD,
  formatNumber,
  getCategoryLabel,
  getDiscountPercent,
  getExpiryStatus,
  hasActiveDiscount,
  isFreeSizeProduct,
  normalizeCategory,
  parseSizesList,
} from '../lib/format';
import {
  removeBrandAsset,
  removeProductImageIfOwned,
  uploadCategoryImage,
  uploadHeroSlide,
  uploadStoreLogo,
} from '../lib/imageUpload';
import {
  DEFAULT_STORE_SETTINGS,
  fetchStoreSettings,
  getResolvedCategories,
  saveStoreSettings,
} from '../lib/storeSettings';
import {
  getCategoryStoragePath,
  STORE_CONFIG,
  supabase,
} from '../lib/supabase';
import {
  CategoryKey,
  LUXURY_BRANDS,
  ORDER_STATUSES,
  OrderRecord,
  OrderStatus,
  Product,
  StoreCategory,
  StoreSettingsData,
} from '../types/product';
import { MonogramImage } from '../components/MonogramImage';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { QuickDiscountModal } from '../components/admin/QuickDiscountModal';
import { CsvImportModal } from '../components/admin/CsvImportModal';
import { StoreSettingsTab } from '../components/admin/StoreSettingsTab';

interface AdminPageProps {
  onNavigateStorefront: () => void;
}

type AdminTab = 'products' | 'orders' | 'settings';
type AdminQuickFilter =
  | 'all'
  | 'discounts'
  | 'missing_images'
  | 'low_stock'
  | 'missing_sizes'
  | 'hidden';

const SETUP_SQL_SNIPPET = `-- Run in Supabase SQL Editor if schema columns or permissions are missing
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_url_2 text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS specs jsonb;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active products" ON public.products
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "Authenticated admins manage products" ON public.products
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Orders table (Public anon INSERT only for privacy; Admin SELECT/UPDATE/DELETE)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  city text NOT NULL,
  address text NOT NULL,
  notes text DEFAULT '',
  items jsonb NOT NULL,
  subtotal integer NOT NULL,
  delivery_fee integer NOT NULL,
  total integer NOT NULL,
  status text NOT NULL DEFAULT 'نوێ',
  created_at timestamptz DEFAULT now()
);

GRANT INSERT ON public.orders TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.orders TO authenticated;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can submit orders" ON public.orders
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Authenticated admins manage orders" ON public.orders
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Store Settings table (Singleton row id = 1 for live customization)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id integer PRIMARY KEY DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.store_settings TO authenticated;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read store settings" ON public.store_settings
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Authenticated admins manage store settings" ON public.store_settings
  FOR ALL TO authenticated USING (true) WITH CHECK (true);`;

export function AdminPage({ onNavigateStorefront }: AdminPageProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<OrderRecord | null>(null);
  const [deletingOrderBusy, setDeletingOrderBusy] = useState(false);
  const [printingOrder, setPrintingOrder] = useState<OrderRecord | null>(null);
  const [pendingDispatchOrder, setPendingDispatchOrder] = useState<OrderRecord | null>(null);
  const [dispatchBusy, setDispatchBusy] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [quickFilter, setQuickFilter] = useState<AdminQuickFilter>('all');

  // Modals & Row Actions
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [duplicateProduct, setDuplicateProduct] = useState<Product | null>(null);
  const [togglingActiveId, setTogglingActiveId] = useState<string | null>(null);
  const [discountProduct, setDiscountProduct] = useState<Product | null>(null);
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [isValuationModalOpen, setIsValuationModalOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Store Settings, Logo, Hero Slides & Category Photos
  const [storeSettings, setStoreSettings] = useState<StoreSettingsData>(DEFAULT_STORE_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [logoCacheBust, setLogoCacheBust] = useState<number>(() => Date.now());
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [heroSlideCacheBusts, setHeroSlideCacheBusts] = useState<Record<1 | 2 | 3, number>>(() => {
    const now = Date.now();
    return { 1: now, 2: now, 3: now };
  });
  const [heroSlideFallbacks, setHeroSlideFallbacks] = useState<Record<1 | 2 | 3, boolean>>({
    1: false,
    2: false,
    3: false,
  });
  const [uploadingSlide, setUploadingSlide] = useState<1 | 2 | 3 | null>(null);
  const [uploadingCategory, setUploadingCategory] = useState<string | null>(null);
  const activeCategories = useMemo(
    () => getResolvedCategories(storeSettings),
    [storeSettings]
  );

  // Bulk Selection, Inline Stock & Bulk Actions
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkDiscountPct, setBulkDiscountPct] = useState<string>('15');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [updatingStockId, setUpdatingStockId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ckb';
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const fetchAllProducts = async () => {
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const { data, error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .select(
          'id, name, code, barcode, category, brand, stock_qty, price, discount_price, quality_note, description, image_url, image_url_2, specs, is_active, created_at, updated_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProducts((data as Product[]) || []);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'هەڵە لە هێنانی داتاکان';
      setProductsError(msg);
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchAllOrders = async () => {
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const { data, error } = await supabase
        .from(STORE_CONFIG.ORDERS_TABLE)
        .select(
          'id, order_number, customer_name, customer_phone, city, address, notes, items, subtotal, delivery_fee, total, status, created_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders((data as OrderRecord[]) || []);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'هەڵە لە هێنانی ئۆردەرەکان';
      setOrdersError(msg);
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadStoreSettings = async () => {
    const loaded = await fetchStoreSettings();
    setStoreSettings(loaded);
    if (loaded.logo_updated_at) {
      setLogoCacheBust(loaded.logo_updated_at);
    }
    if (loaded.hero_updated_at) {
      setHeroSlideCacheBusts((prev) => ({
        1: loaded.hero_updated_at?.[1] || prev[1],
        2: loaded.hero_updated_at?.[2] || prev[2],
        3: loaded.hero_updated_at?.[3] || prev[3],
      }));
    }
  };

  useEffect(() => {
    if (session) {
      fetchAllProducts();
      fetchAllOrders();
      loadStoreSettings();
    }
  }, [session]);

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => {
      setActionFeedback((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : 'ئیمەیڵ یان وشەی نهێنی هەڵەیە.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const openEditModal = (product: Product) => {
    setSelectedProductIds([]);
    setDuplicateProduct(null);
    setEditingProduct({
      ...product,
      specs: product.specs
        ? {
            ...product.specs,
            ...(Array.isArray(product.specs.sizes) ? { sizes: [...product.specs.sizes] } : {}),
            ...(Array.isArray(product.specs.colors)
              ? { colors: product.specs.colors.map((c) => ({ ...c })) }
              : {}),
          }
        : null,
    });
    setIsFormOpen(true);
  };

  const openDuplicateModal = (product: Product) => {
    setSelectedProductIds([]);
    setEditingProduct(null);
    setDuplicateProduct({
      ...product,
      specs: product.specs
        ? {
            ...product.specs,
            ...(Array.isArray(product.specs.sizes) ? { sizes: [...product.specs.sizes] } : {}),
          }
        : null,
    });
    setIsFormOpen(true);
  };

  const handleToggleProductVisibility = async (product: Product) => {
    setSelectedProductIds([]);
    const nextActive = !product.is_active;
    setTogglingActiveId(product.id);
    try {
      const { error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .update({ is_active: nextActive })
        .eq('id', product.id)
        .select('id')
        .single();
      if (error) throw error;
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_active: nextActive } : p))
      );
      showToast(nextActive ? 'کاڵاکە پیشاندراوە لە فرۆشگا' : 'کاڵاکە شاردرایەوە لە فرۆشگا');
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە گۆڕینی پیشاندان');
    } finally {
      setTogglingActiveId(null);
    }
  };

  const handleSaveStoreSettings = async (overrideSettings?: StoreSettingsData) => {
    const payload = overrideSettings || storeSettings;
    setSavingSettings(true);
    setSettingsError(null);
    try {
      await saveStoreSettings(payload);
      showToast('هەموو ڕێکخستنەکان بە سەرکەوتوویی پاشەکەوت کران');
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'هەڵە لە پاشەکەوتکردنی ڕێکخستنەکان';
      setSettingsError(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleStoreLogoUpload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSettingsError('تکایە تەنها فایلی وێنە (PNG یان WebP) هەڵبژێرە.');
      return;
    }
    setUploadingLogo(true);
    setSettingsError(null);
    try {
      const publicUrl = await uploadStoreLogo(file);
      const now = Date.now();
      setLogoCacheBust(now);
      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        logo_url: publicUrl,
        logo_updated_at: now,
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings).catch(() => undefined);
      showToast('لۆگۆی فرۆشگا بە سەرکەوتوویی نوێکرایەوە');
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'هەڵە لە بارکردنی لۆگۆ');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleHeroSlideUpload = async (slideIndex: 1 | 2 | 3, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSettingsError('تکایە تەنها فایلی وێنە هەڵبژێرە.');
      return;
    }
    setUploadingSlide(slideIndex);
    setSettingsError(null);
    try {
      const publicUrl = await uploadHeroSlide(file, slideIndex);
      const now = Date.now();
      setHeroSlideFallbacks((prev) => ({ ...prev, [slideIndex]: false }));
      setHeroSlideCacheBusts((prev) => ({ ...prev, [slideIndex]: now }));
      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        hero_slides: {
          ...(storeSettings.hero_slides || {}),
          [slideIndex]: {
            ...(storeSettings.hero_slides?.[slideIndex] || {}),
            image_url: publicUrl,
          },
        },
        hero_updated_at: {
          ...(storeSettings.hero_updated_at || {}),
          [slideIndex]: now,
        },
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings).catch(() => undefined);
      showToast(`سلایدی ${slideIndex} بە سەرکەوتوویی نوێکرایەوە`);
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : `هەڵە لە بارکردنی سلایدی ${slideIndex}`);
    } finally {
      setUploadingSlide(null);
    }
  };

  const handleResetHeroSlide = async (slideIndex: 1 | 2 | 3) => {
    setUploadingSlide(slideIndex);
    setSettingsError(null);
    try {
      await removeBrandAsset(STORE_CONFIG.HERO_SLIDE_PATHS[slideIndex]).catch(() => undefined);
      setHeroSlideFallbacks((prev) => ({ ...prev, [slideIndex]: true }));
      const nextHeroUpdatedAt = { ...(storeSettings.hero_updated_at || {}) };
      delete nextHeroUpdatedAt[slideIndex];
      const nextSlideMeta = { ...(storeSettings.hero_slides?.[slideIndex] || {}) };
      delete nextSlideMeta.image_url;
      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        hero_slides: {
          ...(storeSettings.hero_slides || {}),
          [slideIndex]: nextSlideMeta,
        },
        hero_updated_at: nextHeroUpdatedAt,
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings).catch(() => undefined);
      showToast(`سلایدی ${slideIndex} گەڕێندرایەوە بۆ بنەڕەتی`);
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : `هەڵە لە ڕێسێتکردنی سلایدی ${slideIndex}`);
    } finally {
      setUploadingSlide(null);
    }
  };

  const handleUploadCategoryImage = async (category: string, file: File) => {
    if (!file.type.startsWith('image/')) {
      setSettingsError('تکایە تەنها فایلی وێنە هەڵبژێرە.');
      return;
    }
    setUploadingCategory(category);
    setSettingsError(null);
    try {
      const publicUrl = await uploadCategoryImage(file, category);
      const nextCategories = activeCategories.map((c) =>
        c.key === category ? { ...c, image_url: publicUrl } : c
      );
      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        categories: nextCategories,
        cat_images: {
          ...(storeSettings.cat_images || {}),
          [category]: publicUrl,
        },
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings).catch(() => undefined);
      showToast('وێنەی بەش بە سەرکەوتوویی نوێکرایەوە');
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'هەڵە لە بارکردنی وێنەی بەش');
    } finally {
      setUploadingCategory(null);
    }
  };

  const handleResetCategoryImage = async (category: string) => {
    setUploadingCategory(category);
    setSettingsError(null);
    try {
      await removeBrandAsset(getCategoryStoragePath(category)).catch(() => undefined);
      const fallbackImg =
        category in CATEGORY_SHOWCASE_IMAGES
          ? CATEGORY_SHOWCASE_IMAGES[category as CategoryKey]
          : '';
      const nextCategories = activeCategories.map((c) => {
        if (c.key !== category) return c;
        if (fallbackImg) return { ...c, image_url: fallbackImg };
        const copy = { ...c };
        delete copy.image_url;
        return copy;
      });
      const nextCatImages = { ...(storeSettings.cat_images || {}) };
      if (fallbackImg) {
        nextCatImages[category] = fallbackImg;
      } else {
        delete nextCatImages[category];
      }
      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        categories: nextCategories,
        cat_images: nextCatImages,
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings).catch(() => undefined);
      showToast('وێنەی بەش گەڕێندرایەوە بۆ بنەڕەتی');
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'هەڵە لە گەڕاندنەوەی وێنەی بەش');
    } finally {
      setUploadingCategory(null);
    }
  };

  const handleAddCategory = async (
    newCategory: StoreCategory,
    imageFile?: File
  ): Promise<boolean> => {
    setSettingsError(null);
    try {
      let uploadedUrl = '';
      if (imageFile) {
        if (!imageFile.type.startsWith('image/')) {
          setSettingsError('تکایە تەنها فایلی وێنە هەڵبژێرە.');
          return false;
        }
        setUploadingCategory(newCategory.key);
        uploadedUrl = await uploadCategoryImage(imageFile, newCategory.key);
      }

      const categoryEntry: StoreCategory = uploadedUrl
        ? { ...newCategory, image_url: uploadedUrl }
        : newCategory;

      const nextSettings: StoreSettingsData = {
        ...storeSettings,
        categories: [...activeCategories, categoryEntry],
        cat_images: {
          ...(storeSettings.cat_images || {}),
          ...(uploadedUrl ? { [newCategory.key]: uploadedUrl } : {}),
        },
      };
      setStoreSettings(nextSettings);
      await saveStoreSettings(nextSettings);
      showToast(`بەشی "${newCategory.labelKu}" زیادکرا`);
      return true;
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'هەڵە لە زیادکردنی بەش');
      return false;
    } finally {
      setUploadingCategory(null);
    }
  };

  const handleInlineStockAdjust = async (product: Product, delta: number) => {
    const prevQty = product.stock_qty;
    const nextQty = Math.max(0, prevQty + delta);
    if (nextQty === prevQty) return;

    setUpdatingStockId(product.id);
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock_qty: nextQty } : p))
    );

    try {
      const { error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .update({ stock_qty: nextQty })
        .eq('id', product.id);
      if (error) throw error;
    } catch (err: unknown) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock_qty: prevQty } : p))
      );
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە نوێکردنەوەی ژمارەی کۆگا');
    } finally {
      setUpdatingStockId(null);
    }
  };

  const handleExportCsvBackup = () => {
    const headers = [
      'id',
      'name',
      'code',
      'barcode',
      'category',
      'brand',
      'stock_qty',
      'price',
      'discount_price',
      'quality_note',
      'description',
      'image_url',
      'image_url_2',
      'specs',
      'is_active',
    ];

    const escapeCell = (val: unknown): string => {
      const str =
        val === null || val === undefined
          ? ''
          : typeof val === 'object'
          ? JSON.stringify(val)
          : String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = products.map((p) =>
      [
        p.id,
        p.name,
        p.code,
        p.barcode || '',
        p.category,
        p.brand,
        p.stock_qty,
        p.price,
        p.discount_price ?? '',
        p.quality_note || '',
        p.description || '',
        p.image_url || '',
        p.image_url_2 || '',
        p.specs ? JSON.stringify(p.specs) : '',
        p.is_active ? 'true' : 'false',
      ]
        .map(escapeCell)
        .join(',')
    );

    const csvContent = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `mustafa-brand-backup-${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`باکئەپی ${formatNumber(products.length)} کاڵا داگیرا`);
  };

  const toggleProductSelection = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkSetActive = async (activeState: boolean) => {
    if (selectedProductIds.length === 0) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .update({ is_active: activeState })
        .in('id', selectedProductIds);
      if (error) throw error;

      const selectedSet = new Set(selectedProductIds);
      setProducts((prev) =>
        prev.map((p) => (selectedSet.has(p.id) ? { ...p, is_active: activeState } : p))
      );
      showToast(
        activeState
          ? `${formatNumber(selectedProductIds.length)} کاڵا چالاک کران`
          : `${formatNumber(selectedProductIds.length)} کاڵا شاردراونەوە`
      );
      setSelectedProductIds([]);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە جێبەجێکردنی گۆڕانکاری بە کۆمەڵ');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkSetGender = async (genderValue: 'men' | 'women' | 'unisex') => {
    if (selectedProductIds.length === 0) return;
    setBulkBusy(true);
    try {
      const selectedItems = products.filter((p) => selectedProductIds.includes(p.id));
      const updates = selectedItems.map((p) => ({
        id: p.id,
        nextSpecs: { ...(p.specs || {}), gender: genderValue },
      }));

      await Promise.all(
        updates.map(async (u) => {
          const { error } = await supabase
            .from(STORE_CONFIG.PRODUCTS_TABLE)
            .update({ specs: u.nextSpecs })
            .eq('id', u.id);
          if (error) throw error;
        })
      );

      const mapById = new Map(updates.map((u) => [u.id, u.nextSpecs]));
      setProducts((prev) =>
        prev.map((p) =>
          mapById.has(p.id) ? { ...p, specs: mapById.get(p.id) ?? p.specs } : p
        )
      );

      const genderLabel =
        genderValue === 'men' ? 'پیاوان' : genderValue === 'women' ? 'ئافرەتان' : 'هەردوولا';
      showToast(`ڕەگەزی «${genderLabel}» بۆ ${formatNumber(updates.length)} کاڵا دانرا`);
      setSelectedProductIds([]);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە دانانی ڕەگەزی بە کۆمەڵ');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkApplyDiscount = async (pctValue: number) => {
    if (selectedProductIds.length === 0) return;
    const pct = Math.min(90, Math.max(0, Math.round(pctValue)));
    setBulkBusy(true);
    try {
      const selectedItems = products.filter((p) => selectedProductIds.includes(p.id));
      const updates = selectedItems.map((p) => {
        const nextDiscountPrice =
          pct <= 0 ? null : Math.max(0, Math.round(p.price * (1 - pct / 100)));
        return { id: p.id, nextDiscountPrice };
      });

      await Promise.all(
        updates.map(async (u) => {
          const { error } = await supabase
            .from(STORE_CONFIG.PRODUCTS_TABLE)
            .update({ discount_price: u.nextDiscountPrice })
            .eq('id', u.id);
          if (error) throw error;
        })
      );

      const mapById = new Map(updates.map((u) => [u.id, u.nextDiscountPrice]));
      setProducts((prev) =>
        prev.map((p) =>
          mapById.has(p.id) ? { ...p, discount_price: mapById.get(p.id) ?? null } : p
        )
      );
      showToast(
        pct <= 0
          ? `داشکاندن لەسەر ${formatNumber(updates.length)} کاڵا لابرا`
          : `داشکاندنی ${pct}% بۆ ${formatNumber(updates.length)} کاڵا دانرا`
      );
      setSelectedProductIds([]);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە دانانی داشکاندنی بە کۆمەڵ');
    } finally {
      setBulkBusy(false);
    }
  };

  const confirmBulkDeleteProducts = async () => {
    if (selectedProductIds.length === 0) return;
    setBulkBusy(true);
    try {
      const targets = products.filter((p) => selectedProductIds.includes(p.id));
      await Promise.all(
        targets.flatMap((t) => [
          removeProductImageIfOwned(t.image_url).catch(() => undefined),
          removeProductImageIfOwned(t.image_url_2).catch(() => undefined),
        ])
      );

      const { error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .delete()
        .in('id', selectedProductIds);
      if (error) throw error;

      const removedSet = new Set(selectedProductIds);
      setProducts((prev) => prev.filter((p) => !removedSet.has(p.id)));
      showToast(`${formatNumber(targets.length)} کاڵا بە سەرکەوتوویی سڕانەوە`);
      setSelectedProductIds([]);
      setConfirmBulkDeleteOpen(false);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە سڕینەوەی بە کۆمەڵ');
    } finally {
      setBulkBusy(false);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setDeletingBusy(true);
    try {
      await Promise.all([
        removeProductImageIfOwned(deletingProduct.image_url).catch(() => undefined),
        removeProductImageIfOwned(deletingProduct.image_url_2).catch(() => undefined),
      ]);

      const { error } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .delete()
        .eq('id', deletingProduct.id);
      if (error) throw error;

      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      showToast('کاڵاکە بە سەرکەوتوویی سڕایەوە');
      setDeletingProduct(null);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'هەڵە لە سڕینەوە');
    } finally {
      setDeletingBusy(false);
    }
  };

  const applyOrderStatusUpdate = async (
    orderId: string,
    nextStatus: OrderStatus,
    deductStock: boolean,
    orderSnapshot?: OrderRecord
  ) => {
    setUpdatingOrderId(orderId);
    setDispatchBusy(true);
    try {
      const { error } = await supabase
        .from(STORE_CONFIG.ORDERS_TABLE)
        .update({ status: nextStatus })
        .eq('id', orderId);
      if (error) throw error;

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );

      if (deductStock && orderSnapshot && Array.isArray(orderSnapshot.items)) {
        const updates: Array<{ id: string; nextQty: number }> = [];
        for (const item of orderSnapshot.items) {
          const matched = products.find((p) => p.id === item.product_id);
          if (!matched) continue;
          const orderedQty = Math.max(0, Number(item.quantity) || 0);
          if (orderedQty <= 0) continue;
          const currentQty = Math.max(0, Number(matched.stock_qty) || 0);
          const nextQty = Math.max(0, currentQty - orderedQty);
          const { error: stockErr } = await supabase
            .from(STORE_CONFIG.PRODUCTS_TABLE)
            .update({ stock_qty: nextQty })
            .eq('id', matched.id);
          if (!stockErr) {
            updates.push({ id: matched.id, nextQty });
          }
        }
        if (updates.length > 0) {
          const map = new Map(updates.map((u) => [u.id, u.nextQty]));
          setProducts((prev) =>
            prev.map((p) => (map.has(p.id) ? { ...p, stock_qty: map.get(p.id)! } : p))
          );
          showToast('دۆخی ئۆردەر نوێکرایەوە و کۆگا کەمکرایەوە');
        } else {
          showToast('دۆخی ئۆردەر نوێکرایەوە');
        }
      } else {
        showToast('دۆخی ئۆردەر نوێکرایەوە');
      }
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'هەڵە لە نوێکردنەوەی دۆخ');
    } finally {
      setUpdatingOrderId(null);
      setDispatchBusy(false);
      setPendingDispatchOrder(null);
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (
      targetOrder &&
      nextStatus === 'نێردرا بۆ گەیاندن' &&
      targetOrder.status !== 'نێردرا بۆ گەیاندن'
    ) {
      setPendingDispatchOrder(targetOrder);
      return;
    }
    await applyOrderStatusUpdate(orderId, nextStatus, false);
  };

  const confirmDeleteOrder = async () => {
    if (!deletingOrder) return;
    setDeletingOrderBusy(true);
    try {
      const { error } = await supabase
        .from(STORE_CONFIG.ORDERS_TABLE)
        .delete()
        .eq('id', deletingOrder.id);
      if (error) throw error;
      setOrders((prev) => prev.filter((o) => o.id !== deletingOrder.id));
      showToast('ئۆردەرەکە سڕایەوە');
      setDeletingOrder(null);
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'هەڵە لە سڕینەوەی ئۆردەر');
    } finally {
      setDeletingOrderBusy(false);
    }
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    const total = products.length;
    const discounted = products.filter((p) => hasActiveDiscount(p)).length;
    const missingImages = products.filter((p) => !p.image_url || !p.image_url.trim()).length;
    const lowStock = products.filter((p) => Number(p.stock_qty) <= 2).length;
    const totalValue = products.reduce(
      (sum, p) =>
        sum + Math.max(0, Number(p.stock_qty) || 0) * Math.max(0, Number(p.price) || 0),
      0
    );
    return { total, discounted, missingImages, lowStock, totalValue };
  }, [products]);

  const categoryValuation = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; itemCount: number; totalPieces: number; totalValue: number }
    >();

    activeCategories.forEach((cat) => {
      map.set(cat.key, {
        key: cat.key,
        label: getCategoryLabel(cat.key, 'ku', activeCategories),
        itemCount: 0,
        totalPieces: 0,
        totalValue: 0,
      });
    });

    products.forEach((p) => {
      const catKey = normalizeCategory(p.category);
      const qty = Math.max(0, Number(p.stock_qty) || 0);
      const unitPrice = Math.max(0, Number(p.price) || 0);
      const existing = map.get(catKey);
      if (existing) {
        existing.itemCount += 1;
        existing.totalPieces += qty;
        existing.totalValue += qty * unitPrice;
      } else {
        map.set(catKey, {
          key: catKey,
          label: getCategoryLabel(catKey, 'ku', activeCategories),
          itemCount: 1,
          totalPieces: qty,
          totalValue: qty * unitPrice,
        });
      }
    });

    const rows = Array.from(map.values());
    const grandItems = rows.reduce((sum, r) => sum + r.itemCount, 0);
    const grandPieces = rows.reduce((sum, r) => sum + r.totalPieces, 0);
    const grandValue = rows.reduce((sum, r) => sum + r.totalValue, 0);

    return { rows, grandItems, grandPieces, grandValue };
  }, [products, activeCategories]);

  const handleKpiFilterClick = (filter: AdminQuickFilter) => {
    setActiveTab('products');
    setSearchQuery('');
    setCategoryFilter('all');
    setBrandFilter('all');
    setQuickFilter(filter);
    setCurrentPage(1);
  };

  const brands = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      const b = p.brand?.trim();
      if (!b) return;
      const key = b.toLowerCase();
      if (!map.has(key)) map.set(key, b);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const mergedAvailableBrands = useMemo(() => {
    const map = new Map<string, string>();
    [...LUXURY_BRANDS, ...brands].forEach((b) => {
      const trimmed = b.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands]);

  const existingCodes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => {
      if (p.code) s.add(p.code.trim());
    });
    return s;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && normalizeCategory(p.category) !== categoryFilter) {
        return false;
      }
      if (brandFilter !== 'all' && p.brand.trim().toLowerCase() !== brandFilter.trim().toLowerCase()) {
        return false;
      }
      if (quickFilter === 'discounts' && !hasActiveDiscount(p)) {
        return false;
      }
      if (quickFilter === 'missing_images' && p.image_url && p.image_url.trim()) {
        return false;
      }
      if (quickFilter === 'low_stock' && Number(p.stock_qty) > 2) {
        return false;
      }
      if (quickFilter === 'missing_sizes') {
        const cat = normalizeCategory(p.category);
        if (cat !== 'shoes' && cat !== 'clothes') return false;
        if (isFreeSizeProduct(p)) return false;
        if (parseSizesList(p.specs).length > 0) return false;
      }
      if (quickFilter === 'hidden' && p.is_active !== false) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.code} ${p.brand} ${p.barcode || ''} ${p.specs?.sub_type || ''} ${p.specs?.cosmetic_type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchQuery, categoryFilter, brandFilter, quickFilter]);

  const ADMIN_PAGE_SIZE = 25;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, brandFilter, quickFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStartIndex = (safePage - 1) * ADMIN_PAGE_SIZE;
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(pageStartIndex, pageStartIndex + ADMIN_PAGE_SIZE),
    [filteredProducts, pageStartIndex]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${order.order_number} ${order.customer_name} ${order.customer_phone} ${order.city} ${order.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const orderKpis = useMemo(() => {
    const sumTotal = (list: OrderRecord[]) =>
      list.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    const fresh = orders.filter((o) => o.status === 'نوێ');
    const dispatched = orders.filter((o) => o.status === 'نێردرا بۆ گەیاندن');
    const delivered = orders.filter((o) => o.status === 'گەیشت');
    const returned = orders.filter((o) => o.status === 'گەڕایەوە');

    return {
      freshCount: fresh.length,
      dispatchedCount: dispatched.length,
      dispatchedTotal: sumTotal(dispatched),
      deliveredCount: delivered.length,
      deliveredTotal: sumTotal(delivered),
      returnedCount: returned.length,
      returnedTotal: sumTotal(returned),
    };
  }, [orders]);

  const newOrdersCount = orderKpis.freshCount;

  if (authLoading) {
    return (
      <div dir="rtl" className="dark flex min-h-screen items-center justify-center bg-[#0A0A0B] text-[#D4AF37]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // Auth Gate
  if (!session) {
    return (
      <div dir="rtl" className="dark flex min-h-screen items-center justify-center bg-[#0A0A0B] px-4 py-12 text-[#F8F7F4]">
        <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-[#131317] p-8 shadow-2xl">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#0A0A0B] text-[#D4AF37]">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-luxury text-2xl font-semibold text-[#F8F7F4]">
              Mustafa <span className="text-[#D4AF37]">Brand</span>
            </h1>
            <p className="mt-1 text-sm text-[#F8F7F4]/65">بەشی بەڕێوەبەر — چوونەژوورەوە</p>
          </div>

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1 block text-xs text-[#F8F7F4]/75">
                ئیمەیڵ
              </label>
              <input
                id="admin-email"
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@mustafabrand.com"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-xs text-[#F8F7F4]/75">
                وشەی نهێنی
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            {loginError && (
              <p className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D] disabled:opacity-50"
            >
              {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>چوونەژوورەوە</span>
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="inline-flex items-center gap-1.5 text-xs text-[#F8F7F4]/60 hover:text-[#D4AF37]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>گەڕانەوە بۆ فرۆشگا</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="dark min-h-screen bg-[#0A0A0B] text-[#F8F7F4]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/20 bg-[#0A0A0B]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="font-luxury text-xl font-semibold text-[#F8F7F4]">
              Mustafa <span className="text-[#D4AF37]">Admin</span>
            </span>
            <span dir="ltr" className="hidden text-xs text-[#F8F7F4]/50 sm:inline">
              {session.user.email}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#131317] px-3.5 py-1.5 text-xs font-medium text-[#F8F7F4] hover:border-[#D4AF37] hover:text-[#D4AF37]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بینینی فرۆشگا</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DC2626]/40 bg-[#131317] px-3.5 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#DC2626]/15"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>چوونەدەرەوە</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* KPI Summary Cards (Interactive Filter Shortcuts + Valuation Modal) */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => handleKpiFilterClick('all')}
            className={`cursor-pointer rounded-xl border bg-[#131317] p-4 text-start transition hover:border-white/40 ${
              activeTab === 'products' && quickFilter === 'all'
                ? 'border-white/50 ring-1 ring-white/25'
                : 'border-white/10'
            }`}
          >
            <p className="text-xs text-[#F8F7F4]/60">کۆی کاڵاکان</p>
            <p className="mt-2 font-tabular text-2xl font-bold text-[#F8F7F4]">
              {formatNumber(kpis.total)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleKpiFilterClick('discounts')}
            className={`cursor-pointer rounded-xl border bg-[#131317] p-4 text-start transition hover:border-white/40 ${
              activeTab === 'products' && quickFilter === 'discounts'
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                : 'border-white/10'
            }`}
          >
            <p className="text-xs text-[#F8F7F4]/60">لە داشکاندندان</p>
            <p className="mt-2 font-tabular text-2xl font-bold text-[#D4AF37]">
              {formatNumber(kpis.discounted)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleKpiFilterClick('missing_images')}
            className={`cursor-pointer rounded-xl border bg-[#131317] p-4 text-start transition hover:border-white/40 ${
              activeTab === 'products' && quickFilter === 'missing_images'
                ? 'border-amber-400 ring-1 ring-amber-400/40'
                : 'border-white/10'
            }`}
          >
            <p className="text-xs text-[#F8F7F4]/60">بێ وێنە</p>
            <p className="mt-2 font-tabular text-2xl font-bold text-amber-400">
              {formatNumber(kpis.missingImages)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleKpiFilterClick('low_stock')}
            className={`cursor-pointer rounded-xl border bg-[#131317] p-4 text-start transition hover:border-white/40 ${
              activeTab === 'products' && quickFilter === 'low_stock'
                ? 'border-[#FCA5A5] ring-1 ring-[#FCA5A5]/40'
                : 'border-white/10'
            }`}
          >
            <p className="text-xs text-[#F8F7F4]/60">کەمی کۆگا (≤ ٢)</p>
            <p className="mt-2 font-tabular text-2xl font-bold text-[#FCA5A5]">
              {formatNumber(kpis.lowStock)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setIsValuationModalOpen(true)}
            className="col-span-2 cursor-pointer rounded-xl border border-[#D4AF37]/30 bg-[#131317] p-4 text-start transition hover:border-[#D4AF37] hover:bg-[#17171D] sm:col-span-1"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#F8F7F4]/60">بەهای کۆگا</p>
              <span className="text-[10px] font-medium text-[#D4AF37]/80">وردەکاری</span>
            </div>
            <p dir="ltr" className="mt-2 font-tabular text-lg font-bold text-[#D4AF37] text-right">
              {formatIQD(kpis.totalValue)}
            </p>
          </button>
        </section>

        {/* Primary Section Tabs: Products vs Orders vs Store Settings */}
        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
                activeTab === 'products'
                  ? 'bg-[#D4AF37] text-[#0A0A0B]'
                  : 'border border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>🛍️ کاڵاکان ({formatNumber(products.length)})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                fetchAllOrders();
              }}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
                activeTab === 'orders'
                  ? 'bg-[#D4AF37] text-[#0A0A0B]'
                  : 'border border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50'
              }`}
            >
              <Package className="h-4 w-4" />
              <span>📦 ئۆردەرەکان ({formatNumber(orders.length)})</span>
              {newOrdersCount > 0 && (
                <span
                  className={`rounded px-1.5 py-0.5 font-tabular text-[11px] font-bold ${
                    activeTab === 'orders'
                      ? 'bg-[#0A0A0B] text-[#D4AF37]'
                      : 'bg-[#D4AF37]/20 text-[#D4AF37]'
                  }`}
                >
                  {newOrdersCount} نوێ
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
                activeTab === 'settings'
                  ? 'bg-[#D4AF37] text-[#0A0A0B]'
                  : 'border border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/50'
              }`}
            >
              <Palette className="h-4 w-4" />
              <span>🎨 ڕێکخستنەکان و دیزاین</span>
            </button>
          </div>

          {actionFeedback && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
              <Check className="h-4 w-4" />
              <span>{actionFeedback}</span>
            </div>
          )}
        </section>

        {activeTab === 'products' ? (
          <>
            {/* Action Toolbar */}
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProductIds([]);
                    setEditingProduct(null);
                    setDuplicateProduct(null);
                    setIsFormOpen(true);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D]"
                >
                  <Plus className="h-4 w-4" />
                  <span>زیادکردنی کاڵای نوێ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCsvOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-5 py-2 text-sm font-medium text-[#F8F7F4] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#D4AF37]" />
                  <span>📥 هاوتاکردن بە فایلی CSV</span>
                </button>

                <button
                  type="button"
                  disabled={products.length === 0}
                  onClick={handleExportCsvBackup}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 bg-[#131317] px-4 py-2 text-sm font-medium text-[#F8F7F4] hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-40"
                >
                  <Download className="h-4 w-4 text-[#D4AF37]" />
                  <span>📤 داگرتنی باکئەپی CSV</span>
                </button>

                <p className="text-xs leading-relaxed text-amber-300/90">
                  تکایە فایلی CSV ڕاستەوخۆ لە سیستەمەکەوە باربکە بێ ئەوەی لە ئێکسلدا Saveـی بکەیتەوە تا بارکۆدەکان تێکنەچن
                </p>
              </div>
            </section>

            {/* Search & Filter Row */}
            <section className="mt-6 space-y-3 rounded-xl border border-white/10 bg-[#131317] p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="relative md:col-span-6">
                  <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#F8F7F4]/45" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="گەڕان بە ناو، کۆد، بارکۆد یان براند..."
                    className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] py-2 pr-10 pl-3 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="all">هەموو بەشەکان</option>
                    {activeCategories.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.labelKu}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    value={brandFilter}
                    onChange={(e) => setBrandFilter(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="all">هەموو براندەکان</option>
                    {brands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(
                  [
                    { key: 'all', label: 'هەمووی' },
                    { key: 'discounts', label: 'داشکاندنەکان' },
                    { key: 'missing_images', label: 'بێ وێنەکان' },
                    { key: 'missing_sizes', label: 'بێ قیاسەکان' },
                    { key: 'low_stock', label: 'کەمی کۆگا (≤ ٢)' },
                    { key: 'hidden', label: 'شاردراوەکان' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setQuickFilter(tab.key);
                      setCurrentPage(1);
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      quickFilter === tab.key
                        ? 'bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                        : 'border border-white/10 bg-[#0A0A0B] text-[#F8F7F4]/70 hover:text-[#F8F7F4]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}

                <span className="mr-auto font-tabular text-xs text-[#F8F7F4]/50">
                  {filteredProducts.length} کاڵا
                </span>
              </div>
            </section>

            {/* Error / RLS Setup Guidance */}
            {productsError && (
              <div className="mt-6 rounded-xl border border-[#DC2626]/40 bg-[#131317] p-5">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FCA5A5]" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#FCA5A5]">هەڵە لە پەیوەندی بە خشتەی products</p>
                    <p dir="ltr" className="mt-1 font-mono text-xs text-[#F8F7F4]/70">
                      {productsError}
                    </p>
                    <div className="mt-4 rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs text-[#D4AF37]">Supabase SQL Policy Helper</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(SETUP_SQL_SNIPPET);
                            setCopiedSql(true);
                            setTimeout(() => setCopiedSql(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[#F8F7F4]/70 hover:text-[#D4AF37]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copiedSql ? 'کۆپی کرا' : 'کۆپیکردنی SQL'}</span>
                        </button>
                      </div>
                      <pre dir="ltr" className="overflow-x-auto font-mono text-[11px] text-[#F8F7F4]/75">
                        {SETUP_SQL_SNIPPET}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bulk Actions Toolbar when rows selected */}
            {selectedProductIds.length > 0 && (
              <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#131317] px-4 py-3 shadow-lg">
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-[#D4AF37]/15 px-2.5 py-1 font-tabular text-xs font-bold text-[#D4AF37]">
                    {formatNumber(selectedProductIds.length)} کاڵا هەڵبژێردراوە
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="text-xs text-[#F8F7F4]/60 hover:text-[#F8F7F4]"
                  >
                    هەڵوەشاندنەوە
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Bulk Discount % */}
                  <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0B] px-2 py-1">
                    <input
                      type="number"
                      min={0}
                      max={90}
                      dir="ltr"
                      value={bulkDiscountPct}
                      onChange={(e) => setBulkDiscountPct(e.target.value)}
                      className="w-12 bg-transparent text-center font-tabular text-xs text-[#F8F7F4] focus:outline-none"
                    />
                    <span className="text-xs text-[#F8F7F4]/55">%</span>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkApplyDiscount(Number(bulkDiscountPct) || 0)}
                      className="rounded-md bg-[#D4AF37] px-2.5 py-1 text-[11px] font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D] disabled:opacity-50"
                    >
                      داشکاندن
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkApplyDiscount(0)}
                      className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-[#F8F7F4]/75 hover:border-white/35"
                    >
                      لابردن
                    </button>
                  </div>

                  {/* Bulk Show / Hide */}
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => handleBulkSetActive(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-[#0A0A0B] px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 disabled:opacity-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>پیشاندان</span>
                  </button>

                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => handleBulkSetActive(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-[#0A0A0B] px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/15 disabled:opacity-50"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>شاردنەوە</span>
                  </button>

                  {/* Bulk Gender Assignment */}
                  <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0A0B] px-2 py-1">
                    <span className="px-1 text-[11px] text-[#F8F7F4]/55">ڕەگەز:</span>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkSetGender('men')}
                      className="rounded-md border border-white/10 px-2 py-1 text-[11px] font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-50"
                    >
                      پیاوان
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkSetGender('women')}
                      className="rounded-md border border-white/10 px-2 py-1 text-[11px] font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-50"
                    >
                      ئافرەتان
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkSetGender('unisex')}
                      className="rounded-md border border-white/10 px-2 py-1 text-[11px] font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-50"
                    >
                      هەردوولا
                    </button>
                  </div>

                  {/* Bulk Delete */}
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setConfirmBulkDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DC2626]/40 bg-[#0A0A0B] px-3 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#DC2626]/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>سڕینەوە</span>
                  </button>
                </div>
              </section>
            )}

            {/* Full Product Management Table */}
            <section className="mt-6 overflow-hidden rounded-xl border border-white/10 bg-[#131317]">
              {loadingProducts ? (
                <div className="flex items-center justify-center py-16 text-[#D4AF37]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-base font-medium text-[#F8F7F4]">هیچ کاڵایەک نییە</p>
                  <p className="mt-1 text-xs text-[#F8F7F4]/55">
                    کاڵای نوێ زیاد بکە یان فایلی POS CSV هاوردە بکە.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Stacked Product Cards (md:hidden) */}
                  <div className="divide-y divide-white/10 md:hidden">
                    {paginatedProducts.map((product) => {
                      const discounted = hasActiveDiscount(product);
                      const pct = getDiscountPercent(product.price, product.discount_price);
                      const expiry = getExpiryStatus(product.specs?.expiry_date);
                      const isHidden = product.is_active === false;

                      return (
                        <div
                          key={`m-${product.id}`}
                          className={`p-3.5 transition-opacity ${
                            isHidden ? 'bg-white/[0.015] opacity-65' : ''
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white"
                              title="دەستکاری و بارکردنی وێنە"
                            >
                              <MonogramImage
                                key={`${product.id}-m-${product.image_url ?? ''}`}
                                imgKey={`${product.id}-m-${product.image_url ?? ''}`}
                                src={product.image_url}
                                alt={product.name}
                                fit="contain"
                                loading="eager"
                                className="h-full w-full"
                                imgClassName="p-1"
                              />
                              {product.image_url_2 && (
                                <span
                                  dir="ltr"
                                  className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-1 text-[9px] font-bold text-white"
                                >
                                  +1
                                </span>
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <p
                                dir="ltr"
                                className="truncate font-latin text-sm font-semibold text-[#F8F7F4] text-left"
                              >
                                {product.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#F8F7F4]/60">
                                <span dir="ltr" className="font-tabular text-[#D4AF37]">
                                  {product.code}
                                </span>
                                <span>·</span>
                                <span>{getCategoryLabel(product.category, 'ku', activeCategories)}</span>
                                {isHidden && (
                                  <span className="rounded bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                                    شاردراوە
                                  </span>
                                )}
                                {expiry && (expiry.status === 'expired' || expiry.status === 'soon') && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      expiry.status === 'expired'
                                        ? 'bg-[#DC2626]/20 text-[#FCA5A5]'
                                        : 'bg-amber-500/20 text-amber-300'
                                    }`}
                                  >
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {expiry.label}
                                  </span>
                                )}
                              </div>

                              {(() => {
                                const cat = normalizeCategory(product.category);
                                if (cat !== 'clothes' && cat !== 'shoes') return null;
                                if (isFreeSizeProduct(product)) {
                                  return (
                                    <div className="mt-1">
                                      <span className="inline-flex rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                                        Free Size
                                      </span>
                                    </div>
                                  );
                                }
                                const activeSizes = parseSizesList(product.specs);
                                if (activeSizes.length === 0) return null;
                                return (
                                  <div className="mt-1 flex flex-wrap gap-1" dir="ltr">
                                    {activeSizes.map((sz) => (
                                      <span
                                        key={`m-sz-${product.id}-${sz}`}
                                        className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-tabular text-[10px] font-medium text-[#F8F7F4]/80"
                                      >
                                        {sz}
                                      </span>
                                    ))}
                                  </div>
                                );
                              })()}

                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  {discounted ? (
                                    <div className="flex items-baseline gap-1.5">
                                      <span dir="ltr" className="font-tabular text-xs font-bold text-[#D4AF37]">
                                        {formatIQD(product.discount_price as number)} (-{pct}%)
                                      </span>
                                      <span dir="ltr" className="font-tabular text-[10px] text-[#F8F7F4]/45 line-through">
                                        {formatIQD(product.price)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span dir="ltr" className="font-tabular text-xs font-semibold text-[#F8F7F4]">
                                      {formatIQD(product.price)}
                                    </span>
                                  )}
                                </div>

                                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0A0B] px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    disabled={updatingStockId === product.id || Number(product.stock_qty) <= 0}
                                    onClick={() => handleInlineStockAdjust(product, -1)}
                                    className="flex h-7 w-7 items-center justify-center rounded text-[#F8F7F4]/75 hover:bg-white/10 disabled:opacity-30"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span
                                    className={`min-w-[22px] text-center font-tabular text-xs font-bold ${
                                      Number(product.stock_qty) <= 0
                                        ? 'text-[#FCA5A5]'
                                        : Number(product.stock_qty) <= 2
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    {Number(product.stock_qty) || 0}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={updatingStockId === product.id}
                                    onClick={() => handleInlineStockAdjust(product, 1)}
                                    className="flex h-7 w-7 items-center justify-center rounded text-[#F8F7F4]/75 hover:bg-white/10 disabled:opacity-30"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-5 gap-1.5">
                            <button
                              type="button"
                              disabled={togglingActiveId === product.id}
                              onClick={() => handleToggleProductVisibility(product)}
                              title={isHidden ? 'پیشاندان' : 'شاردنەوە'}
                              className={`flex min-h-[38px] items-center justify-center rounded-lg border text-xs ${
                                isHidden
                                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                                  : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/80'
                              }`}
                            >
                              {isHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => openDuplicateModal(product)}
                              title="کۆپیکردنی کاڵا"
                              className="flex min-h-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/80"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProductIds([]);
                                setDiscountProduct(product);
                              }}
                              title="داشکاندن"
                              className="flex min-h-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#0A0A0B] text-[#D4AF37]"
                            >
                              <Tag className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              title="دەستکاری"
                              className="flex min-h-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/85"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingProduct(product)}
                              title="سڕینەوە"
                              className="flex min-h-[38px] items-center justify-center rounded-lg border border-[#DC2626]/35 bg-[#0A0A0B] text-[#FCA5A5]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table (hidden on mobile) */}
                  <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b border-white/10 bg-[#0A0A0B] text-xs text-[#F8F7F4]/65">
                      <tr>
                        <th className="w-10 px-3 py-3.5 text-center">
                          <input
                            type="checkbox"
                            aria-label="هەڵبژاردنی هەموو کاڵاکان"
                            checked={
                              paginatedProducts.length > 0 &&
                              paginatedProducts.every((p) => selectedProductIds.includes(p.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                const pageIds = paginatedProducts.map((p) => p.id);
                                setSelectedProductIds((prev) =>
                                  Array.from(new Set([...prev, ...pageIds]))
                                );
                              } else {
                                const pageIdSet = new Set(paginatedProducts.map((p) => p.id));
                                setSelectedProductIds((prev) =>
                                  prev.filter((id) => !pageIdSet.has(id))
                                );
                              }
                            }}
                            className="h-4 w-4 accent-[#D4AF37]"
                          />
                        </th>
                        <th className="px-4 py-3.5">وێنەکان (1 & 2)</th>
                        <th className="px-4 py-3.5">ناو و کۆد</th>
                        <th className="px-4 py-3.5">بەش</th>
                        <th className="px-4 py-3.5">براند</th>
                        <th className="px-4 py-3.5">کۆگا</th>
                        <th className="px-4 py-3.5">نرخ</th>
                        <th className="px-4 py-3.5">کردارە خێراکان</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {paginatedProducts.map((product) => {
                        const discounted = hasActiveDiscount(product);
                        const pct = getDiscountPercent(product.price, product.discount_price);
                        const isSelected = selectedProductIds.includes(product.id);
                        const isHidden = product.is_active === false;
                        const expiry = getExpiryStatus(product.specs?.expiry_date);

                        return (
                          <tr
                            key={product.id}
                            className={`transition-colors hover:bg-white/[0.025] ${
                              isSelected ? 'bg-[#D4AF37]/[0.05]' : ''
                            } ${isHidden ? 'opacity-60' : ''}`}
                          >
                            <td className="px-3 py-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`هەڵبژاردنی ${product.name}`}
                                checked={isSelected}
                                onChange={() => toggleProductSelection(product.id)}
                                className="h-4 w-4 accent-[#D4AF37]"
                              />
                            </td>

                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => openEditModal(product)}
                                title="کلیک بکە بۆ دەستکاری و گۆڕینی وێنەکان"
                                className="group flex items-center gap-1.5 rounded-lg p-0.5 transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                              >
                                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-white transition-colors group-hover:border-[#D4AF37]">
                                  <MonogramImage
                                    key={`${product.id}-1-${product.image_url ?? ''}`}
                                    imgKey={`${product.id}-1-${product.image_url ?? ''}`}
                                    src={product.image_url}
                                    alt={`${product.name} - 1`}
                                    fit="contain"
                                    loading="eager"
                                    className="h-full w-full"
                                    imgClassName="p-0.5"
                                  />
                                  <span
                                    dir="ltr"
                                    className="absolute top-0.5 left-0.5 rounded bg-black/75 px-1 text-[9px] font-bold leading-tight text-white"
                                  >
                                    1
                                  </span>
                                </div>

                                {product.image_url_2 && product.image_url_2.trim() ? (
                                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-white transition-colors group-hover:border-[#D4AF37]">
                                    <MonogramImage
                                      key={`${product.id}-2-${product.image_url_2}`}
                                      imgKey={`${product.id}-2-${product.image_url_2}`}
                                      src={product.image_url_2}
                                      alt={`${product.name} - 2`}
                                      fit="contain"
                                      loading="eager"
                                      className="h-full w-full"
                                      imgClassName="p-0.5"
                                    />
                                    <span
                                      dir="ltr"
                                      className="absolute top-0.5 left-0.5 rounded bg-black/75 px-1 text-[9px] font-bold leading-tight text-white"
                                    >
                                      2
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0A0A0B] text-[10px] font-semibold text-[#F8F7F4]/30 transition-colors group-hover:border-[#D4AF37]/60 group-hover:text-[#D4AF37]/80">
                                    2
                                  </div>
                                )}
                              </button>
                            </td>

                            <td className="px-4 py-3 max-w-[260px]">
                              <p dir="ltr" className="font-latin font-semibold text-[#F8F7F4] truncate text-left">
                                {product.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#F8F7F4]/55">
                                <span dir="ltr" className="font-tabular text-[#D4AF37]">
                                  {product.code}
                                </span>
                                {isHidden && (
                                  <span className="rounded bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                                    شاردراوە
                                  </span>
                                )}
                                {expiry && (expiry.status === 'expired' || expiry.status === 'soon') && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      expiry.status === 'expired'
                                        ? 'bg-[#DC2626]/20 text-[#FCA5A5]'
                                        : 'bg-amber-500/20 text-amber-300'
                                    }`}
                                  >
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {expiry.label}
                                  </span>
                                )}
                              </div>
                              {(() => {
                                const cat = normalizeCategory(product.category);
                                if (cat !== 'clothes' && cat !== 'shoes') return null;
                                if (isFreeSizeProduct(product)) {
                                  return (
                                    <div className="mt-1">
                                      <span className="inline-flex rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                                        Free Size
                                      </span>
                                    </div>
                                  );
                                }
                                const activeSizes = parseSizesList(product.specs);
                                if (activeSizes.length === 0) return null;
                                return (
                                  <div className="mt-1 flex flex-wrap gap-1" dir="ltr">
                                    {activeSizes.map((sz) => (
                                      <span
                                        key={`d-sz-${product.id}-${sz}`}
                                        className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-tabular text-[10px] font-medium text-[#F8F7F4]/80"
                                      >
                                        {sz}
                                      </span>
                                    ))}
                                  </div>
                                );
                              })()}
                            </td>

                            <td className="px-4 py-3 text-xs text-[#F8F7F4]/80 whitespace-nowrap">
                              {getCategoryLabel(product.category, 'ku', activeCategories)}
                            </td>

                            <td dir="ltr" className="px-4 py-3 font-latin text-xs text-[#F8F7F4]/80 text-right">
                              {product.brand}
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0A0B] px-1.5 py-1">
                                  <button
                                    type="button"
                                    disabled={updatingStockId === product.id || Number(product.stock_qty) <= 0}
                                    onClick={() => handleInlineStockAdjust(product, -1)}
                                    aria-label="کەمکردنەوەی کۆگا"
                                    className="flex h-6 w-6 items-center justify-center rounded text-[#F8F7F4]/70 hover:bg-white/10 hover:text-[#F8F7F4] disabled:opacity-30"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span
                                    className={`min-w-[24px] text-center font-tabular text-xs font-semibold ${
                                      Number(product.stock_qty) <= 0
                                        ? 'text-[#FCA5A5]'
                                        : Number(product.stock_qty) <= 2
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    {Number(product.stock_qty) || 0}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={updatingStockId === product.id}
                                    onClick={() => handleInlineStockAdjust(product, 1)}
                                    aria-label="زیادکردنی کۆگا"
                                    className="flex h-6 w-6 items-center justify-center rounded text-[#F8F7F4]/70 hover:bg-white/10 hover:text-[#D4AF37] disabled:opacity-30"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                                {Number(product.stock_qty) <= 0 && (
                                  <span className="rounded bg-[#DC2626]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                                    نەماوە
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              {discounted ? (
                                <div>
                                  <span dir="ltr" className="block font-tabular text-xs text-[#F8F7F4]/45 line-through">
                                    {formatIQD(product.price)}
                                  </span>
                                  <span dir="ltr" className="font-tabular text-xs font-bold text-[#D4AF37]">
                                    {formatIQD(product.discount_price as number)} (-{pct}%)
                                  </span>
                                </div>
                              ) : (
                                <span dir="ltr" className="font-tabular text-xs font-medium text-[#F8F7F4]">
                                  {formatIQD(product.price)}
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={togglingActiveId === product.id}
                                  onClick={() => handleToggleProductVisibility(product)}
                                  className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                                    isHidden
                                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                      : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/80 hover:border-[#D4AF37] hover:text-[#D4AF37]'
                                  }`}
                                  title={isHidden ? 'پیشاندان لە فرۆشگا' : 'شاردنەوە لە فرۆشگا'}
                                  aria-label={isHidden ? 'پیشاندان' : 'شاردنەوە'}
                                >
                                  {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openDuplicateModal(product)}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/80 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                                  title="کۆپیکردنی کاڵا (Duplicate)"
                                  aria-label="کۆپیکردن"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedProductIds([]);
                                    setDiscountProduct(product);
                                  }}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0B] text-[#D4AF37] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37]/10"
                                  title="ڕێکخستنی داشکاندن"
                                  aria-label="داشکاندن"
                                >
                                  <Tag className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditModal(product)}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                                  title="دەستکاری"
                                  aria-label="دەستکاری"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeletingProduct(product)}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DC2626]/35 bg-[#0A0A0B] text-[#FCA5A5] transition-colors hover:bg-[#DC2626]/15"
                                  title="سڕینەوە"
                                  aria-label="سڕینەوە"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar (25 items per page) */}
                {filteredProducts.length > ADMIN_PAGE_SIZE && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0A0A0B]/60 px-4 py-3 text-xs text-[#F8F7F4]/75">
                    <span className="font-tabular">
                      پیشاندانی {formatNumber(pageStartIndex + 1)}–
                      {formatNumber(Math.min(pageStartIndex + ADMIN_PAGE_SIZE, filteredProducts.length))}{' '}
                      لە {formatNumber(filteredProducts.length)} کاڵا
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-[#131317] px-3 py-1.5 text-xs font-medium text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        <span>پێشوو</span>
                      </button>

                      <span className="min-w-[84px] text-center font-tabular text-xs font-semibold text-[#D4AF37]">
                        لاپەڕە {formatNumber(safePage)} لە {formatNumber(totalPages)}
                      </span>

                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-[#131317] px-3 py-1.5 text-xs font-medium text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <span>دواتر</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
                </>
              )}
            </section>
          </>
        ) : activeTab === 'orders' ? (
          <>
            {/* 4 Orders KPI Summary Cards */}
            <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setOrderStatusFilter(orderStatusFilter === 'نوێ' ? 'all' : 'نوێ')}
                className={`rounded-xl border bg-[#131317] p-4 text-right transition-colors ${
                  orderStatusFilter === 'نوێ'
                    ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#F8F7F4]/65">ئۆردەرە نوێیەکان</span>
                  <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
                </div>
                <p dir="ltr" className="mt-2 font-tabular text-2xl font-bold text-[#D4AF37] text-right">
                  {formatNumber(orderKpis.freshCount)}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrderStatusFilter(
                    orderStatusFilter === 'نێردرا بۆ گەیاندن' ? 'all' : 'نێردرا بۆ گەیاندن'
                  )
                }
                className={`rounded-xl border bg-[#131317] p-4 text-right transition-colors ${
                  orderStatusFilter === 'نێردرا بۆ گەیاندن'
                    ? 'border-sky-400 ring-1 ring-sky-400/40'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#F8F7F4]/65">لای کۆمپانیای گەیاندن</span>
                  <Truck className="h-4 w-4 text-sky-400" />
                </div>
                <p dir="ltr" className="mt-2 font-tabular text-2xl font-bold text-sky-300 text-right">
                  {formatNumber(orderKpis.dispatchedCount)}
                </p>
                <p dir="ltr" className="mt-0.5 font-tabular text-xs text-[#F8F7F4]/60 text-right">
                  {formatIQD(orderKpis.dispatchedTotal)}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrderStatusFilter(orderStatusFilter === 'گەیشت' ? 'all' : 'گەیشت')
                }
                className={`rounded-xl border bg-[#131317] p-4 text-right transition-colors ${
                  orderStatusFilter === 'گەیشت'
                    ? 'border-emerald-400 ring-1 ring-emerald-400/40'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#F8F7F4]/65">فرۆشی گەیشتوو</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <p dir="ltr" className="mt-2 font-tabular text-2xl font-bold text-emerald-300 text-right">
                  {formatNumber(orderKpis.deliveredCount)}
                </p>
                <p dir="ltr" className="mt-0.5 font-tabular text-xs text-[#F8F7F4]/60 text-right">
                  {formatIQD(orderKpis.deliveredTotal)}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOrderStatusFilter(orderStatusFilter === 'گەڕایەوە' ? 'all' : 'گەڕایەوە')
                }
                className={`rounded-xl border bg-[#131317] p-4 text-right transition-colors ${
                  orderStatusFilter === 'گەڕایەوە'
                    ? 'border-[#FCA5A5] ring-1 ring-[#DC2626]/40'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#F8F7F4]/65">گەڕاوەکان</span>
                  <RotateCcw className="h-4 w-4 text-[#FCA5A5]" />
                </div>
                <p dir="ltr" className="mt-2 font-tabular text-2xl font-bold text-[#FCA5A5] text-right">
                  {formatNumber(orderKpis.returnedCount)}
                </p>
                <p dir="ltr" className="mt-0.5 font-tabular text-xs text-[#F8F7F4]/60 text-right">
                  {formatIQD(orderKpis.returnedTotal)}
                </p>
              </button>
            </section>

            {/* Orders Search & Status Filter Pills */}
            <section className="mt-4 space-y-3 rounded-xl border border-white/10 bg-[#131317] p-4">
              <div className="relative w-full">
                <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#F8F7F4]/45" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="گەڕان بە ژمارەی ئۆردەر، ناوی کڕیار، مۆبایل یان شار..."
                  className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] py-2 pr-10 pl-3 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['all', ...ORDER_STATUSES] as const).map((statusKey) => {
                  const active = orderStatusFilter === statusKey;
                  return (
                    <button
                      key={`order-filter-${statusKey}`}
                      type="button"
                      onClick={() => setOrderStatusFilter(statusKey)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                          : 'border border-white/10 bg-[#0A0A0B] text-[#F8F7F4]/70 hover:text-[#F8F7F4]'
                      }`}
                    >
                      {statusKey === 'all' ? 'هەمووی' : statusKey}
                    </button>
                  );
                })}

                <span className="mr-auto font-tabular text-xs text-[#F8F7F4]/55">
                  {filteredOrders.length} ئۆردەر
                </span>
              </div>
            </section>

            {/* Orders Error / SQL Helper */}
            {ordersError && (
              <div className="mt-6 rounded-xl border border-[#DC2626]/40 bg-[#131317] p-5">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FCA5A5]" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[#FCA5A5]">هەڵە لە پەیوەندی بە خشتەی orders</p>
                    <p dir="ltr" className="mt-1 font-mono text-xs text-[#F8F7F4]/70">
                      {ordersError}
                    </p>
                    <div className="mt-4 rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs text-[#D4AF37]">Supabase Orders & Products SQL Helper</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(SETUP_SQL_SNIPPET);
                            setCopiedSql(true);
                            setTimeout(() => setCopiedSql(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[#F8F7F4]/70 hover:text-[#D4AF37]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copiedSql ? 'کۆپی کرا' : 'کۆپیکردنی SQL'}</span>
                        </button>
                      </div>
                      <pre dir="ltr" className="overflow-x-auto font-mono text-[11px] text-[#F8F7F4]/75">
                        {SETUP_SQL_SNIPPET}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Orders List */}
            <section className="mt-6 space-y-4">
              {loadingOrders ? (
                <div className="flex items-center justify-center rounded-xl border border-white/10 bg-[#131317] py-16 text-[#D4AF37]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#131317] py-16 text-center">
                  <Package className="mx-auto h-9 w-9 text-[#D4AF37]/40" />
                  <p className="mt-3 text-base font-medium text-[#F8F7F4]">هیچ ئۆردەرێک تۆمار نەکراوە</p>
                  <p className="mt-1 text-xs text-[#F8F7F4]/55">
                    کاتێک کڕیارەکان لە سەبەتەوە داواکاری دەنێرن، ڕاستەوخۆ لێرە دەردەکەون.
                  </p>
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const formattedDate = order.created_at
                    ? new Date(order.created_at).toLocaleString('en-GB', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  const statusAccent =
                    order.status === 'گەیشت'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : order.status === 'نێردرا بۆ گەیاندن'
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                      : order.status === 'لە ئامادەکردندایە'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      : order.status === 'گەڕایەوە'
                      ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#FCA5A5]'
                      : 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37]';

                  return (
                    <div
                      key={order.id}
                      className="rounded-xl border border-white/10 bg-[#131317] p-5 transition-colors hover:border-[#D4AF37]/30"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <span
                              dir="ltr"
                              className="rounded-md border border-[#D4AF37]/40 bg-[#0A0A0B] px-2.5 py-1 font-tabular text-xs font-bold text-[#D4AF37]"
                            >
                              {order.order_number}
                            </span>
                            <span className="text-sm font-bold text-[#F8F7F4]">
                              {order.customer_name}
                            </span>
                            {formattedDate && (
                              <span dir="ltr" className="font-tabular text-xs text-[#F8F7F4]/45">
                                {formattedDate}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#F8F7F4]/70">
                            <a
                              href={`tel:${order.customer_phone}`}
                              dir="ltr"
                              className="inline-flex items-center gap-1.5 font-tabular text-[#F8F7F4]/85 hover:text-[#D4AF37]"
                            >
                              <Phone className="h-3.5 w-3.5 text-[#D4AF37]" />
                              <span>{order.customer_phone}</span>
                            </a>
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                              <span>
                                {order.city} — {order.address}
                              </span>
                            </span>
                          </div>

                          {order.notes && (
                            <p className="text-xs text-[#F8F7F4]/55">
                              تێبینی: {order.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <select
                            aria-label="گۆڕینی دۆخی ئۆردەر"
                            disabled={updatingOrderId === order.id}
                            value={order.status}
                            onChange={(e) =>
                              handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold focus:outline-none ${statusAccent}`}
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-[#131317] text-[#F8F7F4]">
                                {s}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setPrintingOrder(order)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#0A0A0B] px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10"
                            title="چاپکردنی وەسڵ"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>چاپکردنی وەسڵ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingOrder(order)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DC2626]/35 bg-[#0A0A0B] px-3 py-1.5 text-xs text-[#FCA5A5] hover:bg-[#DC2626]/15"
                            title="سڕینەوەی ئۆردەر"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>سڕینەوە</span>
                          </button>
                        </div>
                      </div>

                      {/* Order Items & Totals */}
                      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="space-y-2 lg:col-span-8">
                          {Array.isArray(order.items) &&
                            order.items.map((item, idx) => (
                              <div
                                key={`${order.id}-${item.product_id}-${idx}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-[#0A0A0B] px-3.5 py-2 text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span dir="ltr" className="font-latin font-medium text-[#F8F7F4]">
                                    {item.name}
                                  </span>
                                  <span dir="ltr" className="font-tabular text-[#D4AF37]">
                                    ({item.code})
                                  </span>
                                  {item.selected_color && (
                                    <span className="rounded border border-white/20 px-1.5 py-0.5 text-[11px] text-[#F8F7F4]/90">
                                      ڕەنگ: {item.selected_color}
                                    </span>
                                  )}
                                  {item.selected_size && (
                                    <span
                                      dir="ltr"
                                      className="rounded border border-[#D4AF37]/30 px-1.5 py-0.5 font-tabular text-[11px] text-[#D4AF37]"
                                    >
                                      {item.selected_size}
                                    </span>
                                  )}
                                </div>

                                <div dir="ltr" className="flex items-center gap-3 font-tabular text-[#F8F7F4]/80">
                                  <span>× {item.quantity}</span>
                                  <span className="font-semibold text-[#F8F7F4]">
                                    {formatIQD(item.line_total)}
                                  </span>
                                </div>
                              </div>
                            ))}
                        </div>

                        <div className="flex flex-col justify-center space-y-1.5 rounded-lg border border-[#D4AF37]/20 bg-[#0A0A0B] p-4 text-xs lg:col-span-4">
                          <div className="flex items-center justify-between text-[#F8F7F4]/70">
                            <span>نرخی کاڵاکان</span>
                            <span dir="ltr" className="font-tabular">
                              {formatIQD(order.subtotal)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[#F8F7F4]/70">
                            <span>گەیاندن ({order.city})</span>
                            <span dir="ltr" className="font-tabular">
                              {formatIQD(order.delivery_fee)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-sm font-bold text-[#D4AF37]">
                            <span>کۆی گشتی</span>
                            <span dir="ltr" className="font-tabular">
                              {formatIQD(order.total)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </>
        ) : (
          <StoreSettingsTab
            settings={storeSettings}
            onChange={setStoreSettings}
            onSave={() => handleSaveStoreSettings()}
            saving={savingSettings}
            settingsError={settingsError}
            setupSql={SETUP_SQL_SNIPPET}
            copiedSql={copiedSql}
            onCopySql={() => {
              navigator.clipboard?.writeText(SETUP_SQL_SNIPPET);
              setCopiedSql(true);
              setTimeout(() => setCopiedSql(false), 2000);
            }}
            logoCacheBust={logoCacheBust}
            uploadingLogo={uploadingLogo}
            onUploadLogo={handleStoreLogoUpload}
            heroSlideCacheBusts={heroSlideCacheBusts}
            heroSlideFallbacks={heroSlideFallbacks}
            onHeroSlideError={(idx) =>
              setHeroSlideFallbacks((prev) => ({ ...prev, [idx]: true }))
            }
            uploadingSlide={uploadingSlide}
            onUploadHeroSlide={handleHeroSlideUpload}
            onResetHeroSlide={handleResetHeroSlide}
            uploadingCategory={uploadingCategory}
            onUploadCategoryImage={handleUploadCategoryImage}
            onResetCategoryImage={handleResetCategoryImage}
            onAddCategory={handleAddCategory}
          />
        )}
      </main>

      {/* Modals */}
      <ProductFormModal
        key={editingProduct?.id ?? (duplicateProduct ? `dup-${duplicateProduct.id}` : 'new')}
        isOpen={isFormOpen}
        editingProduct={editingProduct}
        duplicateFrom={duplicateProduct}
        availableBrands={mergedAvailableBrands}
        categories={activeCategories}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProduct(null);
          setDuplicateProduct(null);
        }}
        onSaved={() => {
          fetchAllProducts();
          showToast('گۆڕانکارییەکان پاشەکەوت کران');
        }}
      />

      {/* Dispatch Stock Deduction Confirmation Modal */}
      {pendingDispatchOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
            <div className="flex items-center gap-2.5 text-sky-300">
              <Truck className="h-5 w-5" />
              <h3 className="text-base font-bold">ناردنی ئۆردەر بۆ گەیاندن</h3>
            </div>
            <p className="mt-3 text-sm text-[#F8F7F4]/90">
              ئایا ژمارەی ئەم کاڵایانە لە کۆگای ماڵپەڕ کەم بکرێنەوە؟
            </p>
            <div className="mt-3 space-y-1 rounded-xl border border-white/10 bg-[#0A0A0B] p-3 text-xs text-[#F8F7F4]/75">
              {Array.isArray(pendingDispatchOrder.items) &&
                pendingDispatchOrder.items.map((item, idx) => (
                  <div key={`${item.product_id}-${idx}`} className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="truncate font-latin">
                      {item.name} ({item.code})
                    </span>
                    <span dir="ltr" className="shrink-0 font-tabular font-bold text-[#D4AF37]">
                      -{item.quantity}
                    </span>
                  </div>
                ))}
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={dispatchBusy}
                onClick={() => setPendingDispatchOrder(null)}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-[#F8F7F4]/80 hover:bg-white/5"
              >
                هەڵوەشاندنەوە
              </button>
              <button
                type="button"
                disabled={dispatchBusy}
                onClick={() =>
                  applyOrderStatusUpdate(
                    pendingDispatchOrder.id,
                    'نێردرا بۆ گەیاندن',
                    false,
                    pendingDispatchOrder
                  )
                }
                className="rounded-lg border border-white/20 bg-[#0A0A0B] px-3.5 py-2 text-xs font-medium text-[#F8F7F4] hover:border-white/40 disabled:opacity-50"
              >
                نەخێر، تەنها دۆخ بگۆڕە
              </button>
              <button
                type="button"
                disabled={dispatchBusy}
                onClick={() =>
                  applyOrderStatusUpdate(
                    pendingDispatchOrder.id,
                    'نێردرا بۆ گەیاندن',
                    true,
                    pendingDispatchOrder
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0A0A0B] hover:bg-[#E8CC6D] disabled:opacity-50"
              >
                {dispatchBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>بەڵێ، کەم بکرێنەوە</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Order Receipt Modal */}
      {printingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white text-[#111111] shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3">
              <span className="text-sm font-bold text-[#111111]">وەسڵی ئۆردەر</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>چاپکردن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingOrder(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 text-zinc-600 hover:text-black"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div id="printable-receipt" dir="rtl" className="p-6 text-[#111111]">
              <div className="flex items-start justify-between border-b-2 border-[#111111] pb-4">
                <div>
                  <h2 dir="ltr" className="font-luxury text-2xl font-bold tracking-tight text-right">
                    Mustafa Brand
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-600">
                    پسوولەی فەرمی داواکاری و گەیاندن
                  </p>
                </div>
                <div className="text-left">
                  <p dir="ltr" className="font-tabular text-sm font-bold">
                    {printingOrder.order_number}
                  </p>
                  {printingOrder.created_at && (
                    <p dir="ltr" className="mt-0.5 font-tabular text-[11px] text-zinc-600">
                      {new Date(printingOrder.created_at).toLocaleString('en-GB', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3 text-xs">
                <div>
                  <span className="block text-[10px] text-zinc-500">ناوی کڕیار</span>
                  <span className="font-bold">{printingOrder.customer_name}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500">ژمارەی مۆبایل</span>
                  <span dir="ltr" className="inline-block font-tabular font-bold">
                    {printingOrder.customer_phone}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-[10px] text-zinc-500">ناونیشان</span>
                  <span className="font-medium">
                    {printingOrder.city} — {printingOrder.address}
                  </span>
                </div>
                {printingOrder.notes && (
                  <div className="col-span-2 border-t border-zinc-200 pt-2">
                    <span className="block text-[10px] text-zinc-500">تێبینی</span>
                    <span>{printingOrder.notes}</span>
                  </div>
                )}
              </div>

              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-300 text-right text-[11px] text-zinc-600">
                    <th className="py-2 font-semibold">کاڵا / کۆد</th>
                    <th className="py-2 font-semibold">وردەکاری</th>
                    <th className="py-2 text-center font-semibold">بڕ</th>
                    <th className="py-2 text-left font-semibold">کۆ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {Array.isArray(printingOrder.items) &&
                    printingOrder.items.map((item, idx) => (
                      <tr key={`rcpt-${item.product_id}-${idx}`}>
                        <td className="py-2">
                          <div dir="ltr" className="font-latin font-semibold text-right">
                            {item.name}
                          </div>
                          <div dir="ltr" className="font-tabular text-[10px] text-zinc-500 text-right">
                            {item.code}
                          </div>
                        </td>
                        <td className="py-2 text-[11px] text-zinc-700">
                          {[
                            item.selected_color ? `ڕەنگ: ${item.selected_color}` : '',
                            item.selected_size ? `قەبارە: ${item.selected_size}` : '',
                          ]
                            .filter(Boolean)
                            .join(' • ') || '—'}
                        </td>
                        <td dir="ltr" className="py-2 text-center font-tabular font-semibold">
                          {item.quantity}
                        </td>
                        <td dir="ltr" className="py-2 text-left font-tabular font-semibold">
                          {formatIQD(item.line_total)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              <div className="mt-4 space-y-1.5 border-t-2 border-[#111111] pt-3 text-xs">
                <div className="flex items-center justify-between text-zinc-600">
                  <span>کۆی کاڵاکان</span>
                  <span dir="ltr" className="font-tabular font-medium">
                    {formatIQD(printingOrder.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-zinc-600">
                  <span>کرێی گەیاندن ({printingOrder.city})</span>
                  <span dir="ltr" className="font-tabular font-medium">
                    {formatIQD(printingOrder.delivery_fee)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-300 pt-2 text-base font-bold">
                  <span>کۆی گشتی</span>
                  <span dir="ltr" className="font-tabular">
                    {formatIQD(printingOrder.total)}
                  </span>
                </div>
              </div>

              <p className="mt-5 text-center text-[11px] text-zinc-500">
                سوپاس بۆ متمانەتان بە Mustafa Brand
              </p>
            </div>
          </div>
        </div>
      )}

      <QuickDiscountModal
        product={discountProduct}
        onClose={() => setDiscountProduct(null)}
        onSaved={() => {
          fetchAllProducts();
          showToast('داشکاندن نوێکرایەوە');
        }}
      />

      <CsvImportModal
        isOpen={isCsvOpen}
        existingCodes={existingCodes}
        onClose={() => setIsCsvOpen(false)}
        onImported={() => {
          fetchAllProducts();
          showToast('فایلی CSV هاوتاکرا');
        }}
      />

      {/* Delete Product Confirmation Modal */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#DC2626]/40 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
            <h3 className="text-base font-bold text-[#FCA5A5]">دڵنیایت لە سڕینەوەی ئەم کاڵایە؟</h3>
            <p dir="ltr" className="mt-2 font-latin text-sm text-[#F8F7F4]/80 text-left">
              {deletingProduct.name} ({deletingProduct.code})
            </p>
            <p className="mt-2 text-xs text-[#F8F7F4]/55">
              ئەم کردارە ناگەڕێتەوە و وێنەکەشی لە کۆگای وێنەکان دەسڕدرێتەوە.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingProduct(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F8F7F4]/80"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={confirmDeleteProduct}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-[#F8F7F4] hover:bg-[#B91C1C]"
              >
                {deletingBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>بەڵێ، بیسڕەوە</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Order Confirmation Modal */}
      {deletingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#DC2626]/40 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
            <h3 className="text-base font-bold text-[#FCA5A5]">دڵنیایت لە سڕینەوەی ئەم ئۆردەرە؟</h3>
            <p dir="ltr" className="mt-2 font-tabular text-sm text-[#F8F7F4]/80 text-left">
              {deletingOrder.order_number} — {deletingOrder.customer_name}
            </p>
            <p className="mt-2 text-xs text-[#F8F7F4]/55">
              ئەم کردارە ناگەڕێتەوە و زانیاری ئۆردەرەکە لە بنکەی زانیاری دەسڕدرێتەوە.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deletingOrderBusy}
                onClick={() => setDeletingOrder(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F8F7F4]/80"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="button"
                disabled={deletingOrderBusy}
                onClick={confirmDeleteOrder}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-[#F8F7F4] hover:bg-[#B91C1C]"
              >
                {deletingOrderBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>بەڵێ، بیسڕەوە</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Products Confirmation Modal */}
      {confirmBulkDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#DC2626]/40 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
            <h3 className="text-base font-bold text-[#FCA5A5]">
              دڵنیایت لە سڕینەوەی {formatNumber(selectedProductIds.length)} کاڵا؟
            </h3>
            <p className="mt-2 text-xs text-[#F8F7F4]/60">
              ئەم کردارە ناگەڕێتەوە و هەموو کاڵا هەڵبژێردراوەکان و وێنەکانیان دەسڕدرێنەوە.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setConfirmBulkDeleteOpen(false)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F8F7F4]/80"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={confirmBulkDeleteProducts}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-[#F8F7F4] hover:bg-[#B91C1C]"
              >
                {bulkBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>بەڵێ، هەموویان بسڕەوە</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Category Inventory Valuation Modal (Accounting Breakdown) */}
      {isValuationModalOpen && (
        <div
          onClick={() => setIsValuationModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="بەهای کۆگا بەپێی بەشەکان"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#131317] text-[#F8F7F4] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#F8F7F4]">
                  ڕاپۆرتی بەهای کۆگا بەپێی بەشەکان
                </h3>
                <p className="mt-0.5 text-xs text-[#F8F7F4]/55">
                  ژمارەی کاڵا، کۆی دانەکان و کۆی بەها بە دیناری عێراقی (لەسەر بنەمای نرخی ئەسڵی)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsValuationModalOpen(false)}
                aria-label="داخستن"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#F8F7F4]/70 hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto">
              <table className="w-full text-right text-sm">
                <thead className="sticky top-0 border-b border-white/10 bg-[#0A0A0B] text-xs text-[#F8F7F4]/65">
                  <tr>
                    <th className="px-5 py-3">بەش</th>
                    <th className="px-4 py-3 text-center">ژمارەی کاڵا</th>
                    <th className="px-4 py-3 text-center">کۆی دانەکان</th>
                    <th className="px-5 py-3 text-left">بەها (IQD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {categoryValuation.rows.map((row) => (
                    <tr
                      key={row.key}
                      onClick={() => {
                        setActiveTab('products');
                        setSearchQuery('');
                        setBrandFilter('all');
                        setQuickFilter('all');
                        setCategoryFilter(row.key);
                        setCurrentPage(1);
                        setIsValuationModalOpen(false);
                      }}
                      className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                      title={`پیشاندانی کاڵاکانی ${row.label}`}
                    >
                      <td className="px-5 py-3 font-medium text-[#F8F7F4]">{row.label}</td>
                      <td className="px-4 py-3 text-center font-tabular text-xs text-[#F8F7F4]/80">
                        {formatNumber(row.itemCount)}
                      </td>
                      <td className="px-4 py-3 text-center font-tabular text-xs text-[#F8F7F4]/80">
                        {formatNumber(row.totalPieces)}
                      </td>
                      <td
                        dir="ltr"
                        className="px-5 py-3 text-left font-tabular text-xs font-semibold text-[#D4AF37]"
                      >
                        {formatIQD(row.totalValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-[#D4AF37]/30 bg-[#0A0A0B]">
                  <tr>
                    <td className="px-5 py-3.5 font-bold text-[#F8F7F4]">کۆی گشتی</td>
                    <td className="px-4 py-3.5 text-center font-tabular text-sm font-bold text-[#F8F7F4]">
                      {formatNumber(categoryValuation.grandItems)}
                    </td>
                    <td className="px-4 py-3.5 text-center font-tabular text-sm font-bold text-[#F8F7F4]">
                      {formatNumber(categoryValuation.grandPieces)}
                    </td>
                    <td
                      dir="ltr"
                      className="px-5 py-3.5 text-left font-tabular text-sm font-bold text-[#D4AF37]"
                    >
                      {formatIQD(categoryValuation.grandValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex items-center justify-end border-t border-white/10 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setIsValuationModalOpen(false)}
                className="rounded-lg border border-white/15 bg-[#0A0A0B] px-4 py-2 text-xs font-medium text-[#F8F7F4]/85 hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                داخستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
