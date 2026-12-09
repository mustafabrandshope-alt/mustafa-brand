import { useEffect, useState, FormEvent } from 'react';
import { X, Loader2, Tag } from 'lucide-react';
import { formatIQD, getDiscountPercent } from '../../lib/format';
import { STORE_CONFIG, supabase } from '../../lib/supabase';
import { Product } from '../../types/product';

interface QuickDiscountModalProps {
  product: Product | null;
  onClose: () => void;
  onSaved: () => void;
}

export function QuickDiscountModal({ product, onClose, onSaved }: QuickDiscountModalProps) {
  const [percent, setPercent] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setError(null);
    if (product.discount_price && product.discount_price > 0 && product.discount_price < product.price) {
      setDiscountPrice(String(product.discount_price));
      setPercent(String(getDiscountPercent(product.price, product.discount_price)));
    } else {
      setDiscountPrice('');
      setPercent('');
    }
  }, [product]);

  if (!product) return null;

  const handlePercentChange = (val: string) => {
    setPercent(val);
    const pct = Number(val);
    if (!val.trim() || pct <= 0) {
      setDiscountPrice('');
      return;
    }
    if (pct > 0 && pct < 100) {
      setDiscountPrice(String(Math.round(product.price * (1 - pct / 100))));
    }
  };

  const handlePriceChange = (val: string) => {
    setDiscountPrice(val);
    const dp = Number(val);
    if (!val.trim() || dp <= 0) {
      setPercent('');
      return;
    }
    if (dp < product.price) {
      setPercent(String(Math.round(((product.price - dp) / product.price) * 100)));
    } else {
      setPercent('');
    }
  };

  const saveDiscount = async (finalDiscountPrice: number | null) => {
    setError(null);
    if (finalDiscountPrice !== null && (finalDiscountPrice <= 0 || finalDiscountPrice >= product.price)) {
      setError('نرخی داشکاندن دەبێت لە نرخی ئەسڵی کەمتر و لە سفر گەورەتر بێت.');
      return;
    }

    setSaving(true);
    try {
      const { error: err } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .update({ discount_price: finalDiscountPrice })
        .eq('id', product.id);
      if (err) throw err;
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'هەڵە لە نوێکردنەوەی داشکاندن');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const dp = discountPrice.trim() ? Math.round(Number(discountPrice)) : null;
    saveDiscount(dp);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="text-base font-bold">ڕێکخستنی داشکاندن</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="داخستن"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#F8F7F4]/70 hover:text-[#D4AF37]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <p dir="ltr" className="font-latin text-sm font-semibold text-[#F8F7F4] text-left">
            {product.name}
          </p>
          <p className="mt-1 text-xs text-[#F8F7F4]/60">
            نرخی ئەسڵی:{' '}
            <span dir="ltr" className="font-tabular font-semibold text-[#F8F7F4]">
              {formatIQD(product.price)}
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">ڕێژە (%)</label>
              <input
                type="number"
                min={1}
                max={99}
                dir="ltr"
                value={percent}
                onChange={(e) => handlePercentChange(e.target.value)}
                placeholder="20"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">نرخی نوێ (IQD)</label>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={discountPrice}
                onChange={(e) => handlePriceChange(e.target.value)}
                placeholder="120000"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-left font-tabular text-sm text-[#D4AF37] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveDiscount(null)}
              className="rounded-lg border border-[#DC2626]/40 px-3 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#DC2626]/15"
            >
              لابردنی داشکاندن
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F8F7F4]/75"
              >
                داخستن
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D]"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>پاشەکەوت</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
