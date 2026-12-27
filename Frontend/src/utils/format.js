// বাংলা সংখ্যা ও মুদ্রা (৳) ফরম্যাটিং হেল্পার

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBanglaDigits(value) {
  return String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

export function formatBDT(amount) {
  const numeric = Number(amount || 0);
  const formatted = numeric.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `৳${toBanglaDigits(formatted)}`;
}

// ক্যাটাগরি কী ম্যাপ (ইংরেজি/বাংলা উভয় ব্যাকএন্ড ক্যাটাগরি নাম সাপোর্ট করে)
export const CATEGORY_FILTERS = [
  { key: "ALL", label: "সব পণ্য" },
  { key: "MEDICINE", label: "ওষুধ" },
  { key: "BOOKS", label: "বই" },
  { key: "CLOTHES", label: "কাপড়" },
  { key: "SECONDHAND", label: "সেকেন্ড-হ্যান্ড" },
];

export const CATEGORY_META = {
  MEDICINE: {
    label: "ওষুধ",
    badgeClass: "badge-medicine",
    mediaClass: "cat-medicine",
  },
  BOOKS: {
    label: "বই",
    badgeClass: "badge-books",
    mediaClass: "cat-books",
  },
  CLOTHES: {
    label: "কাপড়",
    badgeClass: "badge-clothes",
    mediaClass: "cat-clothes",
  },
  SECONDHAND: {
    label: "সেকেন্ড-হ্যান্ড",
    badgeClass: "badge-secondhand",
    mediaClass: "cat-secondhand",
  },
};

export function conditionToBangla(condition) {
  const map = {
    NEW: "নতুন (১০০%)",
    LIKE_NEW: "৯৫% নতুন",
    GOOD: "ভালো কন্ডিশন",
    FAIR: "মোটামুটি ভালো",
    USED: "ব্যবহৃত",
  };
  return map[condition] || condition || "ভালো কন্ডিশন";
}

export function extractExpiryYear(isoDate) {
  if (!isoDate) return null;
  const year = String(isoDate).slice(0, 4);
  return /^\d{4}$/.test(year) ? toBanglaDigits(year) : null;
}

// ধারাবাহিক তারিখ ও সময় ফরম্যাটার (বাংলা/ইংরেজি উভয় সাপোর্ট করে)
export function fmtDateTime(iso, isBn = true) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const locale = isBn ? "bn-BD" : "en-US";
  return d.toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtDate(iso, isBn = true) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const locale = isBn ? "bn-BD" : "en-US";
  return d.toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
