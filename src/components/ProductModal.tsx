import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ShoppingBag,
  Check,
  AlertTriangle,
  XCircle,
  Plus,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Droplets,
  SunMedium,
  Clock,
  Layers,
  Link2,
  Bell,
  Heart,
  MessageCircle,
  Ruler,
  Share2,
  Scale,
  Zap,
} from 'lucide-react';
import {
  formatIQD,
  getCategoryLabel,
  getDiscountPercent,
  getEffectivePrice,
  getProductSubType,
  getStockBadge,
  hasActiveDiscount,
  isBagCategory,
  isFreeSizeProduct,
  normalizeCategory,
  normalizeFitScale,
  normalizePerfumeVolume,
  parseColorVariants,
  parseSizesList,
  SupportedLang,
} from '../lib/format';
import { formatPerfumeGender, TRANSLATIONS } from '../lib/i18n';
import {
  getOutOfStockNotifyUrl,
  getProductInquiryUrl,
  getProductShareUrl,
} from '../lib/supabase';
import { Product, StoreCategory } from '../types/product';
import { MonogramImage } from './MonogramImage';
import { SizeGuidePanel } from './SizeGuidePanel';

interface ProductModalProps {
  product: Product | null;
  allProducts: Product[];
  categories?: StoreCategory[];
  lang: SupportedLang;
  whatsappNumber?: string;
  preselectedSize?: string;
  preselectedColor?: string;
  isWishlisted: boolean;
  isInCompare?: boolean;
  showSizeFinder?: boolean;
  showShareButton?: boolean;
  showWhatsappInquiry?: boolean;
  showBuyNow?: boolean;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (product: Product) => void;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    selectedSize?: string,
    selectedColor?: string,
    selectedColorImage?: string
  ) => void;
  onBuyNow?: (
    product: Product,
    selectedSize?: string,
    selectedColor?: string,
    selectedColorImage?: string
  ) => void;
  onBrowseSize?: (size: string, category: 'clothes' | 'shoes') => void;
}

