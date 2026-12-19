import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import { useAutoHideOnScroll } from '../hooks/useAutoHideOnScroll';
import {
  formatIQD,
  formatNumber,
  getCategoryLabel,
  hasActiveDiscount,
  matchesProductSearch,
  normalizePerfumeVolume,
  parseSizesList,
  SupportedLang,
} from '../lib/format';
import { StorefrontCopy, ThemeMode } from '../lib/i18n';
import { Product, StoreCategory } from '../types/product';
import { BrandMonogramMark, StoreLogo } from './StoreLogo';

type FilterTab = 'all' | 'offers' | string;

interface StorefrontHeaderProps {
  t: StorefrontCopy;
  lang: SupportedLang;
  isRtl: boolean;
  theme: ThemeMode;
  activeTab: FilterTab;
  categories: StoreCategory[];
  searchQuery: string;
  isMobileSearchOpen: boolean;
  wishlistCount: number;
  totalCartItems: number;
  logoUrl?: string;
  logoUpdatedAt?: number;
  products: Product[];
  onSearchChange: (value: string) => void;
  onToggleMobileSearch: () => void;
  onCloseMobileSearch: () => void;
  onSetLang: (lang: SupportedLang) => void;
  onCycleLang: () => void;
  onToggleTheme: () => void;
  onOpenWishlist: () => void;
  onOpenCart: () => void;
  onSelectTab: (tab: FilterTab) => void;
  onSelectProduct: (product: Product) => void;
  onViewAllResults: () => void;
}

function SearchThumb({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7]/80 bg-white p-0.5 dark:border-transparent dark:bg-[#F4F4F5]">
        <BrandMonogramMark className="h-6 w-8 text-[#111111]/60" />
      </div>
    );
  }

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E4E4E7]/80 bg-white p-0.5 dark:border-transparent dark:bg-[#F4F4F5]">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain brightness-[1.06] mix-blend-multiply dark:brightness-100"
      />
    </div>
  );
}

interface LiveSearchDropdownProps {
  results: Product[];
  totalMatches: number;
  lang: SupportedLang;
  isRtl: boolean;
  t: StorefrontCopy;
  className: string;
  onSelectItem: (product: Product) => void;
  onViewAll: () => void;
}

