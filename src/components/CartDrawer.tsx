import { useState, FormEvent } from 'react';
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
} from 'lucide-react';
import { formatIQD, getEffectivePrice, hasActiveDiscount, SupportedLang } from '../lib/format';
import { TRANSLATIONS } from '../lib/i18n';
import { buildWhatsAppUrl, STORE_CONFIG, supabase } from '../lib/supabase';
import { CITY_DELIVERY_OPTIONS, CartItem, OrderLineItem } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface CartDrawerProps {
  isOpen: boolean;
  lang: SupportedLang;
  items: CartItem[];
  deliveryFees?: Record<string, number>;
  whatsappNumber?: string;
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

export function CartDrawer({
  isOpen,
  lang,
  items,
  deliveryFees,
  whatsappNumber,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const t = TRANSLATIONS[lang];
  const isRtl = t.dir === 'rtl';

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preparedOrder, setPreparedOrder] = useState<{
    orderNumber: string;
    whatsappUrl: string;
  } | null>(null);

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
        total: grandTotal,
        status: 'نوێ',
      });
    } catch {
      // Do not block WhatsApp checkout if logging encounters a transient network error
    } finally {
      setSubmitting(false);
    }

    const url = buildWhatsAppMessage(orderNumber);
    setPreparedOrder({ orderNumber, whatsappUrl: url });

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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
            aria-label={t.cartTitle}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-white px-5 py-4 dark:border-[#27272A] dark:bg-[#141417]">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#111111] dark:text-white" />
                <h2 className="text-base font-bold">{t.cartTitle}</h2>
                <span className="font-tabular text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  ({items.reduce((acc, i) => acc + i.quantity, 0)})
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

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="mt-4 text-sm font-semibold">{t.cartEmptyTitle}</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                    {t.cartEmptyDesc}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Cart Items */}
                  <div className="space-y-3">
                    {items.map(({ product, quantity, selectedSize, selectedColor, selectedColorImage }) => {
                      const effectivePrice = getEffectivePrice(product);
                      const discounted = hasActiveDiscount(product);
                      const key = `${product.id}::${selectedSize || ''}::${selectedColor || ''}`;

                      return (
                        <div
                          key={key}
                          className="flex gap-3.5 rounded-2xl border border-[#E4E4E7] bg-white p-3 dark:border-[#27272A] dark:bg-[#141417]"
                        >
                          <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFEFF1] dark:bg-[#09090B]">
                            <MonogramImage
                              src={selectedColorImage || product.image_url}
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
                                  className="truncate font-latin text-[11px] text-[#71717A] text-left dark:text-[#A1A1AA]"
                                >
                                  {product.brand} · {product.code}
                                </p>
                                <h3
                                  dir="ltr"
                                  className="truncate font-latin text-xs font-semibold text-[#111111] text-left dark:text-white"
                                >
                                  {product.name}
                                </h3>
                                {(selectedColor || selectedSize) && (
                                  <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                                    {selectedColor && (
                                      <span>
                                        {t.colorLabel}:{' '}
                                        <span className="font-semibold text-[#111111] dark:text-white">
                                          {selectedColor}
                                        </span>
                                      </span>
                                    )}
                                    {selectedColor && selectedSize && (
                                      <span className="mx-1.5 opacity-50">•</span>
                                    )}
                                    {selectedSize && (
                                      <span>
                                        {t.sizeLabel}:{' '}
                                        <span dir="ltr" className="font-tabular font-semibold text-[#111111] dark:text-white">
                                          {selectedSize}
                                        </span>
                                      </span>
                                    )}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(product.id, selectedSize, selectedColor)}
                                aria-label="Remove"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-red-500/10 hover:text-[#DC2626] dark:text-[#A1A1AA]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 dark:border-[#27272A] dark:bg-[#09090B]">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(product.id, selectedSize, selectedColor, -1)}
                                  aria-label="Decrease"
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#52525B] hover:bg-white dark:text-[#A1A1AA] dark:hover:bg-[#141417]"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-tabular w-7 text-center text-xs font-semibold">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(product.id, selectedSize, selectedColor, 1)}
                                  aria-label="Increase"
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#52525B] hover:bg-white dark:text-[#A1A1AA] dark:hover:bg-[#141417]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="text-end">
                                {discounted && (
                                  <span
                                    dir="ltr"
                                    className="block font-tabular text-[11px] text-[#71717A] line-through dark:text-[#A1A1AA]/65"
                                  >
                                    {formatIQD(product.price * quantity, lang)}
                                  </span>
                                )}
                                <span
                                  dir="ltr"
                                  className="font-tabular text-xs font-bold text-[#111111] dark:text-white"
                                >
                                  {formatIQD(effectivePrice * quantity, lang)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary Totals (Simple Transparent City Delivery Fees) */}
                  <div className="space-y-2.5 rounded-2xl border border-[#E4E4E7] bg-white p-4 text-sm dark:border-[#27272A] dark:bg-[#141417]">
                    <div className="flex items-center justify-between text-[#52525B] dark:text-[#A1A1AA]">
                      <span>{t.itemsSubtotal}</span>
                      <span dir="ltr" className="font-tabular font-medium">
                        {formatIQD(itemsSubtotal, lang)}
                      </span>
                    </div>

                    {totalSavings > 0 && (
                      <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                        <span>{t.totalSavings}</span>
                        <span dir="ltr" className="font-tabular font-semibold">
                          {formatIQD(totalSavings, lang)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[#52525B] dark:text-[#A1A1AA]">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5 text-[#111111] dark:text-white" />
                        <span>
                          {t.deliveryFee}{' '}
                          {cityObj ? `(${getCityDisplayName(cityObj)})` : ''}
                        </span>
                      </span>
                      <span dir="ltr" className="font-tabular font-medium">
                        {cityObj ? formatIQD(deliveryFee, lang) : t.selectCityPrompt}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E4E4E7] pt-2.5 text-base font-bold text-[#111111] dark:border-[#27272A] dark:text-white">
                      <span>{t.grandTotal}</span>
                      <span dir="ltr" className="font-tabular text-lg text-[#111111] dark:text-white">
                        {formatIQD(grandTotal, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Checkout Form */}
                  <form
                    onSubmit={handleCheckoutSubmit}
                    className="space-y-3.5 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]"
                  >
                    <h3 className="text-sm font-bold text-[#111111] dark:text-white">
                      {t.deliveryInfoTitle}
                    </h3>

                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="mb-1 block text-xs text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        {t.fullName}
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={t.fullNamePlaceholder}
                        className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#A1A1AA] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:placeholder:text-[#A1A1AA]/50 dark:focus:border-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="mb-1 block text-xs text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        {t.phoneLabel}
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0750 XXX XXXX"
                        className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-left font-tabular text-sm text-[#111111] placeholder:text-[#A1A1AA] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:placeholder:text-[#A1A1AA]/50 dark:focus:border-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-city"
                        className="mb-1 block text-xs text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        {t.cityLabel}
                      </label>
                      <select
                        id="checkout-city"
                        value={selectedCity}
                        onChange={(e) => setSelectedCity(e.target.value)}
                        className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:focus:border-white"
                      >
                        <option value="">{t.chooseCity}</option>
                        {CITY_DELIVERY_OPTIONS.map((city) => (
                          <option key={city.name} value={city.name}>
                            {getCityDisplayName(city)} — {formatIQD(resolveCityFee(city), lang)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="mb-1 block text-xs text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        {t.addressLabel}
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={t.addressPlaceholder}
                        className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#A1A1AA] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:placeholder:text-[#A1A1AA]/50 dark:focus:border-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-notes"
                        className="mb-1 block text-xs text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        {t.notesLabel}
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t.notesPlaceholder}
                        className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#A1A1AA] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:placeholder:text-[#A1A1AA]/50 dark:focus:border-white"
                      />
                    </div>

                    {formError && (
                      <p className="rounded-xl border border-[#DC2626]/35 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#DC2626] dark:text-red-400">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#111111] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <MessageCircle className="h-4 w-4" />
                      )}
                      <span>{submitting ? t.submittingOrder : t.sendWhatsappOrder}</span>
                    </button>

                    {preparedOrder && (
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
                        <p className="font-medium">
                          {t.orderLogged}{' '}
                          <span
                            dir="ltr"
                            className="font-tabular font-bold text-[#111111] dark:text-white"
                          >
                            {preparedOrder.orderNumber}
                          </span>
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <a
                            href={preparedOrder.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold underline dark:text-white"
                          >
                            <span>{t.openWhatsapp}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              onClearCart();
                              setPreparedOrder(null);
                            }}
                            className="opacity-75 hover:opacity-100"
                          >
                            {t.clearCart}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
