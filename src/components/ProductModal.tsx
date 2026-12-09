import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ShoppingBag,
  ShieldCheck,
  Check,
  AlertTriangle,
  XCircle,
  Plus,
  ZoomIn,
  Sparkles,
  Droplets,
  SunMedium,
  Clock,
  Layers,
  Link2,
  Bell,
} from 'lucide-react';
import {
  formatIQD,
  getCategoryLabel,
  getDiscountPercent,
  getEffectivePrice,
  getStockBadge,
  hasActiveDiscount,
  normalizeCategory,
  parseSizesList,
} from '../lib/format';
import { getOutOfStockNotifyUrl, getProductShareUrl, STORE_CONFIG } from '../lib/supabase';
import { CategoryKey, Product } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface ProductModalProps {
  product: Product | null;
  allProducts: Product[];
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, selectedSize?: string) => void;
}

const COMPLEMENTARY_MAP: Record<CategoryKey, CategoryKey[]> = {
  clothes: ['perfume', 'watch', 'shoes'],
  shoes: ['clothes', 'watch', 'perfume'],
  perfume: ['watch', 'clothes', 'cosmetic'],
  watch: ['perfume', 'clothes', 'shoes'],
  cosmetic: ['perfume', 'clothes', 'watch'],
};

export function ProductModal({
  product,
  allProducts,
  onClose,
  onSelectProduct,
  onAddToCart,
}: ProductModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [sizeError, setSizeError] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setIsLightboxOpen(false);
    setSelectedSize('');
    setSizeError(false);
    setLinkCopied(false);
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

  const images = useMemo(() => {
    if (!product) return [];
    const list: string[] = [];
    if (product.image_url?.trim()) list.push(product.image_url.trim());
    if (product.image_url_2?.trim()) list.push(product.image_url_2.trim());
    return list;
  }, [product]);

  const normalizedCategory = product ? normalizeCategory(product.category) : 'clothes';
  const specs = product?.specs || null;
  const availableSizes =
    normalizedCategory === 'clothes' || normalizedCategory === 'shoes'
      ? parseSizesList(specs)
      : [];

  const hasPerfumeNotes = Boolean(
    normalizedCategory === 'perfume' &&
      (specs?.top_notes || specs?.heart_notes || specs?.base_notes || specs?.season)
  );

  const hasWatchSpecs = Boolean(
    normalizedCategory === 'watch' &&
      (specs?.case_size || specs?.strap_type || specs?.water_resistance)
  );

  const hasCosmeticSpecs = Boolean(
    normalizedCategory === 'cosmetic' && (specs?.skin_type || specs?.usage_guide)
  );

  const completeTheLook = useMemo(() => {
    if (!product) return [];
    const currentCat = normalizeCategory(product.category);
    const preferredCats = COMPLEMENTARY_MAP[currentCat] || ['perfume', 'watch', 'clothes'];

    const candidates = allProducts.filter(
      (item) => item.id !== product.id && item.stock_qty > 0
    );

    const picks: Product[] = [];
    for (const cat of preferredCats) {
      const match = candidates.find(
        (c) => normalizeCategory(c.category) === cat && !picks.some((p) => p.id === c.id)
      );
      if (match) picks.push(match);
      if (picks.length >= 3) break;
    }

    if (picks.length < 3) {
      for (const item of candidates) {
        if (normalizeCategory(item.category) !== currentCat && !picks.some((p) => p.id === item.id)) {
          picks.push(item);
        }
        if (picks.length >= 3) break;
      }
    }

    return picks.slice(0, 3);
  }, [product, allProducts]);

  const handleAddClick = () => {
    if (!product) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setSizeError(true);
      return;
    }
    onAddToCart(product, selectedSize || undefined);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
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
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D4AF37]/25 bg-[#131317] shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="داخستن"
              className="sticky top-4 left-4 z-20 float-left m-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0A0A0B]/85 text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] md:absolute md:float-none md:m-0"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Interactive Dual-Image Gallery */}
              <div className="flex flex-col bg-[#0A0A0B]">
                <div
                  onClick={() => activeSrc && setIsLightboxOpen(true)}
                  className={`group relative aspect-[4/3] w-full overflow-hidden md:min-h-[380px] ${
                    activeSrc ? 'cursor-zoom-in' : ''
                  }`}
                >
                  <MonogramImage
                    src={activeSrc}
                    alt={product.name}
                    brand={product.brand}
                    category={product.category}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
                  />

                  {hasActiveDiscount(product) && (
                    <div className="absolute top-4 right-4 rounded-md bg-[#DC2626] px-3 py-1 text-xs font-semibold text-[#F8F7F4]">
                      {getDiscountPercent(product.price, product.discount_price)}% داشکاندن
                    </div>
                  )}

                  {activeSrc && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsLightboxOpen(true);
                      }}
                      aria-label="گەورەکردنی وێنە"
                      className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#0A0A0B]/75 text-[#F8F7F4] backdrop-blur-sm transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Thumbnail Switcher when 2 images exist */}
                {images.length > 1 && (
                  <div className="flex items-center gap-2.5 border-t border-white/10 p-3">
                    {images.map((imgSrc, idx) => (
                      <button
                        key={imgSrc + idx}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className={`relative h-16 w-20 overflow-hidden rounded-lg border-2 transition-all ${
                          activeImageIdx === idx
                            ? 'border-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.3)]'
                            : 'border-white/10 opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={imgSrc}
                          alt={`${product.name} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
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
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#F8F7F4]/60">
                      <span dir="ltr" className="font-latin font-semibold uppercase tracking-widest text-[#D4AF37]">
                        {product.brand}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getCategoryLabel(product.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-tabular">
                        {product.code}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const url = getProductShareUrl(product.code);
                        navigator.clipboard?.writeText(url);
                        setLinkCopied(true);
                        window.setTimeout(() => setLinkCopied(false), 2200);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0B] px-2.5 py-1.5 text-[11px] font-medium text-[#F8F7F4]/85 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap shrink-0"
                    >
                      {linkCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-400">لینک کۆپی کرا!</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>🔗 کۆپیکردنی لینکی کاڵا</span>
                        </>
                      )}
                    </button>
                  </div>

                  <h2 dir="ltr" className="mt-3 font-luxury text-2xl font-semibold text-[#F8F7F4] text-left">
                    {product.name}
                  </h2>

                  {/* Stock + 100% Original Authenticity */}
                  <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                    {(() => {
                      const stock = getStockBadge(product.stock_qty);
                      return (
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            stock.tone === 'available'
                              ? 'text-emerald-400'
                              : stock.tone === 'low'
                              ? 'text-amber-400'
                              : 'text-[#DC2626]'
                          }`}
                        >
                          {stock.tone === 'available' && <Check className="h-4 w-4" />}
                          {stock.tone === 'low' && <AlertTriangle className="h-4 w-4" />}
                          {stock.tone === 'out' && <XCircle className="h-4 w-4" />}
                          <span>{stock.label}</span>
                        </span>
                      );
                    })()}

                    <span className="inline-flex items-center gap-1.5 text-[#D4AF37]">
                      <ShieldCheck className="h-4 w-4" />
                      <span dir="ltr" className="font-latin text-xs font-medium">
                        {product.quality_note?.trim() &&
                        !product.quality_note.toLowerCase().includes('master copy')
                          ? product.quality_note
                          : '100% Original'}
                      </span>
                    </span>
                  </div>

                  {product.barcode && (
                    <p className="mt-2.5 text-xs text-[#F8F7F4]/45">
                      بارکۆد:{' '}
                      <span dir="ltr" className="font-tabular text-[#F8F7F4]/70">
                        {product.barcode}
                      </span>
                    </p>
                  )}

                  {/* Category-Specific Luxury Displays */}
                  {hasPerfumeNotes && (
                    <div className="mt-5 rounded-xl border border-[#D4AF37]/25 bg-[#0A0A0B] p-4">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                          <Droplets className="h-4 w-4" />
                          <span>نۆتەکانی بۆن</span>
                        </span>
                        {specs?.season && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#F8F7F4]/75">
                            <SunMedium className="h-3.5 w-3.5 text-[#D4AF37]" />
                            <span>وەرز: {specs.season}</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-2.5 text-xs">
                        {specs?.top_notes && (
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-[#D4AF37]/85">نۆتی سەرەتا</span>
                            <span dir="ltr" className="font-latin text-left text-[#F8F7F4]/85">
                              {specs.top_notes}
                            </span>
                          </div>
                        )}
                        {specs?.heart_notes && (
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-[#D4AF37]/85">نۆتی ناوەڕاست</span>
                            <span dir="ltr" className="font-latin text-left text-[#F8F7F4]/85">
                              {specs.heart_notes}
                            </span>
                          </div>
                        )}
                        {specs?.base_notes && (
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-[#D4AF37]/85">نۆتی بنچینە</span>
                            <span dir="ltr" className="font-latin text-left text-[#F8F7F4]/85">
                              {specs.base_notes}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {(normalizedCategory === 'clothes' || normalizedCategory === 'shoes') &&
                    specs?.material_fit && (
                      <div className="mt-4 flex items-center gap-2 text-xs text-[#F8F7F4]/80">
                        <Layers className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                        <span>قوماش و فیت: {specs.material_fit}</span>
                      </div>
                    )}

                  {hasWatchSpecs && (
                    <div className="mt-5 grid grid-cols-1 gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#0A0A0B] p-3.5 text-xs sm:grid-cols-3">
                      {specs?.case_size && (
                        <div>
                          <span className="block text-[#F8F7F4]/50">قەبارەی قەپاغ</span>
                          <span dir="ltr" className="font-tabular font-semibold text-[#D4AF37]">
                            {specs.case_size}
                          </span>
                        </div>
                      )}
                      {specs?.strap_type && (
                        <div>
                          <span className="block text-[#F8F7F4]/50">جۆری قایش</span>
                          <span className="font-medium text-[#F8F7F4]">{specs.strap_type}</span>
                        </div>
                      )}
                      {specs?.water_resistance && (
                        <div>
                          <span className="block text-[#F8F7F4]/50">بەرگەگرتنی ئاو</span>
                          <span dir="ltr" className="font-tabular font-medium text-[#F8F7F4]">
                            {specs.water_resistance}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {hasCosmeticSpecs && (
                    <div className="mt-5 space-y-2 rounded-xl border border-[#D4AF37]/20 bg-[#0A0A0B] p-3.5 text-xs">
                      {specs?.skin_type && (
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                          <span className="text-[#F8F7F4]/60">جۆری پێست:</span>
                          <span className="font-medium text-[#F8F7F4]">{specs.skin_type}</span>
                        </div>
                      )}
                      {specs?.usage_guide && (
                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                          <span className="text-[#F8F7F4]/80 leading-relaxed">{specs.usage_guide}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-4 border-t border-white/10 pt-4">
                    <p className="text-sm leading-relaxed text-[#F8F7F4]/75">
                      {product.description?.trim()
                        ? product.description
                        : 'بەرهەمێکی ١٠٠٪ ڕەسەن و ئەسڵیی براندی جیهانی لە کۆگای Mustafa Brand — بە دڵنیایی تەواو پێشکەش دەکرێت.'}
                    </p>
                  </div>
                </div>

                {/* Price, Size Selection & Add to Cart */}
                <div className="mt-6 border-t border-white/10 pt-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <span className="block text-xs text-[#F8F7F4]/50">نرخ</span>
                      {hasActiveDiscount(product) ? (
                        <div className="mt-1 flex flex-wrap items-baseline gap-3">
                          <span dir="ltr" className="font-tabular text-2xl font-bold text-[#D4AF37]">
                            {formatIQD(product.discount_price as number)}
                          </span>
                          <span dir="ltr" className="font-tabular text-sm text-[#F8F7F4]/45 line-through">
                            {formatIQD(product.price)}
                          </span>
                        </div>
                      ) : (
                        <span dir="ltr" className="mt-1 block font-tabular text-2xl font-bold text-[#F8F7F4]">
                          {formatIQD(product.price)}
                        </span>
                      )}
                    </div>

                    {hasActiveDiscount(product) && (
                      <div className="text-left">
                        <span className="block text-xs text-[#F8F7F4]/50">پاشەکەوت</span>
                        <span dir="ltr" className="font-tabular text-sm font-semibold text-emerald-400">
                          {formatIQD(product.price - (product.discount_price as number))}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Interactive Size Selection for Clothes & Shoes */}
                  {availableSizes.length > 0 && (
                    <div className="mt-5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#F8F7F4]/85">
                          قەبارە هەڵبژێرە *
                        </span>
                        {selectedSize && (
                          <span dir="ltr" className="font-tabular text-xs font-semibold text-[#D4AF37]">
                            Selected: {selectedSize}
                          </span>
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
                            className={`min-h-[40px] min-w-[48px] rounded-lg border px-3 py-1.5 font-tabular text-xs font-semibold transition-all ${
                              selectedSize === sz
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                                : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4] hover:border-[#D4AF37]/60'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                      {sizeError && (
                        <p className="mt-2 text-xs text-[#FCA5A5]">
                          تکایە سەرەتا قەبارەیەک هەڵبژێرە پێش زیادکردن بۆ سەبەتە.
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={product.stock_qty <= 0}
                    onClick={handleAddClick}
                    className={`mt-5 flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition-all ${
                      product.stock_qty <= 0
                        ? 'cursor-not-allowed border border-white/10 bg-white/5 text-[#F8F7F4]/35'
                        : 'bg-[#D4AF37] text-[#0A0A0B] hover:bg-[#E8CC6D]'
                    }`}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{product.stock_qty <= 0 ? 'نەماوە لە کۆگادا' : 'زیادکردن بۆ سەبەتە'}</span>
                  </button>

                  {product.stock_qty <= 0 && (
                    <a
                      href={getOutOfStockNotifyUrl(product.name, product.code)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#0A0A0B] px-5 py-2.5 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]"
                    >
                      <Bell className="h-4 w-4" />
                      <span>🔔 پرسیار / ئاگادارکردنەوە لە واتساپ</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Complete the Look Section */}
            {completeTheLook.length > 0 && (
              <div className="border-t border-white/10 bg-[#0A0A0B]/70 px-6 py-5 md:px-8">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-bold text-[#D4AF37]">ستایلەکەت تەواو بکە</h3>
                  <span className="text-xs text-[#F8F7F4]/50">بەرهەمە تەواوکەرە بەردەستەکان</span>
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {completeTheLook.map((item) => {
                    const itemCat = normalizeCategory(item.category);
                    const itemSizes =
                      itemCat === 'clothes' || itemCat === 'shoes'
                        ? parseSizesList(item.specs)
                        : [];

                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectProduct(item)}
                        className="group flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#131317] p-2.5 transition-colors hover:border-[#D4AF37]/55"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#0A0A0B]">
                          <MonogramImage
                            src={item.image_url}
                            alt={item.name}
                            brand={item.brand}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p dir="ltr" className="font-latin text-[11px] text-[#D4AF37] truncate text-left">
                            {item.brand}
                          </p>
                          <p dir="ltr" className="font-latin text-xs font-semibold text-[#F8F7F4] truncate text-left">
                            {item.name}
                          </p>
                          <p dir="ltr" className="mt-0.5 font-tabular text-xs text-[#F8F7F4]/80 text-left">
                            {formatIQD(getEffectivePrice(item))}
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
                          aria-label={`زیادکردنی ${item.name} بۆ سەبەتە`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/40 bg-[#0A0A0B] text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]"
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

          {/* Lightbox Zoom Overlay */}
          {isLightboxOpen && activeSrc && (
            <div
              onClick={() => setIsLightboxOpen(false)}
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4"
            >
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="داخستنی زووم"
                className="absolute top-5 left-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#131317] text-[#F8F7F4] hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={activeSrc}
                alt={product.name}
                referrerPolicy="no-referrer"
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain"
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