function LiveSearchDropdown({
  results,
  totalMatches,
  lang,
  isRtl,
  t,
  className,
  onSelectItem,
  onViewAll,
}: LiveSearchDropdownProps) {
  const DirectionChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      role="listbox"
      className={`z-50 max-h-[420px] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#27272A] dark:bg-[#141417] ${className}`}
    >
      {results.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <p className="text-xs font-semibold text-[#111111] dark:text-white">
            {t.emptyFilterTitle}
          </p>
          <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            {t.emptyFilterDesc}
          </p>
        </div>
      ) : (
        <>
          <div>
            {results.map((product) => {
              const discounted = hasActiveDiscount(product);
              const sizes = parseSizesList(product.specs);
              const volume = normalizePerfumeVolume(product.specs?.volume_ml);
              const sizePreview =
                sizes.length > 0
                  ? sizes.slice(0, 4).join(' · ') +
                    (sizes.length > 4 ? ` +${sizes.length - 4}` : '')
                  : '';

              const isAvailable = product.stock_qty > 2;
              const isLow = product.stock_qty === 1 || product.stock_qty === 2;

              const stockText = isAvailable
                ? lang === 'en'
                  ? 'In Stock'
                  : lang === 'ar'
                  ? 'متوفر'
                  : 'بەردەستە'
                : isLow
                ? lang === 'en'
                  ? `Only ${product.stock_qty} left`
                  : lang === 'ar'
                  ? `متبقي ${product.stock_qty} فقط`
                  : `تەنها ${product.stock_qty} ماوە`
                : lang === 'en'
                ? 'Out of Stock'
                : lang === 'ar'
                ? 'نفذت الكمية'
                : 'نەماوە';

              const dotClass = isAvailable
                ? 'bg-emerald-500'
                : isLow
                ? 'bg-amber-500'
                : 'bg-red-500';

              const stockTextClass = isAvailable
                ? 'text-emerald-600 dark:text-emerald-400'
                : isLow
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-red-600 dark:text-red-400';

              return (
                <button
                  key={`live-search-${product.id}`}
                  type="button"
                  role="option"
                  onClick={() => onSelectItem(product)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-[#E4E4E7]/80 p-3 text-start transition-colors last:border-b-0 hover:bg-zinc-50 dark:border-[#27272A] dark:hover:bg-zinc-800/60"
                >
                  {/* Start side: Square thumbnail */}
                  <SearchThumb src={product.image_url} alt={product.name} />

                  {/* Middle: Name + compact Brand/Size/Volume/Code row */}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold text-[#111111] dark:text-white">
                      {product.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {product.brand?.trim() && (
                        <span className="rounded-md bg-[#EFEFF1] px-1.5 py-0.5 text-[10px] font-semibold text-[#52525B] dark:bg-[#1C1C21] dark:text-[#A1A1AA]">
                          {product.brand}
                        </span>
                      )}
                      {sizePreview ? (
                        <span
                          dir="ltr"
                          className="rounded-md border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-tabular text-[10px] font-medium text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]"
                        >
                          {sizePreview}
                        </span>
                      ) : volume ? (
                        <span
                          dir="ltr"
                          className="rounded-md border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-tabular text-[10px] font-medium text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]"
                        >
                          {volume}
                        </span>
                      ) : null}
                      {product.code?.trim() && (
                        <span
                          dir="ltr"
                          className="font-tabular text-xs text-[#52525B] opacity-70 dark:text-[#A1A1AA]"
                        >
                          {product.code}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* End side: IQD Price + concise stock status dot */}
                  <div className="flex shrink-0 flex-col items-end text-end">
                    {discounted ? (
                      <>
                        <span
                          dir="ltr"
                          className="font-tabular text-xs font-bold text-[#111111] dark:text-white sm:text-sm"
                        >
                          {formatIQD(product.discount_price as number, lang)}
                        </span>
                        <span
                          dir="ltr"
                          className="font-tabular text-[10px] text-[#71717A] line-through dark:text-[#A1A1AA]/70"
                        >
                          {formatIQD(product.price, lang)}
                        </span>
                      </>
                    ) : (
                      <span
                        dir="ltr"
                        className="font-tabular text-xs font-bold text-[#111111] dark:text-white sm:text-sm"
                      >
                        {formatIQD(product.price, lang)}
                      </span>
                    )}

                    <span
                      className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium ${stockTextClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                      <span>{stockText}</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onViewAll}
            className="sticky bottom-0 z-10 flex w-full items-center justify-center gap-1.5 border-t border-[#E4E4E7] bg-white/95 px-4 py-2.5 text-xs font-bold text-[#111111] transition-colors hover:bg-zinc-50 dark:border-[#27272A] dark:bg-[#141417]/95 dark:text-white dark:hover:bg-zinc-800/70"
          >
            <span>{t.viewAllResults(formatNumber(totalMatches))}</span>
            <DirectionChevron className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}

export const StorefrontHeader = memo(function StorefrontHeader({
  t,
  lang,
  isRtl,
  theme,
  activeTab,
  categories,
  searchQuery,
  isMobileSearchOpen,
  wishlistCount,
  totalCartItems,
  logoUrl,
  logoUpdatedAt,
  products,
  onSearchChange,
  onToggleMobileSearch,
  onCloseMobileSearch,
  onSetLang,
  onCycleLang,
  onToggleTheme,
  onOpenWishlist,
  onOpenCart,
  onSelectTab,
  onSelectProduct,
  onViewAllResults,
}: StorefrontHeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  const hasQuery = searchQuery.trim().length > 0;
  const showDropdown = isDropdownOpen && hasQuery;
  const isVisible = useAutoHideOnScroll(isMobileSearchOpen || showDropdown);

  const searchMatches = useMemo(() => {
    if (!hasQuery) return [];
    return products.filter((p) => p.is_active !== false && matchesProductSearch(p, searchQuery));
  }, [products, searchQuery, hasQuery]);

  const topResults = useMemo(() => searchMatches.slice(0, 8), [searchMatches]);

  useEffect(() => {
    if (!showDropdown) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      const insideDesktop = desktopSearchRef.current?.contains(target) ?? false;
      const insideMobile = mobileSearchRef.current?.contains(target) ?? false;
      if (!insideDesktop && !insideMobile) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDropdown]);

  useEffect(() => {
    if (isMobileSearchOpen && hasQuery) {
      setIsDropdownOpen(true);
    }
  }, [isMobileSearchOpen, hasQuery]);

  const handleInputChange = (val: string) => {
    onSearchChange(val);
    setIsDropdownOpen(val.trim().length > 0);
  };

  const handleSelectItem = (product: Product) => {
    setIsDropdownOpen(false);
    onCloseMobileSearch();
    onSelectProduct(product);
  };

  const handleViewAll = () => {
    setIsDropdownOpen(false);
    onViewAllResults();
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-[#E4E4E7] bg-white/95 transition-transform duration-300 ease-out dark:border-[#27272A] dark:bg-[#111114]/95 ${
        isVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        {/* Start Zone: Rounded Search Input on Desktop / Search Toggle on Mobile */}
        <div className="flex items-center justify-start">
          <div
            ref={desktopSearchRef}
            className="relative hidden w-full max-w-[260px] md:block lg:max-w-[280px]"
          >
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A] dark:text-[#A1A1AA] ${
                isRtl ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => {
                if (hasQuery) setIsDropdownOpen(true);
              }}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsDropdownOpen(false);
                  e.currentTarget.blur();
                } else if (e.key === 'Enter' && searchMatches.length > 0) {
                  e.preventDefault();
                  handleViewAll();
                }
              }}
              placeholder={t.searchPlaceholder}
              className={`h-9 w-full rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-xs text-[#111111] placeholder:text-[#71717A] focus:border-[#111111] focus:bg-white focus:outline-none dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:placeholder:text-[#A1A1AA] dark:focus:border-white ${
                isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'
              }`}
            />

            {showDropdown && (
              <LiveSearchDropdown
                results={topResults}
                totalMatches={searchMatches.length}
                lang={lang}
                isRtl={isRtl}
                t={t}
                className={`absolute top-full mt-2 w-[min(460px,calc(100vw-2rem))] ${
                  isRtl ? 'right-0' : 'left-0'
                }`}
                onSelectItem={handleSelectItem}
                onViewAll={handleViewAll}
              />
            )}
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
          <StoreLogo size="md" logoUrl={logoUrl} cacheBust={logoUpdatedAt} />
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

          {categories.map((cat) => (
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
              {getCategoryLabel(cat.key, lang, categories)}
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

      {/* Expandable Mobile Search Input + Instant Live Dropdown */}
      {isMobileSearchOpen && (
        <div className="border-t border-[#E4E4E7] bg-white px-4 py-2.5 md:hidden dark:border-[#27272A] dark:bg-[#111114]">
          <div ref={mobileSearchRef} className="relative">
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A] dark:text-[#A1A1AA] ${
                isRtl ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onFocus={() => {
                if (hasQuery) setIsDropdownOpen(true);
              }}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsDropdownOpen(false);
                  onCloseMobileSearch();
                } else if (e.key === 'Enter' && searchMatches.length > 0) {
                  e.preventDefault();
                  handleViewAll();
                }
              }}
              placeholder={t.searchPlaceholder}
              className={`h-10 w-full rounded-full border border-[#E4E4E7] bg-[#EFEFF1] text-xs text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#1C1C21] dark:text-white dark:focus:border-white ${
                isRtl ? 'pr-10 pl-4' : 'pl-10 pr-4'
              }`}
            />

            {showDropdown && (
              <LiveSearchDropdown
                results={topResults}
                totalMatches={searchMatches.length}
                lang={lang}
                isRtl={isRtl}
                t={t}
                className="absolute inset-x-0 top-full mt-2 w-full"
                onSelectItem={handleSelectItem}
                onViewAll={handleViewAll}
              />
            )}
          </div>
        </div>
      )}
    </header>
  );
});
