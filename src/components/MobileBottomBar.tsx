import { memo } from 'react';
import { Heart, Home, LayoutGrid, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { useAutoHideOnScroll } from '../hooks/useAutoHideOnScroll';
import { StorefrontCopy } from '../lib/i18n';

interface MobileBottomBarProps {
  t: StorefrontCopy;
  totalCartItems: number;
  wishlistCount: number;
  onScrollHome: () => void;
  onBrowse: () => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenSettings: () => void;
}

export const MobileBottomBar = memo(function MobileBottomBar({
  t,
  totalCartItems,
  wishlistCount,
  onScrollHome,
  onBrowse,
  onOpenCart,
  onOpenWishlist,
  onOpenSettings,
}: MobileBottomBarProps) {
  const isVisible = useAutoHideOnScroll(false);

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 items-center rounded-full border border-[#E4E4E7] bg-white/95 px-1.5 py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] transition-all duration-300 ease-out dark:border-[#27272A] dark:bg-[#111114]/95 dark:shadow-[0_12px_32px_rgba(0,0,0,0.65)] md:hidden ${
        isVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-28 opacity-0'
      }`}
    >
      <button
        type="button"
        onClick={onScrollHome}
        className="flex flex-col items-center justify-center gap-0.5 py-1 text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
      >
        <Home className="h-4 w-4" />
        <span className="text-[10px] font-medium whitespace-nowrap">{t.home}</span>
      </button>

      <button
        type="button"
        onClick={onBrowse}
        className="flex flex-col items-center justify-center gap-0.5 py-1 text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
      >
        <LayoutGrid className="h-4 w-4" />
        <span className="text-[10px] font-medium whitespace-nowrap">{t.browse}</span>
      </button>

      <button
        type="button"
        onClick={onOpenCart}
        className="relative flex flex-col items-center justify-center gap-0.5 py-1 text-[#111111] dark:text-white"
      >
        <div className="relative">
          <ShoppingBag className="h-4 w-4" />
          {totalCartItems > 0 && (
            <span className="font-tabular absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[9px] font-bold text-white dark:bg-white dark:text-[#09090B]">
              {totalCartItems}
            </span>
          )}
        </div>
        <span className="text-[10px] font-semibold whitespace-nowrap">{t.cart}</span>
      </button>

      <button
        type="button"
        onClick={onOpenWishlist}
        className="relative flex flex-col items-center justify-center gap-0.5 py-1 text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
      >
        <div className="relative">
          <Heart
            className={`h-4 w-4 ${wishlistCount > 0 ? 'fill-[#DC2626] text-[#DC2626]' : ''}`}
          />
          {wishlistCount > 0 && (
            <span className="font-tabular absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[9px] font-bold text-white">
              {wishlistCount}
            </span>
          )}
        </div>
        <span className="text-[10px] font-medium whitespace-nowrap">{t.wishlist}</span>
      </button>

      <button
        type="button"
        onClick={onOpenSettings}
        className="flex flex-col items-center justify-center gap-0.5 py-1 text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="text-[10px] font-medium whitespace-nowrap">{t.settings}</span>
      </button>
    </nav>
  );
});
