import { useEffect, useRef, useState, FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  MessageCircle,
  ExternalLink,
  Loader2,
  Truck,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  User,
  Phone,
  MapPin,
  Home,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  formatIQD,
  getEffectivePrice,
  hasActiveDiscount,
  parseColorVariants,
  SupportedLang,
} from '../lib/format';
import { TRANSLATIONS } from '../lib/i18n';
import { buildWhatsAppUrl, STORE_CONFIG, supabase } from '../lib/supabase';
import { CITY_DELIVERY_OPTIONS, CartItem, OrderLineItem } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface CartDrawerProps {
  isOpen: boolean;
  lang: SupportedLang;
  items: CartItem[];
  deliveryFees?: Record<string, number>;
  deliveryNote?: string;
  whatsappNumber?: string;
  initialStep?: 'bag' | 'checkout';
  onClose: () => void;
  onUpdateQty: (
    productId: string,
    selectedSize: string | undefined,
    selectedColor: string | undefined,
    delta: number
  ) => void;
  onRemoveItem: (
    productId: string,
    selectedSize: string | undefined,
    selectedColor: string | undefined
  ) => void;
  onClearCart: () => void;
}

type CartStep = 'bag' | 'checkout' | 'confirmed';

const CUSTOMER_INFO_STORAGE_KEY = 'mustafa_brand_customer_info_v1';

function loadSavedCustomerInfo(): {
  name: string;
  phone: string;
  city: string;
  address: string;
} {
  try {
    const raw = localStorage.getItem(CUSTOMER_INFO_STORAGE_KEY);
    if (!raw) return { name: '', phone: '', city: '', address: '' };
    const parsed = JSON.parse(raw) as Partial<{
      name: string;
      phone: string;
      city: string;
      address: string;
    }>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      city: typeof parsed.city === 'string' ? parsed.city : '',
      address: typeof parsed.address === 'string' ? parsed.address : '',
    };
  } catch {
    return { name: '', phone: '', city: '', address: '' };
  }
}

