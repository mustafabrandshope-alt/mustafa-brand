import { useState, DragEvent } from 'react';
import { X, Upload, FileSpreadsheet, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { CsvParseResult, parsePosInventoryCsv } from '../../lib/csvParser';
import { formatIQD, getCategoryLabel } from '../../lib/format';
import { STORE_CONFIG, supabase } from '../../lib/supabase';

interface CsvImportModalProps {
  isOpen: boolean;
  existingCodes: Set<string>;
  onClose: () => void;
  onImported: () => void;
}

export function CsvImportModal({
  isOpen,
  existingCodes,
  onClose,
  onImported,
}: CsvImportModalProps) {
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{
    inserted: number;
    stockOrPriceUpdated: number;
    newlyOutOfStock: number;
    totalUpdated: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setSummary(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parsePosInventoryCsv(text);
      setParseResult(parsed);
    } catch (err: unknown) {
      setParseResult(null);
      setError(err instanceof Error ? err.message : 'هەڵە لە خوێندنەوەی فایلی CSV');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleCommitImport = async () => {
    if (!parseResult || parseResult.rows.length === 0) return;

    setImporting(true);
    setError(null);

    try {
      // Fetch fresh list of existing codes, stock_qty & price so we preserve manual fields and compute daily sync stats
      const { data: currentRows, error: fetchErr } = await supabase
        .from(STORE_CONFIG.PRODUCTS_TABLE)
        .select('id, code, stock_qty, price');

      if (fetchErr) throw fetchErr;

      const codeToExisting = new Map<
        string,
        { id: string; stock_qty: number; price: number }
      >();
      (currentRows || []).forEach(
        (r: { id: string; code: string; stock_qty: number; price: number }) => {
          if (r.code) {
            codeToExisting.set(r.code.trim(), {
              id: r.id,
              stock_qty: Number(r.stock_qty) || 0,
              price: Number(r.price) || 0,
            });
          }
        }
      );

      const toInsert: Record<string, unknown>[] = [];
      const toUpdate: { id: string; payload: Record<string, unknown> }[] = [];
      let stockOrPriceUpdated = 0;
      let newlyOutOfStock = 0;

      for (const row of parseResult.rows) {
        const existing = codeToExisting.get(row.code.trim());
        // Strictly updates ONLY POS-managed columns; NEVER overwrites image_url, image_url_2, specs, discount_price, quality_note, or description
        const posFields = {
          name: row.name,
          barcode: row.barcode,
          category: row.category,
          brand: row.brand,
          stock_qty: row.stock_qty,
          price: row.price,
          is_active: true,
        };

        if (existing) {
          if (existing.stock_qty !== row.stock_qty || existing.price !== row.price) {
            stockOrPriceUpdated += 1;
          }
          if (existing.stock_qty > 0 && row.stock_qty === 0) {
            newlyOutOfStock += 1;
          }
          toUpdate.push({ id: existing.id, payload: posFields });
        } else {
          toInsert.push({
            code: row.code,
            ...posFields,
          });
        }
      }

      // Batch inserts in chunks of 100
      for (let i = 0; i < toInsert.length; i += 100) {
        const chunk = toInsert.slice(i, i + 100);
        const { error: insertErr } = await supabase
          .from(STORE_CONFIG.PRODUCTS_TABLE)
          .insert(chunk);
        if (insertErr) throw insertErr;
      }

      // Execute updates in clean concurrent batches of 15
      for (let i = 0; i < toUpdate.length; i += 15) {
        const batch = toUpdate.slice(i, i + 15);
        const results = await Promise.all(
          batch.map((item) =>
            supabase
              .from(STORE_CONFIG.PRODUCTS_TABLE)
              .update(item.payload)
              .eq('id', item.id)
          )
        );
        const firstErr = results.find((res) => res.error)?.error;
        if (firstErr) throw firstErr;
      }

      setSummary({
        inserted: toInsert.length,
        stockOrPriceUpdated,
        newlyOutOfStock,
        totalUpdated: toUpdate.length,
      });
      onImported();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'هەڵە لە هاوتاکردنی داتا';
      setError(msg);
    } finally {
      setImporting(false);
    }
  };

  const newCount = parseResult
    ? parseResult.rows.filter((r) => !existingCodes.has(r.code.trim())).length
    : 0;
  const updateCount = parseResult ? parseResult.rows.length - newCount : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D4AF37]/25 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="text-lg font-bold">هاوتاکردن بە فایلی CSV</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="داخستن"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#F8F7F4]/70 hover:text-[#D4AF37]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#0A0A0B] p-4 text-xs leading-relaxed text-[#F8F7F4]/75">
          <p>
            فایلی POS CSV باربکە (<span dir="ltr" className="font-mono text-[#D4AF37]">Name, Code, Barcode, Category, Brand, In the warehouse, Price</span>).
          </p>
          <p className="text-emerald-400">
            وێنەی یەکەم و دووەم، تایبەتمەندییەکان (Specs)، داشکاندنەکان، تێبینی کوالێتی و وەسفەکانی پێشوو بە تەواوی دەپارێزرێن و ناگۆڕدرێن.
          </p>
          <p className="font-medium text-amber-300">
            تکایە فایلی CSV ڕاستەوخۆ لە سیستەمەکەوە باربکە بێ ئەوەی لە ئێکسلدا Saveـی بکەیتەوە تا بارکۆدەکان تێکنەچن
          </p>
        </div>

        {/* Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition-colors ${
            isDragging
              ? 'border-[#D4AF37] bg-[#D4AF37]/10'
              : 'border-white/15 bg-[#0A0A0B] hover:border-[#D4AF37]/50'
          }`}
        >
          <Upload className="h-7 w-7 text-[#D4AF37]" />
          <p className="mt-2 text-sm font-medium text-[#F8F7F4]">
            {fileName ? `فایل: ${fileName}` : 'فایلی CSV ڕابکێشە بۆ ئێرە یان کلیک بکە'}
          </p>
          <label className="mt-3 cursor-pointer rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-4 py-2 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0B]">
            هەڵبژاردنی فایلی CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
          </label>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-3 text-xs text-[#FCA5A5]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div className="mt-5 space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5">
            <div className="flex items-center gap-2.5 text-sm font-bold text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <span>هاوتاکردنی ڕۆژانە بە سەرکەوتوویی تەواو بوو</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3.5 text-center">
                <p className="font-tabular text-2xl font-bold text-[#D4AF37]">
                  {summary.stockOrPriceUpdated}
                </p>
                <p className="mt-1 text-xs font-medium text-[#F8F7F4]/85">
                  ژمارەی کاڵا نوێکراوەکان
                </p>
                <p dir="ltr" className="mt-0.5 text-[11px] text-[#F8F7F4]/45">
                  Stock / Price Updated ({summary.totalUpdated} synced)
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3.5 text-center">
                <p className="font-tabular text-2xl font-bold text-[#FCA5A5]">
                  {summary.newlyOutOfStock}
                </p>
                <p className="mt-1 text-xs font-medium text-[#F8F7F4]/85">کاڵا تەواوبووەکان</p>
                <p dir="ltr" className="mt-0.5 text-[11px] text-[#F8F7F4]/45">
                  Newly Out of Stock (→ 0)
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3.5 text-center">
                <p className="font-tabular text-2xl font-bold text-emerald-400">
                  {summary.inserted}
                </p>
                <p className="mt-1 text-xs font-medium text-[#F8F7F4]/85">کاڵا نوێیەکان</p>
                <p dir="ltr" className="mt-0.5 text-[11px] text-[#F8F7F4]/45">
                  New Products Added
                </p>
              </div>
            </div>
          </div>
        )}

        {parseResult && !summary && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                <p className="font-tabular text-lg font-bold text-[#F8F7F4]">
                  {parseResult.rows.length}
                </p>
                <p className="text-xs text-[#F8F7F4]/60">کۆی کاڵاکان</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                <p className="font-tabular text-lg font-bold text-emerald-400">{newCount}</p>
                <p className="text-xs text-[#F8F7F4]/60">کاڵای نوێ</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                <p className="font-tabular text-lg font-bold text-[#D4AF37]">{updateCount}</p>
                <p className="text-xs text-[#F8F7F4]/60">نوێکردنەوە</p>
              </div>
            </div>

            <div className="max-h-60 overflow-auto rounded-xl border border-white/10 bg-[#0A0A0B]">
              <table className="w-full text-right text-xs">
                <thead className="sticky top-0 border-b border-white/10 bg-[#131317] text-[#F8F7F4]/70">
                  <tr>
                    <th className="px-3 py-2.5">کۆد</th>
                    <th className="px-3 py-2.5">ناو</th>
                    <th className="px-3 py-2.5">بەش</th>
                    <th className="px-3 py-2.5">براند</th>
                    <th className="px-3 py-2.5">کۆگا</th>
                    <th className="px-3 py-2.5">نرخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {parseResult.rows.slice(0, 50).map((row) => (
                    <tr key={row.code} className="hover:bg-white/[0.03]">
                      <td dir="ltr" className="px-3 py-2 font-tabular text-[#D4AF37]">
                        {row.code}
                      </td>
                      <td dir="ltr" className="px-3 py-2 font-latin text-[#F8F7F4] max-w-[200px] truncate">
                        {row.name}
                      </td>
                      <td className="px-3 py-2">{getCategoryLabel(row.category)}</td>
                      <td dir="ltr" className="px-3 py-2 font-latin">
                        {row.brand}
                      </td>
                      <td className="px-3 py-2 font-tabular">{row.stock_qty}</td>
                      <td dir="ltr" className="px-3 py-2 font-tabular">
                        {formatIQD(row.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parseResult.rows.length > 50 && (
                <p className="border-t border-white/10 py-2 text-center text-[11px] text-[#F8F7F4]/50">
                  تەنها ٥٠ ڕیزی یەکەم نیشان دەدرێت...
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F8F7F4]/75"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleCommitImport}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D] disabled:opacity-50"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>دەستپێکردنی هاوتاکردن ({parseResult.rows.length})</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
