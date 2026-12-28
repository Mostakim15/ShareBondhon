import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Gift,
  HeartHandshake,
  Pill,
  Shirt,
  Sparkles,
} from "lucide-react";
import BdPhoneInput from "../components/BdPhoneInput";
import HeroVideoBackground from "../components/HeroVideoBackground";
import { useLang } from "../context/LanguageContext";

const PLEDGE_STORAGE_KEY = "sharebondhon_donation_pledges_v1";

// অনুদান (Donation) পেজ — সামাজিক বার্তা, গাইড ও অনুদান প্রস্তাব ফর্ম
export default function DonationPage({ onNotify, onNavigate }) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";

  const [pledges, setPledges] = useState(() => {
    try {
      const saved = localStorage.getItem(PLEDGE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [form, setForm] = useState({
    donorName: "",
    phone: "",
    city: "Dhaka",
    category: "BOOKS",
    itemTitle: "",
    note: "",
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const entry = {
      id: `${Date.now()}`,
      ...form,
      createdAt: new Date().toLocaleDateString(isBn ? "bn-BD" : "en-US"),
    };
    const next = [entry, ...pledges].slice(0, 6);
    setPledges(next);
    localStorage.setItem(PLEDGE_STORAGE_KEY, JSON.stringify(next));
    setForm({ donorName: "", phone: "", city: "Dhaka", category: "BOOKS", itemTitle: "", note: "" });
    onNotify(
      isBn
        ? "আপনার অনুদানের আগ্রহ সংরক্ষিত হয়েছে! (ডোনেশন মডিউল চালু হলে সরাসরি যোগাযোগ করা হবে)"
        : "Your donation pledge is saved! Our team will reach out once the donations module goes live.",
      "success"
    );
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
          {isBn ? "← মার্কেটে ফিরুন" : "← Back to Store"}
        </button>

        {/* হিরো ব্যানার */}
        <div className="page-hero">
          <HeroVideoBackground />
          <span className="hero-eyebrow" style={{ marginBottom: 14 }}>
            <HeartHandshake size={16} />
            <span>
              {isBn ? "বিনামূল্যে শেয়ার ও মানবিক সহায়তা" : "Free Sharing & Social Impact"}
            </span>
          </span>
          <h1>
            {isBn
              ? "আপনার একটি অপ্রয়োজনীয় জিনিস, কারও বড় প্রয়োজন"
              : "One Usable Item You Share Can Change Someone's Day"}
          </h1>
          <p>
            {isBn
              ? "শেয়ারবন্ধন বিশ্বাস করে—অনেক ভালো বই, পরিচ্ছন্ন কাপড় ও প্রয়োজনীয় সামগ্রী অযথা পড়ে থাকে, অথচ অসংখ্য শিক্ষার্থী ও পরিবার সেগুলো কিনতে পারে না। আপনার অনুদান কোনো ফি ছাড়াই সরাসরি প্রয়োজনী মানুষের কাছে পৌঁছে দেওয়াই আমাদের লক্ষ্য।"
              : "Too many usable books, clean clothes, and everyday essentials go unused while families and students struggle to afford them. ShareBondhon's donation initiative keeps giving completely free and matches items with verified recipients across Bangladesh."}
          </p>
        </div>

        {/* ৩ ধাপে কীভাবে কাজ করে */}
        <div className="panel-card">
          <h3>{isBn ? "অনুদান প্রক্রিয়া কীভাবে কাজ করে?" : "How Donation Works"}</h3>
          <div className="mission-grid">
            <div className="mission-pillar">
              <div className="donation-step-num numeric">{fmtDigits(1)}</div>
              <h3>{isBn ? "পণ্যের তথ্য দিন" : "Share Item Details"}</h3>
              <p>
                {isBn
                  ? "কী দান করতে চান, তার বর্তমান অবস্থা ও আপনার এলাকা উল্লেখ করে সংক্ষিপ্ত ফর্মটি পূরণ করুন।"
                  : "List the item name, condition, category, and your city/area through a simple form."}
              </p>
            </div>
            <div className="mission-pillar">
              <div className="donation-step-num numeric">{fmtDigits(2)}</div>
              <h3>{isBn ? "যাচাই ও প্রাপক মিলানো" : "Verification & Matching"}</h3>
              <p>
                {isBn
                  ? "আমাদের মডারেটর ও সহযোগী সংস্থা (NGO) পণ্যের মান যাচাই করে সঠিক প্রাপকের সাথে মিলিয়ে দেয়।"
                  : "Moderators and partner NGOs review usability and match donations with verified recipients."}
              </p>
            </div>
            <div className="mission-pillar">
              <div className="donation-step-num numeric">{fmtDigits(3)}</div>
              <h3>{isBn ? "সঠিক হাতে পৌঁছে দেওয়া" : "Safe Handover"}</h3>
              <p>
                {isBn
                  ? "কোনো প্ল্যাটফর্ম চার্জ ছাড়াই অনুদান পৌঁছে দেওয়া হয়। দাতা সম্পূর্ণ স্বচ্ছতার সাথে আপডেট পাবেন।"
                  : "Items are delivered with zero platform fee for donations and transparent status updates."}
              </p>
            </div>
          </div>
        </div>

        {/* কী কী অনুদান করা যাবে */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <BookOpen size={24} color="#b45309" />
            <h4 style={{ marginTop: 8 }}>{isBn ? "বই ও শিক্ষা উপকরণ" : "Books & Study Gear"}</h4>
            <p style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
              {isBn
                ? "একাডেমিক বই, গল্পের বই, নোটবুক, ব্যাগ ও ক্যালকুলেটর।"
                : "Textbooks, story books, notebooks, bags, and calculators."}
            </p>
          </div>
          <div className="kpi-card">
            <Shirt size={24} color="#7e22ce" />
            <h4 style={{ marginTop: 8 }}>{isBn ? "পরিচ্ছন্ন কাপড়" : "Clean Clothing"}</h4>
            <p style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
              {isBn
                ? "ধোয়া ও পরিধানযোগ্য শিশু, নারী ও পুরুষের পোশাক ও শীতবস্ত্র।"
                : "Washed, wearable clothes and winter wear for all ages."}
            </p>
          </div>
          <div className="kpi-card">
            <Gift size={24} color="#15803d" />
            <h4 style={{ marginTop: 8 }}>{isBn ? "দৈনন্দিন সামগ্রী" : "Daily Essentials"}</h4>
            <p style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
              {isBn
                ? "সচল স্টাডি ল্যাম্প, রান্নাঘরের জিনিস বা প্রয়োজনীয় গ্যাজেট।"
                : "Working study lamps, household tools, and student items."}
            </p>
          </div>
          <div className="kpi-card">
            <Pill size={24} color="#0369a1" />
            <h4 style={{ marginTop: 8 }}>{isBn ? "নিরাপদ ওষুধ সহায়তা" : "Compliant Medicine"}</h4>
            <p style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
              {isBn
                ? "শুধুমাত্র সিল করা, মেয়াদযুক্ত এবং অনুমোদিত ফার্মেসির তদারকিতে।"
                : "Sealed, non-expired medicines handled strictly with oversight."}
            </p>
          </div>
        </div>

        {/* ওষুধ নিরাপত্তা সতর্কতা */}
        <div
          className="form-error"
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: "14px 16px",
            marginBottom: 22,
          }}
        >
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{isBn ? "গুরুত্বপূর্ণ নিরাপত্তা নির্দেশনা:" : "Important Safety Notice:"}</strong>{" "}
            {isBn
              ? "মেয়াদোত্তীর্ণ, খোলা প্যাকেট বা অসঠিকভাবে সংরক্ষিত কোনো ওষুধ অনুদান বা বিক্রয়ের জন্য কখনোই গ্রহণ করা হয় না।"
              : "Expired, opened, or improperly stored medicines are strictly prohibited from donation or resale."}
          </div>
        </div>

        {/* অনুদান আগ্রহ ফর্ম (Preview / Local Pledge) */}
        <div className="form-grid">
          <form onSubmit={handleSubmit} className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={18} color="var(--color-cta)" />
              <span>
                {isBn ? "অনুদানের আগ্রহ জানান (Preview Form)" : "Submit a Donation Pledge (Preview)"}
              </span>
            </h3>
            <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: 14 }}>
              {isBn
                ? "ভবিষ্যতের dedicated 'donations' ব্যাকএন্ড মডিউল চালু হওয়ার আগ পর্যন্ত এই ফর্মটি আপনার ব্রাউজারে ডেমো হিসেবে সংরক্ষণ হবে।"
                : "Until the dedicated backend `donations` app launches, pledges submitted here are stored locally as a preview."}
            </p>
            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "আপনার নাম *" : "Your name *"}</label>
                <input
                  required
                  value={form.donorName}
                  onChange={(e) => setForm({ ...form, donorName: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>{isBn ? "ফোন নম্বর *" : "Phone *"}</label>
                <BdPhoneInput
                  required
                  value={form.phone}
                  onChange={(val) => setForm({ ...form, phone: val })}
                />
              </div>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "শহর / জেলা" : "City / District"}</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>{isBn ? "ক্যাটাগরি" : "Category"}</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="BOOKS">{isBn ? "বই" : "Books"}</option>
                  <option value="CLOTHES">{isBn ? "কাপড়" : "Clothes"}</option>
                  <option value="ESSENTIALS">{isBn ? "নিত্যপ্রয়োজনীয়" : "Essentials"}</option>
                  <option value="MEDICINE">{isBn ? "মেয়াদযুক্ত ওষুধ" : "Sealed Medicine"}</option>
                </select>
              </div>
            </div>
            <div className="form-field">
              <label>{isBn ? "কী দান করতে চান? *" : "Item title *"}</label>
              <input
                required
                value={form.itemTitle}
                onChange={(e) => setForm({ ...form, itemTitle: e.target.value })}
                placeholder={isBn ? "যেমন: ১০টি HSC পদার্থবিজ্ঞান বই" : "e.g. 5 academic textbooks"}
              />
            </div>
            <div className="form-field">
              <label>{isBn ? "অবস্থা / নোট" : "Condition / notes"}</label>
              <textarea
                rows={2}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </div>
            <button type="submit" className="btn-cta">
              <HeartHandshake size={18} />
              <span>{isBn ? "অনুদান আগ্রহ জমা দিন" : "Save Donation Pledge"}</span>
            </button>
          </form>

          <div className="panel-card">
            <h3>{isBn ? "সাম্প্রতিক অনুদান অঙ্গীকারসমূহ" : "Your Saved Donation Pledges"}</h3>
            {pledges.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                {isBn
                  ? "আপনি এখনো কোনো অনুদান আগ্রহ জমা দেননি। বাম পাশের ফর্মটি দিয়ে প্রথম শেয়ার শুরু করুন।"
                  : "No saved pledges yet. Use the form on the left to submit your first pledge."}
              </p>
            ) : (
              <div className="list-stack">
                {pledges.map((p) => (
                  <div key={p.id} className="list-row-card">
                    <div>
                      <strong>{p.itemTitle}</strong>
                      <div style={{ fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                        {p.donorName} · {p.city} · {p.category} ({p.createdAt})
                      </div>
                    </div>
                    <span className="status-pill pending">{isBn ? "সংরক্ষিত" : "Saved"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
