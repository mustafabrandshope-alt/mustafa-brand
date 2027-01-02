import { useMemo, useState } from 'react';
import { Ruler, X, Check, AlertTriangle, Search, CheckCircle2 } from 'lucide-react';
import { SupportedLang } from '../lib/format';
import { TRANSLATIONS } from '../lib/i18n';
import { FitScale } from '../types/product';

export const SHOE_SIZE_CHART: ReadonlyArray<{ eu: string; cm: string }> = [
  { eu: '39', cm: '24.5 cm' },
  { eu: '40', cm: '25 cm' },
  { eu: '41', cm: '26 cm' },
  { eu: '42', cm: '26.5 cm' },
  { eu: '42.5', cm: '27 cm' },
  { eu: '43', cm: '27.5 cm' },
  { eu: '44', cm: '28 cm' },
  { eu: '45', cm: '29 cm' },
  { eu: '46', cm: '29.5 cm' },
];

const CLOTHES_SCALE = ['S', 'M', 'L', 'XL', 'XXL', '3XL'] as const;
const PANTS_SCALE = ['30', '32', '34', '36', '38'] as const;

export function isPantsSizing(subType?: string | null, sizes?: string[]): boolean {
  if ((subType || '').trim() === 'پانتۆڵ') return true;
  if (!sizes || sizes.length === 0) return false;
  const numericWaistCount = sizes.filter((s) => {
    const n = Number(s.trim());
    return Number.isInteger(n) && n >= 26 && n <= 44;
  }).length;
  return numericWaistCount > 0 && numericWaistCount >= Math.ceil(sizes.length / 2);
}

export function calculateMenswearSize(
  weightKg: number,
  heightCm: number
): (typeof CLOTHES_SCALE)[number] {
  let idx = 0;

  if (weightKg < 63) idx = 0; // S
  else if (weightKg < 73) idx = 1; // M
  else if (weightKg < 83) idx = 2; // L
  else if (weightKg < 94) idx = 3; // XL
  else if (weightKg < 106) idx = 4; // XXL
  else idx = 5; // 3XL

  if (heightCm >= 188 && idx < 4) idx += 1;
  else if (heightCm >= 182 && weightKg >= 68 && idx < 3) idx += 1;
  else if (heightCm <= 165 && idx > 0 && weightKg < 95) idx -= 1;

  const heightM = heightCm / 100;
  const bmi = heightM > 0 ? weightKg / (heightM * heightM) : 22;
  if (bmi >= 32 && idx < 4) idx = 4;
  if (bmi >= 35) idx = 5;
  if (bmi <= 19.5 && heightCm <= 176 && idx > 0) idx -= 1;

  return CLOTHES_SCALE[Math.max(0, Math.min(CLOTHES_SCALE.length - 1, idx))];
}

export function calculateWaistSize(
  weightKg: number,
  heightCm: number
): (typeof PANTS_SCALE)[number] {
  let idx = 0;
  if (weightKg < 68) idx = 0; // 30
  else if (weightKg < 78) idx = 1; // 32
  else if (weightKg < 89) idx = 2; // 34
  else if (weightKg < 100) idx = 3; // 36
  else idx = 4; // 38

  if (heightCm <= 166 && weightKg < 84 && idx > 0) idx -= 1;
  if (heightCm >= 188 && weightKg >= 74 && idx < PANTS_SCALE.length - 1) idx += 1;

  return PANTS_SCALE[Math.max(0, Math.min(PANTS_SCALE.length - 1, idx))];
}

interface SizeGuidePanelProps {
  mode: 'clothes' | 'shoes';
  lang: SupportedLang;
  availableSizes: string[];
  selectedSize: string;
  fitScale?: FitScale;
  fitNote?: string;
  subType?: string;
  onSelectSize: (size: string) => void;
  onBrowseSize?: (size: string) => void;
  onClose: () => void;
}

