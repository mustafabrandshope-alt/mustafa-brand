import { useEffect, useState, MouseEvent } from 'react';
import { Check, AlertTriangle, XCircle, ShoppingBag, ShieldCheck, Bell } from 'lucide-react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import {
  formatIQD,
  getCategoryLabel,
  getDiscountPercent,
  getStockBadge,
  hasActiveDiscount,
  normalizeCategory,
  parseSizesList,
} from '../lib/format';
import { getOutOfStockNotifyUrl } from '../lib/supabase';
import { Product } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface ProductCardProps {
  product: Product;
  index: number;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product, selectedSize?: string) => void;
}

export function ProductCard({ product, index, onSelect, onAddToCart }: ProductCardProps) {
  const discounted = hasActiveDiscount(product);
  const discountPct = getDiscountPercent(product.price, product.discount_price);
  const stock = getStockBadge(product.stock_qty);
  const isOut = product.stock_qty <= 0;
  const hasSecondImage = Boolean(product.image_url_2 && product.image_url_2.trim());
  const normalizedCat = normalizeCategory(product.category);
  const sizes =
    normalizedCat === 'clothes' || normalizedCat === 'shoes'
      ? parseSizesList(product.specs)
      : [];

  const [isHovered, setIsHovered] = useState(false);
  const [canTilt, setCanTilt] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setCanTilt(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // 3D mouse-tracking tilt springs (desktop pointer only)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [7, -7]), {
    stiffness: 220,
    damping: 20,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-7, 7]), {
    stiffness: 220,
    damping: 20,
  });

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = (e.clientX - rect.left) / rect.width - 0.5;
    const yPct = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(xPct);
    mouseY.set(yPct);
  };

  const handleMouseEnter = () => {
    if (!canTilt) return;
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div style={canTilt ? { perspective: '1000px' } : undefined} className="h-full">
      <motion.article
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.38, delay: Math.min(index * 0.04, 0.24), ease: [0.16, 1, 0.3, 1] }}
        style={
          canTilt
            ? {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        whileHover={canTilt ? { y: -6 } : undefined}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={() => onSelect(product)}
        className="group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-white/10 bg-[#131317] transition-colors duration-200 hover:border-[#D4AF37]/60 hover:shadow-[0_22px_50px_-16px_rgba(212,175,55,0.28)]"
      >
        {/* Diagonal Gold Light-Sheen Sweep (desktop hover) */}
        {canTilt && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              x: isHovered ? '140%' : '-140%',
              opacity: isHovered ? 1 : 0,
            }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#D4AF37]/15 to-transparent"
          />
        )}

        {/* Image Frame with Dual-Image Reveal & 3D Depth */}
        <div
          style={canTilt ? { transform: 'translateZ(20px)' } : undefined}
          className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E0E11]"
        >
          {/* Primary Image */}
          <div
            className={`absolute inset-0 transition-opacity duration-500 ease-out ${
              hasSecondImage && isHovered ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <MonogramImage
              src={product.image_url}
              alt={product.name}
              brand={product.brand}
              category={product.category}
              className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
              imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
            />
          </div>

          {/* Secondary Image Cross-Fade Reveal */}
          {hasSecondImage && (
            <div
              className={`absolute inset-0 transition-all duration-500 ease-out ${
                isHovered ? 'scale-105 opacity-100' : 'scale-100 opacity-0'
              }`}
            >
              <MonogramImage
                src={product.image_url_2}
                alt={`${product.name} - 2`}
                brand={product.brand}
                category={product.category}
                className="h-full w-full"
              />
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131317]/65 via-transparent to-transparent" />

          {discounted && discountPct > 0 && (
            <div
              style={canTilt ? { transform: 'translateZ(35px)' } : undefined}
              className="absolute top-3 right-3 z-10 rounded-md bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-[#F8F7F4] shadow-lg whitespace-nowrap"
            >
              {discountPct}% داشکاندن
            </div>
          )}

          {/* Subtle Dual-Image Indicator Dots */}
          {hasSecondImage && (
            <div
              aria-label="دوو وێنە بەردەستە"
              className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-[#0A0A0B]/70 px-2 py-1 backdrop-blur-sm"
            >
              <span
                className={`h-1.5 w-3 rounded-full transition-colors ${
                  !isHovered ? 'bg-[#D4AF37]' : 'bg-[#F8F7F4]/35'
                }`}
              />
              <span
                className={`h-1.5 w-3 rounded-full transition-colors ${
                  isHovered ? 'bg-[#D4AF37]' : 'bg-[#F8F7F4]/35'
                }`}
              />
            </div>
          )}
        </div>

        {/* Card Body */}
        <div
          style={canTilt ? { transform: 'translateZ(12px)' } : undefined}
          className="flex flex-1 flex-col justify-between p-5"
        >
          <div>
            {/* Clean unboxed metadata */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#F8F7F4]/55">
              <span
                dir="ltr"
                className="font-latin font-medium tracking-wide uppercase text-[#D4AF37]/90 truncate"
              >
                {product.brand || 'Mustafa Brand'}
              </span>
              <span className="text-[#F8F7F4]/35" aria-hidden="true">
                ·
              </span>
              <span dir="ltr" className="font-tabular text-[#F8F7F4]/50 truncate">
                {product.code}
              </span>
            </div>

            {/* English Product Name */}
            <h3
              dir="ltr"
              className="mt-2 font-latin text-base font-semibold leading-snug text-[#F8F7F4] line-clamp-2 text-left"
            >
              {product.name}
            </h3>

            {/* Category & Genuine Stock Scarcity */}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="text-[#F8F7F4]/60">{getCategoryLabel(product.category)}</span>
              <span className="text-[#F8F7F4]/25" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  stock.tone === 'available'
                    ? 'text-emerald-400'
                    : stock.tone === 'low'
                    ? 'text-amber-400'
                    : 'text-[#DC2626]'
                }`}
              >
                {stock.tone === 'available' && <Check className="h-3.5 w-3.5" />}
                {stock.tone === 'low' && <AlertTriangle className="h-3.5 w-3.5" />}
                {stock.tone === 'out' && <XCircle className="h-3.5 w-3.5" />}
                <span>{stock.label}</span>
              </span>
            </div>

            {/* Authenticity Honesty Note (100% Original) */}
            <div className="mt-2 flex items-center gap-1.5 text-xs text-[#D4AF37]/85">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span dir="ltr" className="font-latin truncate">
                {product.quality_note?.trim() &&
                !product.quality_note.toLowerCase().includes('master copy')
                  ? product.quality_note
                  : '100% Original'}
              </span>
            </div>
          </div>

          {/* Elevated Price & Action Row */}
          <div
            style={canTilt ? { transform: 'translateZ(18px)' } : undefined}
            className="mt-5 flex items-end justify-between gap-3 border-t border-white/10 pt-4"
          >
            <div className="flex flex-col">
              {discounted ? (
                <>
                  <span dir="ltr" className="font-tabular text-xs text-[#F8F7F4]/45 line-through">
                    {formatIQD(product.price)}
                  </span>
                  <span dir="ltr" className="font-tabular text-base font-bold text-[#D4AF37]">
                    {formatIQD(product.discount_price as number)}
                  </span>
                </>
              ) : (
                <span dir="ltr" className="font-tabular text-base font-semibold text-[#F8F7F4]">
                  {formatIQD(product.price)}
                </span>
              )}
            </div>

            {isOut ? (
              <a
                href={getOutOfStockNotifyUrl(product.name, product.code)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#0A0A0B] px-3 py-2 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B] whitespace-nowrap shrink-0"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>ئاگادارم بکەرەوە</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (sizes.length > 0) {
                    onSelect(product);
                  } else {
                    onAddToCart(product);
                  }
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0A0A0B] transition-all duration-150 hover:bg-[#E8CC6D] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{sizes.length > 0 ? 'هەڵبژاردنی قەبارە' : 'زیادکردن بۆ سەبەتە'}</span>
              </button>
            )}
          </div>
        </div>
      </motion.article>
    </div>
  );
}
