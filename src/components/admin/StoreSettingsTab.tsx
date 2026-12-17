import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Palette,
  Phone,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { formatNumber } from '../../lib/format';
import { getResolvedCategoryImage } from '../../lib/storeSettings';
import { getHeroSlideUrl, HERO_SLIDE_FALLBACKS } from '../../lib/supabase';
import {
  CATEGORIES,
  CITY_DELIVERY_OPTIONS,
  CategoryKey,
  HeroSlideSetting,
  SeasonalEffectMode,
  StoreSettingsData,
} from '../../types/product';
import { StoreLogo } from '../StoreLogo';

interface StoreSettingsTabProps {
  settings: StoreSettingsData;
  onChange: (next: StoreSettingsData) => void;
  onSave: () => Promise<void>;
  saving: boolean;
  settingsError: string | null;
  setupSql: string;
  copiedSql: boolean;
  onCopySql: () => void;
  logoCacheBust: number;
  uploadingLogo: boolean;
  onUploadLogo: (file: File) => void;
  heroSlideCacheBusts: Record<1 | 2 | 3, number>;
  heroSlideFallbacks: Record<1 | 2 | 3, boolean>;
  onHeroSlideError: (slideIndex: 1 | 2 | 3) => void;
  uploadingSlide: 1 | 2 | 3 | null;
  onUploadHeroSlide: (slideIndex: 1 | 2 | 3, file: File) => void;
  onResetHeroSlide: (slideIndex: 1 | 2 | 3) => void;
  uploadingCategory: CategoryKey | null;
  onUploadCategoryImage: (category: CategoryKey, file: File) => void;
  onResetCategoryImage: (category: CategoryKey) => void;
}

