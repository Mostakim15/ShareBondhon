import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  HelpCircle,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Store,
  Truck,
  User,
} from "lucide-react";
import HeroVideoBackground from "../components/HeroVideoBackground";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";

const DOCS_BY_ROLE = {
  customer: {
    title: { bn: "কাস্টমার ও সাধারণ গাইড", en: "Customer & Shopper Guide" },
    subtitle: {
      bn: "কেনাকাটা, পেমেন্ট, ডেলিভারি, ওষুধ নিরাপত্তা ও অভিযোগ সমাধানের সহজ নির্দেশিকা।",
      en: "Everything you need for shopping, payments, delivery, medicine safety, and support.",
    },
    highlights: [
      { bn: "ঢাকার ভেতরে ও বাইরে আলাদা ডেলিভারি চার্জ", en: "Separate Inside/Outside Dhaka delivery rates" },
      { bn: "SSLCommerz (কার্ড/বিকাশ/নগদ) ও ক্যাশ অন ডেলিভারি", en: "SSLCommerz (Card/bKash/Nagad) & Cash on Delivery" },
      { bn: "মেয়াদ যাচাইকৃত ওষুধ ও ভেরিফায়েড রিভিউ", en: "Expiry-checked medicines & verified buyer reviews" },
    ],
    faqs: [
      {
        category: { bn: "অ্যাকাউন্ট ও লগইন", en: "Account & Login" },
        q: {
          bn: "কীভাবে সহজে অ্যাকাউন্ট খুলবো ও লগইন করবো?",
          en: "How do I sign up and log in easily?",
        },
        a: {
          bn: "ইমেইল দিয়ে সাইনআপ করে ৬ ডিজিটের OTP ভেরিফাই করুন, অথবা কোনো OTP ছাড়াই সরাসরি 'Continue with Google' দিয়ে এক ক্লিকে লগইন করুন। Google ইউজাররা পরে চাইলে প্রোফাইল থেকে পাসওয়ার্ড সেট করতে পারবেন।",
          en: "Sign up with email and verify the 6-digit OTP, or use 'Continue with Google' for instant sign-in without OTP. Google users can optionally set a password later from their profile.",
        },
      },
      {
        category: { bn: "অর্ডার ও ডেলিভারি", en: "Orders & Delivery" },
        q: {
          bn: "একই কার্টে একাধিক বিক্রেতার পণ্য যোগ করলে কী হবে?",
          en: "What happens if my cart has items from multiple sellers?",
        },
        a: {
          bn: "চেকআউট করার সাথে সাথে আপনার মূল অর্ডারটি স্বয়ংক্রিয়ভাবে বিক্রেতা অনুযায়ী আলাদা সাব-অর্ডারে ভাগ হয়ে যায়, যাতে প্রতিটি বিক্রেতা দ্রুত আপনার পণ্য পাঠাতে পারে। ডেলিভারির আগে ঢাকার ভেতরে/বাইরে অপশন ও ঠিকানা বেছে নিতে পারবেন।",
          en: "At checkout, your order automatically splits into seller-wise sub-orders so each shop fulfills independently. You can pick Inside/Outside Dhaka delivery and add your address right on the Cart page.",
        },
      },
      {
        category: { bn: "পেমেন্ট", en: "Payments" },
        q: {
          bn: "পেমেন্ট কীভাবে করবো?",
          en: "Which payment options are available?",
        },
        a: {
          bn: "অর্ডার করার পর 'আমার অ্যাকাউন্ট → অর্ডার' অংশ থেকে ২টি অপশন পাবেন: (১) এখনই অনলাইন পেমেন্ট (SSLCommerz — কার্ড, বিকাশ, নগদ), অথবা (২) ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে পরিশোধ)।",
          en: "From Account → Orders you can choose: (1) Pay Online Now (SSLCommerz — Card, bKash, Nagad), or (2) Cash on Delivery (pay cash when your parcel arrives).",
        },
      },
      {
        category: { bn: "ট্র্যাকিং ও রিভিউ", en: "Tracking & Reviews" },
        q: {
          bn: "অর্ডার ট্র্যাক বা রিভিউ কীভাবে দেবো?",
          en: "How do I track my parcel or leave a review?",
        },
        a: {
          bn: "বাম পাশের 'পার্সেল ট্র্যাক' আইকনে ক্লিক করে ট্র্যাকিং নম্বর দিয়ে স্ট্যাটাস দেখুন, অথবা 'আমার অ্যাকাউন্ট → অর্ডার' থেকে ট্র্যাক করুন। পণ্য ডেলিভারি হলে প্রোডাক্ট পেজে গিয়ে ভেরিফায়েড রেটিং ও মতামত দিতে পারবেন।",
          en: "Click the Track Order icon on the left rail to look up a tracking ID, or open Account → Orders. Once delivered, leave a verified star rating directly on the product page.",
        },
      },
      {
        category: { bn: "ওষুধ নিরাপত্তা", en: "Medicine Safety" },
        q: {
          bn: "শেয়ারবন্ধনে কি মেয়াদোত্তীর্ণ ওষুধ বিক্রি বা অনুদান দেওয়া যায়?",
          en: "Are expired medicines allowed on ShareBondhon?",
        },
        a: {
          bn: "কখনোই না। পণ্য যোগ করা ও ম্যানেজার অনুমোদন—উভয় ধাপেই মেয়াদোত্তীর্ণ ওষুধ স্বয়ংক্রিয়ভাবে ব্লক করা হয়। শুধুমাত্র যাচাইকৃত ফার্মেসি থেকে নিরাপদ ওষুধ প্রকাশ করা হয়।",
          en: "Never. Expiry dates are strictly validated at both listing and manager approval stages, automatically blocking expired items. Only verified pharmacies can publish medicines.",
        },
      },
      {
        category: { bn: "অনুদান", en: "Donations" },
        q: {
          bn: "অনুদানের ওপর কি কোনো চার্জ কাটা হয়?",
          en: "Does ShareBondhon charge any fee on donations?",
        },
        a: {
          bn: "না। অনুদান সম্পূর্ণ বিনামূল্যে—এটি শেয়ারবন্ধনের সামাজিক দায়বদ্ধতার অংশ।",
          en: "No. Donations are 100% free as part of ShareBondhon's social impact mission.",
        },
      },
    ],
  },

  seller: {
    title: { bn: "বিক্রেতা (Seller) ডকুমেন্টেশন", en: "Seller Documentation" },
    subtitle: {
      bn: "দোকান খোলা, পিকআপ ঠিকানা, পণ্য আপলোড, কমিশন হিসাব এবং OTP সহ নিরাপদ টাকা উত্তোলনের গাইড।",
      en: "Complete guide to shop setup, pickup addresses, product uploads, commissions, and OTP-secured payouts.",
    },
    highlights: [
      { bn: "পণ্য যোগ করার আগে পিকআপ ঠিকানা বাধ্যতামূলক", en: "Pickup address is mandatory before listing products" },
      { bn: "ডেলিভারি সম্পন্ন হলে টাকা Pending → Available-এ যাবে", en: "Earnings settle from Pending to Available on delivery" },
      { bn: "সর্বোচ্চ ২টি পেমেন্ট তথ্য সেভ + বাধ্যতামূলক ইমেইল OTP", en: "Up to 2 saved payment methods + mandatory email OTP" },
    ],
    faqs: [
      {
        category: { bn: "শপ সেটআপ", en: "Shop Setup" },
        q: {
          bn: "পণ্য যোগ করতে পারছি না কেন?",
          en: "Why can't I add a new product yet?",
        },
        a: {
          bn: "নতুন পণ্য যোগ করতে দুটি শর্ত পূরণ করতে হবে: (১) ম্যানেজার কর্তৃক আপনার সেলার অ্যাকাউন্ট APPROVED হতে হবে, এবং (২) 'শপ প্রোফাইল ও KYC → এডিট করুন' থেকে অবশ্যই আপনার পিকআপ ঠিকানা সংরক্ষণ করতে হবে।",
          en: "Two things are required before listing products: (1) Manager approval (APPROVED status), and (2) saving your shop Pickup Address under Shop Profile & KYC → Edit Profile.",
        },
      },
      {
        category: { bn: "পণ্য ও ছবি", en: "Products & Photos" },
        q: {
          bn: "পণ্যের ছবি কীভাবে আপলোড করবো?",
          en: "How should I upload product photos?",
        },
        a: {
          bn: "'পণ্যসমূহ' ট্যাবের ডানপাশে '+ নতুন পণ্য যোগ করুন' ক্লিক করুন। সর্বোচ্চ ৪টি ভিন্ন অ্যাঙ্গেলের ছবি দিন; ১ নম্বর ছবিটি (Primary) স্টোরে প্রধান ছবি হিসেবে দেখাবে। ম্যানেজার ভালো ছবিগুলো নির্বাচন করে অনুমোদন দেবেন।",
          en: "Click '+ Add New Product' on the right side of the Products tab. Upload up to 4 angles; slot #1 is the primary store image. Managers can selectively approve the best photos.",
        },
      },
      {
        category: { bn: "কমিশন ও ওয়ালেট", en: "Commission & Wallet" },
        q: {
          bn: "অর্ডারের টাকা কখন আমার উত্তোলনযোগ্য ব্যালেন্সে যোগ হবে?",
          en: "When does order revenue move into my available balance?",
        },
        a: {
          bn: "অর্ডার প্লেস হলে আপনার নিট আয় (কমিশন বাদে) 'Pending Balance'-এ জমা থাকে। কুরিয়ার ডেলিভারি সম্পন্ন (DELIVERED) হওয়ামাত্র তা স্বয়ংক্রিয়ভাবে 'Available Balance'-এ চলে আসে। অর্ডার বাতিল হলে পেন্ডিং টাকা রিভার্স হয়।",
          en: "When placed, net earnings (after commission) enter Pending Balance. Once marked DELIVERED, funds automatically settle into Available Balance. Cancelled orders reverse out of Pending automatically.",
        },
      },
      {
        category: { bn: "টাকা উত্তোলন ও OTP", en: "Withdrawals & OTP" },
        q: {
          bn: "টাকা উত্তোলন (Withdraw) এবং সেভড পেমেন্ট মেথড কীভাবে কাজ করে?",
          en: "How do withdrawals, saved methods, and email OTP work?",
        },
        a: {
          bn: "'ওয়ালেট ও পেআউট' ট্যাবে bKash, Nagad অথবা Bank Transfer বেছে তথ্য দিন। ভবিষ্যতের জন্য সর্বোচ্চ ২টি পেমেন্ট তথ্য সেভ রাখতে পারবেন। সাবমিট করলে আপনার নিবন্ধিত ইমেইলে ৬ ডিজিটের OTP যাবে—সঠিক OTP দিলেই অনুরোধ জমা হবে। ম্যানেজার অনুমোদনের আগে পর্যন্ত PENDING অনুরোধ এডিট করতে পারবেন।",
          en: "In Wallet & Payouts, choose bKash, Nagad, or Bank Transfer and enter details. You may save up to 2 payment methods. Submitting sends a 6-digit OTP to your registered email—only a valid OTP submits the request. PENDING requests stay editable until manager approval.",
        },
      },
    ],
  },

  manager: {
    title: { bn: "ম্যানেজার ও অ্যাডমিন ডকুমেন্টেশন", en: "Manager & Admin Documentation" },
    subtitle: {
      bn: "সেলার/পণ্য অনুমোদন, কুরিয়ার ফুলফিলমেন্ট, পেমেন্ট/পেআউট নিষ্পত্তি এবং আর্থিক রিপোর্ট পরিচালনার গাইড।",
      en: "Operational guide for approvals, manual courier fulfillment, payments/payouts, and financial reconciliation.",
    },
    highlights: [
      { bn: "প্রতিটি সেকশনে সার্চ + Recent 5 / See More (+10)", en: "Search + Recent 5 / See More (+10) across every tab" },
      { bn: "পিকআপ ও ড্রপ ঠিকানা ১ ক্লিকে কপি করে কুরিয়ার বুকিং", en: "1-click Copy Pickup/Drop addresses for courier booking" },
      { bn: "রিপোর্টে বাতিল অর্ডার বাদ দিয়ে নিখুঁত Settled/Pending হিসাব", en: "Exact Settled / Pending / Reversed financial reporting" },
    ],
    faqs: [
      {
        category: { bn: "অনুমোদন ও ওয়ার্নিং", en: "Approvals & Warnings" },
        q: {
          bn: "সেলার ও পণ্য রিভিউ করার নিয়ম কী?",
          en: "How do seller and product approvals work?",
        },
        a: {
          bn: "যেকোনো সেলার বা পেন্ডিং পণ্যের রো-তে ক্লিক করলে ফুল ডিটেইল পেজ খুলবে। সেলারের KYC, ঠিকানা ও ছবি যাচাই করে অনুমোদন, বাতিল, মন্তব্য বা ওয়ার্নিং (ডাটাবেজে সেভ থাকে) পাঠাতে পারবেন। পণ্যের ক্ষেত্রে কোন ছবিগুলো স্টোরে দেখাবে তা টিক দিয়ে সিলেক্ট করুন।",
          en: "Click any seller or pending product row to open its full review dossier. Inspect KYC, pickup address, and photos, then approve, reject, or log remarks/warnings (persisted in DB). For products, choose which images go live on the storefront.",
        },
      },
      {
        category: { bn: "শিপিং ও কুরিয়ার", en: "Shipping & Couriers" },
        q: {
          bn: "ম্যানুয়াল কুরিয়ার ফুলফিলমেন্ট কীভাবে পরিচালনা করবো?",
          en: "How does manual courier fulfillment work?",
        },
        a: {
          bn: "'শিপিং ও কুরিয়ার' ট্যাব থেকে ঢাকার ভেতরে/বাইরে ডেলিভারি চার্জ সেট করুন। প্রতিটি অর্ডার খুলে পিকআপ ও ড্রপ ঠিকানা ১ ক্লিকে কপি করে থার্ড-পার্টি কুরিয়ারে বুক করুন। ট্র্যাকিং নম্বর দিয়ে 'শিপিং চলছে' সিলেক্ট করুন এবং কাস্টমার পণ্য পেলে 'সম্পন্ন (DELIVERED)' করুন—এতে সেলারের ওয়ালেটে টাকা অটো সেটেল হবে।",
          en: "Set Inside/Outside Dhaka charges in Shipping & Couriers. Open any order, copy Pickup & Drop addresses in one click, book with your courier, enter the tracking ID (locked behind Edit), set Ongoing, and mark Completed when received to settle the seller's wallet automatically.",
        },
      },
      {
        category: { bn: "টাকা উত্তোলন (Withdraws)", en: "Seller Withdraws" },
        q: {
          bn: "সেলারের পেআউট রিকোয়েস্ট কীভাবে প্রসেস করবো?",
          en: "How should I process seller payout requests?",
        },
        a: {
          bn: "'টাকা উত্তোলন' ট্যাবে পেন্ডিং রিকোয়েস্ট খুলে ব্যাংক/bKash/Nagad তথ্য কপি করুন। যাচাই করে 'অনুমোদন' দিলে সেলার আর তথ্য এডিট করতে পারবে না। টাকা পাঠিয়ে Transaction ID লিখে 'ট্রান্সফার সম্পন্ন (Mark Paid)' দিন। বাতিল করলে টাকা স্বয়ংক্রিয়ভাবে সেলারের ওয়ালেটে ফেরত যাবে।",
          en: "Open a request in Withdraws to inspect and copy bank/bKash/Nagad details. Clicking Approve locks seller editing. After transferring money, enter the TrxID and click Mark Paid. Rejecting automatically refunds the amount to the seller's wallet.",
        },
      },
      {
        category: { bn: "নিরাপদ ডিলিট ও অডিট", en: "Safe Delete & Audit" },
        q: {
          bn: "ডেটা ডিলিট ও অডিট লগ কীভাবে কাজ করে?",
          en: "How do safe delete and audit logs work?",
        },
        a: {
          bn: "ইউজার, সেলার, পণ্য বা পেমেন্ট ডিলিট করতে গেলে GitHub-এর মতো র‍্যান্ডম কনফার্মেশন কোড লিখতে হবে (লিঙ্কড অর্ডার থাকলে সুরক্ষার কারণে ব্লক হবে)। প্রতিটি গুরুত্বপূর্ণ সিদ্ধান্ত Immutable Audit Log-এ সংরক্ষিত থাকে।",
          en: "Deleting users, sellers, products, or payments requires typing a random confirmation code (blocked safely when protected records exist). Every critical action is recorded in the read-only Audit Log.",
        },
      },
    ],
  },
};

