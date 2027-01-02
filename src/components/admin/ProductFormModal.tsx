import { useState, useEffect, useMemo, useRef, FormEvent, DragEvent, KeyboardEvent } from 'react';
import { X, Upload, Loader2, Percent, Trash2, Sparkles, Plus, Check, Link2 } from 'lucide-react';
import {
  getDiscountPercent,
  isAccessoriesCategory,
  isBagCategory,
  normalizeCategory,
  normalizeFitScale,
  normalizePerfumeVolume,
  parseColorVariants,
  parseSizesList,
  sortSizesList,
} from '../../lib/format';
import { uploadProductColorImage, uploadProductImage } from '../../lib/imageUpload';
import { getProductShareUrl, STORE_CONFIG, supabase } from '../../lib/supabase';
import {
  ACCESSORIES_SUB_TYPE_OPTIONS,
  BAG_SIZE_OPTIONS,
  BAG_SUB_TYPE_OPTIONS,
  CATEGORIES,
  CLOTHES_SUB_TYPE_OPTIONS,
  COSMETIC_TYPE_OPTIONS,
  CategoryKey,
  FitScale,
  LUXURY_BRANDS,
  PERFUME_VOLUME_OPTIONS,
  PerfumeGender,
  Product,
  ProductColorVariant,
  ProductSpecs,
  SKIN_TYPE_OPTIONS,
  StoreCategory,
} from '../../types/product';

const COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'ڕەش', hex: '#111111' },
  { label: 'سپی', hex: '#FFFFFF' },
  { label: 'شینی تاریک', hex: '#1E3A5F' },
  { label: 'بێجی', hex: '#D8C3A5' },
  { label: 'زەیتوونی', hex: '#556B2F' },
  { label: 'ماروون', hex: '#6D1A2A' },
  { label: 'خۆڵەمێشی', hex: '#71717A' },
  { label: 'قاوەیی', hex: '#6B4423' },
];

const SHOE_SIZE_PRESETS_KEY = 'mustafa_brand_shoe_size_presets_v1';
const CLOTHES_SIZE_PRESETS_KEY = 'mustafa_brand_clothes_size_presets_v1';

const DEFAULT_SHOE_PRESETS = ['38', '39', '40', '41', '42', '43', '44', '45', '46'];
const DEFAULT_CLOTHES_PRESETS = ['S', 'M', 'L', 'XL', 'XXL', '3XL', '30', '32', '34', '36'];