export function StoreSettingsTab({
  settings,
  onChange,
  onSave,
  saving,
  settingsError,
  setupSql,
  copiedSql,
  onCopySql,
  logoCacheBust,
  uploadingLogo,
  onUploadLogo,
  heroSlideCacheBusts,
  heroSlideFallbacks,
  onHeroSlideError,
  uploadingSlide,
  onUploadHeroSlide,
  onResetHeroSlide,
  uploadingCategory,
  onUploadCategoryImage,
  onResetCategoryImage,
}: StoreSettingsTabProps) {
  const updateSlideSetting = (
    slideIndex: 1 | 2 | 3,
    patch: Partial<HeroSlideSetting>
  ) => {
    const currentSlide = settings.hero_slides?.[slideIndex] || {};
    onChange({
      ...settings,
      hero_slides: {
        ...settings.hero_slides,
        [slideIndex]: {
          ...currentSlide,
          ...patch,
        },
      },
    });
  };

  const updateDeliveryFee = (cityName: string, rawVal: string) => {
    const parsed = Math.max(0, Number.parseInt(rawVal || '0', 10) || 0);
    onChange({
      ...settings,
      delivery_fees: {
        ...(settings.delivery_fees || {}),
        [cityName]: parsed,
      },
    });
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Sticky Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D4AF37]/30 bg-[#131317] px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#F8F7F4]">
            <Palette className="h-4 w-4 text-[#D4AF37]" />
            <span>ڕێکخستنەکانی فرۆشگا و دیزاینی ڕاستەوخۆ</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#F8F7F4]/60">
            وێنەی سلایدەکان، وێنەی بەشەکان، دیزاین، واتساپ و نرخی گەیاندن لێرەوە ڕاستەوخۆ بگۆڕە.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-[#E8CC6D] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>{saving ? 'خەریکی پاشەکەوتکردنە...' : 'پاشەکەوتکردنی هەموو ڕێکخستنەکان'}</span>
        </button>
      </div>

      {/* SQL Helper Banner on Store Settings Error */}
      {settingsError && (
        <div className="rounded-xl border border-[#DC2626]/40 bg-[#131317] p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FCA5A5]" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#FCA5A5]">
                هەڵە لە پەیوەندی بە خشتەی store_settings
              </p>
              <p dir="ltr" className="mt-1 font-mono text-xs text-[#F8F7F4]/70">
                {settingsError}
              </p>
              <div className="mt-4 rounded-lg border border-white/10 bg-[#0A0A0B] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs text-[#D4AF37]">
                    Supabase SQL Helper (products + orders + store_settings)
                  </span>
                  <button
                    type="button"
                    onClick={onCopySql}
                    className="inline-flex items-center gap-1 text-xs text-[#F8F7F4]/70 hover:text-[#D4AF37]"
                  >
                    {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedSql ? 'کۆپی کرا' : 'کۆپیکردنی SQL'}</span>
                  </button>
                </div>
                <pre dir="ltr" className="max-h-60 overflow-auto font-mono text-[11px] text-[#F8F7F4]/75">
                  {setupSql}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. Store Logo & General Appearance */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Store Logo Card */}
        <div className="rounded-xl border border-white/10 bg-[#131317] p-5 lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8F7F4]">
            <ImageIcon className="h-4 w-4 text-[#D4AF37]" />
            <span>لۆگۆی فرۆشگا</span>
          </h3>
          <p className="mt-1 text-xs text-[#F8F7F4]/60">
            PNG / WebP — لە سەرەوە و خوارەوەی فرۆشگا دەردەکەوێت
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0A0A0B] p-4">
            <div className="flex h-16 min-w-[140px] items-center justify-center rounded-lg border border-white/10 bg-[#131317] px-4 py-2">
              <StoreLogo logoUrl={settings.logo_url} cacheBust={logoCacheBust} size="sm" />
            </div>

            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-4 py-2 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]">
              {uploadingLogo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              <span>{uploadingLogo ? 'خەریکی بارکردنە...' : 'بارکردن / گۆڕینی لۆگۆ'}</span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg,image/svg+xml"
                className="hidden"
                disabled={uploadingLogo}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadLogo(file);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {/* Appearance Controls */}
        <div className="rounded-xl border border-white/10 bg-[#131317] p-5 lg:col-span-7">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8F7F4]">
            <SlidersHorizontal className="h-4 w-4 text-[#D4AF37]" />
            <span>شێوازی دەرکەوتنی فرۆشگا</span>
          </h3>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[#F8F7F4]/70">
                ڕەنگی بنەڕەتی (Theme)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, default_theme: 'light' })}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    (settings.default_theme || 'light') === 'light'
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                      : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/75 hover:border-white/30'
                  }`}
                >
                  ☀️ ڕووناک (Light)
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, default_theme: 'dark' })}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    settings.default_theme === 'dark'
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                      : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/75 hover:border-white/30'
                  }`}
                >
                  🌙 تاریک (Obsidian)
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[#F8F7F4]/70">
                ژمارەی کاڵا لە هەر پەڕەیەک
              </label>
              <div className="grid grid-cols-4 gap-2">
                {([4, 8, 12, 16] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChange({ ...settings, products_per_page: count })}
                    className={`min-h-[40px] rounded-lg border font-tabular text-xs font-semibold transition-colors ${
                      (settings.products_per_page || 8) === count
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                        : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/75 hover:border-white/30'
                    }`}
                  >
                    {formatNumber(count)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#0A0A0B] px-3.5 py-2.5 text-xs">
              <span className="text-[#F8F7F4]/85">پیشاندانی بەشی بەشەکان (بەپێی بەشەکان)</span>
              <input
                type="checkbox"
                checked={settings.show_categories_section !== false}
                onChange={(e) =>
                  onChange({ ...settings, show_categories_section: e.target.checked })
                }
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#0A0A0B] px-3.5 py-2.5 text-xs">
              <span className="text-[#F8F7F4]/85">پیشاندانی هێمای داشکاندنی تایبەت</span>
              <input
                type="checkbox"
                checked={settings.show_offers_banner !== false}
                onChange={(e) =>
                  onChange({ ...settings, show_offers_banner: e.target.checked })
                }
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#0A0A0B] px-3.5 py-2.5 text-xs sm:col-span-2">
              <span className="text-[#F8F7F4]/85">پیشاندانی بەشی نوێترین کاڵاکان (New Arrivals)</span>
              <input
                type="checkbox"
                checked={settings.show_new_arrivals !== false}
                onChange={(e) =>
                  onChange({ ...settings, show_new_arrivals: e.target.checked })
                }
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>

            <div className="rounded-lg border border-white/10 bg-[#0A0A0B] px-3.5 py-3 sm:col-span-2">
              <label
                htmlFor="seasonal-effect-select"
                className="mb-2 block text-xs font-semibold text-[#D4AF37]"
              >
                دیمەنی وەرزەکان
              </label>
              <select
                id="seasonal-effect-select"
                value={settings.seasonal_effect || 'auto'}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    seasonal_effect: e.target.value as SeasonalEffectMode,
                  })
                }
                className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs font-medium text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="auto">ئۆتۆماتیک (بەپێی وەرز)</option>
                <option value="winter">زستان (بەفر)</option>
                <option value="spring">بەهار (گوڵ)</option>
                <option value="summer">هاوین (تیشکی زێڕین)</option>
                <option value="autumn">پایز (گەڵای درەخت)</option>
                <option value="off">کوژاندنەوە (Off)</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 3 Hero Slides Manager */}
      <section className="rounded-xl border border-white/10 bg-[#131317] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F8F7F4]">
              وێنە سەرەکییەکانی فرۆشگا (Hero Slides 1–3)
            </h3>
            <p className="mt-0.5 text-xs text-[#F8F7F4]/55">
              وێنەی پاقژ و بێ نووسینی زۆر بە قەبارەی Max 1600px WebP — دەتوانیت لینک یان ناونیشانێکی بچووکی بۆ دابنێیت
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {([1, 2, 3] as const).map((slideIdx) => {
            const isBusy = uploadingSlide === slideIdx;
            const slideSetting = settings.hero_slides?.[slideIdx] || {};
            const previewSrc = heroSlideFallbacks[slideIdx]
              ? HERO_SLIDE_FALLBACKS[slideIdx]
              : slideSetting.image_url?.trim() ||
                getHeroSlideUrl(slideIdx, heroSlideCacheBusts[slideIdx]);

            return (
              <div
                key={`settings-hero-${slideIdx}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#0A0A0B] p-4"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#D4AF37]">سلاید {slideIdx}</span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#F8F7F4]/80">
                      <input
                        type="checkbox"
                        checked={!slideSetting.disabled}
                        onChange={(e) =>
                          updateSlideSetting(slideIdx, { disabled: !e.target.checked })
                        }
                        className="h-3.5 w-3.5 accent-[#D4AF37]"
                      />
                      <span>چالاکە</span>
                    </label>
                  </div>

                  <div className="relative h-32 w-full overflow-hidden rounded-lg border border-white/10 bg-[#131317]">
                    <img
                      key={heroSlideCacheBusts[slideIdx]}
                      src={previewSrc}
                      alt={`Slide ${slideIdx}`}
                      referrerPolicy="no-referrer"
                      onError={() => onHeroSlideError(slideIdx)}
                      className={`h-full w-full object-cover ${
                        slideSetting.disabled ? 'opacity-35 grayscale' : ''
                      }`}
                    />
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <label className="inline-flex flex-1 min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-3 py-1.5 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]">
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" />
                      )}
                      <span>{isBusy ? 'بارکردن...' : 'گۆڕینی وێنە'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onUploadHeroSlide(slideIdx, file);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onResetHeroSlide(slideIdx)}
                      title="گەڕاندنەوە بۆ وێنەی بنەڕەتی"
                      className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#131317] px-2.5 py-1.5 text-xs text-[#F8F7F4]/75 hover:border-[#FCA5A5]/40 hover:text-[#FCA5A5]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-white/10 pt-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      ناونیشانێکی بچووکی خوارەوە (ئارەزوومەندانە)
                    </label>
                    <input
                      type="text"
                      value={slideSetting.caption || ''}
                      onChange={(e) => updateSlideSetting(slideIdx, { caption: e.target.value })}
                      placeholder="بۆ نموونە: کۆلێکشنی نوێی زستانە"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      لینکی کلیک لەسەر سلاید
                    </label>
                    <select
                      value={slideSetting.link_category || 'none'}
                      onChange={(e) =>
                        updateSlideSetting(slideIdx, {
                          link_category: e.target.value as HeroSlideSetting['link_category'],
                        })
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="none">بێ لینک (تەنها وێنە)</option>
                      <option value="all">هەموو کاڵاکان</option>
                      <option value="offers">تەنها داشکاندنەکان</option>
                      {CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>
                          بەشی {c.labelKu}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 5 Category Photos Manager */}
      <section className="rounded-xl border border-white/10 bg-[#131317] p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#F8F7F4]">
            وێنەی ٥ بەشە سەرەکییەکە (بەپێی بەشەکان)
          </h3>
          <p className="mt-0.5 text-xs text-[#F8F7F4]/55">
            هەر بەشێک وێنەیەکی تایبەتی هەیە لە ڕووی سەرەوەی فرۆشگادا
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORIES.map((cat) => {
            const isBusy = uploadingCategory === cat.key;
            const imgSrc = getResolvedCategoryImage(cat.key, settings);

            return (
              <div
                key={`cat-img-${cat.key}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#0A0A0B] p-3"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F8F7F4]">{cat.labelKu}</span>
                    <span className="font-latin text-[11px] text-[#F8F7F4]/45">{cat.labelEn}</span>
                  </div>

                  <div className="h-28 w-full overflow-hidden rounded-lg border border-white/10 bg-[#131317]">
                    <img
                      src={imgSrc}
                      alt={cat.labelKu}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="inline-flex flex-1 min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#131317] px-2.5 py-1.5 text-[11px] font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]">
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    <span>{isBusy ? '...' : 'گۆڕین'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onUploadCategoryImage(cat.key, file);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onResetCategoryImage(cat.key)}
                    title="گەڕاندنەوە بۆ بنەڕەتی"
                    className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-white/15 bg-[#131317] px-2.5 py-1.5 text-xs text-[#F8F7F4]/70 hover:border-[#FCA5A5]/40 hover:text-[#FCA5A5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Contact & Delivery Fees */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Contact & Links */}
        <div className="rounded-xl border border-white/10 bg-[#131317] p-5 lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8F7F4]">
            <Phone className="h-4 w-4 text-[#D4AF37]" />
            <span>زانیاری پەیوەندی و سۆشیال میدیا</span>
          </h3>

          <div className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/70">
                ژمارەی واتساپ (بێ + و بە کۆدی وڵات، وەک 9647508351952)
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.whatsapp_number || ''}
                onChange={(e) => onChange({ ...settings, whatsapp_number: e.target.value })}
                placeholder="9647508351952"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/70">
                لینکی ئینستاگرام (Instagram URL)
              </label>
              <input
                type="url"
                dir="ltr"
                value={settings.instagram_url || ''}
                onChange={(e) => onChange({ ...settings, instagram_url: e.target.value })}
                placeholder="https://www.instagram.com/..."
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2 text-left font-latin text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs text-[#F8F7F4]/70">
                <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>لینکی نەخشەی فرۆشگا (Google Maps URL)</span>
              </label>
              <input
                type="url"
                dir="ltr"
                value={settings.maps_url || ''}
                onChange={(e) => onChange({ ...settings, maps_url: e.target.value })}
                placeholder="https://maps.app.goo.gl/..."
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2 text-left font-latin text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/70">
                کاتەکانی کارکردن (لە خوارەوەی فرۆشگا)
              </label>
              <input
                type="text"
                value={settings.working_hours || ''}
                onChange={(e) => onChange({ ...settings, working_hours: e.target.value })}
                placeholder="هەموو ڕۆژێک: ١:٠٠ی نیوەڕۆ – ٩:٠٠ی شەو"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* City Delivery Fees */}
        <div className="rounded-xl border border-white/10 bg-[#131317] p-5 lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8F7F4]">
            <Truck className="h-4 w-4 text-[#D4AF37]" />
            <span>نرخی گەیاندن بەپێی شارەکان (IQD)</span>
          </h3>
          <p className="mt-1 text-xs text-[#F8F7F4]/55">
            نرخی گەیاندن بۆ هەر شارێک ڕاستەوخۆ لە سەبەتەی کڕیندا ئەژمار دەکرێت
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CITY_DELIVERY_OPTIONS.map((city) => {
              const feeValue =
                settings.delivery_fees?.[city.name] !== undefined
                  ? settings.delivery_fees[city.name]
                  : city.fee;

              return (
                <div
                  key={city.name}
                  className="rounded-lg border border-white/10 bg-[#0A0A0B] p-3"
                >
                  <label className="mb-1.5 block text-xs font-medium text-[#F8F7F4]">
                    {city.name}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step={500}
                      dir="ltr"
                      value={feeValue}
                      onChange={(e) => updateDeliveryFee(city.name, e.target.value)}
                      className="w-full rounded-md border border-white/15 bg-[#131317] px-3 py-1.5 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                    <span className="shrink-0 text-xs text-[#F8F7F4]/55">د.ع</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
