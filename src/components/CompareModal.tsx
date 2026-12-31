import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Scale, X, Trash2, ShoppingBag, Image as ImageIcon } from 'lucide-react';
import {
  formatIQD,
  getEffectivePrice,
  getProductSubType,
  getStockBadge,
  hasActiveDiscount,
  normalizePerfumeVolume,
  parseColorVariants,
  parseSizesList,
  SupportedLang,
} from '../lib/format';
import { formatPerfumeGender, TRANSLATIONS } from '../lib/i18n';
import { Product } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface CompareModalProps {
  isOpen: boolean;
  items: Product[];
  lang: SupportedLang;
  onClose: () => void;
  onRemoveItem: (productId: string) => void;
  onClearAll: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

interface SpecRow {
  label: string;
  values: [string, string];
}

export function CompareModal({
  isOpen,
  items,
  lang,
  onClose,
  onRemoveItem,
  onClearAll,
  onSelectProduct,
  onAddToCart,
}: CompareModalProps) {
  const t = TRANSLATIONS[lang];
  const [imageSlot, setImageSlot] = useState<1 | 2>(1);

  useEffect(() => {
    if (!isOpen) return;
    setImageSlot(1);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const itemA = items[0] || null;
  const itemB = items[1] || null;

  const hasAnyImage2 = Boolean(
    itemA?.image_url_2?.trim() || itemB?.image_url_2?.trim()
  );

  const getSpecsValue = (p: Product | null, getter: (prod: Product) => string): string => {
    if (!p) return '—';
    const val = getter(p).trim();
    return val || '—';
  };

  // Strictly excludes admin-only specs.expiry_date
  const candidateRows: SpecRow[] = [
    {
      label: t.compareBrandLabel,
      values: [
        getSpecsValue(itemA, (p) => p.brand || ''),
        getSpecsValue(itemB, (p) => p.brand || ''),
      ],
    },
    {
      label: t.genderLabel,
      values: [
        getSpecsValue(itemA, (p) => formatPerfumeGender(p.specs?.gender, lang)),
        getSpecsValue(itemB, (p) => formatPerfumeGender(p.specs?.gender, lang)),
      ],
    },
    {
      label: t.subTypeLabel,
      values: [
        getSpecsValue(itemA, (p) => getProductSubType(p)),
        getSpecsValue(itemB, (p) => getProductSubType(p)),
      ],
    },
    {
      label: t.volumeLabel,
      values: [
        getSpecsValue(itemA, (p) => normalizePerfumeVolume(p.specs?.volume_ml)),
        getSpecsValue(itemB, (p) => normalizePerfumeVolume(p.specs?.volume_ml)),
      ],
    },
    {
      label: t.compareSizesLabel,
      values: [
        getSpecsValue(itemA, (p) => parseSizesList(p.specs).join(', ')),
        getSpecsValue(itemB, (p) => parseSizesList(p.specs).join(', ')),
      ],
    },
    {
      label: t.season,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.season || ''),
        getSpecsValue(itemB, (p) => p.specs?.season || ''),
      ],
    },
    {
      label: t.topNotes,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.top_notes || ''),
        getSpecsValue(itemB, (p) => p.specs?.top_notes || ''),
      ],
    },
    {
      label: t.heartNotes,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.heart_notes || ''),
        getSpecsValue(itemB, (p) => p.specs?.heart_notes || ''),
      ],
    },
    {
      label: t.baseNotes,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.base_notes || ''),
        getSpecsValue(itemB, (p) => p.specs?.base_notes || ''),
      ],
    },
    {
      label: t.materialLabel,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.material_fit || ''),
        getSpecsValue(itemB, (p) => p.specs?.material_fit || ''),
      ],
    },
    {
      label: t.bagSizeLabel,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.bag_size || ''),
        getSpecsValue(itemB, (p) => p.specs?.bag_size || ''),
      ],
    },
    {
      label: t.caseSize,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.case_size || ''),
        getSpecsValue(itemB, (p) => p.specs?.case_size || ''),
      ],
    },
    {
      label: t.strapType,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.strap_type || ''),
        getSpecsValue(itemB, (p) => p.specs?.strap_type || ''),
      ],
    },
    {
      label: t.waterResistance,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.water_resistance || ''),
        getSpecsValue(itemB, (p) => p.specs?.water_resistance || ''),
      ],
    },
    {
      label: t.skinType,
      values: [
        getSpecsValue(itemA, (p) => p.specs?.skin_type || ''),
        getSpecsValue(itemB, (p) => p.specs?.skin_type || ''),
      ],
    },
    {
      label: t.compareDescriptionLabel,
      values: [
        getSpecsValue(itemA, (p) => p.description || ''),
        getSpecsValue(itemB, (p) => p.description || ''),
      ],
    },
  ];

  const visibleRows = candidateRows.filter(
    (row) => row.values[0] !== '—' || row.values[1] !== '—'
  );

  const handleAddClick = (product: Product) => {
    if (product.stock_qty <= 0) return;
    const sizes = parseSizesList(product.specs);
    const colors = parseColorVariants(product.specs);
    if (sizes.length > 0 || colors.length > 0) {
      onClose();
      onSelectProduct(product);
      return;
    }
    onAddToCart(product);
  };

  return (
    <AnimatePresence>
      {isOpen && items.length > 0 && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={t.compareTitle}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white text-[#111111] shadow-2xl dark:border-[#27272A] dark:bg-[#141417] dark:text-white"
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#27272A]">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4" />
                  <h3 className="text-sm font-bold">{t.compareTitle}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      onClose();
                    }}
                    className="text-xs font-medium text-[#71717A] hover:text-[#DC2626] dark:text-[#A1A1AA] dark:hover:text-red-400"
                  >
                    {t.compareClearAll}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E4E7] text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                {/* Clean Image 1 | Image 2 Toggle Switch */}
                <div className="mb-4 flex justify-center">
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-1 dark:border-[#27272A] dark:bg-[#09090B]">
                    <button
                      type="button"
                      onClick={() => setImageSlot(1)}
                      className={`min-h-[32px] rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                        imageSlot === 1
                          ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                          : 'text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white'
                      }`}
                    >
                      {t.compareImage1}
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageSlot(2)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                        imageSlot === 2
                          ? 'bg-[#111111] text-white dark:bg-white dark:text-[#09090B]'
                          : hasAnyImage2
                          ? 'text-[#52525B] hover:text-[#111111] dark:text-[#A1A1AA] dark:hover:text-white'
                          : 'text-[#A1A1AA] dark:text-[#71717A]'
                      }`}
                    >
                      <span>{t.compareImage2}</span>
                    </button>
                  </div>
                </div>

                {/* 2-Column Product Cards Header */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {[itemA, itemB].map((prod, colIdx) => {
                    if (!prod) {
                      return (
                        <div
                          key={`empty-slot-${colIdx}`}
                          className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4D4D8] bg-[#F4F4F5] p-5 text-center dark:border-[#27272A] dark:bg-[#09090B]"
                        >
                          <Scale className="h-5 w-5 text-[#71717A] dark:text-[#A1A1AA]" />
                          <p className="mt-2 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                            {t.comparePickSecond}
                          </p>
                          <button
                            type="button"
                            onClick={onClose}
                            className="mt-3 rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#111111] hover:border-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:hover:border-white"
                          >
                            {t.browseProducts}
                          </button>
                        </div>
                      );
                    }

                    const stock = getStockBadge(prod.stock_qty, lang);
                    const effPrice = getEffectivePrice(prod);
                    const img2 = prod.image_url_2?.trim() || '';
                    const displaySrc = imageSlot === 2 ? img2 : prod.image_url || '';

                    return (
                      <div
                        key={prod.id}
                        className="flex flex-col rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-2.5 dark:border-[#27272A] dark:bg-[#09090B] sm:p-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(prod);
                          }}
                          className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 dark:bg-[#F4F4F5]"
                        >
                          {imageSlot === 2 && !img2 ? (
                            <div className="flex flex-col items-center justify-center gap-1.5 px-2 text-center text-[#71717A]">
                              <ImageIcon className="h-6 w-6 opacity-45" />
                              <span className="text-[11px] font-medium">
                                {t.compareNoImage2}
                              </span>
                            </div>
                          ) : (
                            <MonogramImage
                              key={`${prod.id}-slot-${imageSlot}`}
                              src={displaySrc}
                              alt={`${prod.name}${imageSlot === 2 ? ' - 2' : ''}`}
                              brand={prod.brand}
                              category={prod.category}
                              lang={lang}
                              fit="contain"
                              className="h-full w-full"
                              imgClassName="mix-blend-multiply"
                            />
                          )}
                        </button>

                        <h4
                          dir="ltr"
                          className="mt-2.5 line-clamp-2 min-h-[32px] font-latin text-xs font-bold leading-snug text-[#111111] text-left dark:text-white sm:text-sm"
                        >
                          {prod.name}
                        </h4>

                        <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                          <span
                            dir="ltr"
                            className="font-tabular text-xs font-bold text-[#111111] dark:text-white sm:text-sm"
                          >
                            {formatIQD(effPrice, lang)}
                          </span>
                          {hasActiveDiscount(prod) && (
                            <span
                              dir="ltr"
                              className="font-tabular text-[11px] text-[#71717A] line-through dark:text-[#A1A1AA]/70"
                            >
                              {formatIQD(prod.price, lang)}
                            </span>
                          )}
                        </div>

                        <p
                          className={`mt-1 text-[11px] font-medium ${
                            stock.tone === 'available'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {stock.label}
                        </p>

                        <div className="mt-3 flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={prod.stock_qty <= 0}
                            onClick={() => handleAddClick(prod)}
                            className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-[#111111] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                          >
                            <ShoppingBag className="h-3 w-3 shrink-0" />
                            <span className="truncate">{t.moveToCart}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(prod.id)}
                            aria-label={t.compareRemove}
                            title={t.compareRemove}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:border-[#DC2626] hover:text-[#DC2626] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-red-400 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Specs Comparison Table */}
                {visibleRows.length > 0 && (
                  <div className="mt-5 divide-y divide-[#E4E4E7] overflow-hidden rounded-2xl border border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
                    {visibleRows.map((row) => (
                      <div key={row.label} className="bg-white dark:bg-[#141417]">
                        <div className="bg-[#F4F4F5] px-3 py-1.5 text-center text-[11px] font-semibold text-[#71717A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
                          {row.label}
                        </div>
                        <div className="grid grid-cols-2 divide-x divide-[#E4E4E7] rtl:divide-x-reverse dark:divide-[#27272A]">
                          <div className="px-3 py-2 text-center text-xs font-medium text-[#111111] dark:text-white break-words">
                            {row.values[0]}
                          </div>
                          <div className="px-3 py-2 text-center text-xs font-medium text-[#111111] dark:text-white break-words">
                            {row.values[1]}
                          </div>
                        </div>
                      </div>
                    ))}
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
