import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Sparkles,
  X,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  formatIQD,
  formatNumber,
  getCategoryLabel,
  getEffectivePrice,
  isBagCategory,
  normalizeCategory,
  SupportedLang,
} from '../lib/format';
import { normalizePerfumeGender, TRANSLATIONS } from '../lib/i18n';
import { Product, StoreCategory } from '../types/product';
import { MonogramImage } from './MonogramImage';

type FinderGender = 'men' | 'women' | 'all';
export type PriceRangeKey = 'all' | 'under_50k' | '50k_100k' | '100k_150k' | 'over_150k';

export function matchesPriceRange(price: number, range: PriceRangeKey): boolean {
  if (range === 'all') return true;
  if (range === 'under_50k') return price <= 50000;
  if (range === '50k_100k') return price > 50000 && price <= 100000;
  if (range === '100k_150k') return price > 100000 && price <= 150000;
  if (range === 'over_150k') return price > 150000;
  return true;
}

const WOMEN_NAME_REGEX =
  /\b(women|woman|femme|elle|lady|ladies|queen|flora|rose)\b|ئافرەت|ئافرەتان|نسائي/i;
const MEN_NAME_REGEX = /\b(men|man|homme|him|king)\b|پیاوان|پیاو|رجالي/i;

function matchesStrictFinderGender(product: Product, target: FinderGender): boolean {
  if (target === 'all') return true;

  const g = normalizePerfumeGender(product.specs?.gender);
  if (g === 'unisex') return true;
  if (g === 'women') return target === 'women';
  if (g === 'men') return target === 'men';

  // specs.gender is empty -> use strict category & name heuristics
  const name = product.name || '';
  const isWomenName = WOMEN_NAME_REGEX.test(name);
  const isMenName = !isWomenName && MEN_NAME_REGEX.test(name);
  const isBag = isBagCategory(product.category);

  if (target === 'women') {
    if (isMenName) return false;
    return isBag || isWomenName;
  }

  // target === 'men'
  if (isBag || isWomenName) return false;
  return true;
}

function matchesDynamicCategory(product: Product, categoryKey: string): boolean {
  const normProd = normalizeCategory(product.category);
  const normTarget = normalizeCategory(categoryKey);
  if (normProd === normTarget) return true;
  if (isBagCategory(categoryKey) && isBagCategory(product.category)) return true;
  return false;
}

interface HelpMeChooseModalProps {
  isOpen: boolean;
  products: Product[];
  categories: StoreCategory[];
  lang: SupportedLang;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
}

