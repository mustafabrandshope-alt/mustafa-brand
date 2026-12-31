import { SupportedLang } from './format';

export type { SupportedLang };
export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'mustafa_brand_theme_v1';
export const LANG_STORAGE_KEY = 'mustafa_brand_lang_v1';

export interface StorefrontCopy {
  dir: 'rtl' | 'ltr';
  htmlLang: string;
  searchPlaceholder: string;
  all: string;
  offers: string;
  wishlist: string;
  cart: string;
  shopByCategory: string;
  exploreCollection: string;
  specialOffersTitle: string;
  specialOffersSubtitle: string;
  offersHeadline: (pct: number) => string;
  offersCountLine: (count: number | string) => string;
  upToLabel: (pct: number) => string;
  viewOffers: string;
  newArrivalsTitle: string;
  viewAll: string;
  viewAllResults: (count: number | string) => string;
  collectionTitle: string;
  itemsShown: (count: number) => string;
  filterAndSort: string;
  filterShort: string;
  applyFilters: (count: number) => string;
  categoryLabel: string;
  sortLabel: string;
  brandLabel: string;
  allBrands: string;
  sortNewest: string;
  sortDiscounts: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  inStockOnly: string;
  shoeSize: string;
  allSizes: string;
  perfumeGender: string;
  genderAll: string;
  genderMen: string;
  genderWomen: string;
  genderUnisex: string;
  perfumeVolume: string;
  allVolumes: string;
  emptyFilterTitle: string;
  emptyFilterDesc: string;
  clearFilters: string;
  emptyStoreMsg: string;
  whatsappContact: string;
  instagram: string;
  prevPage: string;
  nextPage: string;
  pageOf: (page: number, totalPages: number) => string;
  workingHours: string;
  workingHoursTitle: string;
  locationMapTitle: string;
  openInMaps: string;
  contactTitle: string;
  googleMaps: string;
  mapsShort: string;
  adminPortal: string;
  home: string;
  browse: string;
  settings: string;
  languageLabel: string;
  themeLabel: string;
  lightMode: string;
  darkMode: string;
  addedToast: string;
  outOfStock: string;
  quickAdd: string;
  mobileAddLabel: string;
  mobileSizeLabel: string;
  mobileSelectLabel: string;
  mobileChooseLabel: string;
  selectSizeShort: string;
  selectColorShort: string;
  selectSizeAndColorShort: string;
  subTypeLabel: string;
  addToWishlist: string;
  removeFromWishlist: string;
  wishlistEmptyTitle: string;
  wishlistEmptyDesc: string;
  moveToCart: string;
  selectSize: string;
  selectSizeRequired: string;
  selectColor: string;
  addToCart: string;
  notifyWhatsapp: string;
  askWhatsapp: string;
  recentlyViewedTitle: string;
  deliveryInfoBtn: string;
  deliveryInfoModalTitle: string;
  copyLink: string;
  linkCopied: string;
  priceLabel: string;
  savingsLabel: string;
  perfumeNotes: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  season: string;
  volumeLabel: string;
  genderLabel: string;
  materialFit: string;
  materialLabel: string;
  bagSizeLabel: string;
  caseSize: string;
  strapType: string;
  waterResistance: string;
  skinType: string;
  usageGuide: string;
  cosmeticType: string;
  cosmeticAllTypes: string;
  ingredientsLabel: string;
  cosmeticDetails: string;
  completeLook: string;
  cartTitle: string;
  cartEmptyTitle: string;
  cartEmptyDesc: string;
  sizeLabel: string;
  colorLabel: string;
  itemsSubtotal: string;
  totalSavings: string;
  deliveryFee: string;
  selectCityPrompt: string;
  grandTotal: string;
  deliveryInfoTitle: string;
  fullName: string;
  fullNamePlaceholder: string;
  phoneLabel: string;
  cityLabel: string;
  chooseCity: string;
  addressLabel: string;
  addressPlaceholder: string;
  notesLabel: string;
  notesPlaceholder: string;
  sendWhatsappOrder: string;
  submittingOrder: string;
  orderLogged: string;
  openWhatsapp: string;
  clearCart: string;
  clearCartShort: string;
  backBtn: string;
  savedAmount: string;
  continueToOrder: string;
  sendOrderWhatsappShort: string;
  orderConfirmedTitle: string;
  orderConfirmedDesc: string;
  orderNumberLabel: string;
  reopenWhatsapp: string;
  backToShop: string;
  browseProducts: string;
  errEmptyCart: string;
  errName: string;
  errPhone: string;
  errCity: string;
  errAddress: string;
  heroSlides: [
    { subtitle: string; title: string; cta: string },
    { subtitle: string; title: string; cta: string },
    { subtitle: string; title: string; cta: string },
  ];
}