export function ProductModal({
  product,
  allProducts,
  categories,
  lang,
  whatsappNumber,
  preselectedSize,
  preselectedColor,
  isWishlisted,
  isInCompare = false,
  showSizeFinder = true,
  showShareButton = true,
  showWhatsappInquiry = true,
  showBuyNow = true,
  onToggleWishlist,
  onToggleCompare,
  onClose,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onBrowseSize,
}: ProductModalProps) {
  const t = TRANSLATIONS[lang];
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 });
  const lightboxDragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColorIndex, setSelectedColorIndex] = useState<number>(0);
  const [sizeError, setSizeError] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [showShareFallback, setShowShareFallback] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);

  const colorVariants = useMemo(() => parseColorVariants(product?.specs), [product?.specs]);

  const images = useMemo(() => {
    if (!product) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const addUnique = (url?: string | null) => {
      const trimmed = url?.trim();
      if (!trimmed || seen.has(trimmed)) return;
      seen.add(trimmed);
      list.push(trimmed);
    };
    addUnique(product.image_url);
    addUnique(product.image_url_2);
    colorVariants.forEach((cv) => addUnique(cv.image_url));
    return list;
  }, [product, colorVariants]);

  useEffect(() => {
    setDragOffsetX(0);
    setIsLightboxOpen(false);
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    setSizeError(false);
    setLinkCopied(false);
    setShowSizeGuide(false);
    setShowShareFallback(false);
    touchStartRef.current = null;
    didSwipeRef.current = false;

    if (product && preselectedSize) {
      const cat = normalizeCategory(product.category);
      const sizes = cat === 'clothes' || cat === 'shoes' ? parseSizesList(product.specs) : [];
      setSelectedSize(sizes.includes(preselectedSize) ? preselectedSize : '');
    } else {
      setSelectedSize('');
    }

    if (product && colorVariants.length > 0) {
      const targetNorm = preselectedColor?.trim().toLowerCase();
      let initialIdx = 0;
      if (targetNorm) {
        const byNameIdx = colorVariants.findIndex(
          (c) => (c.name || '').trim().toLowerCase() === targetNorm
        );
        if (byNameIdx >= 0) {
          initialIdx = byNameIdx;
        } else {
          const numMatch = targetNorm.match(/^#(\d+)$/);
          if (numMatch) {
            const parsedIdx = Number(numMatch[1]) - 1;
            if (parsedIdx >= 0 && parsedIdx < colorVariants.length) {
              initialIdx = parsedIdx;
            }
          }
        }
      }
      setSelectedColorIndex(initialIdx);

      const chosen = colorVariants[initialIdx];
      if (chosen?.image_url && targetNorm) {
        const imgIdx = images.indexOf(chosen.image_url.trim());
        setActiveImageIdx(imgIdx >= 0 ? imgIdx : 0);
      } else {
        setActiveImageIdx(0);
      }
    } else {
      setSelectedColorIndex(0);
      setActiveImageIdx(0);
    }
    // Intentionally reset ONLY when switching to a different product id so user swatch taps never snap back to #1
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isLightboxOpen) {
          setIsLightboxOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, isLightboxOpen, onClose]);

  const normalizedCategory = product ? normalizeCategory(product.category) : 'clothes';
  const specs = product?.specs || null;
  const isFreeSize = isFreeSizeProduct(product);
  const availableSizes =
    !isFreeSize && (normalizedCategory === 'clothes' || normalizedCategory === 'shoes')
      ? parseSizesList(specs)
      : [];
  const fitScale = normalizeFitScale(specs?.fit_scale);
  const fitNote = (specs?.fit_note || '').trim();

  const productSubType = product ? getProductSubType(product) : '';
  const perfumeGenderLabel = specs?.gender ? formatPerfumeGender(specs.gender, lang) : '';
  const perfumeVolumeLabel = specs?.volume_ml ? normalizePerfumeVolume(specs.volume_ml) : '';

  const hasPerfumeNotes = Boolean(
    normalizedCategory === 'perfume' &&
      (specs?.top_notes ||
        specs?.heart_notes ||
        specs?.base_notes ||
        specs?.season ||
        perfumeGenderLabel ||
        perfumeVolumeLabel)
  );

  const hasWatchSpecs = Boolean(
    normalizedCategory === 'watch' &&
      (specs?.case_size || specs?.strap_type || specs?.water_resistance)
  );

  const isBagProduct = Boolean(product && isBagCategory(product.category));
  const hasBagSpecs = Boolean(
    isBagProduct &&
      (productSubType || perfumeGenderLabel || specs?.bag_size || specs?.material_fit)
  );

  const hasCosmeticSpecs = Boolean(
    normalizedCategory === 'cosmetic' &&
      (specs?.cosmetic_type ||
        perfumeGenderLabel ||
        perfumeVolumeLabel ||
        specs?.skin_type ||
        specs?.ingredients ||
        specs?.usage_guide)
  );

  const recommendedProducts = useMemo(() => {
    if (!product) return [];
    const currentCat = normalizeCategory(product.category);
    const currentBrand = (product.brand || '').trim().toLowerCase();
    const currentGender = (product.specs?.gender || '').trim().toLowerCase();
    const currentName = (product.name || '').trim().toLowerCase();

    const eligible = allProducts.filter(
      (item) =>
        item.id !== product.id &&
        item.is_active !== false &&
        item.stock_qty > 0 &&
        Boolean(item.image_url && item.image_url.trim())
    );

    const picks: Product[] = [];
    const seenIds = new Set<string>([product.id]);
    const seenNames = new Set<string>(currentName ? [currentName] : []);

    const isSameBrand = (item: Product) =>
      Boolean(currentBrand && (item.brand || '').trim().toLowerCase() === currentBrand);

    const isSameGender = (item: Product) =>
      Boolean(
        currentGender && (item.specs?.gender || '').trim().toLowerCase() === currentGender
      );

    const tryAdd = (item?: Product) => {
      if (!item || picks.length >= 3) return false;
      if (seenIds.has(item.id)) return false;
      const normName = (item.name || '').trim().toLowerCase();
      if (normName && seenNames.has(normName)) return false;
      seenIds.add(item.id);
      if (normName) seenNames.add(normName);
      picks.push(item);
      return true;
    };

    const fillFromList = (list: Product[]) => {
      for (const item of list) {
        if (picks.length >= 3) break;
        tryAdd(item);
      }
    };

    const byCategory = (cat: string) =>
      eligible.filter((item) => normalizeCategory(item.category) === cat);

    if (currentCat === 'perfume') {
      const perfumes = byCategory('perfume');
      fillFromList(perfumes.filter((p) => isSameBrand(p) && isSameGender(p)));
      fillFromList(perfumes.filter((p) => isSameBrand(p)));
      fillFromList(perfumes.filter((p) => isSameGender(p)));
      fillFromList(perfumes);
    } else if (currentCat === 'shoes') {
      const shoes = byCategory('shoes');
      const clothes = byCategory('clothes');
      fillFromList(shoes.filter(isSameBrand));
      fillFromList(shoes);
      fillFromList(clothes.filter(isSameBrand));
      fillFromList(clothes);
    } else if (currentCat === 'clothes') {
      for (const targetCat of ['watch', 'perfume', 'shoes']) {
        const pool = byCategory(targetCat);
        const preferred = pool.find(isSameBrand) || pool[0];
        if (preferred) tryAdd(preferred);
      }
      const otherClothes = byCategory('clothes');
      fillFromList(otherClothes.filter(isSameBrand));
      fillFromList(otherClothes);
    } else if (currentCat === 'watch') {
      const watches = byCategory('watch');
      const perfumes = byCategory('perfume');
      fillFromList(watches.filter(isSameBrand));
      fillFromList(watches);
      fillFromList(perfumes.filter(isSameBrand));
      fillFromList(perfumes);
    } else if (currentCat === 'cosmetic') {
      const cosmetics = byCategory('cosmetic');
      const perfumes = byCategory('perfume');
      fillFromList(cosmetics.filter(isSameBrand));
      fillFromList(cosmetics);
      fillFromList(perfumes.filter(isSameBrand));
      fillFromList(perfumes);
    } else {
      const sameCat = byCategory(currentCat);
      fillFromList(sameCat.filter(isSameBrand));
      fillFromList(sameCat);
      fillFromList(eligible.filter(isSameBrand));
      fillFromList(eligible);
    }

    return picks.slice(0, 3);
  }, [product, allProducts]);

  const safeColorIndex =
    colorVariants.length > 0 && selectedColorIndex >= 0 && selectedColorIndex < colorVariants.length
      ? selectedColorIndex
      : 0;
  const activeColorVariant = colorVariants.length > 0 ? colorVariants[safeColorIndex] : null;
  const getColorLabel = (variant: { name?: string }, idx: number) =>
    variant.name?.trim() || `#${idx + 1}`;
  const activeColorLabel = activeColorVariant
    ? getColorLabel(activeColorVariant, safeColorIndex)
    : '';
  const activeColorImage = activeColorVariant?.image_url?.trim() || undefined;

  const handleAddClick = () => {
    if (!product) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setSizeError(true);
      return;
    }
    onAddToCart(
      product,
      selectedSize || undefined,
      activeColorLabel || undefined,
      activeColorImage
    );
    onClose();
  };

  const handleBuyNowClick = () => {
    if (!product) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setSizeError(true);
      return;
    }
    const handler = onBuyNow ?? onAddToCart;
    handler(
      product,
      selectedSize || undefined,
      activeColorLabel || undefined,
      activeColorImage
    );
    onClose();
  };

  const activeSrc = images[activeImageIdx] || product?.image_url || null;

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white text-[#111111] shadow-2xl dark:border-[#27272A] dark:bg-[#141417] dark:text-white"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`sticky top-3 z-20 m-3 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white/95 text-[#111111] shadow-sm transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#09090B]/90 dark:text-white dark:hover:border-white md:absolute md:m-0 ${
                t.dir === 'rtl' ? 'float-left left-4' : 'float-right right-4'
              }`}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Interactive Dual-Image Touch-Swipe Gallery (Always LTR & Centered Contain) */}
              <div className="flex flex-col bg-white dark:bg-[#141417]">
                <div
                  dir="ltr"
                  onClick={() => {
                    if (didSwipeRef.current) {
                      didSwipeRef.current = false;
                      return;
                    }
                    if (activeSrc) setIsLightboxOpen(true);
                  }}
                  onTouchStart={(e) => {
                    if (images.length <= 1) return;
                    const touch = e.touches[0];
                    if (!touch) return;
                    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
                    didSwipeRef.current = false;
                  }}
                  onTouchMove={(e) => {
                    if (images.length <= 1 || !touchStartRef.current) return;
                    const touch = e.touches[0];
                    if (!touch) return;
                    const dx = touch.clientX - touchStartRef.current.x;
                    const dy = touch.clientY - touchStartRef.current.y;
                    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
                      const atLeftEdge = activeImageIdx === 0 && dx > 0;
                      const atRightEdge = activeImageIdx === images.length - 1 && dx < 0;
                      const damped = atLeftEdge || atRightEdge ? dx * 0.25 : dx;
                      setDragOffsetX(Math.max(-160, Math.min(160, damped)));
                    }
                  }}
                  onTouchEnd={(e) => {
                    if (images.length <= 1 || !touchStartRef.current) return;
                    const touch = e.changedTouches[0];
                    const dx = touch ? touch.clientX - touchStartRef.current.x : 0;
                    const dy = touch ? touch.clientY - touchStartRef.current.y : 0;
                    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
                      didSwipeRef.current = true;
                      if (dx < 0 && activeImageIdx < images.length - 1) {
                        setActiveImageIdx((prev) => prev + 1);
                      } else if (dx > 0 && activeImageIdx > 0) {
                        setActiveImageIdx((prev) => prev - 1);
                      }
                    }
                    touchStartRef.current = null;
                    setDragOffsetX(0);
                  }}
                  onTouchCancel={() => {
                    touchStartRef.current = null;
                    setDragOffsetX(0);
                  }}
                  className={`touch-pan-y relative flex aspect-square w-full max-h-[380px] select-none items-center justify-center overflow-hidden bg-white dark:bg-[#F4F4F5] sm:aspect-[4/3] ${
                    activeSrc ? 'cursor-zoom-in' : ''
                  }`}
                >
                  {images.length > 0 ? (
                    <div
                      style={{
                        transform: `translate3d(calc(-${activeImageIdx * 100}% + ${dragOffsetX}px), 0, 0)`,
                      }}
                      className={`flex h-full w-full ${
                        dragOffsetX === 0 ? 'transition-transform duration-300 ease-out' : ''
                      }`}
                    >
                      {images.map((imgSrc, idx) => (
                        <div
                          key={`${imgSrc}-${idx}`}
                          className="flex h-full w-full shrink-0 items-center justify-center"
                        >
                          <MonogramImage
                            src={imgSrc}
                            alt={`${product.name}${images.length > 1 ? ` - ${idx + 1}` : ''}`}
                            brand={product.brand}
                            category={product.category}
                            lang={lang}
                            fit="contain"
                            className="h-full w-full"
                            imgClassName="mx-auto h-full w-full object-contain p-3 brightness-[1.06] mix-blend-multiply dark:brightness-100"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <MonogramImage
                      src={null}
                      alt={product.name}
                      brand={product.brand}
                      category={product.category}
                      lang={lang}
                      fit="contain"
                      className="h-full w-full"
                    />
                  )}

                  {hasActiveDiscount(product) && (
                    <div
                      dir="ltr"
                      className="pointer-events-none absolute top-4 left-4 z-10 rounded-md bg-[#DC2626] px-2.5 py-1 font-tabular text-xs font-bold text-white shadow-sm"
                    >
                      -{getDiscountPercent(product.price, product.discount_price)}%
                    </div>
                  )}

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);
                        }}
                        aria-label="Previous image"
                        className="absolute top-1/2 left-2.5 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E4E4E7] bg-white/90 text-[#111111] shadow-sm transition-colors hover:bg-white dark:border-[#27272A] dark:bg-[#141417]/90 dark:text-white dark:hover:border-white"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIdx((prev) => (prev + 1) % images.length);
                        }}
                        aria-label="Next image"
                        className="absolute top-1/2 right-2.5 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E4E4E7] bg-white/90 text-[#111111] shadow-sm transition-colors hover:bg-white dark:border-[#27272A] dark:bg-[#141417]/90 dark:text-white dark:hover:border-white"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>

                      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#E4E4E7]/80 bg-white/90 px-2.5 py-1 shadow-xs dark:border-[#27272A] dark:bg-[#141417]/85">
                        {images.map((_, idx) => (
                          <button
                            key={`modal-dot-${idx}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveImageIdx(idx);
                            }}
                            aria-label={`Image ${idx + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              activeImageIdx === idx
                                ? 'w-4 bg-[#111111] dark:bg-white'
                                : 'w-1.5 bg-[#111111]/30 hover:bg-[#111111]/60 dark:bg-white/35 dark:hover:bg-white/70'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}

                  {activeSrc && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsLightboxOpen(true);
                      }}
                      aria-label="Zoom image"
                      className="absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white/90 text-[#111111] shadow-sm transition-colors hover:bg-white dark:border-[#27272A] dark:bg-[#141417]/90 dark:text-white dark:hover:border-white"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {images.length > 1 && (
                  <div
                    dir="ltr"
                    className="flex items-center justify-center gap-2.5 border-t border-[#E4E4E7] bg-white p-3 dark:border-[#27272A] dark:bg-[#141417]"
                  >
                    {images.map((imgSrc, idx) => (
                      <button
                        key={imgSrc + idx}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className={`relative h-16 w-16 overflow-hidden rounded-xl border-2 bg-white p-1 transition-all dark:bg-[#F4F4F5] ${
                          activeImageIdx === idx
                            ? 'border-[#111111] dark:border-white'
                            : 'border-[#E4E4E7] opacity-65 hover:opacity-100 dark:border-[#27272A]'
                        }`}
                      >
                        <img
                          src={imgSrc}
                          alt={`${product.name} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain brightness-[1.06] mix-blend-multiply dark:brightness-100"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Details & Category-Specific Specs */}
              <div className="flex flex-col justify-between p-6 md:p-8">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      <span
                        dir="ltr"
                        className="font-latin font-semibold uppercase tracking-widest text-[#111111] dark:text-white"
                      >
                        {product.brand}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getCategoryLabel(product.category, lang, categories)}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-tabular">
                        {product.code}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label={isWishlisted ? t.removeFromWishlist : t.addToWishlist}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                          isWishlisted
                            ? 'border-[#DC2626]/30 bg-red-50 text-[#DC2626] dark:bg-red-500/10'
                            : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                      </button>

                      {showShareButton && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={async () => {
                              const url = getProductShareUrl(product.code);
                              const priceText = formatIQD(getEffectivePrice(product), lang);
                              const shareText = `${product.name} — ${priceText}`;
                              if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                                try {
                                  await navigator.share({
                                    title: product.name,
                                    text: shareText,
                                    url,
                                  });
                                  return;
                                } catch (err) {
                                  if ((err as { name?: string })?.name === 'AbortError') return;
                                }
                              }
                              setShowShareFallback((prev) => !prev);
                            }}
                            aria-label={t.shareWithFriend}
                            title={t.shareWithFriend}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>

                          {showShareFallback && (
                            <div
                              className={`absolute top-10 z-30 w-48 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-xl dark:border-[#27272A] dark:bg-[#141417] ${
                                t.dir === 'rtl' ? 'left-0' : 'right-0'
                              }`}
                            >
                              <a
                                href={`https://wa.me/?text=${encodeURIComponent(
                                  `${product.name} — ${formatIQD(getEffectivePrice(product), lang)}\n${getProductShareUrl(product.code)}`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setShowShareFallback(false)}
                                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#111111] hover:bg-[#F4F4F5] dark:text-white dark:hover:bg-[#1C1C21]"
                              >
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>{t.shareViaWhatsapp}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  const url = getProductShareUrl(product.code);
                                  const shareText = `${product.name} — ${formatIQD(getEffectivePrice(product), lang)}\n${url}`;
                                  navigator.clipboard?.writeText(shareText);
                                  setLinkCopied(true);
                                  setShowShareFallback(false);
                                  window.setTimeout(() => setLinkCopied(false), 2200);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#111111] hover:bg-[#F4F4F5] dark:text-white dark:hover:bg-[#1C1C21]"
                              >
                                <Link2 className="h-3.5 w-3.5 shrink-0" />
                                <span>{t.copyLink}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const url = getProductShareUrl(product.code);
                          navigator.clipboard?.writeText(url);
                          setLinkCopied(true);
                          window.setTimeout(() => setLinkCopied(false), 2200);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-3 text-[11px] font-medium text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        {linkCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {t.linkCopied}
                            </span>
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" />
                            <span>{t.copyLink}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <h2
                    dir="ltr"
                    className="mt-3 font-latin text-xl font-bold text-[#111111] text-left dark:text-white sm:text-2xl"
                  >
                    {product.name}
                  </h2>

                  {/* Stock indicator */}
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                    {(() => {
                      const stock = getStockBadge(product.stock_qty, lang);
                      return (
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            stock.tone === 'available'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : stock.tone === 'low'
                              ? 'text-[#DC2626] dark:text-red-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {stock.tone === 'available' && <Check className="h-3.5 w-3.5" />}
                          {stock.tone === 'low' && <AlertTriangle className="h-3.5 w-3.5" />}
                          {stock.tone === 'out' && <XCircle className="h-3.5 w-3.5" />}
                          <span>{stock.label}</span>
                        </span>
                      );
                    })()}
                  </div>

                  {/* Perfume Notes + Gender + Volume */}
                  {hasPerfumeNotes && (
                    <div className="mt-5 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-4 dark:border-[#27272A] dark:bg-[#09090B]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2.5 dark:border-[#27272A]">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111] dark:text-white">
                          <Droplets className="h-4 w-4" />
                          <span>{t.perfumeNotes}</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                          {perfumeGenderLabel && <span>{perfumeGenderLabel}</span>}
                          {perfumeGenderLabel && perfumeVolumeLabel && (
                            <span aria-hidden="true">·</span>
                          )}
                          {perfumeVolumeLabel && (
                            <span dir="ltr" className="font-tabular font-semibold text-[#111111] dark:text-white">
                              {perfumeVolumeLabel}
                            </span>
                          )}
                          {specs?.season && (
                            <>
                              {(perfumeGenderLabel || perfumeVolumeLabel) && (
                                <span aria-hidden="true">·</span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <SunMedium className="h-3.5 w-3.5" />
                                <span>{specs.season}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {(specs?.top_notes || specs?.heart_notes || specs?.base_notes) && (
                        <div className="mt-3 space-y-2 text-xs">
                          {specs?.top_notes && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="shrink-0 text-[#71717A] dark:text-[#A1A1AA]">
                                {t.topNotes}
                              </span>
                              <span dir="ltr" className="font-latin text-left text-[#111111] dark:text-white">
                                {specs.top_notes}
                              </span>
                            </div>
                          )}
                          {specs?.heart_notes && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="shrink-0 text-[#71717A] dark:text-[#A1A1AA]">
                                {t.heartNotes}
                              </span>
                              <span dir="ltr" className="font-latin text-left text-[#111111] dark:text-white">
                                {specs.heart_notes}
                              </span>
                            </div>
                          )}
                          {specs?.base_notes && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="shrink-0 text-[#71717A] dark:text-[#A1A1AA]">
                                {t.baseNotes}
                              </span>
                              <span dir="ltr" className="font-latin text-left text-[#111111] dark:text-white">
                                {specs.base_notes}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {normalizedCategory !== 'cosmetic' && !isBagProduct && productSubType && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white">
                        <span className="text-[#71717A] dark:text-[#A1A1AA]">
                          {t.subTypeLabel}:
                        </span>
                        <span className="font-semibold">{productSubType}</span>
                      </span>
                    </div>
                  )}

                  {hasBagSpecs && (
                    <div className="mt-5 space-y-2.5 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5 text-xs dark:border-[#27272A] dark:bg-[#09090B]">
                      <div className="flex flex-wrap gap-1.5">
                        {productSubType && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                            <span className="text-[#71717A] dark:text-[#A1A1AA]">
                              {t.subTypeLabel}:
                            </span>
                            <span className="font-semibold">{productSubType}</span>
                          </span>
                        )}
                        {perfumeGenderLabel && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                            <span className="text-[#71717A] dark:text-[#A1A1AA]">
                              {t.genderLabel}:
                            </span>
                            <span className="font-semibold">{perfumeGenderLabel}</span>
                          </span>
                        )}
                        {specs?.bag_size && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                            <span className="text-[#71717A] dark:text-[#A1A1AA]">
                              {t.bagSizeLabel}:
                            </span>
                            <span className="font-semibold">{specs.bag_size}</span>
                          </span>
                        )}
                        {specs?.material_fit && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                            <span className="text-[#71717A] dark:text-[#A1A1AA]">
                              {t.materialLabel}:
                            </span>
                            <span className="font-semibold">{specs.material_fit}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {!isBagProduct && specs?.material_fit && (
                    <div className="mt-4 flex items-center gap-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                      <Layers className="h-4 w-4 shrink-0 text-[#111111] dark:text-white" />
                      <span>
                        {normalizedCategory === 'clothes' || normalizedCategory === 'shoes'
                          ? t.materialFit
                          : t.materialLabel}
                        : {specs.material_fit}
                      </span>
                    </div>
                  )}

                  {hasWatchSpecs && (
                    <div className="mt-5 grid grid-cols-1 gap-2 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5 text-xs dark:border-[#27272A] dark:bg-[#09090B] sm:grid-cols-3">
                      {specs?.case_size && (
                        <div>
                          <span className="block text-[#71717A] dark:text-[#A1A1AA]">
                            {t.caseSize}
                          </span>
                          <span dir="ltr" className="font-tabular font-semibold text-[#111111] dark:text-white">
                            {specs.case_size}
                          </span>
                        </div>
                      )}
                      {specs?.strap_type && (
                        <div>
                          <span className="block text-[#71717A] dark:text-[#A1A1AA]">
                            {t.strapType}
                          </span>
                          <span className="font-medium text-[#111111] dark:text-white">
                            {specs.strap_type}
                          </span>
                        </div>
                      )}
                      {specs?.water_resistance && (
                        <div>
                          <span className="block text-[#71717A] dark:text-[#A1A1AA]">
                            {t.waterResistance}
                          </span>
                          <span dir="ltr" className="font-tabular font-medium text-[#111111] dark:text-white">
                            {specs.water_resistance}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {hasCosmeticSpecs && (
                    <div className="mt-5 space-y-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5 text-xs dark:border-[#27272A] dark:bg-[#09090B]">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111111] dark:text-white">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.cosmeticDetails}</span>
                      </div>

                      {(specs?.cosmetic_type ||
                        perfumeGenderLabel ||
                        perfumeVolumeLabel ||
                        specs?.skin_type) && (
                        <div className="flex flex-wrap gap-1.5">
                          {specs?.cosmetic_type && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                                {t.cosmeticType}:
                              </span>
                              <span>{specs.cosmetic_type}</span>
                            </span>
                          )}
                          {perfumeGenderLabel && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                                {t.genderLabel}:
                              </span>
                              <span>{perfumeGenderLabel}</span>
                            </span>
                          )}
                          {perfumeVolumeLabel && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                                {t.volumeLabel}:
                              </span>
                              <span dir="ltr" className="font-tabular">
                                {perfumeVolumeLabel}
                              </span>
                            </span>
                          )}
                          {specs?.skin_type && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] dark:border-[#27272A] dark:bg-[#141416] dark:text-white">
                              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                                {t.skinType}:
                              </span>
                              <span>{specs.skin_type}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {specs?.ingredients && (
                        <div className="flex items-start gap-2 border-t border-[#E4E4E7] pt-2.5 dark:border-[#27272A]">
                          <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111] dark:text-white" />
                          <div className="leading-relaxed">
                            <span className="font-semibold text-[#111111] dark:text-white">
                              {t.ingredientsLabel}:{' '}
                            </span>
                            <span className="text-[#52525B] dark:text-[#A1A1AA]">
                              {specs.ingredients}
                            </span>
                          </div>
                        </div>
                      )}

                      {specs?.usage_guide && (
                        <div className="flex items-start gap-2 border-t border-[#E4E4E7] pt-2.5 dark:border-[#27272A]">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111] dark:text-white" />
                          <div className="leading-relaxed">
                            <span className="font-semibold text-[#111111] dark:text-white">
                              {t.usageGuide}:{' '}
                            </span>
                            <span className="text-[#52525B] dark:text-[#A1A1AA]">
                              {specs.usage_guide}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {product.description?.trim() && (
                    <div className="mt-4 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                      <p className="text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                        {product.description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Price, Size Selection & Add to Cart */}
                <div className="mt-6 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <span className="block text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        {t.priceLabel}
                      </span>
                      {hasActiveDiscount(product) ? (
                        <div className="mt-1 flex flex-wrap items-baseline gap-3">
                          <span
                            dir="ltr"
                            className="font-tabular text-2xl font-bold text-[#111111] dark:text-white"
                          >
                            {formatIQD(product.discount_price as number, lang)}
                          </span>
                          <span
                            dir="ltr"
                            className="font-tabular text-sm text-[#71717A] line-through dark:text-[#A1A1AA]/70"
                          >
                            {formatIQD(product.price, lang)}
                          </span>
                        </div>
                      ) : (
                        <span
                          dir="ltr"
                          className="mt-1 block font-tabular text-2xl font-bold text-[#111111] dark:text-white"
                        >
                          {formatIQD(product.price, lang)}
                        </span>
                      )}
                    </div>

                    {hasActiveDiscount(product) && (
                      <div className="text-end">
                        <span className="block text-xs text-[#71717A] dark:text-[#A1A1AA]">
                          {t.savingsLabel}
                        </span>
                        <span
                          dir="ltr"
                          className="font-tabular text-sm font-semibold text-emerald-700 dark:text-emerald-400"
                        >
                          {formatIQD(product.price - (product.discount_price as number), lang)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Interactive Color Swatch Selection */}
                  {colorVariants.length > 0 && (
                    <div className="mt-5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111111] dark:text-white">
                          {t.selectColor}
                        </span>
                        {activeColorLabel && (
                          <span className="text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                            {activeColorLabel}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {colorVariants.map((cv, idx) => {
                          const isSelected = safeColorIndex === idx;
                          const label = getColorLabel(cv, idx);
                          return (
                            <button
                              key={`${cv.name}-${cv.hex}-${idx}`}
                              type="button"
                              onClick={() => {
                                setSelectedColorIndex(idx);
                                if (cv.image_url?.trim()) {
                                  const imgIdx = images.indexOf(cv.image_url.trim());
                                  if (imgIdx >= 0) setActiveImageIdx(imgIdx);
                                }
                              }}
                              className={`inline-flex min-h-[42px] items-center gap-2.5 border text-xs font-semibold transition-all ${
                                cv.image_url
                                  ? 'rounded-xl p-1 pe-3'
                                  : 'rounded-full px-3 py-1.5'
                              } ${
                                isSelected
                                  ? 'border-[#111111] bg-[#111111] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090B]'
                                  : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#111111] hover:border-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:hover:border-[#A1A1AA]'
                              }`}
                            >
                              {cv.image_url ? (
                                <img
                                  src={cv.image_url}
                                  alt={label}
                                  className="h-11 w-11 shrink-0 rounded-lg border border-black/10 bg-white object-contain p-0.5"
                                />
                              ) : (
                                <span
                                  className="h-4 w-4 shrink-0 rounded-full border border-black/20 dark:border-white/30"
                                  style={{ backgroundColor: cv.hex || '#111111' }}
                                />
                              )}
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Free Size Tag (e.g. Caps, Socks, or specs.no_size) */}
                  {isFreeSize && (
                    <div className="mt-5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-1.5 text-xs font-semibold text-[#111111] dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white">
                        {t.freeSizeTag}
                      </span>
                    </div>
                  )}

                  {/* Interactive Size Selection for Clothes & Shoes */}
                  {!isFreeSize && availableSizes.length > 0 && (
                    <div className="mt-5">
                      {(fitScale === 'large_cut' || fitScale === 'small_cut' || Boolean(fitNote)) && (
                        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-400/35 dark:bg-amber-950/35 dark:text-amber-200">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <div className="min-w-0">
                            {fitScale === 'large_cut' && (
                              <p className="font-semibold">
                                {normalizedCategory === 'shoes'
                                  ? t.fitBannerShoesLarge
                                  : t.fitBannerClothesLarge}
                              </p>
                            )}
                            {fitScale === 'small_cut' && (
                              <p className="font-semibold">{t.fitBannerSmall}</p>
                            )}
                            {fitNote && (
                              <p
                                className={`text-[11px] opacity-90 ${
                                  fitScale !== 'standard' ? 'mt-0.5' : 'font-medium'
                                }`}
                              >
                                {fitNote}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#111111] dark:text-white">
                            {t.selectSize}
                          </span>
                          {selectedSize && (
                            <span
                              dir="ltr"
                              className="font-tabular text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]"
                            >
                              {selectedSize}
                            </span>
                          )}
                        </div>

                        {showSizeFinder &&
                          (normalizedCategory === 'clothes' || normalizedCategory === 'shoes') && (
                            <button
                              type="button"
                              onClick={() => setShowSizeGuide((prev) => !prev)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B] underline underline-offset-4 transition-colors hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
                            >
                              <Ruler className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {normalizedCategory === 'clothes' ? t.findMySize : t.sizeChartCm}
                              </span>
                            </button>
                          )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {availableSizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => {
                              setSelectedSize(sz);
                              setSizeError(false);
                            }}
                            dir="ltr"
                            className={`min-h-[40px] min-w-[46px] rounded-xl border px-3 py-1.5 font-tabular text-xs font-semibold transition-all ${
                              selectedSize === sz
                                ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                                : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#111111] hover:border-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:hover:border-[#A1A1AA]'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                      {sizeError && (
                        <p className="mt-2 text-xs text-[#DC2626] dark:text-red-400">
                          {t.selectSizeRequired}
                        </p>
                      )}
                      {showSizeFinder &&
                        showSizeGuide &&
                        (normalizedCategory === 'clothes' || normalizedCategory === 'shoes') && (
                          <SizeGuidePanel
                            mode={normalizedCategory}
                            lang={lang}
                            availableSizes={availableSizes}
                            selectedSize={selectedSize}
                            fitScale={fitScale}
                            fitNote={fitNote}
                            subType={productSubType}
                            onSelectSize={(sz) => {
                              setSelectedSize(sz);
                              setSizeError(false);
                            }}
                            onBrowseSize={
                              onBrowseSize
                                ? (sz) => {
                                    onBrowseSize(sz, normalizedCategory);
                                    onClose();
                                  }
                                : undefined
                            }
                            onClose={() => setShowSizeGuide(false)}
                          />
                        )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={product.stock_qty <= 0}
                    onClick={handleAddClick}
                    className={`mt-5 flex w-full min-h-[46px] items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-all ${
                      product.stock_qty <= 0
                        ? 'cursor-not-allowed border border-[#E4E4E7] bg-[#F4F4F5] text-[#71717A] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]/40'
                        : 'bg-[#111111] text-white hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]'
                    }`}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{product.stock_qty <= 0 ? t.outOfStock : t.addToCart}</span>
                  </button>

                  {showBuyNow && product.stock_qty > 0 && onBuyNow && (
                    <button
                      type="button"
                      onClick={handleBuyNowClick}
                      className="mt-2.5 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#111111] bg-transparent px-6 py-2.5 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#111111]/5 active:scale-[0.99] dark:border-white dark:text-white dark:hover:bg-white/10"
                    >
                      <Zap className="h-4 w-4 shrink-0" />
                      <span>{t.buyNow}</span>
                    </button>
                  )}

                  {product.stock_qty <= 0 && (
                    <a
                      href={getOutOfStockNotifyUrl(product.name, product.code, whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-5 py-2.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:hover:border-white"
                    >
                      <Bell className="h-4 w-4" />
                      <span>{t.notifyWhatsapp}</span>
                    </a>
                  )}

                  {(showWhatsappInquiry || Boolean(onToggleCompare)) && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                      {showWhatsappInquiry && (
                        <a
                          href={getProductInquiryUrl(
                            product.name,
                            product.code,
                            lang,
                            whatsappNumber
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#52525B] transition-colors hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          <span className="underline underline-offset-4">{t.askWhatsapp}</span>
                        </a>
                      )}

                      {showWhatsappInquiry && onToggleCompare && (
                        <span aria-hidden="true" className="text-[#D4D4D8] dark:text-[#3F3F46]">
                          ·
                        </span>
                      )}

                      {onToggleCompare && (
                        <button
                          type="button"
                          onClick={() => onToggleCompare(product)}
                          className={`inline-flex items-center gap-1.5 py-1 text-xs font-medium transition-colors ${
                            isInCompare
                              ? 'font-semibold text-[#111111] dark:text-white'
                              : 'text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white'
                          }`}
                        >
                          {isInCompare ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Scale className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{isInCompare ? t.inCompareBtn : t.compareBtn}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Smart Category-Matched Recommendations */}
            {recommendedProducts.length > 0 && (
              <div className="border-t border-[#E4E4E7] bg-[#F4F4F5] px-6 py-5 dark:border-[#27272A] dark:bg-[#09090B] md:px-8">
                <h3 className="text-sm font-bold text-[#111111] dark:text-white">
                  {t.completeLook}
                </h3>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {recommendedProducts.map((item) => {
                    const itemCat = normalizeCategory(item.category);
                    const itemSizes =
                      itemCat === 'clothes' || itemCat === 'shoes'
                        ? parseSizesList(item.specs)
                        : [];

                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectProduct(item)}
                        className="group flex cursor-pointer items-center gap-3 rounded-xl border border-[#E4E4E7] bg-white p-2.5 transition-colors hover:border-[#A1A1AA] dark:border-[#27272A] dark:bg-[#141417] dark:hover:border-[#A1A1AA]"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEFF1] dark:bg-[#09090B]">
                          <MonogramImage
                            key={`${item.id}-${item.image_url ?? ''}`}
                            imgKey={`${item.id}-${item.image_url ?? ''}`}
                            src={item.image_url}
                            alt={item.name}
                            brand={item.brand}
                            lang={lang}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            dir="ltr"
                            className="truncate font-latin text-[11px] text-[#71717A] text-left dark:text-[#A1A1AA]"
                          >
                            {item.brand}
                          </p>
                          <p
                            dir="ltr"
                            className="truncate font-latin text-xs font-semibold text-[#111111] text-left dark:text-white"
                          >
                            {item.name}
                          </p>
                          <p
                            dir="ltr"
                            className="mt-0.5 font-tabular text-xs font-medium text-[#52525B] text-left dark:text-[#A1A1AA]"
                          >
                            {formatIQD(getEffectivePrice(item), lang)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (itemSizes.length > 0) {
                              onSelectProduct(item);
                            } else {
                              onAddToCart(item);
                            }
                          }}
                          aria-label={t.addToCart}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>

          {/* Full-Screen Zoomable Lightbox Overlay */}
          {isLightboxOpen && activeSrc && (
            <div
              onClick={() => {
                setIsLightboxOpen(false);
                setLightboxZoom(1);
                setLightboxPan({ x: 0, y: 0 });
              }}
              className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/95 p-4 select-none"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsLightboxOpen(false);
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                }}
                aria-label="Close zoom"
                className="fixed top-4 right-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white backdrop-blur-sm transition-colors hover:border-white"
              >
                <X className="h-5 w-5" />
              </button>

              <div
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  if (lightboxZoom <= 1) return;
                  lightboxDragRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    px: lightboxPan.x,
                    py: lightboxPan.y,
                  };
                  (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!lightboxDragRef.current || lightboxZoom <= 1) return;
                  const dx = e.clientX - lightboxDragRef.current.x;
                  const dy = e.clientY - lightboxDragRef.current.y;
                  setLightboxPan({
                    x: lightboxDragRef.current.px + dx,
                    y: lightboxDragRef.current.py + dy,
                  });
                }}
                onPointerUp={() => {
                  lightboxDragRef.current = null;
                }}
                onPointerCancel={() => {
                  lightboxDragRef.current = null;
                }}
                className={`flex max-h-[82vh] max-w-[94vw] items-center justify-center overflow-hidden rounded-2xl bg-white/5 ${
                  lightboxZoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-zoom-in'
                }`}
              >
                <img
                  src={activeSrc}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  draggable={false}
                  onClick={() => {
                    if (lightboxZoom <= 1) {
                      setLightboxZoom(2);
                    } else {
                      setLightboxZoom(1);
                      setLightboxPan({ x: 0, y: 0 });
                    }
                  }}
                  style={{
                    transform: `translate(${lightboxPan.x}px, ${lightboxPan.y}px) scale(${lightboxZoom})`,
                    transition: lightboxDragRef.current ? 'none' : 'transform 200ms ease-out',
                  }}
                  className="max-h-[82vh] max-w-[94vw] rounded-xl bg-white object-contain"
                />
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-2.5 py-1.5 text-white backdrop-blur-sm"
              >
                <button
                  type="button"
                  disabled={lightboxZoom <= 1}
                  onClick={() => {
                    const next = Math.max(1, Number((lightboxZoom - 0.5).toFixed(2)));
                    setLightboxZoom(next);
                    if (next === 1) setLightboxPan({ x: 0, y: 0 });
                  }}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-35"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span dir="ltr" className="font-tabular min-w-[44px] text-center text-xs font-semibold">
                  {Math.round(lightboxZoom * 100)}%
                </span>
                <button
                  type="button"
                  disabled={lightboxZoom >= 3}
                  onClick={() => setLightboxZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-35"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
