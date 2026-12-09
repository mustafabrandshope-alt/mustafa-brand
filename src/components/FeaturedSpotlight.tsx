import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, ChevronLeft, ShoppingBag, ShieldCheck, Sparkles } from 'lucide-react';
import {
  formatIQD,
  getCategoryLabel,
  getDiscountPercent,
  getStockBadge,
  hasActiveDiscount,
  normalizeCategory,
  parseSizesList,
} from '../lib/format';
import { Product } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface FeaturedSpotlightProps {
  products: Product[];
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function FeaturedSpotlight({ products, onSelect, onAddToCart }: FeaturedSpotlightProps) {
  const featured = useMemo(() => {
    const inStock = products.filter((p) => p.stock_qty > 0);
    const discounted = inStock.filter((p) => hasActiveDiscount(p));
    const topPriced = [...inStock]
      .filter((p) => !hasActiveDiscount(p))
      .sort((a, b) => b.price - a.price);

    return [...discounted, ...topPriced].slice(0, 6);
  }, [products]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  if (featured.length === 0) return null;

  const safeIndex = activeIndex % featured.length;
  const current = featured[safeIndex];
  const discounted = hasActiveDiscount(current);
  const discountPct = getDiscountPercent(current.price, current.discount_price);
  const stock = getStockBadge(current.stock_qty);

  const goNext = () => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % featured.length);
  };

  const goPrev = () => {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + featured.length) % featured.length);
  };

  return (
    <section
      aria-label="بژاردە دیاریکراوەکان"
      className="border-b border-white/10 bg-[#0D0D10] py-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Sparkles className="h-4 w-4" />
              <span>بژاردەی تایبەت</span>
            </div>
            <h2 className="mt-1.5 text-2xl font-bold text-[#F8F7F4] sm:text-3xl">
              بژاردە دیاریکراوەکان
            </h2>
          </div>

          {featured.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label="کاڵای پێشوو"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#131317] text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="font-tabular px-2 text-xs text-[#F8F7F4]/60">
                {safeIndex + 1} / {featured.length}
              </span>
              <button
                type="button"
                onClick={goNext}
                aria-label="کاڵای دواتر"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#131317] text-[#F8F7F4] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div style={{ perspective: '1200px' }} className="mt-7 overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={current.id}
              custom={direction}
              initial={{ opacity: 0, rotateY: direction > 0 ? -10 : 10, scale: 0.97 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: direction > 0 ? 10 : -10, scale: 0.97 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => onSelect(current)}
              className="grid cursor-pointer grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#131317] shadow-[0_24px_60px_-24px_rgba(212,175,55,0.22)] md:grid-cols-12"
            >
              <div className="relative aspect-[4/3] bg-[#0A0A0B] md:col-span-5 md:aspect-auto md:min-h-[320px]">
                <MonogramImage
                  src={current.image_url}
                  alt={current.name}
                  brand={current.brand}
                  category={current.category}
                  className="h-full w-full"
                />
                {discounted && discountPct > 0 && (
                  <div className="absolute top-4 right-4 rounded-md bg-[#DC2626] px-3 py-1 text-xs font-semibold text-[#F8F7F4]">
                    {discountPct}% داشکاندن
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#F8F7F4]/60">
                    <span dir="ltr" className="font-latin font-semibold uppercase tracking-widest text-[#D4AF37]">
                      {current.brand}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getCategoryLabel(current.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-tabular">
                      {current.code}
                    </span>
                  </div>

                  <h3 dir="ltr" className="mt-3 font-luxury text-2xl font-semibold text-[#F8F7F4] text-left sm:text-3xl">
                    {current.name}
                  </h3>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#D4AF37]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>١٠٠٪ براندی ڕەسەن (Original)</span>
                    </span>
                    <span
                      className={`font-medium ${
                        stock.tone === 'low' ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {stock.label}
                    </span>
                  </div>

                  <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-[#F8F7F4]/70">
                    {current.description?.trim()
                      ? current.description
                      : 'بەرهەمێکی ڕەسەنی هەڵبژێردراو لە کۆگای Mustafa Brand — بە ئامادەیی تەواو بۆ گەیاندنی خێرا.'}
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
                  <div>
                    {discounted ? (
                      <div className="flex flex-wrap items-baseline gap-3">
                        <span dir="ltr" className="font-tabular text-2xl font-bold text-[#D4AF37]">
                          {formatIQD(current.discount_price as number)}
                        </span>
                        <span dir="ltr" className="font-tabular text-sm text-[#F8F7F4]/45 line-through">
                          {formatIQD(current.price)}
                        </span>
                      </div>
                    ) : (
                      <span dir="ltr" className="font-tabular text-2xl font-bold text-[#F8F7F4]">
                        {formatIQD(current.price)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const cat = normalizeCategory(current.category);
                      const sizes =
                        cat === 'clothes' || cat === 'shoes' ? parseSizesList(current.specs) : [];
                      if (sizes.length > 0) {
                        onSelect(current);
                      } else {
                        onAddToCart(current);
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D] whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>زیادکردن بۆ سەبەتە</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