function loadSizePresets(storageKey: string, fallback: string[], cat: CategoryKey): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return sortSizesList(
        parsed.map((v) => String(v).trim()).filter(Boolean),
        cat
      );
    }
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  duplicateFrom?: Product | null;
  availableBrands: string[];
  categories?: StoreCategory[];
  onClose: () => void;
  onSaved: () => void;
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  duplicateFrom,
  availableBrands,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const categoryOptions = categories && categories.length > 0 ? categories : CATEGORIES;
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState<string>('clothes');
  const [brand, setBrand] = useState('');
  const [isCustomBrandMode, setIsCustomBrandMode] = useState(false);
  const [stockQty, setStockQty] = useState('1');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [qualityNote, setQualityNote] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageUrl2, setImageUrl2] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Category-specific dynamic specs
  const [perfumeGender, setPerfumeGender] = useState<'' | PerfumeGender>('');
  const [volumeMl, setVolumeMl] = useState('');
  const [topNotes, setTopNotes] = useState('');
  const [heartNotes, setHeartNotes] = useState('');
  const [baseNotes, setBaseNotes] = useState('');
  const [season, setSeason] = useState('');

  const [subType, setSubType] = useState('');
  const [bagSize, setBagSize] = useState('');
  const [sizesInput, setSizesInput] = useState('');
  const [noSize, setNoSize] = useState(false);
  const [materialFit, setMaterialFit] = useState('');
  const [fitScale, setFitScale] = useState<FitScale>('standard');
  const [fitNote, setFitNote] = useState('');

  const [caseSize, setCaseSize] = useState('');
  const [strapType, setStrapType] = useState('');
  const [waterResistance, setWaterResistance] = useState('');

  const [cosmeticType, setCosmeticType] = useState('');
  const [skinType, setSkinType] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [usageGuide, setUsageGuide] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  const [uploadingSlot, setUploadingSlot] = useState<1 | 2 | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<1 | 2 | null>(null);
  const [colors, setColors] = useState<ProductColorVariant[]>([]);
  const [uploadingColorIdx, setUploadingColorIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const [newSizeInput, setNewSizeInput] = useState('');
  const [shoePresets, setShoePresets] = useState<string[]>(() =>
    loadSizePresets(SHOE_SIZE_PRESETS_KEY, DEFAULT_SHOE_PRESETS, 'shoes')
  );
  const [clothesPresets, setClothesPresets] = useState<string[]>(() =>
    loadSizePresets(CLOTHES_SIZE_PRESETS_KEY, DEFAULT_CLOTHES_PRESETS, 'clothes')
  );
  const draftUploadIdRef = useRef<string>('');

  const mergedBrands = useMemo(() => {
    const map = new Map<string, string>();
    [...LUXURY_BRANDS, ...availableBrands].forEach((b) => {
      const trimmed = b.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    });
    if (editingProduct?.brand?.trim()) {
      const trimmed = editingProduct.brand.trim();
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [availableBrands, editingProduct]);

  const activeSizeTokens = useMemo(() => {
    return sizesInput
      .split(/[,،/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [sizesInput]);

  const displayedSizeOptions = useMemo(() => {
    if (category !== 'shoes' && category !== 'clothes') return [];
    const basePresets = category === 'shoes' ? shoePresets : clothesPresets;
    return sortSizesList([...basePresets, ...activeSizeTokens], category);
  }, [category, shoePresets, clothesPresets, activeSizeTokens]);

  const saveCategoryPresets = (cat: string, list: string[]) => {
    if (cat !== 'shoes' && cat !== 'clothes') return;
    const sorted = sortSizesList(list, cat);
    if (cat === 'shoes') {
      setShoePresets(sorted);
      try {
        localStorage.setItem(SHOE_SIZE_PRESETS_KEY, JSON.stringify(sorted));
      } catch {
        // Ignore storage errors
      }
    } else if (cat === 'clothes') {
      setClothesPresets(sorted);
      try {
        localStorage.setItem(CLOTHES_SIZE_PRESETS_KEY, JSON.stringify(sorted));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const togglePresetSize = (sizeOpt: string) => {
    const exists = activeSizeTokens.some((s) => s.toLowerCase() === sizeOpt.toLowerCase());
    const nextTokens = exists
      ? activeSizeTokens.filter((s) => s.toLowerCase() !== sizeOpt.toLowerCase())
      : sortSizesList([...activeSizeTokens, sizeOpt], category);
    setSizesInput(nextTokens.join(', '));
  };

  const removeSizeFromProductAndPresets = (sizeOpt: string) => {
    const nextTokens = activeSizeTokens.filter((s) => s.toLowerCase() !== sizeOpt.toLowerCase());
    setSizesInput(nextTokens.join(', '));

    const currentPresets = category === 'shoes' ? shoePresets : clothesPresets;
    const nextPresets = currentPresets.filter((s) => s.toLowerCase() !== sizeOpt.toLowerCase());
    saveCategoryPresets(category, nextPresets);
  };

  const handleAddCustomSize = () => {
    const parts = newSizeInput
      .split(/[,،/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const normalizedParts = parts.map((p) => (category === 'clothes' ? p.toUpperCase() : p));
    const nextTokens = sortSizesList([...activeSizeTokens, ...normalizedParts], category);
    setSizesInput(nextTokens.join(', '));

    const currentPresets = category === 'shoes' ? shoePresets : clothesPresets;
    saveCategoryPresets(category, [...currentPresets, ...normalizedParts]);
    setNewSizeInput('');
  };

  const handleCustomSizeKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      handleAddCustomSize();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setLinkCopied(false);
    setIsCustomBrandMode(false);
    setNewSizeInput('');
    draftUploadIdRef.current =
      editingProduct?.id ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `draft-${crypto.randomUUID()}`
        : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    const sourceProduct = editingProduct || duplicateFrom || null;
    const isDuplicateMode = !editingProduct && Boolean(duplicateFrom);

    if (sourceProduct) {
      setName(sourceProduct.name || '');
      setCode(isDuplicateMode ? '' : sourceProduct.code || '');
      setBarcode(isDuplicateMode ? '' : sourceProduct.barcode || '');
      const normCat = normalizeCategory(sourceProduct.category);
      setCategory(normCat);
      setBrand(sourceProduct.brand || '');
      setStockQty(String(sourceProduct.stock_qty ?? 1));
      setPrice(String(sourceProduct.price ?? ''));

      const dp = sourceProduct.discount_price;
      if (dp && dp > 0 && dp < sourceProduct.price) {
        setDiscountPrice(String(dp));
        setDiscountPercent(String(getDiscountPercent(sourceProduct.price, dp)));
      } else {
        setDiscountPrice('');
        setDiscountPercent('');
      }

      setQualityNote(sourceProduct.quality_note || '');
      setDescription(sourceProduct.description || '');
      setImageUrl(isDuplicateMode ? '' : sourceProduct.image_url || '');
      setImageUrl2(isDuplicateMode ? '' : sourceProduct.image_url_2 || '');
      setIsActive(sourceProduct.is_active ?? true);

      const s = sourceProduct.specs || {};
      const g = (s.gender || '').trim().toLowerCase();
      setPerfumeGender(
        g === 'men' || g === 'women' || g === 'unisex' ? (g as PerfumeGender) : ''
      );
      setVolumeMl(s.volume_ml ? normalizePerfumeVolume(s.volume_ml) : '');
      setTopNotes(s.top_notes || '');
      setHeartNotes(s.heart_notes || '');
      setBaseNotes(s.base_notes || '');
      setSeason(s.season || '');

      setSubType(s.sub_type || '');
      setBagSize(s.bag_size || '');
      const parsedSizes = parseSizesList(s);
      setSizesInput(parsedSizes.join(', '));
      setNoSize(Boolean(s.no_size));
      setMaterialFit(s.material_fit || '');
      setFitScale(normalizeFitScale(s.fit_scale));
      setFitNote(s.fit_note || '');

      setCaseSize(s.case_size || '');
      setStrapType(s.strap_type || '');
      setWaterResistance(s.water_resistance || '');

      setCosmeticType(s.cosmetic_type || '');
      setSkinType(s.skin_type || '');
      setIngredients(s.ingredients || '');
      setUsageGuide(s.usage_guide || '');
      setExpiryDate(isDuplicateMode ? '' : s.expiry_date || '');
      setColors(
        isDuplicateMode ? [] : parseColorVariants(s).map((c) => ({ ...c }))
      );
    } else {
      setName('');
      setCode('');
      setBarcode('');
      setCategory('clothes');
      setBrand('');
      setStockQty('1');
      setPrice('');
      setDiscountPrice('');
      setDiscountPercent('');
      setQualityNote('');
      setDescription('');
      setImageUrl('');
      setImageUrl2('');
      setIsActive(true);

      setPerfumeGender('');
      setVolumeMl('');
      setTopNotes('');
      setHeartNotes('');
      setBaseNotes('');
      setSeason('');
      setSubType('');
      setBagSize('');
      setSizesInput('');
      setNoSize(false);
      setMaterialFit('');
      setFitScale('standard');
      setFitNote('');
      setCaseSize('');
      setStrapType('');
      setWaterResistance('');
      setCosmeticType('');
      setSkinType('');
      setIngredients('');
      setUsageGuide('');
      setExpiryDate('');
      setColors([]);
      setUploadingColorIdx(null);
    }
  }, [isOpen, editingProduct, duplicateFrom]);

  if (!isOpen) return null;

  const handlePriceChange = (val: string) => {
    setPrice(val);
    const numPrice = Number(val);
    const numPct = Number(discountPercent);
    if (numPrice > 0 && numPct > 0 && numPct < 100) {
      setDiscountPrice(String(Math.round(numPrice * (1 - numPct / 100))));
    }
  };

  const handlePercentChange = (val: string) => {
    setDiscountPercent(val);
    const numPrice = Number(price);
    const numPct = Number(val);
    if (!val.trim() || numPct <= 0) {
      setDiscountPrice('');
      return;
    }
    if (numPrice > 0 && numPct > 0 && numPct < 100) {
      setDiscountPrice(String(Math.round(numPrice * (1 - numPct / 100))));
    }
  };

  const handleDiscountPriceChange = (val: string) => {
    setDiscountPrice(val);
    const numPrice = Number(price);
    const numDp = Number(val);
    if (!val.trim() || numDp <= 0) {
      setDiscountPercent('');
      return;
    }
    if (numPrice > 0 && numDp < numPrice) {
      setDiscountPercent(String(Math.round(((numPrice - numDp) / numPrice) * 100)));
    } else {
      setDiscountPercent('');
    }
  };

  const processFile = async (file: File, slot: 1 | 2) => {
    if (!file.type.startsWith('image/')) {
      setError('تکایە تەنها فایلی وێنە هەڵبژێرە.');
      return;
    }
    setError(null);
    setUploadingSlot(slot);
    const targetUploadId =
      editingProduct?.id ||
      draftUploadIdRef.current ||
      `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const publicUrl = await uploadProductImage(file, targetUploadId, slot);
      if (slot === 1) {
        setImageUrl(publicUrl);
      } else {
        setImageUrl2(publicUrl);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'هەڵە لە بارکردنی وێنەدا');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, slot: 1 | 2) => {
    e.preventDefault();
    setDraggingSlot(null);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file, slot);
  };

  const handleAddColorRow = () => {
    setColors((prev) => [...prev, { name: '', hex: '#111111', image_url: '' }]);
  };

  const handleUpdateColorField = (
    idx: number,
    field: keyof ProductColorVariant,
    value: string
  ) => {
    setColors((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const handleRemoveColorRow = (idx: number) => {
    setColors((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleColorImageUpload = async (idx: number, file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('تکایە تەنها فایلی وێنە هەڵبژێرە.');
      return;
    }
    setError(null);
    setUploadingColorIdx(idx);
    try {
      const targetId = editingProduct?.id || draftUploadIdRef.current || 'draft-product';
      const uploadedUrl = await uploadProductColorImage(file, targetId);
      setColors((prev) =>
        prev.map((row, i) => (i === idx ? { ...row, image_url: uploadedUrl } : row))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'هەڵە لە بارکردنی وێنەی ڕەنگ');
    } finally {
      setUploadingColorIdx(null);
    }
  };

  const buildSpecsPayload = (): ProductSpecs | null => {
    const obj: ProductSpecs = {};

    if (category === 'perfume') {
      if (perfumeGender) obj.gender = perfumeGender;
      const normVol = normalizePerfumeVolume(volumeMl);
      if (normVol) obj.volume_ml = normVol;
      if (topNotes.trim()) obj.top_notes = topNotes.trim();
      if (heartNotes.trim()) obj.heart_notes = heartNotes.trim();
      if (baseNotes.trim()) obj.base_notes = baseNotes.trim();
      if (season.trim()) obj.season = season.trim();
    } else if (category === 'clothes' || category === 'shoes') {
      if (category === 'clothes' && subType.trim()) obj.sub_type = subType.trim();
      if (noSize) {
        obj.no_size = true;
      } else {
        const sizesArray = sortSizesList(
          sizesInput
            .split(/[,،/]+/)
            .map((s) => s.trim())
            .filter(Boolean),
          category
        );
        if (sizesArray.length > 0) obj.sizes = sizesArray;
      }
      if (materialFit.trim()) obj.material_fit = materialFit.trim();
      obj.fit_scale = fitScale;
      if (fitNote.trim()) obj.fit_note = fitNote.trim();
    } else if (isAccessoriesCategory(category)) {
      if (subType.trim()) obj.sub_type = subType.trim();
    } else if (isBagCategory(category)) {
      if (subType.trim()) obj.sub_type = subType.trim();
      if (perfumeGender) obj.gender = perfumeGender;
      if (bagSize.trim()) obj.bag_size = bagSize.trim();
      if (materialFit.trim()) obj.material_fit = materialFit.trim();
    } else if (category === 'watch') {
      if (caseSize.trim()) obj.case_size = caseSize.trim();
      if (strapType.trim()) obj.strap_type = strapType.trim();
      if (waterResistance.trim()) obj.water_resistance = waterResistance.trim();
    } else if (category === 'cosmetic') {
      if (cosmeticType.trim()) obj.cosmetic_type = cosmeticType.trim();
      if (perfumeGender) obj.gender = perfumeGender;
      if (volumeMl.trim()) obj.volume_ml = volumeMl.trim();
      if (skinType.trim()) obj.skin_type = skinType.trim();
      if (ingredients.trim()) obj.ingredients = ingredients.trim();
      if (usageGuide.trim()) obj.usage_guide = usageGuide.trim();
      if (expiryDate.trim()) obj.expiry_date = expiryDate.trim();
    } else {
      if (subType.trim()) obj.sub_type = subType.trim();
      if (materialFit.trim()) obj.material_fit = materialFit.trim();
    }

    const validColors = colors
      .map((c) => ({
        name: c.name.trim(),
        hex: /^#[0-9a-fA-F]{3,8}$/.test(c.hex.trim()) ? c.hex.trim() : '#111111',
        image_url: c.image_url.trim(),
      }))
      .filter((c) => c.name || c.image_url);
    if (validColors.length > 0) {
      obj.colors = validColors;
    }

    return Object.keys(obj).length > 0 ? obj : null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !code.trim() || !brand.trim()) {
      setError('ناو، کۆد و براند پێویستن.');
      return;
    }

    const numericPrice = Math.max(0, Math.round(Number(price)));
    if (!numericPrice) {
      setError('تکایە نرخێکی دروست بنووسە.');
      return;
    }

    const numericStock = Math.max(0, Math.round(Number(stockQty) || 0));
    const numericDiscount = discountPrice.trim() ? Math.round(Number(discountPrice)) : null;

    if (numericDiscount !== null && (numericDiscount <= 0 || numericDiscount >= numericPrice)) {
      setError('نرخی داشکاندن دەبێت لە سفر گەورەتر و لە نرخی ئەسڵی کەمتر بێت.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim(),
        barcode: barcode.trim() || null,
        category,
        brand: brand.trim(),
        stock_qty: numericStock,
        price: numericPrice,
        discount_price: numericDiscount,
        quality_note: qualityNote.trim() || null,
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        image_url_2: imageUrl2.trim() || null,
        specs: buildSpecsPayload(),
        is_active: isActive,
      };

      if (editingProduct) {
        const { error: updateErr } = await supabase
          .from(STORE_CONFIG.PRODUCTS_TABLE)
          .update(payload)
          .eq('id', editingProduct.id)
          .select('id')
          .single();
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase
          .from(STORE_CONFIG.PRODUCTS_TABLE)
          .insert(payload);
        if (insertErr) throw insertErr;
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'هەڵە لە پاشەکەوتکردن';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const renderUploadSlot = (slot: 1 | 2, label: string, url: string, onClear: () => void) => {
    const isUploading = uploadingSlot === slot;
    const isDragging = draggingSlot === slot;
    const slotKey = editingProduct?.id || draftUploadIdRef.current || 'new';
    const inputId = `modal-img-upload-${slotKey}-${slot}`;
    const displayFilename = url
      ? decodeURIComponent(url.split('?')[0].split('/').pop() || `image_${slot}.webp`)
      : `image_${slot}.webp`;

    return (
      <div>
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-medium text-[#F8F7F4]/80"
        >
          {label}
        </label>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingSlot(slot);
          }}
          onDragLeave={() => setDraggingSlot(null)}
          onDrop={(e) => handleDrop(e, slot)}
          className={`relative flex min-h-[108px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-3 transition-colors ${
            isDragging
              ? 'border-[#D4AF37] bg-[#D4AF37]/10'
              : 'border-white/15 bg-[#0A0A0B] hover:border-[#D4AF37]/50'
          }`}
        >
          {isUploading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-[#D4AF37]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>خەریکی بارکردنە...</span>
            </div>
          ) : url ? (
            <div className="flex w-full items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  key={`${slotKey}-${slot}-${url}`}
                  src={url}
                  alt={label}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-lg border border-white/15 object-cover"
                />
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-emerald-400">بارکراوە</p>
                  <p dir="ltr" className="truncate text-[11px] text-[#F8F7F4]/50">
                    {displayFilename}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <label
                  htmlFor={inputId}
                  className="cursor-pointer rounded-lg border border-white/15 bg-[#131317] px-2.5 py-1.5 text-[11px] hover:border-[#D4AF37]"
                >
                  گۆڕین
                  <input
                    id={inputId}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) processFile(file, slot);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={onClear}
                  className="rounded-lg border border-[#DC2626]/40 p-1.5 text-[#FCA5A5] hover:bg-[#DC2626]/15"
                  aria-label="سڕینەوەی وێنە"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className="flex cursor-pointer flex-col items-center py-2 text-center"
            >
              <Upload className="h-5 w-5 text-[#D4AF37]" />
              <span className="mt-1.5 text-xs font-medium text-[#F8F7F4]">
                ڕابکێشە یان کلیک بکە
              </span>
              <span className="mt-0.5 text-[10px] text-[#F8F7F4]/45">
                WebP · Max 1000px · 0.8
              </span>
              <input
                id={inputId}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processFile(file, slot);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D4AF37]/25 bg-[#131317] p-6 text-[#F8F7F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="text-lg font-bold text-[#F8F7F4]">
            {editingProduct
              ? 'دەستکاریکردنی کاڵا'
              : duplicateFrom
              ? 'کاڵای نوێ (کۆپیکراو)'
              : 'زیادکردنی کاڵای نوێ'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="داخستن"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#F8F7F4]/70 hover:border-[#D4AF37] hover:text-[#D4AF37]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Dual Image Uploader */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {renderUploadSlot(1, 'وێنەی ١ (سەرەکی)', imageUrl, () => setImageUrl(''))}
            {renderUploadSlot(
              2,
              'وێنەی ٢ (لاوەکی / نۆتی بۆن / وردەکاری)',
              imageUrl2,
              () => setImageUrl2('')
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">ناوی کاڵا (English) *</label>
              <input
                type="text"
                dir="ltr"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Giorgio Armani Acqua Di Gio Profumo 100ml"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">کۆد (Code) *</label>
              <input
                type="text"
                dir="ltr"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MB-1042"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">بارکۆد (Barcode)</label>
              <input
                type="text"
                dir="ltr"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="3614272648401"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">بەش (Category) *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              >
                {categoryOptions.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.labelKu} ({c.labelEn})
                  </option>
                ))}
                {category && !categoryOptions.some((c) => c.key === category) && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs text-[#F8F7F4]/75">براند (Brand) *</label>
                <button
                  type="button"
                  onClick={() => {
                    if (isCustomBrandMode) {
                      setIsCustomBrandMode(false);
                    } else {
                      setBrand('');
                      setIsCustomBrandMode(true);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF37] hover:underline"
                >
                  {isCustomBrandMode ? (
                    <span>هەڵبژاردن لە لیست</span>
                  ) : (
                    <>
                      <Plus className="h-3 w-3" />
                      <span>زیادکردنی براندی نوێ</span>
                    </>
                  )}
                </button>
              </div>

              {isCustomBrandMode ? (
                <input
                  type="text"
                  dir="ltr"
                  required
                  autoFocus
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="ناوی براندی نوێ بنووسە (نمونە: Prada)"
                  className="w-full rounded-lg border border-[#D4AF37]/50 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                />
              ) : (
                <select
                  dir="ltr"
                  required
                  value={brand}
                  onChange={(e) => {
                    if (e.target.value === '__NEW__') {
                      setBrand('');
                      setIsCustomBrandMode(true);
                    } else {
                      setBrand(e.target.value);
                    }
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="" disabled>
                    براندێک هەڵبژێرە...
                  </option>
                  {mergedBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="__NEW__">➕ زیادکردنی براندی نوێ...</option>
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">بڕ لە کۆگا (Stock Qty) *</label>
              <input
                type="number"
                min={0}
                dir="ltr"
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#F8F7F4]/75">تێبینی کوالێتی (Quality Note)</label>
              <input
                type="text"
                dir="ltr"
                value={qualityNote}
                onChange={(e) => setQualityNote(e.target.value)}
                placeholder="100% Original"
                className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-left font-latin text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          {/* Smart Dynamic Category Specs Form */}
          <div className="rounded-xl border border-[#D4AF37]/25 bg-[#0A0A0B] p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                تایبەتمەندییەکانی بەش ({categoryOptions.find((c) => c.key === category)?.labelKu || category})
              </span>
            </div>

            {category === 'perfume' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium text-[#F8F7F4]/75">
                      ڕەگەز (Gender)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { key: 'men', label: 'پیاوان / Men' },
                          { key: 'women', label: 'ئافرەتان / Women' },
                          { key: 'unisex', label: 'هەردوولا / Unisex' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() =>
                            setPerfumeGender((prev) => (prev === g.key ? '' : g.key))
                          }
                          className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            perfumeGender === g.key
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/50'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium text-[#F8F7F4]/75">
                      قەبارە بە میللیلیتر (Volume ml)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PERFUME_VOLUME_OPTIONS.map((vol) => {
                        const isSelected =
                          normalizePerfumeVolume(volumeMl).toLowerCase() === vol.toLowerCase();
                        return (
                          <button
                            key={vol}
                            type="button"
                            dir="ltr"
                            onClick={() => setVolumeMl((prev) => (prev === vol ? '' : vol))}
                            className={`min-h-[32px] rounded-lg border px-2.5 py-1 font-tabular text-xs font-semibold transition-colors ${
                              isSelected
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                                : 'border-white/15 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/50'
                            }`}
                          >
                            {vol}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={volumeMl}
                      onChange={(e) => setVolumeMl(e.target.value)}
                      placeholder="Custom ml (e.g. 60ml)"
                      className="mt-2 w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      نۆتی سەرەتا (Top Notes)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={topNotes}
                      onChange={(e) => setTopNotes(e.target.value)}
                      placeholder="Bergamot, Sea Notes"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-latin text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      نۆتی ناوەڕاست (Heart Notes)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={heartNotes}
                      onChange={(e) => setHeartNotes(e.target.value)}
                      placeholder="Rosemary, Sage, Geranium"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-latin text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      نۆتی بنچینە (Base Notes)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={baseNotes}
                      onChange={(e) => setBaseNotes(e.target.value)}
                      placeholder="Incense, Patchouli, Amber"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-latin text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">وەرز (Season)</label>
                    <input
                      type="text"
                      value={season}
                      onChange={(e) => setSeason(e.target.value)}
                      placeholder="زستانە / هاوینە / گشتی"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {(category === 'clothes' || category === 'shoes') && (
              <div className="space-y-4">
                {category === 'clothes' && (
                  <div>
                    <label className="mb-2 block text-[11px] font-medium text-[#F8F7F4]/75">
                      جۆری جلوبەرگ (Sub-Type)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {CLOTHES_SUB_TYPE_OPTIONS.map((opt) => {
                        const active = subType.trim() === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setSubType(active ? '' : opt)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                                : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={subType}
                      onChange={(e) => setSubType(e.target.value)}
                      placeholder="+ جۆری تر بنووسە..."
                      className="mt-2 w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setNoSize((prev) => !prev)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        noSize
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                      }`}
                    >
                      <span
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
                          noSize
                            ? 'border-sky-300 bg-sky-400 text-[#0A0A0B]'
                            : 'border-white/30 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                      <span>Free Size / قیاسی دیاریکراوی نییە</span>
                    </button>

                    {!noSize && (
                      <button
                        type="button"
                        onClick={() =>
                          saveCategoryPresets(
                            category,
                            category === 'shoes' ? DEFAULT_SHOE_PRESETS : DEFAULT_CLOTHES_PRESETS
                          )
                        }
                        className="text-[11px] text-[#F8F7F4]/45 hover:text-[#D4AF37]"
                      >
                        گەڕاندنەوەی لیستی بنەڕەتی
                      </button>
                    )}
                  </div>

                  {noSize ? (
                    <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
                      ئەم کاڵایە وەک <strong>Free Size</strong> پیشان دەدرێت و لە فلتەری «بێ قیاسەکان» لادەبرێت.
                    </div>
                  ) : (
                    <>
                      <label className="mb-2 block text-[11px] font-medium text-[#F8F7F4]/75">
                        قەبارە بەردەستەکان (کلیک بۆ هەڵبژاردن / لابردن، × بۆ سڕینەوە لە لیست)
                      </label>

                      <div className="flex flex-wrap gap-2">
                        {displayedSizeOptions.map((sizeOpt) => {
                          const checked = activeSizeTokens.some(
                            (s) => s.toLowerCase() === sizeOpt.toLowerCase()
                          );
                          return (
                            <div
                              key={sizeOpt}
                              className={`inline-flex min-h-[36px] items-center rounded-lg border transition-colors ${
                                checked
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                                  : 'border-white/15 bg-[#131317] text-[#F8F7F4]/65 hover:border-[#D4AF37]/40 hover:text-[#F8F7F4]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => togglePresetSize(sizeOpt)}
                                className="inline-flex h-full items-center gap-1.5 px-2.5 py-1.5 font-tabular text-xs font-semibold"
                              >
                                <span
                                  className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
                                    checked
                                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                                      : 'border-white/30 bg-transparent text-transparent'
                                  }`}
                                >
                                  <Check className="h-2.5 w-2.5" />
                                </span>
                                <span dir="ltr">{sizeOpt}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeSizeFromProductAndPresets(sizeOpt);
                                }}
                                aria-label={`سڕینەوەی قەبارەی ${sizeOpt}`}
                                title="سڕینەوە لە لیست"
                                className="flex h-full items-center border-r border-white/10 px-1.5 text-[#F8F7F4]/45 transition-colors hover:text-[#FCA5A5]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Add New Custom Size + Material & Fit */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {!noSize && (
                    <div>
                      <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                        ➕ قیاسی نوێ ({category === 'shoes' ? 'وەک 42.5' : 'وەک 31 یان 4XL'})
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={newSizeInput}
                          onChange={(e) => setNewSizeInput(e.target.value)}
                          onKeyDown={handleCustomSizeKeyDown}
                          placeholder={category === 'shoes' ? '42.5' : '31'}
                          className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomSize}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#131317] px-3 py-1.5 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0B]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>زیادکردن</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      قوماش و فیت (Material & Fit)
                    </label>
                    <input
                      type="text"
                      value={materialFit}
                      onChange={(e) => setMaterialFit(e.target.value)}
                      placeholder="لۆکەی ١٠٠٪ - Slim Fit"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-white/10 bg-[#131317] p-3">
                    <label className="mb-2 block text-[11px] font-semibold text-[#F8F7F4]/85">
                      📏 جۆری قالب (Fit Scale)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { value: 'standard', label: 'ستاندارد (Standard)' },
                          { value: 'large_cut', label: 'قالبی گەورە / Extra Wide (-١ قیاس)' },
                          { value: 'small_cut', label: 'قالبی بچووک / تەسک (+١ قیاس)' },
                        ] as const
                      ).map((opt) => {
                        const active = fitScale === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFitScale(opt.value)}
                            className={`min-h-[34px] rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B]'
                                : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3">
                      <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                        تێبینیی تایبەتی قیاس (ئارەزوومەندانە)
                      </label>
                      <input
                        type="text"
                        value={fitNote}
                        onChange={(e) => setFitNote(e.target.value)}
                        placeholder="بۆ پێی پان زۆر گونجاوە"
                        className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {category === 'watch' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                    قەبارەی قەپاغ (Case Size)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={caseSize}
                    onChange={(e) => setCaseSize(e.target.value)}
                    placeholder="42mm"
                    className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                    جۆری قایش (Strap Type)
                  </label>
                  <input
                    type="text"
                    value={strapType}
                    onChange={(e) => setStrapType(e.target.value)}
                    placeholder="چەرم / ستیل"
                    className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                    بەرگەگرتنی ئاو (Water Resistance)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={waterResistance}
                    onChange={(e) => setWaterResistance(e.target.value)}
                    placeholder="50m / 5 ATM"
                    className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {category === 'cosmetic' && (
              <div className="space-y-4">
                {/* Sub-Type Pills + Custom Input */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium text-[#F8F7F4]/75">
                    جۆری بەرهەم (Sub-Type)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COSMETIC_TYPE_OPTIONS.map((opt) => {
                      const active = cosmeticType.trim() === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setCosmeticType(active ? '' : opt)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={cosmeticType}
                    onChange={(e) => setCosmeticType(e.target.value)}
                    placeholder="+ جۆری تر بنووسە..."
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                {/* Gender, Volume & Admin-only Expiry */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      گونجاو بۆ (Gender)
                    </label>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { key: 'men', label: 'پیاوان' },
                          { key: 'women', label: 'ئافرەتان' },
                          { key: 'unisex', label: 'هەردوولا' },
                        ] as const
                      ).map((g) => {
                        const active = perfumeGender === g.key;
                        return (
                          <button
                            key={g.key}
                            type="button"
                            onClick={() => setPerfumeGender(active ? '' : g.key)}
                            className={`flex-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                                : 'border-white/15 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/60'
                            }`}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      قەبارە / کێش (Volume)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={volumeMl}
                      onChange={(e) => setVolumeMl(e.target.value)}
                      placeholder="50ml / 75ml / 100g"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] text-amber-300/90">
                      بەرواری بەسەرچوون (تەنها ئەدمین)
                    </label>
                    <input
                      type="month"
                      dir="ltr"
                      value={/^\d{4}-\d{2}/.test(expiryDate) ? expiryDate.slice(0, 7) : ''}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full rounded-lg border border-amber-500/30 bg-[#131317] px-3 py-2 text-left font-tabular text-xs text-[#F8F7F4] focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Skin Type Pills */}
                <div>
                  <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                    جۆری پێست (Skin Type)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SKIN_TYPE_OPTIONS.map((opt) => {
                      const active = skinType.trim() === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSkinType(active ? '' : opt)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/70 hover:border-white/35'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ingredients & Usage Guide */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      پێکهاتەکان (Ingredients)
                    </label>
                    <input
                      type="text"
                      value={ingredients}
                      onChange={(e) => setIngredients(e.target.value)}
                      placeholder="Niacinamide, Vitamin C, Hyaluronic Acid..."
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                      ڕێنمایی بەکارهێنان (Usage Guide)
                    </label>
                    <input
                      type="text"
                      value={usageGuide}
                      onChange={(e) => setUsageGuide(e.target.value)}
                      placeholder="ڕۆژانە بەیانیان و ئێواران..."
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {isAccessoriesCategory(category) && (
              <div className="space-y-3">
                <div>
                  <label className="mb-2 block text-[11px] font-medium text-[#F8F7F4]/75">
                    جۆری ئێکسسوارات
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCESSORIES_SUB_TYPE_OPTIONS.map((opt) => {
                      const active = subType.trim() === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSubType(active ? '' : opt)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    placeholder="+ جۆری تر بنووسە..."
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {isBagCategory(category) && (
              <div className="space-y-4">
                {/* Bag Sub-Type Pills + Custom Input */}
                <div>
                  <label className="mb-2 block text-[11px] font-medium text-[#F8F7F4]/75">
                    جۆری جانتا (Sub-Type)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {BAG_SUB_TYPE_OPTIONS.map((opt) => {
                      const active = subType.trim() === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSubType(active ? '' : opt)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/80 hover:border-[#D4AF37]/60'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    placeholder="+ جۆری تر بنووسە..."
                    className="mt-2 w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                {/* Gender */}
                <div>
                  <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                    گونجاو بۆ (Gender)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: 'women', label: 'ئافرەتان' },
                        { key: 'men', label: 'پیاوان' },
                        { key: 'unisex', label: 'هەردوولا' },
                      ] as const
                    ).map((g) => {
                      const active = perfumeGender === g.key;
                      return (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setPerfumeGender(active ? '' : g.key)}
                          className={`min-h-[36px] rounded-lg border px-4 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0B] font-semibold'
                              : 'border-white/15 bg-[#131317] text-[#F8F7F4]/75 hover:border-[#D4AF37]/60'
                          }`}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bag Size Quick Pills + Custom Dimensions & Material */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      قەبارەی جانتا (Bag Size)
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {BAG_SIZE_OPTIONS.map((opt) => {
                        const active = bagSize.trim() === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setBagSize(active ? '' : opt)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37] font-semibold'
                                : 'border-white/15 bg-[#131317] text-[#F8F7F4]/75 hover:border-white/35'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={bagSize}
                      onChange={(e) => setBagSize(e.target.value)}
                      placeholder="بۆ نموونە: 32 × 25 cm"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      ماددە (Material)
                    </label>
                    <input
                      type="text"
                      value={materialFit}
                      onChange={(e) => setMaterialFit(e.target.value)}
                      placeholder="چەرم / قوماش و چەرم"
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {category !== 'perfume' &&
              category !== 'clothes' &&
              category !== 'shoes' &&
              category !== 'watch' &&
              category !== 'cosmetic' &&
              !isAccessoriesCategory(category) &&
              !isBagCategory(category) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      جۆر / Sub-Type
                    </label>
                    <input
                      type="text"
                      value={subType}
                      onChange={(e) => setSubType(e.target.value)}
                      placeholder="جۆری کاڵا..."
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] text-[#F8F7F4]/65">
                      قەبارە / ماددە
                    </label>
                    <input
                      type="text"
                      value={materialFit}
                      onChange={(e) => setMaterialFit(e.target.value)}
                      placeholder="قەبارە، ڕەنگ یان ماددە..."
                      className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/40 focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              )}
          </div>

          {/* Multi-Color Variants Section (stored cleanly in specs.colors) */}
          <div className="rounded-xl border border-white/10 bg-[#0A0A0B] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#D4AF37]">
                  🎨 ڕەنگە بەردەستەکان و وێنەکانیان
                </h3>
                <p className="mt-0.5 text-[11px] text-[#F8F7F4]/50">
                  ئارەزوومەندانە — زۆر گونجاوە بۆ جلوبەرگ و پێڵاو کاتێک زیاتر لە ڕەنگێک بەردەستە.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddColorRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>زیادکردنی ڕەنگ</span>
              </button>
            </div>

            {colors.length > 0 && (
              <div className="mt-3 space-y-3">
                {colors.map((colorRow, idx) => {
                  const uploadInputId = `color-upload-${editingProduct?.id || draftUploadIdRef.current || 'new'}-${idx}`;
                  const isUploadingThis = uploadingColorIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/10 bg-[#131317] p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Thumbnail preview */}
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-white">
                          {colorRow.image_url ? (
                            <img
                              src={colorRow.image_url}
                              alt={colorRow.name || `Color ${idx + 1}`}
                              className="h-full w-full object-contain p-0.5"
                            />
                          ) : (
                            <div
                              className="h-full w-full"
                              style={{ backgroundColor: colorRow.hex || '#111111' }}
                            />
                          )}
                        </div>

                        {/* Color Name Input */}
                        <div className="min-w-[140px] flex-1">
                          <input
                            type="text"
                            value={colorRow.name}
                            onChange={(e) => handleUpdateColorField(idx, 'name', e.target.value)}
                            placeholder="ناوی ڕەنگ (بۆ نموونە: بێجی، سەوز، ڕەش و سپی)"
                            className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-xs text-[#F8F7F4] placeholder:text-[#F8F7F4]/35 focus:border-[#D4AF37] focus:outline-none"
                          />
                        </div>

                        {/* Native Color Picker */}
                        <label
                          title="هەڵبژاردنی ڕەنگ"
                          className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-white/20"
                          style={{ backgroundColor: colorRow.hex || '#111111' }}
                        >
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(colorRow.hex) ? colorRow.hex : '#111111'}
                            onChange={(e) => handleUpdateColorField(idx, 'hex', e.target.value)}
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </label>

                        {/* Upload Photo Button */}
                        <label
                          htmlFor={uploadInputId}
                          className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                            isUploadingThis
                              ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]'
                              : 'border-white/15 bg-[#0A0A0B] text-[#F8F7F4]/85 hover:border-[#D4AF37] hover:text-[#D4AF37]'
                          }`}
                        >
                          {isUploadingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>{colorRow.image_url ? 'گۆڕینی وێنە' : 'بارکردنی وێنە'}</span>
                          <input
                            id={uploadInputId}
                            type="file"
                            accept="image/*"
                            disabled={isUploadingThis}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) handleColorImageUpload(idx, file);
                            }}
                            className="hidden"
                          />
                        </label>

                        {/* Remove Color Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveColorRow(idx)}
                          aria-label="سڕینەوەی ڕەنگ"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 text-[#FCA5A5] transition-colors hover:bg-[#DC2626]/20"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Quick Preset Color Circles */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {COLOR_PRESETS.map((preset) => {
                          const isSelected =
                            (colorRow.hex || '').toLowerCase() === preset.hex.toLowerCase();
                          return (
                            <button
                              key={preset.hex}
                              type="button"
                              title={preset.label}
                              onClick={() => {
                                setColors((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          hex: preset.hex,
                                          name: row.name.trim() ? row.name : preset.label,
                                        }
                                      : row
                                  )
                                );
                              }}
                              className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                                isSelected
                                  ? 'scale-110 border-[#D4AF37] ring-2 ring-[#D4AF37]/40'
                                  : 'border-white/25'
                              }`}
                              style={{ backgroundColor: preset.hex }}
                            />
                          );
                        })}
                        {colorRow.image_url && (
                          <button
                            type="button"
                            onClick={() => handleUpdateColorField(idx, 'image_url', '')}
                            className="mr-auto text-[11px] text-[#FCA5A5] hover:underline"
                          >
                            سڕینەوەی وێنە
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Price & Bidirectional Discount Calculator */}
          <div className="rounded-xl border border-[#D4AF37]/25 bg-[#0A0A0B] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                <Percent className="h-3.5 w-3.5" />
                <span>نرخ و حاسیبەی داشکاندن</span>
              </span>
              {(discountPrice || discountPercent) && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscountPrice('');
                    setDiscountPercent('');
                  }}
                  className="text-xs text-[#FCA5A5] hover:underline"
                >
                  سڕینەوەی داشکاندن
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                  نرخی ئەسڵی (IQD) *
                </label>
                <input
                  type="number"
                  min={0}
                  dir="ltr"
                  required
                  value={price}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  placeholder="150000"
                  className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                  ڕێژەی داشکاندن (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  dir="ltr"
                  value={discountPercent}
                  onChange={(e) => handlePercentChange(e.target.value)}
                  placeholder="20"
                  className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F8F7F4]/65">
                  نرخی داشکاندن (IQD)
                </label>
                <input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={discountPrice}
                  onChange={(e) => handleDiscountPriceChange(e.target.value)}
                  placeholder="120000"
                  className="w-full rounded-lg border border-white/15 bg-[#131317] px-3 py-2 text-left font-tabular text-sm text-[#D4AF37] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#F8F7F4]/75">وەسف و وردەکاری</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وردەکاری زیاتر دەربارەی کاڵاکە..."
              className="w-full rounded-lg border border-white/15 bg-[#0A0A0B] px-3.5 py-2.5 text-sm text-[#F8F7F4] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#F8F7F4]/85">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#D4AF37]"
            />
            <span>چالاکە لە فرۆشگادا نیشان بدرێت</span>
          </label>

          {error && (
            <p className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div>
              {editingProduct && (code.trim() || editingProduct.code.trim()) && (
                <button
                  type="button"
                  onClick={async () => {
                    const targetCode = (code.trim() || editingProduct.code.trim());
                    try {
                      await navigator.clipboard?.writeText(getProductShareUrl(targetCode));
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 2000);
                    } catch {
                      setError('نەتوانرا لینکەکە کۆپی بکرێت.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0B] px-3 py-2 text-xs font-medium text-[#F8F7F4]/75 transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400">لینک کۆپی کرا</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      <span>🔗 کۆپی لینک</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/15 px-4 py-2 text-sm text-[#F8F7F4]/75 hover:text-[#F8F7F4]"
              >
                پاشگەزبوونەوە
              </button>
              <button
                type="submit"
                disabled={saving || uploadingSlot !== null}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-2 text-sm font-semibold text-[#0A0A0B] hover:bg-[#E8CC6D] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingProduct ? 'نوێکردنەوە' : 'پاشەکەوتکردن'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