export function SizeGuidePanel({
  mode,
  lang,
  availableSizes,
  selectedSize,
  fitScale = 'standard',
  fitNote,
  subType,
  onSelectSize,
  onBrowseSize,
  onClose,
}: SizeGuidePanelProps) {
  const t = TRANSLATIONS[lang];
  const [weight, setWeight] = useState('75');
  const [height, setHeight] = useState('176');

  const isPants = mode === 'clothes' && isPantsSizing(subType, availableSizes);
  const activeScale: readonly string[] = isPants ? PANTS_SCALE : CLOTHES_SCALE;

  const recommendation = useMemo(() => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 35 || w > 180 || h < 130 || h > 225) {
      return null;
    }
    const base = isPants ? calculateWaistSize(w, h) : calculateMenswearSize(w, h);
    const baseIdx = activeScale.indexOf(base);
    let adjustedIdx = baseIdx;
    if (fitScale === 'large_cut') adjustedIdx = Math.max(0, baseIdx - 1);
    else if (fitScale === 'small_cut') adjustedIdx = Math.min(activeScale.length - 1, baseIdx + 1);
    const adjusted = activeScale[adjustedIdx];
    return {
      base,
      adjusted,
      wasAdjusted: adjusted !== base,
    };
  }, [weight, height, fitScale, isPants, activeScale]);

  const recommended = recommendation?.adjusted || null;

  const matchingAvailableSize = useMemo(() => {
    if (!recommended) return null;
    const norm = recommended.toLowerCase();
    return (
      availableSizes.find((s) => s.trim().toLowerCase() === norm) ||
      (!isPants && norm === 'xxl'
        ? availableSizes.find((s) => s.trim().toLowerCase() === '2xl')
        : !isPants && norm === '3xl'
        ? availableSizes.find((s) => s.trim().toLowerCase() === 'xxxl')
        : null) ||
      null
    );
  }, [recommended, availableSizes, isPants]);

  if (mode === 'shoes') {
    return (
      <div className="mt-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5 text-xs dark:border-[#27272A] dark:bg-[#09090B]">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#111111] dark:text-white">
            <Ruler className="h-3.5 w-3.5" />
            <span>{t.sizeChartCm}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {(fitScale === 'large_cut' || fitScale === 'small_cut') && (
          <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/35 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <p className="font-semibold">
                {fitScale === 'large_cut' ? t.shoeChartLargeTip : t.shoeChartSmallTip}
              </p>
              {fitNote?.trim() && (
                <p className="mt-0.5 text-[10px] opacity-90">{fitNote.trim()}</p>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {SHOE_SIZE_CHART.map((row) => {
            const isAvailable = availableSizes.includes(row.eu);
            const isSelected = selectedSize === row.eu;
            return (
              <button
                key={row.eu}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) onSelectSize(row.eu);
                }}
                dir="ltr"
                className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 font-tabular text-[11px] transition-colors ${
                  isSelected
                    ? 'border-[#111111] bg-[#111111] font-bold text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                    : isAvailable
                    ? 'cursor-pointer border-[#E4E4E7] bg-white text-[#111111] hover:border-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:hover:border-white'
                    : 'cursor-default border-transparent bg-white/60 text-[#71717A] dark:bg-[#141417]/60 dark:text-[#71717A]'
                }`}
              >
                <span className="font-bold">{row.eu}</span>
                <span
                  className={
                    isSelected
                      ? 'text-white/80 dark:text-[#09090B]/80'
                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }
                >
                  {row.cm}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5 text-xs dark:border-[#27272A] dark:bg-[#09090B]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#111111] dark:text-white">
          <Ruler className="h-3.5 w-3.5" />
          <span>{t.sizeFinderTitle}</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#111111] hover:text-[#111111] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor="size-finder-weight"
            className="mb-1 block text-[11px] font-medium text-[#52525B] dark:text-[#A1A1AA]"
          >
            {t.weightKgLabel}
          </label>
          <input
            id="size-finder-weight"
            type="number"
            inputMode="numeric"
            min={35}
            max={180}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            dir="ltr"
            className="min-h-[38px] w-full rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 font-tabular text-sm font-semibold text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="size-finder-height"
            className="mb-1 block text-[11px] font-medium text-[#52525B] dark:text-[#A1A1AA]"
          >
            {t.heightCmLabel}
          </label>
          <input
            id="size-finder-height"
            type="number"
            inputMode="numeric"
            min={130}
            max={225}
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            dir="ltr"
            className="min-h-[38px] w-full rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 font-tabular text-sm font-semibold text-[#111111] focus:border-[#111111] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-white dark:focus:border-white"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5" dir="ltr">
        {activeScale.map((sz) => {
          const isRec = recommended === sz;
          return (
            <span
              key={sz}
              className={`flex h-8 min-w-[40px] flex-1 items-center justify-center rounded-lg border font-tabular text-[11px] font-bold transition-colors ${
                isRec
                  ? 'border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                  : 'border-[#E4E4E7] bg-white text-[#71717A] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#71717A]'
              }`}
            >
              {sz}
            </span>
          );
        })}
      </div>

      {recommended && (
        <div className="mt-3 space-y-2 border-t border-[#E4E4E7] pt-2.5 dark:border-[#27272A]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                {t.recommendedSizeLabel}:
              </span>
              <span
                dir="ltr"
                className="font-tabular text-sm font-bold text-[#111111] dark:text-white"
              >
                {recommended}
              </span>
            </div>

            {matchingAvailableSize && (
              <button
                type="button"
                onClick={() => {
                  onSelectSize(matchingAvailableSize);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
              >
                <Check className="h-3 w-3" />
                <span>{t.selectThisSize}</span>
              </button>
            )}
          </div>

          {availableSizes.length > 0 && matchingAvailableSize && (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-950/35 dark:text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t.sizeAvailableHere(matchingAvailableSize)}</span>
            </div>
          )}

          {availableSizes.length > 0 && !matchingAvailableSize && (
            <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-50 p-2.5 text-[11px] text-amber-950 dark:border-amber-400/35 dark:bg-amber-950/35 dark:text-amber-200">
              <div className="flex items-start gap-1.5 font-semibold leading-snug">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{t.sizeUnavailableHere(recommended)}</span>
              </div>
              {onBrowseSize && (
                <button
                  type="button"
                  onClick={() => {
                    onBrowseSize(recommended);
                    onClose();
                  }}
                  className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.browseOtherBySize(recommended)}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {recommendation && recommendation.wasAdjusted && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-amber-500/35 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {fitScale === 'large_cut'
              ? t.fitAdjustLargeNote(recommendation.base, recommendation.adjusted)
              : t.fitAdjustSmallNote(recommendation.base, recommendation.adjusted)}
          </span>
        </div>
      )}

      {fitNote?.trim() && (
        <p className="mt-2 text-[11px] font-medium text-[#52525B] dark:text-[#D4D4D8]">
          {fitNote.trim()}
        </p>
      )}

      <p className="mt-2 text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
        {t.sizeFinderNote}
      </p>
    </div>
  );
}
