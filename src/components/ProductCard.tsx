import { memo, useEffect, useRef, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import {
  formatIQD,
  getCategoryLabel,
  getDiscountPercent,
  getProductSubType,
  hasActiveDiscount,
  normalizeCategory,
  parseColorVariants,
  parseSizesList,
  SupportedLang,
} from '../lib/format';
import { TRANSLATIONS } from '../lib/i18n';
import { Product, StoreCategory } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface ProductCardProps {
  product: Product;
  categories?: StoreCategory[];
  lang: SupportedLang;
  isWishlisted: boolean;
  onSelect: (product: Product, colorName?: string) => void;
  onAddToCart: (
    product: Product,
    selectedSize?: string,
    selectedColor?: string,
    selectedColorImage?: string
  ) => void;
  onToggleWishlist: (productId: string) => void;
}

export const ProductCard = memo(function ProductCard({
  product,
  categories,
  lang,
  isWishlisted,
  onSelect,
  onAddToCart,
  onToggleWishlist,
}: ProductCardProps) {
  const t = TRANSLATIONS[lang];
  const typeLabel =
    getProductSubType(product) || getCategoryLabel(product.category, lang, categories);
  const discounted = hasActiveDiscount(product);
  const discountPct = getDiscountPercent(product.price, product.discount_price);
  const isLowStock = product.stock_qty === 1 || product.stock_qty === 2;
  const isOut = product.stock_qty <= 0;
  const hasSecondImage = Boolean(product.image_url_2 && product.image_url_2.trim());
  const normalizedCat = normalizeCategory(product.category);
  const sizes =
    !product.specs?.no_size && (normalizedCat === 'clothes' || normalizedCat === 'shoes')
      ? parseSizesList(product.specs)
      : [];
  const colorVariants = parseColorVariants(product.specs);
  const visibleColors = colorVariants.slice(0, 6);
  const extraColorCount = Math.max(0, colorVariants.length - visibleColors.length);

  const [activeSlideIndex, setActiveSlideIndex] = useState<0 | 1>(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const selectedColorVariant =
    selectedColorIdx !== null && colorVariants[selectedColorIdx]
      ? colorVariants[selectedColorIdx]
      : null;

  const showSecond = !selectedColorVariant?.image_url && hasSecondImage && activeSlideIndex === 1;
  const currentImageSrc = selectedColorVariant?.image_url
    ? selectedColorVariant.image_url
    : showSecond
    ? product.image_url_2?.trim() || product.image_url?.trim() || null
    : product.image_url?.trim() || null;

  useEffect(() => {
    setActiveSlideIndex(0);
    setSelectedColorIdx(null);
    touchStartXRef.current = null;
  }, [product.id]);

  const hasColors = colorVariants.length > 0;
  const userPickedColor = selectedColorIdx !== null && selectedColorVariant !== null;
  const needsSelectionModal = sizes.length > 0 || (hasColors && !userPickedColor);

  const desktopCtaLabel =
    sizes.length > 0 && hasColors && !userPickedColor
      ? t.selectSizeAndColorShort
      : sizes.length > 0
      ? t.selectSizeShort
      : hasColors && !userPickedColor
      ? t.selectColorShort
      : t.quickAdd;

  const mobileCtaLabel =
    sizes.length > 0 && hasColors && !userPickedColor
      ? t.mobileChooseLabel
      : sizes.length > 0
      ? t.mobileSizeLabel
      : hasColors && !userPickedColor
      ? t.mobileSelectLabel
      : t.mobileAddLabel;

  const selectedColorLabel =
    selectedColorVariant && selectedColorIdx !== null
      ? selectedColorVariant.name?.trim() || `#${selectedColorIdx + 1}`
      : undefined;

  return (
    <article
      onClick={() => onSelect(product, selectedColorLabel)}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A1A1AA] hover:shadow-[0_12px_28px_-14px_rgba(17,17,17,0.16)] dark:border-[#27272A] dark:bg-[#141417] dark:hover:border-[#A1A1AA]/60 dark:hover:shadow-[0_14px_32px_-14px_rgba(0,0,0,0.75)]"
    >
      {/* Edge-to-Edge Studio Photo Showcase (Unified Mobile & Desktop) */}
      <div
        onMouseEnter={() => {
          if (hasSecondImage && !selectedColorVariant?.image_url) setActiveSlideIndex(1);
        }}
        onMouseLeave={() => {
          if (hasSecondImage && !selectedColorVariant?.image_url) setActiveSlideIndex(0);
        }}
        onTouchStart={(e) => {
          if (!hasSecondImage || selectedColorVariant?.image_url) return;
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (!hasSecondImage || selectedColorVariant?.image_url || touchStartXRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 28) {
            e.stopPropagation();
            setActiveSlideIndex((prev) => (prev === 0 ? 1 : 0));
          }
        }}
        className="relative aspect-square w-full overflow-hidden rounded-t-2xl bg-white dark:bg-[#F4F4F5]"
      >
        <div className="absolute inset-0">
          <MonogramImage
            key={`${product.id}-${currentImageSrc ?? ''}`}
            imgKey={`${product.id}-${currentImageSrc ?? ''}`}
            src={currentImageSrc}
            alt={showSecond ? `${product.name} - 2` : product.name}
            brand={product.brand}
            category={product.category}
            lang={lang}
            fit="contain"
            loading="eager"
            className="h-full w-full"
            imgClassName="p-2 brightness-[1.06] mix-blend-multiply dark:brightness-100 transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        </div>

        {/* Discount % Tag (ONLY if discounted) */}
        {discounted && discountPct > 0 && (
          <span
            dir="ltr"
            className="absolute top-2 left-2 z-10 rounded-full bg-[#DC2626] px-2 py-0.5 font-tabular text-[11px] font-bold text-white shadow-sm"
          >
            -{discountPct}%
          </span>
        )}

        {/* Top-Right Circular Wishlist Heart Icon */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? t.removeFromWishlist : t.addToWishlist}
          className={`absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-150 active:scale-95 ${
            isWishlisted
              ? 'border-[#DC2626]/25 bg-white text-[#DC2626] shadow-sm dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#DC2626]'
              : 'border-[#E4E4E7] bg-white/95 text-[#52525B] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#09090B]/85 dark:text-[#A1A1AA] dark:hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Subtle Dual-Image Swipe/Hover Dots (hidden when color photo is actively chosen) */}
        {hasSecondImage && !selectedColorVariant?.image_url && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveSlideIndex((prev) => (prev === 0 ? 1 : 0));
            }}
            aria-label="Switch photo"
            className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 dark:bg-[#111114]/95"
          >
            <span
              className={`h-1.5 rounded-full transition-all ${
                !showSecond
                  ? 'w-3 bg-[#111111] dark:bg-white'
                  : 'w-1.5 bg-[#111111]/30 dark:bg-white/35'
              }`}
            />
            <span
              className={`h-1.5 rounded-full transition-all ${
                showSecond
                  ? 'w-3 bg-[#111111] dark:bg-white'
                  : 'w-1.5 bg-[#111111]/30 dark:bg-white/35'
              }`}
            />
          </button>
        )}
      </div>

      {/* Card Content: Swatches (optional) -> Price -> Name (max 2 lines) -> Optional Low Stock -> Bottom Pill CTA */}
      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
        <div>
          {visibleColors.length > 0 && (
            <div
              className="mb-1.5 flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {visibleColors.map((cv, idx) => {
                const isSelected = selectedColorIdx === idx;
                return (
                  <button
                    key={`${cv.name}-${cv.hex}-${idx}`}
                    type="button"
                    title={cv.name || undefined}
                    aria-label={cv.name || `Color ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColorIdx(idx);
                      setActiveSlideIndex(0);
                    }}
                    className={`h-3.5 w-3.5 shrink-0 rounded-full border transition-all ${
                      isSelected
                        ? 'scale-110 border-[#111111] ring-2 ring-[#111111]/80 ring-offset-1 dark:border-white dark:ring-white dark:ring-offset-[#141417]'
                        : 'border-black/20 hover:scale-110 dark:border-white/30'
                    }`}
                    style={{ backgroundColor: cv.hex || '#111111' }}
                  />
                );
              })}
              {extraColorCount > 0 && (
                <span
                  dir="ltr"
                  className="font-tabular text-[10px] font-medium text-[#71717A] dark:text-[#A1A1AA]"
                >
                  +{extraColorCount}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-baseline gap-1.5">
            {discounted ? (
              <>
                <span
                  dir="ltr"
                  className="font-tabular text-sm font-bold text-[#111111] dark:text-white sm:text-base"
                >
                  {formatIQD(product.discount_price as number, lang)}
                </span>
                <span
                  dir="ltr"
                  className="font-tabular text-[11px] text-[#71717A] line-through dark:text-[#A1A1AA]/70 sm:text-xs"
                >
                  {formatIQD(product.price, lang)}
                </span>
              </>
            ) : (
              <span
                dir="ltr"
                className="font-tabular text-sm font-bold text-[#111111] dark:text-white sm:text-base"
              >
                {formatIQD(product.price, lang)}
              </span>
            )}
          </div>

          {typeLabel && (
            <p className="mt-1 truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {typeLabel}
            </p>
          )}

          <h3
            dir="ltr"
            className="mt-0.5 min-h-[2.4rem] font-latin text-xs font-medium leading-snug text-[#52525B] line-clamp-2 text-left dark:text-[#A1A1AA] sm:text-[13px]"
          >
            {product.name}
          </h3>

          {/* Thin Monochrome/Crimson Low-Stock Line ONLY if stock_qty is 1 or 2 */}
          {isLowStock && (
            <div className="mt-1.5">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#E4E4E7] dark:bg-[#27272A]">
                <div
                  className={`h-full rounded-full bg-[#DC2626] ${
                    product.stock_qty === 1 ? 'w-1/3' : 'w-2/3'
                  }`}
                />
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#DC2626] dark:text-red-400">
                {lang === 'en'
                  ? `Only ${product.stock_qty} left`
                  : lang === 'ar'
                  ? `متبقي ${product.stock_qty} فقط`
                  : `تەنها ${product.stock_qty} دانە ماوە`}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Monochrome Pill CTA (Desktop: Full text; Mobile: Short un-truncated pill) */}
        <div className="mt-3">
          {isOut ? (
            <button
              type="button"
              disabled
              className="flex min-h-[38px] w-full cursor-not-allowed items-center justify-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] px-3 py-1.5 text-xs font-semibold text-[#71717A] dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-[#A1A1AA]"
            >
              <span className="whitespace-nowrap">{t.outOfStock}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (needsSelectionModal) {
                  onSelect(product, selectedColorLabel);
                } else {
                  onAddToCart(
                    product,
                    undefined,
                    selectedColorLabel,
                    selectedColorVariant?.image_url?.trim() || undefined
                  );
                }
              }}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111111] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] active:scale-[0.98] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7] sm:px-3 sm:text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden whitespace-nowrap sm:inline">{desktopCtaLabel}</span>
              <span className="whitespace-nowrap sm:hidden">{mobileCtaLabel}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