export const TRANSLATIONS: Record<SupportedLang, StorefrontCopy> = {
  ku: {
    dir: 'rtl',
    htmlLang: 'ckb',
    searchPlaceholder: 'گەڕان بە ناو، کۆد، یان براند...',
    all: 'هەمووی',
    offers: 'داشکاندنەکان',
    wishlist: 'دڵخوازەکان',
    cart: 'سەبەتە',
    shopByCategory: 'بەپێی بەشەکان',
    exploreCollection: 'بینینی کۆڵێکشن',
    specialOffersTitle: 'داشکاندنە تایبەتەکان',
    specialOffersSubtitle: 'کاڵا داشکێنراوە بەردەستەکان ببینە',
    offersHeadline: (pct) => `داشکاندن تا ${pct}%`,
    offersCountLine: (count) => `لەسەر ${count} کاڵای دیاریکراو`,
    upToLabel: (pct) => `تا ${pct}% داشکاندن`,
    viewOffers: 'بینینی ئۆفەرەکان',
    newArrivalsTitle: 'نوێترین کاڵاکان',
    viewAll: 'بینینی هەمووی',
    viewAllResults: (count) => `بینینی هەموو ئەنجامەکان (${count})`,
    collectionTitle: 'کۆڵێکشنی کاڵاکان',
    itemsShown: (count) => `${count} کاڵا`,
    filterAndSort: 'فلتەر و ڕیزکردن',
    filterShort: 'فلتەر',
    applyFilters: (count) => `بینینی کاڵاکان (${count})`,
    categoryLabel: 'بەش',
    sortLabel: 'ڕیزکردن',
    brandLabel: 'براند',
    allBrands: 'هەموو براندەکان',
    sortNewest: 'نوێترین',
    sortDiscounts: 'داشکاندنەکان',
    sortPriceAsc: 'نرخ: کەم بۆ زۆر',
    sortPriceDesc: 'نرخ: زۆر بۆ کەم',
    inStockOnly: 'تەنها بەردەستەکان',
    shoeSize: 'قیاس:',
    allSizes: 'هەموو قیاسەکان',
    perfumeGender: 'ڕەگەز:',
    genderAll: 'هەمووی',
    genderMen: 'پیاوان',
    genderWomen: 'ئافرەتان',
    genderUnisex: 'هەردوولا',
    perfumeVolume: 'قەبارە (ml):',
    allVolumes: 'هەموو قەبارەکان',
    emptyFilterTitle: 'هیچ کاڵایەک بەم فلتەرە نەدۆزرایەوە',
    emptyFilterDesc: 'فلتەرەکان یان وشەی گەڕانەکە بگۆڕە بۆ بینینی کاڵای تر.',
    clearFilters: 'پاککردنەوەی فلتەرەکان',
    emptyStoreMsg: 'کاڵاکان بەم زووانە لێرە دەبینن — بۆ داواکاری لە واتساپ یان ئینستاگرام پەیوەندیمان پێوە بکەن.',
    whatsappContact: 'واتساپ',
    instagram: 'ئینستاگرام',
    prevPage: 'پێشوو',
    nextPage: 'دواتر',
    pageOf: (page, totalPages) => `لاپەڕە ${page} لە ${totalPages}`,
    workingHours: 'هەموو ڕۆژێک: ١:٠٠ی نیوەڕۆ – ٩:٠٠ی شەو',
    workingHoursTitle: 'کاتی کارکردن',
    locationMapTitle: 'ناونیشان و نەخشە',
    openInMaps: 'کردنەوە لە Google Maps',
    contactTitle: 'پەیوەندی',
    googleMaps: 'Google Maps',
    mapsShort: 'نەخشە',
    adminPortal: 'بەڕێوەبەر',
    home: 'سەرەکی',
    browse: 'بەشەکان',
    settings: 'زمان/دۆخ',
    languageLabel: 'زمان',
    themeLabel: 'دۆخ',
    lightMode: 'ڕووناک',
    darkMode: 'تاریک',
    addedToast: 'زیادکرا بۆ سەبەتە',
    outOfStock: 'نەماوە',
    quickAdd: 'زیادکردن بۆ سەبەتە',
    mobileAddLabel: 'سەبەتە +',
    mobileSizeLabel: 'قەبارە +',
    mobileSelectLabel: 'هەڵبژاردن +',
    mobileChooseLabel: 'قەبارە و ڕەنگ',
    selectSizeShort: 'هەڵبژاردنی قەبارە',
    selectColorShort: 'هەڵبژاردنی ڕەنگ و جۆر',
    selectSizeAndColorShort: 'هەڵبژاردنی ڕەنگ و قەبارە',
    subTypeLabel: 'جۆر',
    addToWishlist: 'زیادکردن بۆ دڵخوازەکان',
    removeFromWishlist: 'لابردن لە دڵخوازەکان',
    wishlistEmptyTitle: 'لیستی دڵخوازەکان بەتاڵە',
    wishlistEmptyDesc: 'ئەو کاڵایانەی حەزت لێیانە بە ئایکۆنی دڵ لێرە پاشەکەوتیان بکە.',
    moveToCart: 'زیادکردن بۆ سەبەتە',
    selectSize: 'قەبارە هەڵبژێرە *',
    selectSizeRequired: 'تکایە سەرەتا قەبارەیەک هەڵبژێرە.',
    selectColor: 'ڕەنگ هەڵبژێرە',
    addToCart: 'زیادکردن بۆ سەبەتە',
    notifyWhatsapp: 'ئاگادارکردنەوە لە واتساپ',
    askWhatsapp: 'پرسیارت لەسەر ئەم کاڵایە هەیە؟',
    recentlyViewedTitle: 'دوایین سەیرکراوەکانت',
    deliveryInfoBtn: 'زانیاریی گەیاندن و پارەدان',
    deliveryInfoModalTitle: 'زانیاریی گەیاندن و پارەدان',
    copyLink: 'کۆپیکردنی لینک',
    linkCopied: 'لینک کۆپی کرا',
    priceLabel: 'نرخ',
    savingsLabel: 'پاشەکەوت',
    perfumeNotes: 'نۆتەکانی بۆن',
    topNotes: 'نۆتی سەرەتا',
    heartNotes: 'نۆتی ناوەڕاست',
    baseNotes: 'نۆتی بنچینە',
    season: 'وەرز',
    volumeLabel: 'قەبارە',
    genderLabel: 'ڕەگەز',
    materialFit: 'قوماش و فیت',
    materialLabel: 'ماددە',
    bagSizeLabel: 'قەبارەی جانتا',
    caseSize: 'قەبارەی قەپاغ',
    strapType: 'جۆری قایش',
    waterResistance: 'بەرگەگرتنی ئاو',
    skinType: 'جۆری پێست',
    usageGuide: 'ڕێنمایی بەکارهێنان',
    cosmeticType: 'جۆری بەرهەم',
    cosmeticAllTypes: 'هەمووی',
    ingredientsLabel: 'پێکهاتەکان',
    cosmeticDetails: 'وردەکاری بەرهەم',
    completeLook: 'بەرهەمی هاوشێوە و گونجاو',
    cartTitle: 'سەبەتەی کڕین',
    cartEmptyTitle: 'سەبەتەکەت بەتاڵە',
    cartEmptyDesc: 'کاڵا دڵخوازەکانت زیاد بکە بۆ ناردنی داواکاری لە واتساپ.',
    sizeLabel: 'قەبارە',
    colorLabel: 'ڕەنگ',
    itemsSubtotal: 'کۆی کاڵاکان',
    totalSavings: 'کۆی پاشەکەوت',
    deliveryFee: 'کرێی گەیاندن',
    selectCityPrompt: 'شار هەڵبژێرە',
    grandTotal: 'کۆی گشتی',
    deliveryInfoTitle: 'زانیاریی گەیاندن',
    fullName: 'ناوی سیانی *',
    fullNamePlaceholder: 'ناوی تەواوت بنووسە',
    phoneLabel: 'ژمارەی مۆبایل *',
    cityLabel: 'شار *',
    chooseCity: 'شار هەڵبژێرە...',
    addressLabel: 'ناونیشان *',
    addressPlaceholder: 'گەڕەک، شەقام، یان نیشانەی نزیک...',
    notesLabel: 'تێبینی',
    notesPlaceholder: 'تێبینی یان وردەکاری زیاتر...',
    sendWhatsappOrder: 'ناردنی داواکاری بۆ واتساپ',
    submittingOrder: 'تۆمارکردنی داواکاری...',
    orderLogged: 'داواکاری تۆمارکرا:',
    openWhatsapp: 'کردنەوەی واتساپ',
    clearCart: 'بەتاڵکردنی سەبەتە',
    clearCartShort: 'بەتاڵکردنەوە',
    backBtn: 'گەڕانەوە',
    savedAmount: 'پاشەکەوتکراو',
    continueToOrder: 'بەردەوامبوون بۆ داواکردن',
    sendOrderWhatsappShort: 'ناردنی داواکاری بە واتساپ',
    orderConfirmedTitle: 'داواکارییەکەت تۆمار کرا!',
    orderConfirmedDesc: 'سوپاس بۆ داواکارییەکەت. ئەگەر واتساپ بە شێوەی خۆکار نەکرایەوە، لە خوارەوە دووبارە کلیک بکە.',
    orderNumberLabel: 'ژمارەی داواکاری',
    reopenWhatsapp: 'کردنەوەی واتساپ دووبارە',
    backToShop: 'گەڕانەوە بۆ فرۆشگا',
    browseProducts: 'گەڕان بەدوای کاڵاکاندا',
    errEmptyCart: 'سەبەتەکەت بەتاڵە.',
    errName: 'تکایە ناوی سیانی بنووسە.',
    errPhone: 'تکایە ژمارەی مۆبایلی دروست بنووسە.',
    errCity: 'تکایە شارەکەت هەڵبژێرە.',
    errAddress: 'تکایە ناونیشانی ورد بنووسە.',
    heroSlides: [
      {
        subtitle: 'ستایل · کوالێتی · شیکپۆشی',
        title: 'کۆڵێکشنی نوێی پیاوان',
        cta: 'بینینی کۆڵێکشن',
      },
      {
        subtitle: 'وردەکاری و بڕینی مۆدێرن',
        title: 'جلوبەرگ و پێڵاوی هەڵبژێردراو',
        cta: 'جلوبەرگ و پێڵاو',
      },
      {
        subtitle: 'بۆنی تایبەت و کاتژمێری کلاسیک',
        title: 'بۆن و کاتژمێری ناوازە',
        cta: 'بۆن و کاتژمێر',
      },
    ],
  },
  ar: {
    dir: 'rtl',
    htmlLang: 'ar',
    searchPlaceholder: 'ابحث بالاسم، الكود، أو الماركة...',
    all: 'الكل',
    offers: 'العروض',
    wishlist: 'المفضلة',
    cart: 'السلة',
    shopByCategory: 'تسوق حسب القسم',
    exploreCollection: 'استكشف المجموعة',
    specialOffersTitle: 'عروض خاصة',
    specialOffersSubtitle: 'تصفح المنتجات المشمولة بالخصم الآن',
    offersHeadline: (pct) => `خصم حتى ${pct}%`,
    offersCountLine: (count) => `على ${count} منتج مختار`,
    upToLabel: (pct) => `خصم يصل إلى ${pct}%`,
    viewOffers: 'عرض التخفيضات',
    newArrivalsTitle: 'وصل حديثاً',
    viewAll: 'عرض الكل',
    viewAllResults: (count) => `عرض كل النتائج (${count})`,
    collectionTitle: 'مجموعة المنتجات',
    itemsShown: (count) => `${count} منتج`,
    filterAndSort: 'تصفية وترتيب',
    filterShort: 'تصفية',
    applyFilters: (count) => `عرض المنتجات (${count})`,
    categoryLabel: 'القسم',
    sortLabel: 'ترتيب حسب',
    brandLabel: 'الماركة',
    allBrands: 'كل الماركات',
    sortNewest: 'الأحدث',
    sortDiscounts: 'الخصومات أولاً',
    sortPriceAsc: 'السعر: من الأقل',
    sortPriceDesc: 'السعر: من الأعلى',
    inStockOnly: 'المتوفر فقط',
    shoeSize: 'المقاس:',
    allSizes: 'كل المقاسات',
    perfumeGender: 'الفئة:',
    genderAll: 'الكل',
    genderMen: 'رجالي',
    genderWomen: 'نسائي',
    genderUnisex: 'للجنسين',
    perfumeVolume: 'الحجم (ml):',
    allVolumes: 'كل الأحجام',
    emptyFilterTitle: 'لم يتم العثور على منتجات مطابقة',
    emptyFilterDesc: 'جرّب تغيير الفلاتر أو كلمة البحث لعرض منتجات أخرى.',
    clearFilters: 'مسح الفلاتر',
    emptyStoreMsg: 'ستتوفر المنتجات هنا قريباً — تواصل معنا عبر واتساب أو إنستغرام.',
    whatsappContact: 'واتساب',
    instagram: 'إنستغرام',
    prevPage: 'السابق',
    nextPage: 'التالي',
    pageOf: (page, totalPages) => `صفحة ${page} من ${totalPages}`,
    workingHours: 'يومياً: ١:٠٠ ظهراً – ٩:٠٠ مساءً',
    workingHoursTitle: 'ساعات العمل',
    locationMapTitle: 'الموقع والخريطة',
    openInMaps: 'افتح في خرائط جوجل',
    contactTitle: 'تواصل معنا',
    googleMaps: 'Google Maps',
    mapsShort: 'الخريطة',
    adminPortal: 'الإدارة',
    home: 'الرئيسية',
    browse: 'الأقسام',
    settings: 'اللغة/المظهر',
    languageLabel: 'اللغة',
    themeLabel: 'المظهر',
    lightMode: 'فاتح',
    darkMode: 'داكن',
    addedToast: 'تمت الإضافة للسلة',
    outOfStock: 'نفذت الكمية',
    quickAdd: 'أضف إلى السلة',
    mobileAddLabel: 'أضف +',
    mobileSizeLabel: 'المقاس +',
    mobileSelectLabel: 'اختيار +',
    mobileChooseLabel: 'المقاس واللون',
    selectSizeShort: 'اختر المقاس',
    selectColorShort: 'اختر اللون والنوع',
    selectSizeAndColorShort: 'اختر اللون والمقاس',
    subTypeLabel: 'النوع',
    addToWishlist: 'إضافة للمفضلة',
    removeFromWishlist: 'إزالة من المفضلة',
    wishlistEmptyTitle: 'قائمة المفضلة فارغة',
    wishlistEmptyDesc: 'احفظ المنتجات التي تعجبك بالضغط على رمز القلب للعودة إليها لاحقاً.',
    moveToCart: 'أضف للسلة',
    selectSize: 'اختر المقاس *',
    selectSizeRequired: 'يرجى اختيار المقاس أولاً.',
    selectColor: 'اختر اللون',
    addToCart: 'إضافة إلى السلة',
    notifyWhatsapp: 'إبلاغي عبر واتساب',
    askWhatsapp: 'لديك استفسار؟ تواصل عبر واتساب',
    recentlyViewedTitle: 'شاهدتها مؤخراً',
    deliveryInfoBtn: 'معلومات التوصيل والدفع',
    deliveryInfoModalTitle: 'معلومات التوصيل والدفع',
    copyLink: 'نسخ الرابط',
    linkCopied: 'تم نسخ الرابط',
    priceLabel: 'السعر',
    savingsLabel: 'التوفير',
    perfumeNotes: 'نوتات العطر',
    topNotes: 'المقدمة',
    heartNotes: 'القلب',
    baseNotes: 'القاعدة',
    season: 'الموسم',
    volumeLabel: 'الحجم',
    genderLabel: 'الفئة',
    materialFit: 'الخامة والقصة',
    materialLabel: 'الخامة',
    bagSizeLabel: 'حجم الحقيبة',
    caseSize: 'حجم الإطار',
    strapType: 'نوع السوار',
    waterResistance: 'مقاومة الماء',
    skinType: 'نوع البشرة',
    usageGuide: 'طريقة الاستخدام',
    cosmeticType: 'نوع المنتج',
    cosmeticAllTypes: 'الكل',
    ingredientsLabel: 'المكونات',
    cosmeticDetails: 'تفاصيل المنتج',
    completeLook: 'منتجات مشابهة ومناسبة',
    cartTitle: 'سلة التسوق',
    cartEmptyTitle: 'سلتك فارغة',
    cartEmptyDesc: 'أضف منتجاتك المفضلة لإرسال الطلب مباشرة عبر واتساب.',
    sizeLabel: 'المقاس',
    colorLabel: 'اللون',
    itemsSubtotal: 'مجموع المنتجات',
    totalSavings: 'إجمالي الخصم',
    deliveryFee: 'أجور التوصيل',
    selectCityPrompt: 'اختر المدينة',
    grandTotal: 'المجموع الكلي',
    deliveryInfoTitle: 'معلومات التوصيل',
    fullName: 'الاسم الكامل *',
    fullNamePlaceholder: 'اكتب اسمك الكامل',
    phoneLabel: 'رقم الهاتف *',
    cityLabel: 'المدينة *',
    chooseCity: 'اختر المدينة...',
    addressLabel: 'العنوان *',
    addressPlaceholder: 'الحي، الشارع، أو أقرب نقطة دالة...',
    notesLabel: 'ملاحظات',
    notesPlaceholder: 'ملاحظات إضافية للتوصيل...',
    sendWhatsappOrder: 'إرسال الطلب عبر واتساب',
    submittingOrder: 'جاري تسجيل الطلب...',
    orderLogged: 'تم تسجيل الطلب:',
    openWhatsapp: 'فتح واتساب',
    clearCart: 'إفراغ السلة',
    clearCartShort: 'إفراغ',
    backBtn: 'رجوع',
    savedAmount: 'تم توفير',
    continueToOrder: 'متابعة للطلب',
    sendOrderWhatsappShort: 'إرسال الطلب عبر واتساب',
    orderConfirmedTitle: 'تم تسجيل طلبك بنجاح!',
    orderConfirmedDesc: 'شكراً لطلبك. إذا لم يُفتح واتساب تلقائياً، اضغط أدناه للمحاولة مجدداً.',
    orderNumberLabel: 'رقم الطلب',
    reopenWhatsapp: 'إعادة فتح واتساب',
    backToShop: 'العودة للمتجر',
    browseProducts: 'تصفح المنتجات',
    errEmptyCart: 'السلة فارغة.',
    errName: 'يرجى إدخال الاسم الكامل.',
    errPhone: 'يرجى إدخال رقم هاتف صحيح.',
    errCity: 'يرجى اختيار المدينة.',
    errAddress: 'يرجى إدخال العنوان بالتفصيل.',
    heroSlides: [
      {
        subtitle: 'أناقة · جودة · فخامة',
        title: 'المجموعة الجديدة المختارة',
        cta: 'تسوق الآن',
      },
      {
        subtitle: 'تفاصيل دقيقة وتصميم عصري',
        title: 'أزياء وأحذية مختارة',
        cta: 'الأزياء والأحذية',
      },
      {
        subtitle: 'روائح مميزة وساعات كلاسيكية',
        title: 'عطور وساعات فاخرة',
        cta: 'العطور والساعات',
      },
    ],
  },
  en: {
    dir: 'ltr',
    htmlLang: 'en',
    searchPlaceholder: 'Search by name, code, or brand...',
    all: 'All',
    offers: 'Offers',
    wishlist: 'Wishlist',
    cart: 'Bag',
    shopByCategory: 'Shop by Category',
    exploreCollection: 'Explore Collection',
    specialOffersTitle: 'Special Discounts',
    specialOffersSubtitle: 'Curated markdowns available now',
    offersHeadline: (pct) => `Up to ${pct}% Off`,
    offersCountLine: (count) => `On ${count} selected items`,
    upToLabel: (pct) => `Up to ${pct}% OFF`,
    viewOffers: 'Shop Offers',
    newArrivalsTitle: 'New Arrivals',
    viewAll: 'View All',
    viewAllResults: (count) => `View all results (${count})`,
    collectionTitle: 'Collection',
    itemsShown: (count) => `${count} items`,
    filterAndSort: 'Filter & Sort',
    filterShort: 'Filter',
    applyFilters: (count) => `Show ${count} items`,
    categoryLabel: 'Category',
    sortLabel: 'Sort by',
    brandLabel: 'Brand',
    allBrands: 'All Brands',
    sortNewest: 'Newest',
    sortDiscounts: 'Discounts First',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    inStockOnly: 'In Stock Only',
    shoeSize: 'Size:',
    allSizes: 'All Sizes',
    perfumeGender: 'Gender:',
    genderAll: 'All',
    genderMen: 'Men',
    genderWomen: 'Women',
    genderUnisex: 'Unisex',
    perfumeVolume: 'Volume:',
    allVolumes: 'All Volumes',
    emptyFilterTitle: 'No matching items found',
    emptyFilterDesc: 'Try adjusting your filters or search query.',
    clearFilters: 'Clear Filters',
    emptyStoreMsg: 'New arrivals coming soon — reach us on WhatsApp or Instagram.',
    whatsappContact: 'WhatsApp',
    instagram: 'Instagram',
    prevPage: 'Previous',
    nextPage: 'Next',
    pageOf: (page, totalPages) => `Page ${page} of ${totalPages}`,
    workingHours: 'Daily: 1:00 PM – 9:00 PM',
    workingHoursTitle: 'Working Hours',
    locationMapTitle: 'Location & Map',
    openInMaps: 'Open in Google Maps',
    contactTitle: 'Contact',
    googleMaps: 'Google Maps',
    mapsShort: 'Map',
    adminPortal: 'Admin',
    home: 'Home',
    browse: 'Browse',
    settings: 'Lang/Theme',
    languageLabel: 'Language',
    themeLabel: 'Appearance',
    lightMode: 'Light',
    darkMode: 'Dark',
    addedToast: 'Added to bag',
    outOfStock: 'Out of Stock',
    quickAdd: 'Add to Bag',
    mobileAddLabel: 'Add +',
    mobileSizeLabel: 'Size +',
    mobileSelectLabel: 'Choose +',
    mobileChooseLabel: 'Color & Size',
    selectSizeShort: 'Select Size',
    selectColorShort: 'Select Color',
    selectSizeAndColorShort: 'Select Color & Size',
    subTypeLabel: 'Type',
    addToWishlist: 'Save to Wishlist',
    removeFromWishlist: 'Remove from Wishlist',
    wishlistEmptyTitle: 'Your wishlist is empty',
    wishlistEmptyDesc: 'Tap the heart on any item to save it for later.',
    moveToCart: 'Add to Bag',
    selectSize: 'Select Size *',
    selectSizeRequired: 'Please select a size first.',
    selectColor: 'Select Color',
    addToCart: 'Add to Bag',
    notifyWhatsapp: 'Notify via WhatsApp',
    askWhatsapp: 'Ask about this item on WhatsApp',
    recentlyViewedTitle: 'Recently Viewed',
    deliveryInfoBtn: 'Delivery & Payment Info',
    deliveryInfoModalTitle: 'Delivery & Payment Info',
    copyLink: 'Copy Link',
    linkCopied: 'Link Copied',
    priceLabel: 'Price',
    savingsLabel: 'You Save',
    perfumeNotes: 'Fragrance Notes',
    topNotes: 'Top Notes',
    heartNotes: 'Heart Notes',
    baseNotes: 'Base Notes',
    season: 'Season',
    volumeLabel: 'Volume',
    genderLabel: 'Gender',
    materialFit: 'Material & Fit',
    materialLabel: 'Material',
    bagSizeLabel: 'Bag Size',
    caseSize: 'Case Size',
    strapType: 'Strap Type',
    waterResistance: 'Water Resistance',
    skinType: 'Skin Type',
    usageGuide: 'How to Use',
    cosmeticType: 'Product Type',
    cosmeticAllTypes: 'All',
    ingredientsLabel: 'Ingredients',
    cosmeticDetails: 'Product Details',
    completeLook: 'Recommended For You',
    cartTitle: 'Shopping Bag',
    cartEmptyTitle: 'Your bag is empty',
    cartEmptyDesc: 'Add items to place your order directly via WhatsApp.',
    sizeLabel: 'Size',
    colorLabel: 'Color',
    itemsSubtotal: 'Subtotal',
    totalSavings: 'Discount Savings',
    deliveryFee: 'Delivery Fee',
    selectCityPrompt: 'Select city',
    grandTotal: 'Total',
    deliveryInfoTitle: 'Delivery Details',
    fullName: 'Full Name *',
    fullNamePlaceholder: 'Enter your full name',
    phoneLabel: 'Phone Number *',
    cityLabel: 'City *',
    chooseCity: 'Choose a city...',
    addressLabel: 'Address *',
    addressPlaceholder: 'Neighborhood, street, or landmark...',
    notesLabel: 'Notes',
    notesPlaceholder: 'Delivery notes or preferred size...',
    sendWhatsappOrder: 'Send Order via WhatsApp',
    submittingOrder: 'Saving Order...',
    orderLogged: 'Order Saved:',
    openWhatsapp: 'Open WhatsApp',
    clearCart: 'Clear Bag',
    clearCartShort: 'Clear',
    backBtn: 'Back',
    savedAmount: 'Saved',
    continueToOrder: 'Continue to Order',
    sendOrderWhatsappShort: 'Send Order on WhatsApp',
    orderConfirmedTitle: 'Order Confirmed!',
    orderConfirmedDesc: 'Thank you for your order. If WhatsApp did not open automatically, tap below to open it again.',
    orderNumberLabel: 'Order Number',
    reopenWhatsapp: 'Open WhatsApp Again',
    backToShop: 'Back to Store',
    browseProducts: 'Browse Products',
    errEmptyCart: 'Your bag is empty.',
    errName: 'Please enter your full name.',
    errPhone: 'Please enter a valid phone number.',
    errCity: 'Please select a city for delivery.',
    errAddress: 'Please enter your delivery address.',
    heroSlides: [
      {
        subtitle: 'Style · Quality · Elegance',
        title: 'Curated Seasonal Edit',
        cta: 'Shop Now',
      },
      {
        subtitle: 'Tailoring · Footwear · Craft',
        title: 'Refined Menswear & Footwear',
        cta: 'Explore Apparel',
      },
      {
        subtitle: 'Signature Scents · Timepieces',
        title: 'Fine Fragrances & Watches',
        cta: 'Shop Fragrances',
      },
    ],
  },
};

export function formatPerfumeGender(gender: string | undefined, lang: SupportedLang): string {
  const g = (gender || '').trim().toLowerCase();
  const t = TRANSLATIONS[lang];
  if (g === 'men' || g === 'male' || g === 'پیاوان' || g === 'رجالي') return t.genderMen;
  if (g === 'women' || g === 'female' || g === 'ئافرەتان' || g === 'نسائي') return t.genderWomen;
  if (g === 'unisex' || g === 'هەردوولا' || g === 'للجنسين') return t.genderUnisex;
  return gender || '';
}

export function normalizePerfumeGender(gender?: string | null): 'men' | 'women' | 'unisex' | '' {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'men' || g === 'male' || g === 'پیاوان' || g === 'رجالي') return 'men';
  if (g === 'women' || g === 'female' || g === 'ئافرەتان' || g === 'نسائي') return 'women';
  if (g === 'unisex' || g === 'هەردوولا' || g === 'للجنسين') return 'unisex';
  return '';
}