export function CartDrawer({
  isOpen,
  lang,
  items,
  deliveryFees,
  deliveryNote,
  whatsappNumber,
  initialStep = 'bag',
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = t.dir === 'rtl';

  const [step, setStep] = useState<CartStep>(initialStep);
  const prevIsOpenRef = useRef(false);
  const [customerName, setCustomerName] = useState(() => loadSavedCustomerInfo().name);
  const [phone, setPhone] = useState(() => loadSavedCustomerInfo().phone);
  const [selectedCity, setSelectedCity] = useState(() => loadSavedCustomerInfo().city);
  const [address, setAddress] = useState(() => loadSavedCustomerInfo().address);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preparedOrder, setPreparedOrder] = useState<{
    orderNumber: string;
    whatsappUrl: string;
    total: number;
  } | null>(null);

  useEffect(() => {
    const wasOpen = prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (isOpen && !wasOpen) {
      setPreparedOrder(null);
      setFormError(null);
      if (initialStep === 'checkout' && items.length > 0) {
        setStep('checkout');
      } else {
        setStep('bag');
      }
    } else if (!isOpen && step === 'confirmed') {
      setStep('bag');
      setPreparedOrder(null);
    }
  }, [isOpen, initialStep, items.length, step]);

  useEffect(() => {
    if (step === 'checkout' && items.length === 0) {
      setStep('bag');
    }
  }, [step, items.length]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOMER_INFO_STORAGE_KEY,
        JSON.stringify({
          name: customerName,
          phone,
          city: selectedCity,
          address,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [customerName, phone, selectedCity, address]);

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);

  const originalSubtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const itemsSubtotal = items.reduce(
    (sum, item) => sum + getEffectivePrice(item.product) * item.quantity,
    0
  );
  const totalSavings = Math.max(0, originalSubtotal - itemsSubtotal);

  const cityObj = CITY_DELIVERY_OPTIONS.find((c) => c.name === selectedCity);
  const getCityDisplayName = (city: (typeof CITY_DELIVERY_OPTIONS)[number]) =>
    lang === 'en' ? city.nameEn : lang === 'ar' ? city.nameAr : city.name;

  const resolveCityFee = (city: (typeof CITY_DELIVERY_OPTIONS)[number]) => {
    const custom = deliveryFees?.[city.name];
    return typeof custom === 'number' && Number.isFinite(custom) && custom >= 0 ? custom : city.fee;
  };

  const deliveryFee = cityObj ? resolveCityFee(cityObj) : 0;
  const grandTotal = itemsSubtotal + deliveryFee;

  const handleCloseDrawer = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setPreparedOrder(null);
    }
    setFormError(null);
    onClose();
  };

  const buildWhatsAppMessage = (orderNumber: string) => {
    const lines: string[] = [
      `سڵاو Mustafa Brand، داواکارییەکی نوێم هەیە:`,
      `ژمارەی داواکاری: ${orderNumber}`,
      '--------------------------------',
    ];

    items.forEach((item, idx) => {
      const unitPrice = getEffectivePrice(item.product);
      const lineTotal = unitPrice * item.quantity;
      const colorSegment = item.selectedColor ? ` | ڕەنگ: ${item.selectedColor}` : '';
      const sizeSegment = item.selectedSize ? ` | قەبارە: ${item.selectedSize}` : '';
      lines.push(
        `${idx + 1}. ${item.product.name} (${item.product.code})`,
        `   براند: ${item.product.brand}${colorSegment}${sizeSegment} | بڕ: ${item.quantity} | نرخ: ${formatIQD(lineTotal, 'ku')}`
      );
    });

    lines.push('--------------------------------');
    lines.push(`کۆی کاڵاکان: ${formatIQD(itemsSubtotal, 'ku')}`);
    if (totalSavings > 0) {
      lines.push(`کۆی پاشەکەوت: ${formatIQD(totalSavings, 'ku')}`);
    }
    lines.push(`کرێی گەیاندن (${selectedCity}): ${formatIQD(deliveryFee, 'ku')}`);
    lines.push(`کۆی گشتی: ${formatIQD(grandTotal, 'ku')}`);
    lines.push('--------------------------------');
    lines.push(`ناوی کڕیار: ${customerName.trim()}`);
    lines.push(`ژمارەی مۆبایل: ${phone.trim()}`);
    lines.push(`شار: ${selectedCity}`);
    lines.push(`ناونیشان: ${address.trim()}`);
    if (notes.trim()) {
      lines.push(`تێبینی: ${notes.trim()}`);
    }

    const encoded = encodeURIComponent(lines.join('\n'));
    return `${buildWhatsAppUrl(whatsappNumber)}?text=${encoded}`;
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError(t.errEmptyCart);
      return;
    }
    if (!customerName.trim()) {
      setFormError(t.errName);
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setFormError(t.errPhone);
      return;
    }
    if (!selectedCity) {
      setFormError(t.errCity);
      return;
    }
    if (!address.trim()) {
      setFormError(t.errAddress);
      return;
    }

    setSubmitting(true);
    const orderNumber = `MB-${Math.floor(10000 + Math.random() * 90000)}`;
    const finalTotal = grandTotal;

    const orderItemsPayload: OrderLineItem[] = items.map((item) => {
      const unitPrice = getEffectivePrice(item.product);
      return {
        product_id: item.product.id,
        name: item.product.name,
        code: item.product.code,
        brand: item.product.brand,
        selected_size: item.selectedSize || null,
        selected_color: item.selectedColor || null,
        quantity: item.quantity,
        unit_price: unitPrice,
        line_total: unitPrice * item.quantity,
      };
    });

    try {
      // IMPORTANT: Do NOT chain .select() after .insert() (anon only has INSERT permission for privacy)
      await supabase.from(STORE_CONFIG.ORDERS_TABLE).insert({
        order_number: orderNumber,
        customer_name: customerName.trim(),
        customer_phone: phone.trim(),
        city: selectedCity,
        address: address.trim(),
        notes: notes.trim(),
        items: orderItemsPayload,
        subtotal: itemsSubtotal,
        delivery_fee: deliveryFee,
        total: finalTotal,
        status: 'نوێ',
      });
    } catch {
      // Do not block WhatsApp checkout if logging encounters a transient network error
    } finally {
      setSubmitting(false);
    }

    const url = buildWhatsAppMessage(orderNumber);
    setPreparedOrder({ orderNumber, whatsappUrl: url, total: finalTotal });
    setStep('confirmed');
    onClearCart();

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const inputBaseClass =
    'w-full rounded-xl border border-zinc-200/90 bg-[#F6F6F7] py-2.5 text-sm text-[#111111] placeholder:text-zinc-400 transition-colors focus:border-[#111111] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-white dark:focus:bg-[#141417]';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleCloseDrawer}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed inset-y-0 z-50 flex w-full max-w-md flex-col bg-white text-[#111111] shadow-2xl dark:bg-[#0C0C0E] dark:text-white ${
              isRtl
                ? 'left-0 border-r border-zinc-200/80 dark:border-zinc-800'
                : 'right-0 border-l border-zinc-200/80 dark:border-zinc-800'
            }`}
            aria-label={t.cartTitle}
          >
            {/* Sticky Drawer Header */}
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200/80 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-[#0C0C0E] sm:px-5">
              {step === 'checkout' ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setStep('bag');
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-zinc-200/80 bg-[#F6F6F7] px-3 py-1 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white"
                >
                  <BackArrow className="h-3.5 w-3.5" />
                  <span>{t.backBtn}</span>
                </button>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <ShoppingBag className="h-4 w-4 shrink-0 text-[#111111] dark:text-white" />
                  <h2 className="truncate text-sm font-bold tracking-tight sm:text-base">
                    {step === 'confirmed' ? t.orderConfirmedTitle : t.cartTitle}
                  </h2>
                  {step === 'bag' && (
                    <span className="font-tabular rounded-full bg-[#F6F6F7] px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-[#1C1C21] dark:text-zinc-300">
                      {totalCount}
                    </span>
                  )}
                </div>
              )}

              {step === 'checkout' && (
                <h2 className="truncate text-sm font-bold tracking-tight sm:text-base">
                  {t.deliveryInfoTitle}
                </h2>
              )}

              <div className="flex shrink-0 items-center gap-2">
                {step === 'bag' && items.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="rounded-full px-2.5 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-red-400"
                  >
                    {t.clearCartShort}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200/80 text-zinc-600 transition-colors hover:border-[#111111] hover:text-[#111111] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Step 3: Order Confirmation View */}
            {step === 'confirmed' && preparedOrder ? (
              <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-8 w-8" />
                </div>

                <h3 className="mt-5 text-lg font-bold tracking-tight text-[#111111] dark:text-white">
                  {t.orderConfirmedTitle}
                </h3>

                <div className="mt-4 w-full max-w-xs rounded-2xl border border-zinc-200/80 bg-[#F6F6F7] p-4 dark:border-zinc-800 dark:bg-[#1C1C21]">
                  <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.orderNumberLabel}
                  </span>
                  <span
                    dir="ltr"
                    className="mt-1 block font-tabular text-lg font-bold tracking-wider text-[#111111] dark:text-white"
                  >
                    #{preparedOrder.orderNumber}
                  </span>
                  <div className="mt-3 flex items-center justify-between border-t border-zinc-200/80 pt-2.5 text-xs dark:border-zinc-700/70">
                    <span className="text-zinc-500 dark:text-zinc-400">{t.grandTotal}</span>
                    <span dir="ltr" className="font-tabular font-bold text-[#111111] dark:text-white">
                      {formatIQD(preparedOrder.total, lang)}
                    </span>
                  </div>
                </div>

                <p className="mt-4 max-w-xs text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.orderConfirmedDesc}
                </p>

                <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
                  <a
                    href={preparedOrder.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{t.reopenWhatsapp}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCloseDrawer}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-zinc-200/90 bg-white px-5 py-2.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white dark:hover:border-white"
                  >
                    {t.backToShop}
                  </button>
                </div>
              </div>
            ) : items.length === 0 ? (
              /* Empty Cart State */
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-zinc-200/80 bg-[#F6F6F7] text-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-white">
                  <ShoppingBag className="h-7 w-7 stroke-[1.5]" />
                </div>
                <p className="mt-4 text-base font-bold text-[#111111] dark:text-white">
                  {t.cartEmptyTitle}
                </p>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.cartEmptyDesc}
                </p>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                >
                  {t.browseProducts}
                </button>
              </div>
            ) : step === 'bag' ? (
              /* Step 1: Cart Items View + Pinned Sticky Footer */
              <>
                <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                  <div className="space-y-3">
                    {items.map(
                      ({ product, quantity, selectedSize, selectedColor, selectedColorImage }) => {
                        const effectivePrice = getEffectivePrice(product);
                        const discounted = hasActiveDiscount(product);
                        const matchedVariant = (() => {
                          if (!selectedColor) return null;
                          const variants = parseColorVariants(product.specs);
                          const targetNorm = selectedColor.trim().toLowerCase();
                          const byName = variants.find(
                            (c) => (c.name || '').trim().toLowerCase() === targetNorm
                          );
                          if (byName) return byName;
                          const numMatch = targetNorm.match(/^#(\d+)$/);
                          if (numMatch) {
                            const idx = Number(numMatch[1]) - 1;
                            if (idx >= 0 && idx < variants.length) return variants[idx];
                          }
                          return null;
                        })();
                        const key = `${product.id}::${selectedSize || ''}::${selectedColor || ''}`;

                        return (
                          <div
                            key={key}
                            className="flex gap-3 rounded-2xl border border-zinc-200/70 bg-[#F6F6F7] p-3 dark:border-zinc-800 dark:bg-[#1C1C21]"
                          >
                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-200/60 bg-white p-1 dark:border-zinc-700/60 dark:bg-[#F4F4F5]">
                              <MonogramImage
                                src={selectedColorImage || product.image_url}
                                alt={product.name}
                                brand={product.brand}
                                category={product.category}
                                lang={lang}
                                fit="contain"
                                className="h-full w-full"
                                imgClassName="mix-blend-multiply"
                              />
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <p
                                    dir="ltr"
                                    className="truncate font-latin text-[10px] font-medium uppercase tracking-wider text-zinc-500 text-left dark:text-zinc-400"
                                  >
                                    {product.brand}
                                  </p>
                                  <h3
                                    dir="ltr"
                                    className="mt-0.5 line-clamp-2 font-latin text-xs font-semibold leading-snug text-[#111111] text-left dark:text-white"
                                  >
                                    {product.name}
                                  </h3>

                                  {(selectedColor || selectedSize) && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      {selectedColor && (
                                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#141417] dark:text-zinc-200">
                                          <span
                                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15 dark:border-white/25"
                                            style={{
                                              backgroundColor: matchedVariant?.hex || '#111111',
                                            }}
                                          />
                                          <span className="line-clamp-2 leading-tight">
                                            {selectedColor}
                                          </span>
                                        </span>
                                      )}
                                      {selectedSize && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200/80 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#141417] dark:text-zinc-200">
                                          <span className="text-zinc-400 dark:text-zinc-500">
                                            {t.sizeLabel}:
                                          </span>
                                          <span dir="ltr" className="font-tabular font-semibold">
                                            {selectedSize}
                                          </span>
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveItem(product.id, selectedSize, selectedColor)
                                  }
                                  aria-label="Remove"
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-[#DC2626] dark:text-zinc-500 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <div className="inline-flex items-center rounded-full border border-zinc-200/90 bg-white p-0.5 dark:border-zinc-700 dark:bg-[#141417]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQty(product.id, selectedSize, selectedColor, -1)
                                    }
                                    aria-label="Decrease"
                                    className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#111111] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="font-tabular w-7 text-center text-xs font-semibold text-[#111111] dark:text-white">
                                    {quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQty(product.id, selectedSize, selectedColor, 1)
                                    }
                                    aria-label="Increase"
                                    className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#111111] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>

                                <div className="text-end">
                                  {discounted && (
                                    <span
                                      dir="ltr"
                                      className="block font-tabular text-[10px] text-zinc-400 line-through dark:text-zinc-500"
                                    >
                                      {formatIQD(product.price * quantity, lang)}
                                    </span>
                                  )}
                                  <span
                                    dir="ltr"
                                    className="font-tabular text-xs font-bold text-[#111111] dark:text-white sm:text-sm"
                                  >
                                    {formatIQD(effectivePrice * quantity, lang)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Pinned Sticky Footer — Step 1 */}
                <div className="shrink-0 border-t border-zinc-200/80 bg-white px-4 py-4 shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.12)] dark:border-zinc-800 dark:bg-[#0C0C0E] dark:shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.65)] sm:px-5">
                  <div className="mb-3 space-y-1.5">
                    {totalSavings > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3 w-3" />
                          <span>
                            {t.savedAmount}:{' '}
                            <span dir="ltr" className="font-tabular">
                              {formatIQD(totalSavings, lang)}
                            </span>
                          </span>
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {t.itemsSubtotal}
                      </span>
                      <span
                        dir="ltr"
                        className="font-tabular text-lg font-bold tracking-tight text-[#111111] dark:text-white"
                      >
                        {formatIQD(itemsSubtotal, lang)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setStep('checkout');
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                  >
                    <span>{t.continueToOrder}</span>
                    <ForwardArrow className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              /* Step 2: Delivery & Checkout Form + Pinned Sticky Footer */
              <form onSubmit={handleCheckoutSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="mb-1.5 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
                      >
                        {t.fullName}
                      </label>
                      <div className="relative">
                        <User
                          className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 ${
                            isRtl ? 'right-3.5' : 'left-3.5'
                          }`}
                        />
                        <input
                          id="checkout-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder={t.fullNamePlaceholder}
                          className={`${inputBaseClass} ${isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'}`}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="mb-1.5 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
                      >
                        {t.phoneLabel}
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                        <input
                          id="checkout-phone"
                          type="tel"
                          inputMode="tel"
                          dir="ltr"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0750 XXX XXXX"
                          className={`${inputBaseClass} pl-10 pr-3.5 text-left font-tabular`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{t.cityLabel}</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {CITY_DELIVERY_OPTIONS.map((city) => {
                          const isSelected = selectedCity === city.name;
                          const fee = resolveCityFee(city);
                          return (
                            <button
                              key={city.name}
                              type="button"
                              onClick={() => {
                                setSelectedCity(city.name);
                                if (formError === t.errCity) setFormError(null);
                              }}
                              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all active:scale-[0.98] ${
                                isSelected
                                  ? 'border-[#111111] bg-[#111111] text-white shadow-xs dark:border-white dark:bg-white dark:text-[#09090B]'
                                  : 'border-zinc-200/90 bg-[#F6F6F7] text-[#111111] hover:border-[#111111] dark:border-zinc-800 dark:bg-[#1C1C21] dark:text-zinc-200 dark:hover:border-white'
                              }`}
                            >
                              <span>{getCityDisplayName(city)}</span>
                              <span
                                dir="ltr"
                                className={`font-tabular text-[10px] ${
                                  isSelected
                                    ? 'text-white/80 dark:text-[#09090B]/70'
                                    : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                {formatIQD(fee, lang)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {deliveryNote?.trim() && (
                        <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                          <Truck className="mt-0.5 h-3 w-3 shrink-0 text-zinc-400" />
                          <span>{deliveryNote}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="mb-1.5 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
                      >
                        {t.addressLabel}
                      </label>
                      <div className="relative">
                        <Home
                          className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 ${
                            isRtl ? 'right-3.5' : 'left-3.5'
                          }`}
                        />
                        <input
                          id="checkout-address"
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder={t.addressPlaceholder}
                          className={`${inputBaseClass} ${isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'}`}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-notes"
                        className="mb-1.5 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
                      >
                        {t.notesLabel}
                      </label>
                      <div className="relative">
                        <FileText
                          className={`pointer-events-none absolute top-3 h-4 w-4 text-zinc-400 ${
                            isRtl ? 'right-3.5' : 'left-3.5'
                          }`}
                        />
                        <textarea
                          id="checkout-notes"
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={t.notesPlaceholder}
                          className={`${inputBaseClass} resize-none ${
                            isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mini Receipt Summary Card */}
                  <div className="space-y-2 rounded-2xl border border-zinc-200/70 bg-[#F6F6F7] p-4 text-xs dark:border-zinc-800 dark:bg-[#1C1C21]">
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>{t.itemsSubtotal}</span>
                      <span dir="ltr" className="font-tabular font-medium text-[#111111] dark:text-white">
                        {formatIQD(itemsSubtotal, lang)}
                      </span>
                    </div>

                    {totalSavings > 0 && (
                      <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                        <span>{t.savedAmount}</span>
                        <span dir="ltr" className="font-tabular font-semibold">
                          -{formatIQD(totalSavings, lang)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5 text-[#111111] dark:text-white" />
                        <span>
                          {t.deliveryFee}
                          {cityObj ? ` (${getCityDisplayName(cityObj)})` : ''}
                        </span>
                      </span>
                      <span dir="ltr" className="font-tabular font-medium text-[#111111] dark:text-white">
                        {cityObj ? formatIQD(deliveryFee, lang) : t.selectCityPrompt}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/70">
                      <span className="text-sm font-bold text-[#111111] dark:text-white">
                        {t.grandTotal}
                      </span>
                      <span
                        dir="ltr"
                        className="font-tabular text-lg font-bold tracking-tight text-[#111111] dark:text-white"
                      >
                        {formatIQD(grandTotal, lang)}
                      </span>
                    </div>
                  </div>

                  {formError && (
                    <p className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] dark:text-red-400">
                      {formError}
                    </p>
                  )}
                </div>

                {/* Pinned Sticky Footer — Step 2 */}
                <div className="shrink-0 border-t border-zinc-200/80 bg-white px-4 py-4 shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.12)] dark:border-zinc-800 dark:bg-[#0C0C0E] dark:shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.65)] sm:px-5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-60 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                    <span>{submitting ? t.submittingOrder : t.sendOrderWhatsappShort}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
