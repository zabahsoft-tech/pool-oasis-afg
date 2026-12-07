// Extra website strings (new sections, settings, social links) merged into `site`.
const social = {
  en: { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", telegram: "Telegram", whatsapp: "WhatsApp", x: "X (Twitter)", website: "Website", email: "Email" },
  fa: { instagram: "اینستاگرام", facebook: "فیسبوک", tiktok: "تیک‌تاک", youtube: "یوتیوب", telegram: "تلگرام", whatsapp: "واتساپ", x: "ایکس (توییتر)", website: "وبسایت", email: "ایمیل" },
  ps: { instagram: "انسټاګرام", facebook: "فیسبوک", tiktok: "ټیک ټاک", youtube: "یوټیوب", telegram: "ټلګرام", whatsapp: "واټساپ", x: "ایکس (ټویټر)", website: "ویبسایټ", email: "بریښنالیک" },
};
const ph = { ph_instagram: "@yourpool", ph_facebook: "yourpool", ph_tiktok: "@yourpool", ph_youtube: "@yourpool", ph_telegram: "yourpool", ph_whatsapp: "+93 700 000 000", ph_x: "@yourpool", ph_website: "yourpool.af", ph_email: "info@yourpool.af" };
export const siteExtraTranslations = {
  en: {
    social: social.en,
    settings: { ...ph, title: "Languages & social links", mainLang: "Main language", languages: "Languages visitors can choose", floating: "Floating contact button", floating_none: "None", floating_whatsapp: "WhatsApp", floating_call: "Call",
      socialHint: "Enter @handles or full links once — they appear in menus, footers and social sections automatically.", saved: "Website settings saved", recommended: "Recommended layout",
      recommendedConfirm: "Replace this page's sections with the recommended high-converting layout?", editingLang: "Editing language", editingIn: "Editing text in {{lang}}. Empty fields show the main language." },
    public: { call: "Call", language: "Language", daysShort: "days", hoursShort: "hrs", minutesShort: "min", secondsShort: "sec", trialRequest: "Trial request" },
    blocks: { sticky_actions: "Mobile action bar", offer_countdown: "Offer countdown", trial_booking: "Free trial booking", package_highlight: "Featured package", visit_today: "Visit us today", gift_promo: "Gift promo",
      portal_invite: "Member portal invite", social_follow_bar: "Follow us bar", social_feed: "Social feed", social_proof: "Social proof numbers", ratings_summary: "Ratings summary", rules_safety: "Rules & safety",
      location_hours: "Hours & location", coaches_spotlight: "Coach spotlight", progress_story: "Before / after story", events_cards: "Events & news", compare_table: "Plan comparison" },
    fields: { callLabel: "Call button", endsAt: "Offer ends on", badge: "Badge", index: "Package number", directionsLabel: "Directions button", loginLabel: "Log in button", network: "Network", rating: "Rating (out of 5)", count: "Number of reviews",
      before: "Before photo", after: "After photo", beforeLabel: "Before label", afterLabel: "After label", date: "Date", featureLabel: "Feature header", col1: "Column 1", col2: "Column 2 (highlighted)", col3: "Column 3", feature: "Feature", v1: "Column 1 value", v2: "Column 2 value", v3: "Column 3 value", x: "X", tiktok: "TikTok" },
  },
  fa: {
    social: social.fa,
    settings: { ...ph, title: "زبان‌ها و شبکه‌های اجتماعی", mainLang: "زبان اصلی", languages: "زبان‌هایی که بازدیدکننده انتخاب می‌کند", floating: "دکمهٔ شناور تماس", floating_none: "هیچ", floating_whatsapp: "واتساپ", floating_call: "تماس",
      socialHint: "@نام کاربری یا لینک کامل را یک بار وارد کنید — به صورت خودکار در منو، پاورقی و بخش‌های اجتماعی نمایش داده می‌شود.", saved: "تنظیمات وبسایت ذخیره شد", recommended: "چیدمان پیشنهادی",
      recommendedConfirm: "بخش‌های این صفحه با چیدمان پیشنهادی جایگزین شوند؟", editingLang: "زبان ویرایش", editingIn: "در حال ویرایش متن به {{lang}}. فیلدهای خالی زبان اصلی را نشان می‌دهند." },
    public: { call: "تماس", language: "زبان", daysShort: "روز", hoursShort: "ساعت", minutesShort: "دقیقه", secondsShort: "ثانیه", trialRequest: "درخواست آزمایشی" },
    blocks: { sticky_actions: "نوار اقدام موبایل", offer_countdown: "شمارش معکوس پیشنهاد", trial_booking: "رزرو آزمایشی رایگان", package_highlight: "بستهٔ ویژه", visit_today: "امروز سر بزنید", gift_promo: "تبلیغ هدیه",
      portal_invite: "دعوت به پرتال اعضا", social_follow_bar: "نوار دنبال کردن", social_feed: "پست‌های اجتماعی", social_proof: "آمار اعتماد", ratings_summary: "خلاصهٔ امتیازات", rules_safety: "قوانین و ایمنی",
      location_hours: "ساعات و موقعیت", coaches_spotlight: "معرفی مربی", progress_story: "داستان قبل / بعد", events_cards: "رویدادها و اخبار", compare_table: "مقایسهٔ بسته‌ها" },
    fields: { callLabel: "دکمهٔ تماس", endsAt: "پایان پیشنهاد", badge: "نشان", index: "شمارهٔ بسته", directionsLabel: "دکمهٔ مسیر", loginLabel: "دکمهٔ ورود", network: "شبکه", rating: "امتیاز (از ۵)", count: "تعداد نظرات",
      before: "عکس قبل", after: "عکس بعد", beforeLabel: "برچسب قبل", afterLabel: "برچسب بعد", date: "تاریخ", featureLabel: "عنوان ویژگی", col1: "ستون ۱", col2: "ستون ۲ (برجسته)", col3: "ستون ۳", feature: "ویژگی", v1: "مقدار ستون ۱", v2: "مقدار ستون ۲", v3: "مقدار ستون ۳", x: "ایکس", tiktok: "تیک‌تاک" },
  },
  ps: {
    social: social.ps,
    settings: { ...ph, title: "ژبې او ټولنیزې رسنۍ", mainLang: "اصلي ژبه", languages: "هغه ژبې چې لیدونکي یې ټاکلی شي", floating: "تیرېدونکی د اړیکې تڼۍ", floating_none: "هیڅ", floating_whatsapp: "واټساپ", floating_call: "زنګ",
      socialHint: "@نوم یا بشپړ لینک یو ځل ولیکئ — په مینو، فوټر او ټولنیزو برخو کې په خپله ښکاري.", saved: "د ویبسایټ تنظیمات وساتل شول", recommended: "وړاندیز شوې بڼه",
      recommendedConfirm: "د دې پاڼې برخې د وړاندیز شوې بڼې سره بدلې شي؟", editingLang: "د سمون ژبه", editingIn: "متن په {{lang}} سمول کیږي. تش ځایونه اصلي ژبه ښيي." },
    public: { call: "زنګ", language: "ژبه", daysShort: "ورځې", hoursShort: "ساعته", minutesShort: "دقیقې", secondsShort: "ثانیې", trialRequest: "د ازمایښت غوښتنه" },
    blocks: { sticky_actions: "د موبایل د عمل پټه", offer_countdown: "د وړاندیز شمېرنه", trial_booking: "وړیا ازمایښت ریزرو", package_highlight: "ځانګړی پلان", visit_today: "نن راشئ", gift_promo: "د ډالۍ اعلان",
      portal_invite: "د غړو پورټال ته بلنه", social_follow_bar: "د تعقیب پټه", social_feed: "ټولنیز پوسټونه", social_proof: "د باور شمېرې", ratings_summary: "د درجو لنډیز", rules_safety: "قواعد او خوندیتوب",
      location_hours: "ساعتونه او ځای", coaches_spotlight: "د روزونکي پېژندنه", progress_story: "مخکې / وروسته کیسه", events_cards: "پېښې او خبرونه", compare_table: "د پلانونو پرتله" },
    fields: { callLabel: "د زنګ تڼۍ", endsAt: "د وړاندیز پای", badge: "نښه", index: "د پلان شمېره", directionsLabel: "د لارې تڼۍ", loginLabel: "د ننوتو تڼۍ", network: "شبکه", rating: "درجه (له ۵)", count: "د نظرونو شمېر",
      before: "مخکینی انځور", after: "وروستی انځور", beforeLabel: "مخکې لیبل", afterLabel: "وروسته لیبل", date: "نېټه", featureLabel: "د ځانګړنې سرلیک", col1: "لومړی ستون", col2: "دوهم ستون (ځانګړی)", col3: "درېیم ستون", feature: "ځانګړنه", v1: "د لومړي ستون ارزښت", v2: "د دوهم ستون ارزښت", v3: "د درېیم ستون ارزښت", x: "ایکس", tiktok: "ټیک ټاک" },
  },
};
type Obj = Record<string, any>;
export function mergeSite(base: Obj, extra: Obj): Obj {
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(extra)) out[k] = v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object" ? mergeSite(base[k], v) : v;
  return out;
}
