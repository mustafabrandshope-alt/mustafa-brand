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
import { formatIQD, getEffectivePrice, hasActiveDiscount } from '../lib/format';
import { STORE_CONFIG, supabase } from '../lib/supabase';
import { CITY_DELIVERY_OPTIONS, CartItem, OrderLineItem } from '../types/product';
import { MonogramImage } from './MonogramImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, selectedSize: string | undefined, delta: number) => void;
  onRemoveItem: (productId: string, selectedSize: string | undefined) => void;
  onClearCart: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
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
  const deliveryFee = cityObj ? cityObj.fee : 0;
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
      const sizeSegment = item.selectedSize ? ` | قەبارە: ${item.selectedSize}` : '';
      lines.push(
        `${idx + 1}. ${item.product.name} (${item.product.code})`,
        `   براند: ${item.product.brand}${sizeSegment} | بڕ: ${item.quantity} | نرخ: ${formatIQD(lineTotal)}`
      );
    });

    lines.push('--------------------------------');
    lines.push(`کۆی کاڵاکان: ${formatIQD(itemsSubtotal)}`);
    if (totalSavings > 0) {
      lines.push(`کۆی پاشەکەوت: ${formatIQD(totalSavings)}`);
    }
    lines.push(`کرێی گەیاندن (${selectedCity}): ${formatIQD(deliveryFee)}`);
    lines.push(`کۆی گشتی: ${formatIQD(grandTotal)}`);
    lines.push('--------------------------------');
    lines.push(`ناوی کڕیار: ${customerName.trim()}`);
    lines.push(`ژمارەی مۆبایل: ${phone.trim()}`);
    lines.push(`شار: ${selectedCity}`);
    lines.push(`ناونیشان: ${address.trim()}`);
    if (notes.trim()) {
      lines.push(`تێبینی: ${notes.trim()}`);
    }

    const encoded = encodeURIComponent(lines.join('\n'));
    return `${STORE_CONFIG.WHATSAPP_URL}?text=${encoded}`;
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError('سەبەتەکەت بەتاڵە.');
      return;
    }
    if (!customerName.trim()) {
      setFormError('تکایە ناوی سیانی بنووسە.');
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setFormError('تکایە ژمارەی مۆبایلی دروست بنووسە.');
      return;
    }
    if (!selectedCity) {
      setFormError('تکایە شارەکەت هەڵبژێرە بۆ دیاریکردنی کرێی گەیاندن.');
      return;
    }
    if (!address.trim()) {
      setFormError('تکایە ناونیشانی ورد بنووسە.');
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
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col border-r border-[#D4AF37]/20 bg-[#0A0A0B] text-[#F8F7F4] shadow-2xl"
            aria-label="سەبەتەی کڕین"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#D4AF37]" />
                <h2 className="text-lg font-semibold">سەبەتەی کڕین</h2>
                <span className="font-tabular text-xs text-[#D4AF37]">
                  ({items.reduce((acc, i) => acc + i.quantity, 0)})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="داخستنی سەبەتە"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-[#F8F7F4]/75 transition-colors hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/25 bg-[#131317] text-[#D4AF37]">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <p className="mt-4 text-base font-medium text-[#F8F7F4]">سەبەتەکەت بەتاڵە</p>
                  <p className="mt-1 text-sm text-[#F8F7F4]/55">
                    کاڵا دڵخوازەکانت لە کۆڵێکشنەکە زیاد بکە بۆ ناردنی داواکاری.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Cart Items */}
                  <div className="space-y-4">
                    {items.map(({ product, quantity, selectedSize }) => {
                      const effectivePrice = getEffectivePrice(product);
                      const discounted = hasActiveDiscount(product);
                      const key = `${product.id}::${selectedSize || ''}`;

                      return (
                        <div
                          key={key}
                          className="flex gap-3.5 rounded-xl border border-white/10 bg-[#131317] p-3.5"
                        >
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#0A0A0B]">
                            <MonogramImage
                              src={product.image_url}
                              alt={product.name}
                              brand={product.brand}
                              className="h-full w-full"
                            />
                          </div>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p dir="ltr" className="font-latin text-xs text-[#D4AF37] truncate text-left">
                                  {product.brand} · {product.code}
                                </p>
                                <h3 dir="ltr" className="font-latin text-sm font-semibold text-[#F8F7F4] truncate text-left">
                                  {product.name}
                                </h3>
                                {selectedSize && (
                                  <p className="mt-0.5 text-xs text-[#D4AF37]/90">
                                    قەبارە:{' '}
                                    <span dir="ltr" className="font-tabular font-semibold">
                                      {selectedSize}
                                    </span>
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(product.id, selectedSize)}
                                aria-label="سڕینەوەی کاڵا"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#F8F7F4]/45 transition-colors hover:bg-[#DC2626]/15 hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0A0B] p-0.5">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(product.id, selectedSize, -1)}
                                  aria-label="کەمکردن"
                                  className="flex h-7 w-7 items-center justify-center rounded text-[#F8F7F4]/80 hover:bg-white/10"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-tabular w-7 text-center text-xs font-semibold">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(product.id, selectedSize, 1)}
                                  aria-label="زیادکردن"
                                  className="flex h-7 w-7 items-center justify-center rounded text-[#F8F7F4]/80 hover:bg-white/10"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="text-left">
                                {discounted && (
                                  <span dir="ltr" className="block font-tabular text-[11px] text-[#F8F7F4]/40 line-through">
                                    {formatIQD(product.price * quantity)}
                                  </span>
                                )}
                                <span dir="ltr" className="font-tabular text-sm font-semibold text-[#D4AF37]">
                                  {formatIQD(effectivePrice * quantity)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary Totals */}
                  <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/20 bg-[#131317] p-4 text-sm">
                    <div className="flex items-center justify-between text-[#F8F7F4]/80">
                      <span>کۆی کاڵاکان</span>
                      <span dir="ltr" className="font-tabular font-medium">
                        {formatIQD(itemsSubtotal)}
                      </span>
                    </div>

                    {totalSavings > 0 && (
                      <div className="flex items-center justify-between text-emerald-400">
                        <span>کۆی پاشەکەوت (داشکاندن)</span>
                        <span dir="ltr" className="font-tabular font-semibold">
                          {formatIQD(totalSavings)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[#F8F7F4]/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>کرێی گەیاندن {selectedCity ? `(${selectedCity})` : ''}</span>
                      </span>
                      <span dir="ltr" className="font-tabular font-medium">
                        {selectedCity ? formatIQD(deliveryFee) : 'شار هەڵبژێرە'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-base font-bold text-[#F8F7F4]">
                      <span>کۆی گشتی</span>
                      <span dir="ltr" className="font-tabular text-lg text-[#D4AF37]">
                        {formatIQD(grandTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Checkout Form */}
                  <form onSubmit={handleCheckoutSubmit} className="space-y-3.5 border-t border-white/10 pt-5">
                    <h3 className="text-sm font-semibold text-[#D4AF37]">زانیاریی گەیاندن (واتساپ)</h3>

                    <div>
                      <label htmlFor="checkout-name" className="mb-1 block text-xs text-[#F8F7F4]/75">
                        ناوی سیانی *
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="بۆ نموونە: ئارام سەردار حەسەن"
                        className="w-full rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-sm text-[#F8F7F4] placeholder:text-[#F8F7F4]/35 focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="checkout-phone" className="mb-1 block text-xs text-[#F8F7F4]/75">
                        ژمارەی مۆبایل *
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0750 XXX XXXX"
                        className="w-full rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-left font-tabular text-sm text-[#F8F7F4] placeholder:text-[#F8F7F4]/35 focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="checkout-city" className="mb-1 block text-xs text-[#F8F7F4]/75">
                        شار *
                      </label>
                      <select
                        id="checkout-city"
                        value={selectedCity}
                        onChange={(e) => setSelectedCity(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="">شار هەڵبژێرە...</option>
                        {CITY_DELIVERY_OPTIONS.map((city) => (
                          <option key={city.name} value={city.name}>
                            {city.name} — {formatIQD(city.fee)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="checkout-address" className="mb-1 block text-xs text-[#F8F7F4]/75">
                        ناونیشان *
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="گەڕەک، شەقام، یان نیشانەیەکی نزیک..."
                        className="w-full rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-sm text-[#F8F7F4] placeholder:text-[#F8F7F4]/35 focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="checkout-notes" className="mb-1 block text-xs text-[#F8F7F4]/75">
                        تێبینی و قەبارە
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="هەر تێبینییەک بۆ گەیاندن یان قەبارە..."
                        className="w-full rounded-lg border border-white/15 bg-[#131317] px-3.5 py-2.5 text-sm text-[#F8F7F4] placeholder:text-[#F8F7F4]/35 focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    {formError && (
                      <p className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D] disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <MessageCircle className="h-4 w-4" />
                      )}
                      <span>{submitting ? 'تۆمارکردنی داواکاری...' : 'ناردنی داواکاری بۆ واتساپ'}</span>
                    </button>

                    {preparedOrder && (
                      <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                        <p className="font-medium">
                          داواکاری <span dir="ltr" className="font-tabular font-bold text-[#D4AF37]">{preparedOrder.orderNumber}</span> تۆمارکرا:
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <a
                            href={preparedOrder.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold text-[#D4AF37] underline"
                          >
                            <span>کردنەوەی واتساپ</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              onClearCart();
                              setPreparedOrder(null);
                            }}
                            className="text-[#F8F7F4]/70 hover:text-[#F8F7F4]"
                          >
                            بەتاڵکردنی سەبەتە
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
