import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ENV } from "../config/env";
import { toBanglaDigits } from "../utils/format";

const LANG_STORAGE_KEY = "sharebondhon_lang_v1";

const TRANSLATIONS = {
  bn: {
    brandName: ENV.APP_NAME || "শেয়ারবন্ধন মার্ট",
    brandTagline: "বিশ্বাস ও সাশ্রয়ের বাজার",
    searchPlaceholder: "ওষুধ, বই, কাপড় বা বিক্রেতা খুঁজুন...",
    searchPlaceholderMobile: "পণ্য খুঁজুন...",
    track: "ট্র্যাক",
    seller: "সেলার",
    manager: "ম্যানেজার",
    account: "অ্যাকাউন্ট",
    loginSignup: "লগইন / সাইনআপ",
    cart: "কার্ট",
    heroEyebrow: "যাচাইকৃত বিক্রেতা ও নিরাপদ ওষুধ মানদণ্ড",
    heroTitle: "আপনার প্রয়োজনে শেয়ারবন্ধন মার্ট",
    heroSubtitle:
      "একই বিশ্বস্ত প্ল্যাটফর্মে পান মেয়াদ-যাচাইকৃত ওষুধ, সাশ্রয়ী একাডেমিক ও প্রোগ্রামিং বই, পরিচ্ছন্ন কাপড় এবং মানসম্মত সেকেন্ড-হ্যান্ড পণ্য—ন্যায্য দামে ও নিরাপদ ডেলিভারিতে।",
    startShopping: "কেনাকাটা শুরু করুন",
    exploreMedicine: "ওষুধ বিভাগ দেখুন",
    stat1Val: "১০০%",
    stat1Label: "মেয়াদ যাচাইকৃত ওষুধ",
    stat2Val: "৫০%",
    stat2Label: "পর্যন্ত সাশ্রয়ী বই ও পণ্য",
    stat3Val: "১০%",
    stat3Label: "স্বচ্ছ প্ল্যাটফর্ম কমিশন",
    stat4Val: "২৪/৭",
    stat4Label: "অর্ডার ট্র্যাকিং সুবিধা",
    trust1Title: "নিরাপদ ওষুধ মানদণ্ড",
    trust1Desc: "মেয়াদ ও ব্যাচ যাচাইয়ের পর প্রকাশিত",
    trust2Title: "যাচাইকৃত বিক্রেতা",
    trust2Desc: "ম্যানেজার অনুমোদনের পর বিক্রয়",
    trust3Title: "সহজ পেমেন্ট ও COD",
    trust3Desc: "bKash, Nagad, Card ও ক্যাশ অন",
    trust4Title: "ট্র্যাকেবল ডেলিভারি",
    trust4Desc: "রিয়েল-টাইম কুরিয়ার ট্র্যাকিং",
    popularTitle: "জনপ্রিয় পণ্যসমূহ",
    totalFoundPrefix: "মোট",
    totalFoundSuffix: "টি পণ্য পাওয়া গেছে",
    sortFeatured: "সাজান: জনপ্রিয়",
    sortLow: "কম দাম থেকে বেশি",
    sortHigh: "বেশি দাম থেকে কম",
    loadingProducts: "পণ্য লোড হচ্ছে...",
    noProductsTitle: "কোনো পণ্য পাওয়া যায়নি",
    noProductsDesc: "অন্য কীওয়ার্ড দিয়ে খুঁজুন অথবা ফিল্টার রিসেট করুন।",
    outOfStock: "স্টক শেষ",
    outOfStockBtn: "স্টক নেই",
    stockPrefix: "স্টক:",
    stockUnit: "টি",
    prescription: "প্রেসক্রিপশন",
    addToCart: "কার্টে যোগ করুন",
    yourCart: "আপনার কার্ট",
    emptyCartTitle: "আপনার কার্ট এখনো খালি",
    emptyCartDesc: "পছন্দের ওষুধ, বই বা পণ্য বেছে নিয়ে কার্টে যোগ করুন।",
    deliveryAddress: "ডেলিভারি ঠিকানা",
    addAddress: "+ ঠিকানা যোগ",
    needAddress: "চেকআউট করতে প্রথমে একটি ঠিকানা যোগ করুন।",
    subtotal: "পণ্যের মোট মূল্য",
    deliveryCharge: "ডেলিভারি চার্জ",
    sellersCount: "জন বিক্রেতা",
    grandTotal: "সর্বমোট পরিশোধ",
    confirmOrder: "অর্ডার কনফার্ম করুন",
    loginToOrder: "অর্ডার করতে লগইন করুন",
    creatingOrder: "অর্ডার তৈরি হচ্ছে...",
    sellerLabel: "বিক্রেতা:",
    priceLabel: "মূল্য",
    statusStockLabel: "স্ট্যাটাস ও স্টক",
    wishlist: "উইশলিস্ট",
    reviews: "ক্রেতাদের রিভিউ",
    rxWarning: "এই ওষুধটি কেনার জন্য বৈধ চিকিৎসকের প্রেসক্রিপশন প্রয়োজন।",
    categories: {
      ALL: "সব পণ্য",
      MEDICINE: "ওষুধ",
      BOOKS: "বই",
      CLOTHES: "কাপড়",
      SECONDHAND: "সেকেন্ড-হ্যান্ড",
    },
    conditions: {
      NEW: "নতুন (১০০%)",
      LIKE_NEW: "৯৫% নতুন",
      GOOD: "ভালো কন্ডিশন",
      FAIR: "মোটামুটি ভালো",
      USED: "ব্যবহৃত",
    },
    expiryPrefix: "মেয়াদ:",
    conditionPrefix: "কন্ডিশন:",
    footerDesc:
      "টিম Songrag (Md Mostakim Hossen ও Md Mahadi Hasan) নির্মিত নিরাপদ ও সাশ্রয়ী মার্কেটপ্লেস। ব্যবহৃত প্রয়োজনীয় পণ্য পুনর্ব্যবহার, সাশ্রয়ী বই এবং অনুমোদিত ওষুধের বিশ্বস্ত ঠিকানা।",
    footerCatHeading: "ক্যাটাগরি",
    footerPolicyHeading: "নিরাপত্তা ও নীতিমালা",
    footerPolicy1: "মেয়াদোত্তীর্ণ ওষুধ সম্পূর্ণ নিষিদ্ধ",
    footerPolicy2: "যাচাইকৃত বিক্রেতা অনুমোদন",
    footerPolicy3: "মাল্টি-ভেন্ডর নিরাপদ অর্ডার",
    footerPolicy4: "স্বচ্ছ ১০% কমিশন কাঠামো",
    footerStatusHeading: "সিস্টেম স্ট্যাটাস",
    dataSourceLabel: "ডেটা সোর্স:",
    copyright: "© ২০২৬ শেয়ারবন্ধন (ShareBondhon)। সর্বস্বত্ব সংরক্ষিত।",
    backToMarket: "← মার্কেটে ফিরুন",
  },
  en: {
    brandName: "ShareBondhon Mart",
    brandTagline: "Trusted & Affordable Marketplace",
    searchPlaceholder: "Search medicine, books, clothes, or sellers...",
    searchPlaceholderMobile: "Search products...",
    track: "Track",
    seller: "Seller",
    manager: "Manager",
    account: "Account",
    loginSignup: "Login / Sign Up",
    cart: "Cart",
    heroEyebrow: "Verified Sellers & Compliant Medicine Safety",
    heroTitle: "ShareBondhon Mart for Everyday Needs",
    heroSubtitle:
      "One trusted marketplace for expiry-verified medicines, affordable academic and programming books, clean clothing, and quality second-hand essentials with trackable delivery.",
    startShopping: "Start Shopping",
    exploreMedicine: "Explore Medicines",
    stat1Val: "100%",
    stat1Label: "Expiry-Checked Medicines",
    stat2Val: "50%",
    stat2Label: "Savings on Books & Reuse",
    stat3Val: "10%",
    stat3Label: "Transparent Commission",
    stat4Val: "24/7",
    stat4Label: "Order Tracking Support",
    trust1Title: "Medicine Safety Check",
    trust1Desc: "Verified batch & expiry before publish",
    trust2Title: "Verified Sellers",
    trust2Desc: "Manager-approved shops only",
    trust3Title: "Easy Payment & COD",
    trust3Desc: "bKash, Nagad, Card & Cash on Delivery",
    trust4Title: "Trackable Delivery",
    trust4Desc: "Real-time courier status updates",
    popularTitle: "Featured Products",
    totalFoundPrefix: "Showing",
    totalFoundSuffix: "product(s)",
    sortFeatured: "Sort: Featured",
    sortLow: "Price: Low to High",
    sortHigh: "Price: High to Low",
    loadingProducts: "Loading products...",
    noProductsTitle: "No products found",
    noProductsDesc: "Try a different keyword or reset the category filter.",
    outOfStock: "Out of stock",
    outOfStockBtn: "Sold Out",
    stockPrefix: "Stock:",
    stockUnit: "",
    prescription: "Rx Required",
    addToCart: "Add to Cart",
    yourCart: "Your Cart",
    emptyCartTitle: "Your cart is empty",
    emptyCartDesc: "Browse medicines, books, or essentials to add items.",
    deliveryAddress: "Delivery Address",
    addAddress: "+ Add Address",
    needAddress: "Please add a delivery address before checkout.",
    subtotal: "Items Subtotal",
    deliveryCharge: "Delivery Charge",
    sellersCount: "seller(s)",
    grandTotal: "Grand Total",
    confirmOrder: "Confirm Order",
    loginToOrder: "Login to Checkout",
    creatingOrder: "Placing Order...",
    sellerLabel: "Seller:",
    priceLabel: "Price",
    statusStockLabel: "Status & Stock",
    wishlist: "Wishlist",
    reviews: "Customer Reviews",
    rxWarning: "A valid doctor's prescription is required to purchase this medicine.",
    categories: {
      ALL: "All Products",
      MEDICINE: "Medicine",
      BOOKS: "Books",
      CLOTHES: "Clothes",
      SECONDHAND: "Second-Hand",
    },
    conditions: {
      NEW: "New (100%)",
      LIKE_NEW: "Like New (95%)",
      GOOD: "Good Condition",
      FAIR: "Fair Condition",
      USED: "Used",
    },
    expiryPrefix: "Exp:",
    conditionPrefix: "Condition:",
    footerDesc:
      "A safe and affordable marketplace built by Team Songrag (Md Mostakim Hossen & Md Mahadi Hasan). Combining responsible medicine access, affordable books, clothing, and quality second-hand reuse.",
    footerCatHeading: "Categories",
    footerPolicyHeading: "Safety & Policies",
    footerPolicy1: "Zero expired medicines allowed",
    footerPolicy2: "Verified seller approval flow",
    footerPolicy3: "Multi-vendor safe checkout",
    footerPolicy4: "Transparent 10% commission model",
    footerStatusHeading: "System Status",
    dataSourceLabel: "Data Source:",
    copyright: "© 2026 ShareBondhon. All rights reserved.",
    backToMarket: "← Back to Store",
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === "en" ? "en" : "bn";
    } catch {
      return "bn";
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute("data-lang", lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === "en" ? "en" : "bn");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "bn" ? "en" : "bn"));
  }, []);

  const t = TRANSLATIONS[lang];

  const fmtDigits = useCallback(
    (value) => (lang === "bn" ? toBanglaDigits(value) : String(value)),
    [lang]
  );

  const fmtMoney = useCallback(
    (amount) => {
      const num = Number(amount || 0);
      const hasDecimals = Math.abs(num - Math.round(num)) >= 0.005;
      const formatted = num.toLocaleString("en-US", {
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: hasDecimals ? 2 : 0,
      });
      return `${ENV.CURRENCY_SYMBOL}${lang === "bn" ? toBanglaDigits(formatted) : formatted}`;
    },
    [lang]
  );

  const fmtStatusChip = useCallback(
    (product) => {
      if (product.medicineDetails?.expiryDate) {
        const year = String(product.medicineDetails.expiryDate).slice(0, 4);
        if (/^\d{4}$/.test(year)) {
          return `${t.expiryPrefix} ${fmtDigits(year)}`;
        }
      }
      const condLabel = t.conditions[product.condition] || product.condition || t.conditions.GOOD;
      return `${t.conditionPrefix} ${condLabel}`;
    },
    [t, fmtDigits]
  );

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, toggleLang, t, fmtDigits, fmtMoney, fmtStatusChip }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}
