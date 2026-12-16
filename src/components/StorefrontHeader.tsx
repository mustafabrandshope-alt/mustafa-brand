import { memo } from 'react';
import { Heart, Moon, Search, ShoppingBag, Sun, X } from 'lucide-react';
import { useAutoHideOnScroll } from '../hooks/useAutoHideOnScroll';
import { getCategoryLabel, SupportedLang } from '../lib/format';
import { StorefrontCopy, ThemeMode } from '../lib/i18n';
import { CATEGORIES, CategoryKey } from '../types/product';
import { StoreLogo } from './StoreLogo';

type FilterTab = 'all' | 'offers' | CategoryKey;

interface StorefrontHeaderProps {
  t: StorefrontCopy;
  lang: SupportedLang;
  isRtl: boolean;
  theme: ThemeMode;
  activeTab: FilterTab;
  searchQuery: string;
  isMobileSearchOpen: boolean;
  wishlistCount: number;
  totalCartItems: number;
  logoUpdatedAt?: number;
  onSearchChange: (value: string) => void;
  onToggleMobileSearch: () => void;
  onSetLang: (lang: SupportedLang) => void;
  onCycleLang: () => void;
  onToggleTheme: () => void;
  onOpenWishlist: () => void;
  onOpenCart: () => void;
  onSelectTab: (tab: FilterTab) => void;
}

export const StorefrontHeader = memo(function StorefrontHeader({
  t,
  lang,
  isRtl,
  theme,
  activeTab,
  searchQuery,
  isMobileSearchOpen,
  wishlistCount,
  totalCartItems,
  logoUpdatedAt,
  onSearchChange,
  onToggleMobileSearch,
  onSetLang,
  onCycleLang,
  onToggleTheme,
  onOpenWishlist,
  onOpenCart,
  onSelectTab,
}: StorefrontHeaderProps) {
  const isVisible = useAutoHideOnScroll(isMobileSearchOpen);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-[#E4E4E7] bg-white/95 transition-transform duration-300 ease-out dark:border-[#27272A] dark:bg-[#111114]/95 ${
        isVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        {/* Start Zone: Rounded Search Input on Desktop / Search Toggle on Mobile */}
        <div className="flex items-center justify-start">
          <div className="relative hidden w-full max-w-[260px] md:block lg:max-w-[280px]">
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A] dark:text-[#A1A1AA] ${
                isRtl ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`h-9 w-full rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-xs text-[#111111] placeholder:text-[#71717A] focus:border-[#111111] focus:bg-white focus:outline-none dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:placeholder:text-[#A1A1AA] dark:focus:border-white ${
                isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={onToggleMobileSearch}
            aria-label={t.searchPlaceholder}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] md:hidden dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white"
          >
            {isMobileSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>

        {/* Center Zone: MB | Mustafa Brand */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="justify-self-center whitespace-nowrap shrink-0"
        >
          <StoreLogo size="md" cacheBust={logoUpdatedAt} />
        </a>

        {/* End Zone: Lang Switcher, Theme Toggle, Wishlist, Cart */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label={t.languageLabel}
            className="hidden items-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] p-0.5 lg:inline-flex dark:border-[#27272A] dark:bg-[#1C1C21]"
          >
            {(
              [
                { code: 'ku', label: 'کوردی' },
                { code: 'ar', label: 'عربي' },
                { code: 'en', label: 'EN' },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onSetLang(item.code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  lang === item.code
                    ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                    : 'text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onCycleLang}
            aria-label={t.languageLabel}
            className="hidden h-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] px-2.5 text-[11px] font-semibold text-[#111111] sm:inline-flex lg:hidden dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white whitespace-nowrap"
          >
            {lang === 'ku' ? 'کوردی' : lang === 'ar' ? 'عربي' : 'EN'}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={t.themeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:hover:border-white"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label={t.wishlist}
            className="relative hidden h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-[#111111] transition-colors hover:border-[#111111] sm:flex dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:hover:border-white"
          >
            <Heart
              className={`h-4 w-4 ${wishlistCount > 0 ? 'fill-[#DC2626] text-[#DC2626]' : ''}`}
            />
            {wishlistCount > 0 && (
              <span className="font-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold text-white dark:bg-white dark:text-[#09090B]">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={t.cart}
            className="relative inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111111] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="font-tabular text-[11px] font-bold">{totalCartItems}</span>
          </button>
        </div>
      </div>

      {/* ONE Single Centered Pill Navigation Bar (Desktop Only) */}
      <nav
        aria-label={t.shopByCategory}
        className="hidden border-t border-[#E4E4E7]/70 bg-white/95 md:block dark:border-[#27272A]/80 dark:bg-[#111114]/95"
      >
        <div className="no-scrollbar mx-auto flex max-w-6xl items-center justify-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectTab('all')}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'all'
                ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                : 'text-[#52525B] hover:bg-[#EFEFF1] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C21] dark:hover:text-white'
            }`}
          >
            {t.home}
          </button>

          {CATEGORIES.map((cat) => (
            <button
              key={`nav-${cat.key}`}
              type="button"
              onClick={() => onSelectTab(cat.key)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === cat.key
                  ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                  : 'text-[#52525B] hover:bg-[#EFEFF1] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C21] dark:hover:text-white'
              }`}
            >
              {getCategoryLabel(cat.key, lang)}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onSelectTab('offers')}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'offers'
                ? 'bg-[#DC2626] text-white'
                : 'text-[#DC2626] hover:bg-[#DC2626]/10'
            }`}
          >
            {t.offers}
          </button>
        </div>
      </nav>

      {/* Expandable Mobile Search Input */}
      {isMobileSearchOpen && (
        <div className="border-t border-[#E4E4E7] bg-white px-4 py-2.5 md:hidden dark:border-[#27272A] dark:bg-[#111114]">
          <div className="relative">
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A] dark:text-[#A1A1AA] ${
                isRtl ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`h-10 w-full rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-xs text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:focus:border-white ${
                isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'
              }`}
            />
          </div>
        </div>
      )}
    </header>
  );
});
