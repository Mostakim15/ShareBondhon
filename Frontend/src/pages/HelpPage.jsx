import { useMemo, useState } from "react";
import { ChevronDown, HelpCircle, Mail, MapPin, Phone, Search, Truck } from "lucide-react";
import { useLang } from "../context/LanguageContext";

const FAQ_DATA = [
  {
    category: { bn: "অ্যাকাউন্ট ও লগইন", en: "Account & Login" },
    q: {
      bn: "একই অ্যাকাউন্ট দিয়ে কি ক্রেতা ও বিক্রেতা দুটোই হওয়া যায়?",
      en: "Can I be both a buyer and a seller on one account?",
    },
    a: {
      bn: "হ্যাঁ! শেয়ারবন্ধনের multi-role প্রোফাইল সিস্টেমের মাধ্যমে একই ইমেইল দিয়ে আপনি কেনাকাটা করতে পারবেন এবং চাইলে 'আমার অ্যাকাউন্ট → বিক্রেতা হোন' থেকে দোকান খোলার আবেদন করতে পারবেন।",
      en: "Yes! ShareBondhon supports multiple roles per user. You can shop as a customer and apply to become a seller on the exact same account.",
    },
  },
  {
    category: { bn: "অ্যাকাউন্ট ও লগইন", en: "Account & Login" },
    q: {
      bn: "সাইনআপের পর OTP কোথায় পাবো?",
      en: "Where do I get the OTP after signing up?",
    },
    a: {
      bn: "প্রোডাকশনে OTP সরাসরি আপনার ইমেইলে যাবে। লোকাল ডেভেলপমেন্টে (DEBUG=True) Django runserver কনসোল/টার্মিনালে ৬ ডিজিটের OTP কোডটি প্রিন্ট হয়। কোডের মেয়াদ ৫ মিনিট।",
      en: "In production OTP is emailed directly. In local development (DEBUG=True), the 6-digit code is printed in the Django runserver terminal and expires in 5 minutes.",
    },
  },
  {
    category: { bn: "অর্ডার ও ডেলিভারি", en: "Orders & Delivery" },
    q: {
      bn: "একই কার্টে একাধিক বিক্রেতার পণ্য যোগ করলে কী হবে?",
      en: "What happens if my cart has items from multiple sellers?",
    },
    a: {
      bn: "চেকআউট করার সাথে সাথে আপনার মূল অর্ডারটি স্বয়ংক্রিয়ভাবে বিক্রেতা অনুযায়ী আলাদা সাব-অর্ডারে ভাগ হয়ে যায়, যাতে প্রতিটি বিক্রেতা দ্রুত আপনার পণ্য প্রসেস ও পাঠাতে পারে।",
      en: "During checkout, your parent order automatically splits into seller-wise sub-orders so each seller can fulfill and ship independently.",
    },
  },
  {
    category: { bn: "অর্ডার ও ডেলিভারি", en: "Orders & Delivery" },
    q: {
      bn: "আমার অর্ডার বা পার্সেল কীভাবে ট্র্যাক করবো?",
      en: "How can I track my order or parcel?",
    },
    a: {
      bn: "লগইন অবস্থায় 'আমার অ্যাকাউন্ট → অর্ডার' অংশে গিয়ে প্রতিটি অর্ডারের 'ট্র্যাকিং' বাটনে ক্লিক করুন। আর কুরিয়ার ট্র্যাকিং নম্বর থাকলে ফুটারের 'পার্সেল ট্র্যাক করুন' লিংক ব্যবহার করুন।",
      en: "When logged in, open Account → Orders and click Tracking on any order. If you already have a courier tracking ID, use the Track a Shipment link in the footer.",
    },
  },
  {
    category: { bn: "ওষুধ নিরাপত্তা", en: "Medicine Safety" },
    q: {
      bn: "শেয়ারবন্ধনে কি মেয়াদোত্তীর্ণ ওষুধ বিক্রি বা অনুদান দেওয়া যায়?",
      en: "Are expired medicines allowed on ShareBondhon?",
    },
    a: {
      bn: "কখনোই না। আমাদের সিস্টেম তালিকাভুক্তি এবং ম্যানেজার অনুমোদনের উভয় ধাপেই মেয়াদোত্তীর্ণ ওষুধ স্বয়ংক্রিয়ভাবে ব্লক করে দেয়। শুধুমাত্র যাচাইকৃত ফার্মেসি থেকে নিরাপদ ওষুধ প্রকাশ করা হয়।",
      en: "Never. Our backend validates expiry dates at both product creation and manager approval stages, automatically blocking expired items.",
    },
  },
  {
    category: { bn: "বিক্রেতা ও কমিশন", en: "Sellers & Commission" },
    q: {
      bn: "প্ল্যাটফর্ম কমিশন কত এবং বিক্রেতারা কীভাবে টাকা তুলবেন?",
      en: "What is the commission rate and how do seller payouts work?",
    },
    a: {
      bn: "সাধারণ বিক্রয়ে স্বচ্ছ ১০% প্ল্যাটফর্ম কমিশন (কিছু ক্যাটাগরিতে ভিন্ন রেট থাকতে পারে, যেমন Books-এ ৮%)। অনুমোদিত বিক্রেতারা 'সেলার ড্যাশবোর্ড → ওয়ালেট' থেকে bKash, Nagad বা ব্যাংকে উত্তোলনের অনুরোধ পাঠাতে পারেন।",
      en: "Standard marketplace commission is 10% (with optional category overrides like 8% for Books). Approved sellers can request payouts via bKash, Nagad, or bank from Seller Dashboard → Wallet.",
    },
  },
  {
    category: { bn: "অনুদান ও সহায়তা", en: "Donations & Support" },
    q: {
      bn: "অনুদানের ওপর কি কোনো কমিশন বা চার্জ কাটা হয়?",
      en: "Does ShareBondhon charge any fee on donations?",
    },
    a: {
      bn: "না। অনুদান সম্পূর্ণ বিনামূল্যে—এটি শেয়ারবন্ধনের সামাজিক দায়বদ্ধতার অংশ। শুধুমাত্র যোগ্য সেকেন্ড-হ্যান্ড বিক্রয় ও পার্টনার সেবা থেকে ছোট সার্ভিস ফি নেওয়া হয়।",
      en: "No. Donations remain completely free for users. Platform commission applies only to eligible second-hand marketplace sales.",
    },
  },
];

