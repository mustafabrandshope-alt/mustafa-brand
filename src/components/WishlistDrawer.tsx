import { AnimatePresence, motion } from 'motion/react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  formatIQD,
  getEffectivePrice,
  hasActiveDiscount,
  normalizeCategory,
  parseSizesList,
  SupportedLang,
} from '../lib/format';
import { TRANSLATIONS } from '../lib/i18n';
import { Product } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface WishlistDrawerProps {
  isOpen: boolean;
  lang: SupportedLang;
  items: Product[];
  onClose: () => void;
  onRemove: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function WishlistDrawer({
  isOpen,
  lang,
  items,
  onClose,
  onRemove,
  onSelectProduct,
  onAddToCart,
}: WishlistDrawerProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = t.dir === 'rtl';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed inset-y-0 z-50 flex w-full max-w-md flex-col bg-[#F4F4F5] text-[#111111] shadow-2xl dark:bg-[#09090B] dark:text-white ${
              isRtl
                ? 'left-0 border-r border-[#E4E4E7] dark:border-[#27272A]'
                : 'right-0 border-l border-[#E4E4E7] dark:border-[#27272A]'
            }`}
            aria-label={t.wishlist}
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-white px-5 py-4 dark:border-[#27272A] dark:bg-[#141417]">
              <div className="flex items-center gap-2.5">
                <Heart className="h-5 w-5 text-[#111111] dark:text-white" />
                <h2 className="text-base font-bold">{t.wishlist}</h2>
                <span className="font-tabular text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  ({items.length})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white">
                    <Heart className="h-6 w-6" />
                  </div>
                  <p className="mt-4 text-sm font-semibold">{t.wishlistEmptyTitle}</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                    {t.wishlistEmptyDesc}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((product) => {
                    const effectivePrice = getEffectivePrice(product);
                    const discounted = hasActiveDiscount(product);
                    const cat = normalizeCategory(product.category);
                    const sizes =
                      cat === 'clothes' || cat === 'shoes' ? parseSizesList(product.specs) : [];
                    const isOut = product.stock_qty <= 0;

                    return (
                      <div
                        key={product.id}
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="flex cursor-pointer gap-3.5 rounded-2xl border border-[#E4E4E7] bg-white p-3 transition-colors hover:border-[#A1A1AA] dark:border-[#27272A] dark:bg-[#141417] dark:hover:border-[#A1A1AA]/60"
                      >
                        <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFEFF1] dark:bg-[#09090B]">
                          <MonogramImage
                            src={product.image_url}
                            alt={product.name}
                            brand={product.brand}
                            category={product.category}
                            lang={lang}
                            className="h-full w-full"
                          />
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p
                                dir="ltr"
                                className="truncate font-latin text-[11px] uppercase tracking-wide text-[#71717A] text-left dark:text-[#A1A1AA]"
                              >
                                {product.brand}
                              </p>
                              <h3
                                dir="ltr"
                                className="mt-0.5 line-clamp-2 font-latin text-xs font-semibold text-[#111111] text-left dark:text-white"
                              >
                                {product.name}
                              </h3>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemove(product.id);
                              }}
                              aria-label={t.removeFromWishlist}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-red-500/10 hover:text-[#DC2626] dark:text-[#A1A1AA]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span
                                dir="ltr"
                                className="font-tabular text-xs font-bold text-[#111111] dark:text-white"
                              >
                                {formatIQD(effectivePrice, lang)}
                              </span>
                              {discounted && (
                                <span
                                  dir="ltr"
                                  className="font-tabular text-[11px] text-[#71717A] line-through dark:text-[#A1A1AA]/65"
                                >
                                  {formatIQD(product.price, lang)}
                                </span>
                              )}
                            </div>

                            {isOut ? (
                              <span className="text-[11px] font-medium text-[#DC2626]">
                                {t.outOfStock}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (sizes.length > 0) {
                                    onClose();
                                    onSelectProduct(product);
                                  } else {
                                    onAddToCart(product);
                                  }
                                }}
                                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#111111] px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap shrink-0"
                              >
                                <ShoppingBag className="h-3 w-3" />
                                <span>{sizes.length > 0 ? t.selectSizeShort : t.moveToCart}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