export function HelpMeChooseModal({
  isOpen,
  products,
  categories,
  lang,
  onClose,
  onSelectProduct,
}: HelpMeChooseModalProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = t.dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  const [step, setStep] = useState<'gender' | 'category' | 'budget' | 'results'>('gender');
  const [gender, setGender] = useState<FinderGender>('all');
  const [categoryKey, setCategoryKey] = useState<string>('');
  const [budget, setBudget] = useState<PriceRangeKey>('all');

  useEffect(() => {
    if (!isOpen) return;
    setStep('gender');
    setGender('all');
    setCategoryKey('');
    setBudget('all');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeInStock = useMemo(
    () => products.filter((p) => p.is_active !== false && p.stock_qty > 0),
    [products]
  );

  // Pool strictly matching selected Gender
  const genderPool = useMemo(
    () => activeInStock.filter((p) => matchesStrictFinderGender(p, gender)),
    [activeInStock, gender]
  );

  // Dynamic category counts for Step 2
  const categoryOptions = useMemo(() => {
    return categories.map((cat) => {
      const count = genderPool.filter((p) => matchesDynamicCategory(p, cat.key)).length;
      return {
        key: cat.key,
        label: getCategoryLabel(cat.key, lang, categories),
        count,
      };
    });
  }, [categories, genderPool, lang]);

  // Pool strictly matching Gender + Category
  const categoryPool = useMemo(() => {
    if (!categoryKey) return [];
    return genderPool.filter((p) => matchesDynamicCategory(p, categoryKey));
  }, [genderPool, categoryKey]);

  // Real min/max price inside Gender + Category pool
  const priceBounds = useMemo(() => {
    if (categoryPool.length === 0) return null;
    const prices = categoryPool.map((p) => getEffectivePrice(p));
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [categoryPool]);

  // Real matching count for every budget bucket
  const budgetOptions = useMemo(() => {
    const specs: { key: PriceRangeKey; label: string }[] = [
      { key: 'under_50k', label: t.priceUnder50k },
      { key: '50k_100k', label: t.finderBudget50k100k },
      { key: '100k_150k', label: t.finderBudget100k150k },
      { key: 'over_150k', label: t.priceOver150k },
      { key: 'all', label: t.finderAllPrices },
    ];
    return specs.map((opt) => ({
      ...opt,
      count: categoryPool.filter((p) => matchesPriceRange(getEffectivePrice(p), opt.key)).length,
    }));
  }, [categoryPool, t]);

  // Strict results — ZERO out-of-budget or wrong-gender fallbacks!
  const strictResults = useMemo(() => {
    if (step !== 'results') return [];
    return categoryPool
      .filter((p) => matchesPriceRange(getEffectivePrice(p), budget))
      .sort((a, b) => {
        const aHasImg = Boolean(a.image_url && a.image_url.trim()) ? 1 : 0;
        const bHasImg = Boolean(b.image_url && b.image_url.trim()) ? 1 : 0;
        if (aHasImg !== bHasImg) return bHasImg - aHasImg;
        return getEffectivePrice(a) - getEffectivePrice(b);
      })
      .slice(0, 6);
  }, [step, categoryPool, budget]);

  const handleBack = () => {
    if (step === 'category') setStep('gender');
    else if (step === 'budget') setStep('category');
    else if (step === 'results') setStep('budget');
  };

  const progressIdx = step === 'gender' ? 1 : step === 'category' ? 2 : 3;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={t.helpMeChoose}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white text-[#111111] shadow-2xl dark:border-[#27272A] dark:bg-[#141417] dark:text-white"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4 dark:border-[#27272A]">
                <div className="flex items-center gap-2">
                  {step !== 'gender' && (
                    <button
                      type="button"
                      onClick={handleBack}
                      aria-label={t.backBtn}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                    >
                      <BackIcon className="h-4 w-4" />
                    </button>
                  )}
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold">{t.helpMeChoose}</h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 3-Step Indicator */}
              {step !== 'results' && (
                <div className="flex gap-1.5 px-5 pt-4">
                  {[1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        idx <= progressIdx
                          ? 'bg-[#111111] dark:bg-white'
                          : 'bg-[#E4E4E7] dark:bg-[#27272A]'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-5">
                {step === 'gender' && (
                  <div>
                    <h4 className="mb-4 text-base font-bold">{t.finderStep1Title}</h4>
                    <div className="grid grid-cols-1 gap-2.5">
                      {(
                        [
                          { key: 'men', label: t.genderMen },
                          { key: 'women', label: t.genderWomen },
                          { key: 'all', label: t.finderGiftAll },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            setGender(opt.key);
                            setStep('category');
                          }}
                          className="flex min-h-[50px] items-center justify-between rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-4 py-3 text-sm font-semibold transition-all hover:border-[#111111] hover:bg-white dark:border-[#27272A] dark:bg-[#09090B] dark:hover:border-white dark:hover:bg-[#1C1C21]"
                        >
                          <span>{opt.label}</span>
                          <NextChevron className="h-4 w-4 text-[#71717A]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {step === 'category' && (
                  <div>
                    <h4 className="mb-4 text-base font-bold">{t.finderStep2Title}</h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      {categoryOptions.map((opt) => {
                        const disabled = opt.count === 0;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setCategoryKey(opt.key);
                              setBudget('all');
                              setStep('budget');
                            }}
                            className={`flex min-h-[58px] flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition-all ${
                              disabled
                                ? 'cursor-not-allowed border-[#E4E4E7]/60 bg-[#F4F4F5]/50 text-[#A1A1AA] opacity-55 dark:border-[#27272A]/60 dark:bg-[#09090B]/50 dark:text-[#71717A]'
                                : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#111111] hover:border-[#111111] hover:bg-white dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:hover:border-white dark:hover:bg-[#1C1C21]'
                            }`}
                          >
                            <span className="text-xs font-semibold sm:text-sm">{opt.label}</span>
                            <span className="mt-0.5 font-tabular text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                              ({t.finderItemCount(opt.count)})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 'budget' && (
                  <div>
                    <h4 className="text-base font-bold">{t.finderStep3Title}</h4>

                    {priceBounds && (
                      <p className="mt-1.5 mb-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2 text-xs font-medium text-[#52525B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
                        {t.finderPriceRangeInfo(
                          formatIQD(priceBounds.min, lang),
                          formatIQD(priceBounds.max, lang)
                        )}
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-2">
                      {budgetOptions.map((opt) => {
                        const disabled = opt.count === 0;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setBudget(opt.key);
                              setStep('results');
                            }}
                            className={`flex min-h-[46px] items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                              disabled
                                ? 'cursor-not-allowed border-[#E4E4E7]/60 bg-[#F4F4F5]/45 text-[#A1A1AA] opacity-50 dark:border-[#27272A]/60 dark:bg-[#09090B]/45 dark:text-[#71717A]'
                                : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#111111] hover:border-[#111111] hover:bg-white dark:border-[#27272A] dark:bg-[#09090B] dark:text-white dark:hover:border-white dark:hover:bg-[#1C1C21]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-tabular text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                                ({formatNumber(opt.count)}{' '}
                                {lang === 'en' ? 'items' : lang === 'ar' ? 'منتج' : 'کاڵا'})
                              </span>
                              {!disabled && <NextChevron className="h-4 w-4 text-[#71717A]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 'results' && (
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold">{t.finderResultsTitle}</h4>
                      <button
                        type="button"
                        onClick={() => setStep('gender')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.finderRestart}</span>
                      </button>
                    </div>

                    {strictResults.length === 0 ? (
                      <div className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-5 py-10 text-center dark:border-[#27272A] dark:bg-[#09090B]">
                        <p className="text-sm font-semibold text-[#111111] dark:text-white">
                          {t.finderEmptyStrict}
                        </p>
                        {categoryPool.length > 0 && budget !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setBudget('all')}
                            className="mt-4 inline-flex min-h-[38px] items-center justify-center rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                          >
                            {t.finderViewAllPrices}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        {strictResults.map((item) => (
                          <button
                            key={`finder-res-${item.id}`}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectProduct(item);
                            }}
                            className="group flex flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-2 text-left transition-colors hover:border-[#111111] dark:border-[#27272A] dark:bg-[#09090B] dark:hover:border-white"
                          >
                            <div className="aspect-square w-full overflow-hidden rounded-xl bg-white p-1 dark:bg-[#F4F4F5]">
                              <MonogramImage
                                src={item.image_url}
                                alt={item.name}
                                brand={item.brand}
                                category={item.category}
                                lang={lang}
                                fit="contain"
                                className="h-full w-full"
                                imgClassName="mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                              />
                            </div>
                            <p
                              dir="ltr"
                              className="mt-2 truncate font-latin text-[10px] uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]"
                            >
                              {item.brand}
                            </p>
                            <p
                              dir="ltr"
                              className="truncate font-latin text-xs font-semibold text-[#111111] dark:text-white"
                            >
                              {item.name}
                            </p>
                            <span
                              dir="ltr"
                              className="mt-1 font-tabular text-xs font-bold text-[#111111] dark:text-white"
                            >
                              {formatIQD(getEffectivePrice(item), lang)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
