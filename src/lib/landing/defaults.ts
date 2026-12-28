import type { LandingContent, LocalizedText } from "./types";

const T = (en: string, fa = en, ps = en): LocalizedText => ({ en, fa, ps });

export const DEFAULT_LANDING: LandingContent = {
  hero: {
    eyebrow: T("Swimming pool management", "مدیریت استخر", "د لامبو حوض مدیریت"),
    title: T(
      "Run your pool with confidence",
      "استخر خود را با اطمینان مدیریت کنید",
      "خپل حوض په باور سره وچلوئ",
    ),
    subtitle: T(
      "Memberships, visits, lockers, POS, sessions, and reports — built for Afghanistan in Dari, Pashto, and English.",
      "عضویت‌ها، بازدیدها، کمدها، فروش، جلسات و گزارش‌ها — ساخته شده برای افغانستان به دری، پشتو و انگلیسی.",
      "غړیتوبونه، لیدنې، الماریانې، پلور، غونډې او راپورونه — د افغانستان لپاره دري، پښتو او انګلیسي.",
    ),
    image: "",
    primaryCta: { label: T("Get started", "شروع کنید", "پیل وکړئ"), href: "/signup-pool" },
    secondaryCta: { label: T("Sign in", "ورود", "ننوتل"), href: "/auth" },
  },
  features: {
    title: T("Everything you need", "هرچه که نیاز دارید", "هر هغه څه چې اړتیا لرئ"),
    subtitle: T("One platform for your entire pool operation.", "یک پلتفرم برای کل عملیات استخر.", "د ټول حوض عملیاتو لپاره یوه پلیټفارم."),
    items: [
      { id: "f1", icon: "Users", title: T("Customers", "مشتریان", "پیرودونکي"), description: T("Manage members and visitors easily.", "اعضا و بازدیدکنندگان را به آسانی مدیریت کنید.", "غړي او لیدونکي په اسانۍ سره اداره کړئ.") },
      { id: "f2", icon: "KeyRound", title: T("Lockers & Keys", "کمدها و کلیدها", "الماریانې او کیلي"), description: T("Track keys and locker assignments.", "کلیدها و کمدها را پیگیری کنید.", "کیلي او الماریانې تعقیب کړئ.") },
      { id: "f3", icon: "BarChart3", title: T("Reports", "گزارش‌ها", "راپورونه"), description: T("Real-time insights into your business.", "بینش لحظه‌ای در مورد کسب و کار شما.", "د تاسو د سوداګرۍ په اړه پر مهال نظر.") },
      { id: "f4", icon: "ShieldCheck", title: T("Secure", "امن", "خوندي"), description: T("Bank-grade security with role permissions.", "امنیت سطح بانکی با مجوزهای نقش.", "د بانک کچې خوندیتوب د رول اجازې سره.") },
    ],
  },
  pricing: {
    enabled: true,
    title: T("Simple pricing", "قیمت‌گذاری ساده", "ساده قیمت"),
    subtitle: T("Choose the plan that fits your pool.", "پلانی را که مناسب استخر شماست انتخاب کنید.", "هغه پلان غوره کړئ چې ستاسو د حوض سره سمون لري."),
    visiblePlanIds: [],
    highlightedPlanId: null,
  },
  testimonials: {
    enabled: true,
    title: T("Loved by pool owners", "محبوب صاحبان استخر", "د حوض مالکانو لخوا خوښ"),
    items: [],
  },
  logos: {
    enabled: true,
    title: T("Trusted by pools across Afghanistan", "مورد اعتماد استخرها در سراسر افغانستان", "د افغانستان په ټوله کې د حوضونو باور"),
    items: [],
  },
  faq: {
    enabled: true,
    title: T("Frequently asked questions", "سوالات متداول", "ډیر پوښتل شوي پوښتنې"),
    items: [
      { id: "q1", q: T("Is there a free trial?", "آیا آزمایش رایگان وجود دارد؟", "ایا وړیا ازموینه شته؟"), a: T("Yes, start free and upgrade anytime.", "بله، رایگان شروع کنید و در هر زمان ارتقا دهید.", "هو، وړیا پیل وکړئ او په هر وخت کې لوړ کړئ.") },
      { id: "q2", q: T("Which languages are supported?", "کدام زبان‌ها پشتیبانی می‌شوند؟", "کومې ژبې ملاتړ کیږي؟"), a: T("English, Dari, and Pashto.", "انگلیسی، دری و پشتو.", "انګلیسي، دري او پښتو.") },
    ],
  },
  telegram: {
    enabled: true,
    url: "",
    title: T("Join our Telegram channel", "به کانال تلگرام ما بپیوندید", "زموږ د ټلیګرام چینل سره یوځای شئ"),
    subtitle: T(
      "Download the desktop app, watch step-by-step video guides and get the latest news in one place.",
      "برنامهٔ دسکتاپ را دانلود کنید، ویدیوهای آموزشی گام‌به‌گام را ببینید و تازه‌ترین خبرها را یک‌جا دریافت کنید.",
      "د ډیسکټاپ اپلیکیشن ښکته کړئ، ګام په ګام ویډیويي لارښوونې وګورئ او تازه خبرونه په یوه ځای کې ترلاسه کړئ.",
    ),
  },
  footer: {
    tagline: T("Built for Afghanistan's pool owners.", "ساخته شده برای صاحبان استخر افغانستان.", "د افغانستان د حوض مالکانو لپاره جوړ شوی."),
    email: "hello@aquapool.af",
    phone: "",
    whatsapp: "",
    hours: T("Sat–Thu, 8:00 – 20:00", "شنبه تا پنج‌شنبه، ۸:۰۰ – ۲۰:۰۰", "د شنبې څخه پنجشنبې، ۸:۰۰ – ۲۰:۰۰"),
    address: T("Kabul, Afghanistan", "کابل، افغانستان", "کابل، افغانستان"),
    mapUrl: "",
    columns: [
      {
        id: "c1",
        title: T("Product", "محصول", "محصول"),
        links: [
          { id: "l1", label: T("Features", "ویژگی‌ها", "ځانګړتیاوې"), href: "#features" },
          { id: "l2", label: T("Pricing", "قیمت‌گذاری", "قیمت"), href: "#pricing" },
        ],
      },
      {
        id: "c2",
        title: T("Company", "شرکت", "شرکت"),
        links: [
          { id: "l3", label: T("Contact", "تماس", "اړیکه"), href: "mailto:hello@aquapool.af" },
        ],
      },
    ],
    social: [],
    copyright: T("© ZPool. All rights reserved.", "© ZPool. تمامی حقوق محفوظ است.", "© ZPool. ټول حقونه خوندي دي."),
  },
};

/** Deep-merge a partial CMS payload onto defaults so missing keys don't crash the UI. */
export function withDefaults(raw: unknown): LandingContent {
  if (!raw || typeof raw !== "object") return DEFAULT_LANDING;
  const merged = JSON.parse(JSON.stringify(DEFAULT_LANDING)) as LandingContent;
  function mergeInto(target: any, src: any) {
    if (!src || typeof src !== "object") return;
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (Array.isArray(v)) target[k] = v;
      else if (v && typeof v === "object" && !Array.isArray(target[k])) {
        if (typeof target[k] !== "object" || target[k] === null) target[k] = {};
        mergeInto(target[k], v);
      } else if (v !== undefined && v !== null) {
        target[k] = v;
      }
    }
  }
  mergeInto(merged, raw);
  return merged;
}