// রোল-ভিত্তিক ডায়নামিক হেল্প ডকুমেন্টেশন ও FAQ পেজ
export default function HelpPage({ initialSection = "auto", onNavigate, onOpenTracking }) {
  const { isAuthenticated, isSeller, isManagerOrAdmin } = useAuth();
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  // ইউজারের রোল অনুযায়ী শুধু তার জন্য প্রযোজ্য গাইডগুলো দেখাবে
  const allowedRoles = useMemo(() => {
    if (isManagerOrAdmin) return ["manager", "seller", "customer"];
    if (isSeller) return ["seller", "customer"];
    return ["customer"];
  }, [isManagerOrAdmin, isSeller]);

  const resolveInitialTab = () => {
    if (initialSection === "manager" && allowedRoles.includes("manager")) return "manager";
    if (initialSection === "seller" && allowedRoles.includes("seller")) return "seller";
    if (initialSection === "medicine" || initialSection === "contact") return "customer";
    return allowedRoles[0];
  };

  const [roleTab, setRoleTab] = useState(resolveInitialTab);
  const [query, setQuery] = useState(initialSection === "medicine" ? (isBn ? "ওষুধ" : "medicine") : "");
  const [openIdx, setOpenIdx] = useState(0);

  useEffect(() => {
    setRoleTab(resolveInitialTab());
    if (initialSection === "medicine") setQuery(isBn ? "ওষুধ" : "medicine");
    else if (initialSection !== "auto") setQuery("");
    setOpenIdx(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection, isManagerOrAdmin, isSeller]);

  const activeDoc = DOCS_BY_ROLE[roleTab] || DOCS_BY_ROLE.customer;

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeDoc.faqs;
    return activeDoc.faqs.filter((item) =>
      [item.category.bn, item.category.en, item.q.bn, item.q.en, item.a.bn, item.a.en]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [activeDoc, query]);

  const roleMeta = {
    customer: { icon: User, label: tr("কাস্টমার গাইড", "Customer Guide") },
    seller: { icon: Store, label: tr("বিক্রেতা গাইড", "Seller Guide") },
    manager: { icon: ShieldCheck, label: tr("ম্যানেজার গাইড", "Manager Guide") },
  };

  return (
    <section className="panel-page">
      <div className="container">
        <button
          type="button"
          className="auth-back-btn"
          style={{ marginBottom: 14 }}
          onClick={() => onNavigate("store")}
        >
          {tr("← মার্কেটে ফিরুন", "← Back to Store")}
        </button>

        <div className="page-hero">
          <HeroVideoBackground />
          <span className="hero-eyebrow" style={{ marginBottom: 14 }}>
            <HelpCircle size={16} />
            <span>{activeDoc.title[lang]}</span>
          </span>
          <h1>{tr("কীভাবে আপনাকে সাহায্য করতে পারি?", "How Can We Help You Today?")}</h1>
          <p>{activeDoc.subtitle[lang]}</p>

          {allowedRoles.length > 1 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
              {allowedRoles.map((rKey) => {
                const Icon = roleMeta[rKey].icon;
                const active = roleTab === rKey;
                return (
                  <button
                    key={rKey}
                    type="button"
                    onClick={() => {
                      setRoleTab(rKey);
                      setOpenIdx(0);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 36,
                      padding: "0 14px",
                      borderRadius: 999,
                      border: active ? "1px solid #fff" : "1px solid rgba(255,255,255,0.4)",
                      background: active ? "#fff" : "rgba(255,255,255,0.12)",
                      color: active ? "var(--color-primary-dark)" : "#fff",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      cursor: "pointer",
                    }}
                  >
                    <Icon size={14} />
                    <span>{roleMeta[rKey].label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div style={{ maxWidth: 480, marginTop: 18, position: "relative" }}>
            <Search
              size={18}
              style={{
                position: "absolute",
                left: 14,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--color-text-subtle)",
              }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("প্রশ্ন খুঁজুন (যেমন: OTP, ডেলিভারি, ওষুধ)...", "Search docs (e.g. OTP, payout, tracking)...")}
              style={{
                width: "100%",
                height: 46,
                borderRadius: 999,
                border: "none",
                padding: "0 18px 0 44px",
                color: "var(--color-text)",
                outline: "none",
              }}
            />
          </div>
        </div>

        {/* নির্বাচিত রোলের দ্রুত হাইলাইট */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
            marginBottom: 20,
          }}
        >
          {activeDoc.highlights.map((h, i) => (
            <div
              key={i}
              className="panel-card"
              style={{ marginBottom: 0, padding: "12px 14px", background: "#f0fdfa", borderColor: "#99f6e4", fontSize: "0.86rem", fontWeight: 600, color: "var(--color-primary-dark)" }}
            >
              ✓ {h[lang]}
            </div>
          ))}
        </div>

        <div className="form-grid" style={{ gridTemplateColumns: "1.6fr 0.9fr", alignItems: "start" }}>
          <div>
            {filteredFaqs.length === 0 ? (
              <div className="panel-card">
                <p style={{ color: "var(--color-text-muted)" }}>
                  {tr(
                    "আপনার খোঁজা প্রশ্নের সাথে মিলে এমন কোনো উত্তর পাওয়া যায়নি।",
                    "No matching documentation found. Try a different keyword."
                  )}
                </p>
              </div>
            ) : (
              filteredFaqs.map((item, idx) => {
                const isOpen = openIdx === idx;
                return (
                  <div key={`${roleTab}-${idx}`} className="faq-item">
                    <button
                      type="button"
                      className="faq-trigger"
                      onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    >
                      <span>
                        <span className="status-pill" style={{ marginRight: 8, fontSize: "0.7rem" }}>
                          {item.category[lang]}
                        </span>
                        {item.q[lang]}
                      </span>
                      <ChevronDown
                        size={18}
                        style={{
                          flexShrink: 0,
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 180ms ease",
                        }}
                      />
                    </button>
                    {isOpen && <div className="faq-answer">{item.a[lang]}</div>}
                  </div>
                );
              })
            )}
          </div>

          <div className="panel-card">
            <h3>{tr("সরাসরি যোগাযোগ ও সাপোর্ট", "Direct Support")}</h3>
            <p style={{ fontSize: "0.88rem", color: "var(--color-text-muted)", marginBottom: 14 }}>
              {tr(
                "আপনার প্রশ্নের উত্তর এখানে না পেলে আমাদের সাপোর্ট টিমের সাথে যোগাযোগ করুন।",
                "Still need help? Reach out to our team directly."
              )}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "0.9rem" }}>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Mail size={16} color="var(--color-primary)" /> support@sharebondhon.test
              </span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Phone size={16} color="var(--color-primary)" /> +880 1700-000000
              </span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <MapPin size={16} color="var(--color-primary)" /> {tr("ঢাকা, বাংলাদেশ", "Dhaka, Bangladesh")}
              </span>
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ width: "100%", marginTop: 18 }}
              onClick={onOpenTracking}
            >
              <Truck size={16} />
              <span>{tr("পার্সেল ট্র্যাক করুন", "Track a Shipment")}</span>
            </button>

            {isAuthenticated && (
              <button
                type="button"
                className="btn-outline"
                style={{ width: "100%", marginTop: 10, justifyContent: "center" }}
                onClick={() => onNavigate("account")}
              >
                {tr("অভিযোগ / অর্ডার দেখুন →", "My Orders & Complaints →")}
              </button>
            )}

            <button
              type="button"
              className="btn-outline"
              style={{ width: "100%", marginTop: 10, justifyContent: "center" }}
              onClick={() => onNavigate("donation")}
            >
              {tr("অনুদান সম্পর্কে জানুন →", "Explore Donations →")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