// বিস্তারিত হেল্প, FAQ ও যোগাযোগ পেজ
export default function HelpPage({ onNavigate, onOpenTracking }) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const [query, setQuery] = useState("");
  const [openIdx, setOpenIdx] = useState(0);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQ_DATA;
    return FAQ_DATA.filter((item) =>
      [item.category.bn, item.category.en, item.q.bn, item.q.en, item.a.bn, item.a.en]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [query]);

  return (
    <section className="panel-page">
      <div className="container">
        <button
          type="button"
          className="auth-back-btn"
          style={{ marginBottom: 14 }}
          onClick={() => onNavigate("store")}
        >
          {isBn ? "← মার্কেটে ফিরুন" : "← Back to Store"}
        </button>

        <div className="page-hero">
          <span className="hero-eyebrow" style={{ marginBottom: 14 }}>
            <HelpCircle size={16} />
            <span>{isBn ? "সহায়তা কেন্দ্র ও সাধারণ জিজ্ঞাসা" : "Help Center & FAQ"}</span>
          </span>
          <h1>{isBn ? "কীভাবে আপনাকে সাহায্য করতে পারি?" : "How Can We Help You Today?"}</h1>
          <p>
            {isBn
              ? "অ্যাকাউন্ট খোলা, OTP ভেরিফিকেশন, অর্ডার, ওষুধ নিরাপত্তা, বিক্রেতা কমিশন বা অনুদান—যেকোনো প্রশ্নের দ্রুত উত্তর নিচে খুঁজুন।"
              : "Find quick answers about accounts, OTP verification, orders, medicine safety, seller commissions, and donations."}
          </p>

          <div style={{ maxWidth: 480, marginTop: 20, position: "relative" }}>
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
              placeholder={isBn ? "প্রশ্ন লিখুন (যেমন: OTP, কমিশন, ওষুধ)..." : "Search questions (e.g. OTP, commission, tracking)..."}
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

        <div className="form-grid" style={{ gridTemplateColumns: "1.6fr 0.9fr", alignItems: "start" }}>
          <div>
            {filteredFaqs.length === 0 ? (
              <div className="panel-card">
                <p style={{ color: "var(--color-text-muted)" }}>
                  {isBn
                    ? "আপনার খোঁজা প্রশ্নের সাথে মিলে এমন কোনো উত্তর পাওয়া যায়নি।"
                    : "No matching FAQ found. Try a different keyword."}
                </p>
              </div>
            ) : (
              filteredFaqs.map((item, idx) => {
                const isOpen = openIdx === idx;
                return (
                  <div key={idx} className="faq-item">
                    <button
                      type="button"
                      className="faq-trigger"
                      onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    >
                      <span>
                        <span
                          className="status-pill"
                          style={{ marginRight: 8, fontSize: "0.7rem" }}
                        >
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
            <h3>{isBn ? "সরাসরি যোগাযোগ ও সাপোর্ট" : "Direct Support"}</h3>
            <p style={{ fontSize: "0.88rem", color: "var(--color-text-muted)", marginBottom: 14 }}>
              {isBn
                ? "আপনার প্রশ্নের উত্তর এখানে না পেলে আমাদের সাপোর্ট টিমের সাথে যোগাযোগ করুন।"
                : "Still need help? Reach out to our team directly."}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "0.9rem" }}>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Mail size={16} color="var(--color-primary)" /> support@sharebondhon.test
              </span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Phone size={16} color="var(--color-primary)" /> +880 1700-000000
              </span>
              <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <MapPin size={16} color="var(--color-primary)" /> {isBn ? "ঢাকা, বাংলাদেশ" : "Dhaka, Bangladesh"}
              </span>
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ width: "100%", marginTop: 18 }}
              onClick={onOpenTracking}
            >
              <Truck size={16} />
              <span>{isBn ? "পার্সেল ট্র্যাক করুন" : "Track a Shipment"}</span>
            </button>

            <button
              type="button"
              className="btn-outline"
              style={{ width: "100%", marginTop: 10, justifyContent: "center" }}
              onClick={() => onNavigate("donation")}
            >
              {isBn ? "অনুদান সম্পর্কে জানুন →" : "Explore Donations →"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
