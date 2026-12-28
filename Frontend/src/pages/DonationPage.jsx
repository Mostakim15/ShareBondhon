import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BookOpen,
  CheckCircle2,
  Gift,
  HeartHandshake,
  MapPin,
  Package,
  Pill,
  Shirt,
} from "lucide-react";
import BdPhoneInput from "../components/BdPhoneInput";
import HeroVideoBackground from "../components/HeroVideoBackground";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { dashboardApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

const PURPOSES = [
  { key: "MEDICINE_FUND", bn: "ওষুধ সহায়তা ফান্ড", en: "Medicine Support Fund" },
  { key: "EDUCATION_BOOKS", bn: "বই ও শিক্ষা সহায়তা", en: "Books & Education" },
  { key: "WINTER_CLOTHES", bn: "কাপড় ও শীতবস্ত্র", en: "Clothing & Winter Relief" },
  { key: "EMERGENCY_RELIEF", bn: "জরুরি মানবিক সহায়তা", en: "Emergency Relief" },
  { key: "GENERAL_WELFARE", bn: "সাধারণ সামাজিক কল্যাণ", en: "General Social Welfare" },
];

const QUICK_AMOUNTS = [100, 500, 1000, 5000];

// অনুদান (Donation) পেজ — টাকা অনুদান (উদ্দেশ্য ও বার্তাসহ) এবং পণ্য/বাল্ক অনুদান (বাধ্যতামূলক পিকআপ ঠিকানাসহ)
export default function DonationPage({ onNotify, onNavigate }) {
  const { isAuthenticated, user } = useAuth();
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [mode, setMode] = useState("MONEY"); // "MONEY" | "PRODUCT"
  const [submitting, setSubmitting] = useState(false);
  const [lastRef, setLastRef] = useState(null);
  const [myDonations, setMyDonations] = useState([]);

  const [donorName, setDonorName] = useState(user?.customer_profile?.full_name || user?.username || "");
  const [phone, setPhone] = useState(user?.customer_profile?.phone || "");
  const [message, setMessage] = useState("");

  // Money fields
  const [amount, setAmount] = useState("500");
  const [purpose, setPurpose] = useState("GENERAL_WELFARE");
  const [paymentMethod, setPaymentMethod] = useState("BKASH");
  const [txRef, setTxRef] = useState("");

  // Product / Bulk fields
  const [itemCategory, setItemCategory] = useState("BOOKS");
  const [itemTitle, setItemTitle] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [condition, setCondition] = useState("GOOD");
  const [pickupAddress, setPickupAddress] = useState("");

  const loadMyDonations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await dashboardApi.myDonations();
      setMyDonations(res?.results || []);
    } catch {
      setMyDonations([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadMyDonations();
  }, [loadMyDonations]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload =
        mode === "MONEY"
          ? {
              donation_type: "MONEY",
              donor_name: donorName.trim(),
              phone,
              amount: String(Number(amount || 0).toFixed(2)),
              purpose,
              payment_method: paymentMethod,
              transaction_ref: txRef.trim(),
              message: message.trim(),
            }
          : {
              donation_type: "PRODUCT",
              donor_name: donorName.trim(),
              phone,
              item_category: itemCategory,
              item_title: itemTitle.trim(),
              quantity: Math.max(1, Number(quantity || 1)),
              condition,
              pickup_address: pickupAddress.trim(),
              message: message.trim(),
            };

      const created = await dashboardApi.submitDonation(payload);
      setLastRef(created);
      setMessage("");
      setTxRef("");
      setItemTitle("");
      setQuantity("1");
      setPickupAddress("");
      await loadMyDonations();
      onNotify(
        mode === "MONEY"
          ? tr(
              `আপনার ৳${fmtDigits(created.amount)} অনুদানের তথ্য জমা হয়েছে! রেফ: ${created.reference_code}`,
              `Your ৳${created.amount} donation is recorded! Ref: ${created.reference_code}`
            )
          : tr(
              `আপনার পণ্য অনুদানের আবেদন জমা হয়েছে! পিকআপের জন্য যোগাযোগ করা হবে। রেফ: ${created.reference_code}`,
              `Product donation submitted! We will contact you for pickup. Ref: ${created.reference_code}`
            ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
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

        {/* হিরো ব্যানার */}
        <div className="page-hero">
          <HeroVideoBackground />
          <span className="hero-eyebrow" style={{ marginBottom: 14 }}>
            <HeartHandshake size={16} />
            <span>
              {tr("অর্থ ও পণ্য অনুদান — মানবিক শেয়ারবন্ধন", "Money & Bulk Product Donations")}
            </span>
          </span>
          <h1>
            {tr(
              "আপনার সামান্য সহায়তা, কারও জীবনের বড় ভরসা",
              "Your Generosity Reaches Real People Across Bangladesh"
            )}
          </h1>
          <p>
            {tr(
              "আপনি চাইলে নির্দিষ্ট উদ্দেশ্য ও বার্তাসহ সরাসরি টাকা অনুদান দিতে পারেন অথবা বাসা/প্রতিষ্ঠান থেকে বই, কাপড় ও প্রয়োজনীয় পণ্য (১টি বা বাল্ক পরিমাণে) দান করতে পারেন।",
              "Donate money with a specific purpose and message, or share usable items and bulk quantities directly from your home or organization."
            )}
          </p>
        </div>

        {/* ২-ধরনের অনুদান সিলেক্টর ও ফর্ম */}
        <div className="form-grid" style={{ alignItems: "start" }}>
          <form onSubmit={handleSubmit} className="panel-card">
            <h3 style={{ marginBottom: 12 }}>
              {tr("অনুদানের ধরন বেছে নিন", "Choose Donation Type")}
            </h3>

            <div className="form-grid" style={{ gap: 10, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => setMode("MONEY")}
                className={`kyc-tier-card ${mode === "MONEY" ? "is-active" : ""}`}
                style={{ padding: "14px 14px", gap: 6 }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--color-primary-dark)" }}>
                  <Banknote size={19} />
                  <span>{tr("টাকা অনুদান", "Donate Money")}</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                  {tr("উদ্দেশ্য ও বার্তাসহ — পিকআপ ঠিকানা লাগবে না।", "With purpose & message — no pickup address needed.")}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode("PRODUCT")}
                className={`kyc-tier-card ${mode === "PRODUCT" ? "is-active" : ""}`}
                style={{ padding: "14px 14px", gap: 6 }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--color-primary-dark)" }}>
                  <Package size={19} />
                  <span>{tr("পণ্য / বাল্ক অনুদান", "Donate Items / Bulk")}</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                  {tr("বই, কাপড় বা বাল্ক সামগ্রী — পিকআপ ঠিকানা বাধ্যতামূলক।", "Items or bulk quantities — pickup address required.")}
                </div>
              </button>
            </div>

            {lastRef && (
              <div
                style={{
                  background: "#ecfdf5",
                  border: "1px solid #6ee7b7",
                  color: "#065f46",
                  borderRadius: 12,
                  padding: "10px 12px",
                  marginBottom: 14,
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  fontSize: "0.86rem",
                }}
              >
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <span>
                  {tr("ধন্যবাদ! আপনার রেফারেন্স কোড:", "Thank you! Your reference code:")}{" "}
                  <strong className="numeric">{lastRef.reference_code}</strong>
                </span>
              </div>
            )}

            {/* দাতার সাধারণ তথ্য */}
            <div className="form-grid" style={{ gap: 10 }}>
              <div className="form-field">
                <label>{tr("আপনার নাম *", "Your Name *")}</label>
                <input required value={donorName} onChange={(e) => setDonorName(e.target.value)} placeholder={tr("পূর্ণ নাম", "Full name")} />
              </div>
              <div className="form-field">
                <label>{tr("ফোন নম্বর *", "Phone Number *")}</label>
                <BdPhoneInput required value={phone} onChange={setPhone} />
              </div>
            </div>

            {mode === "MONEY" ? (
              <>
                <div className="form-field">
                  <label>{tr("অনুদানের উদ্দেশ্য (Purpose) *", "Donation Purpose *")}</label>
                  <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                    {PURPOSES.map((p) => (
                      <option key={p.key} value={p.key}>{isBn ? p.bn : p.en}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>{tr("পরিমাণ (৳) *", "Amount (৳) *")}</label>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                    {QUICK_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`panel-tab ${Number(amount) === amt ? "active" : ""}`}
                        style={{ height: 34, fontSize: "0.82rem" }}
                        onClick={() => setAmount(String(amt))}
                      >
                        {fmtMoney(amt)}
                      </button>
                    ))}
                  </div>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="500"
                  />
                </div>

                <div className="form-grid" style={{ gap: 10 }}>
                  <div className="form-field">
                    <label>{tr("পেমেন্ট মাধ্যম", "Payment Method")}</label>
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                      <option value="BKASH">bKash</option>
                      <option value="NAGAD">Nagad</option>
                      <option value="BANK">{tr("ব্যাংক ট্রান্সফার", "Bank Transfer")}</option>
                      <option value="CASH">{tr("সরাসরি / ক্যাশ", "Cash / Handover")}</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>{tr("ট্রানজ্যাকশন আইডি (ঐচ্ছিক)", "Transaction ID (Optional)")}</label>
                    <input value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="TrxID..." />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="form-grid" style={{ gap: 10 }}>
                  <div className="form-field">
                    <label>{tr("পণ্যের ক্যাটাগরি", "Item Category")}</label>
                    <select value={itemCategory} onChange={(e) => setItemCategory(e.target.value)}>
                      <option value="BOOKS">{tr("বই ও খাতা", "Books")}</option>
                      <option value="CLOTHES">{tr("কাপড় ও শীতবস্ত্র", "Clothes")}</option>
                      <option value="MEDICINE">{tr("ওষুধ (মেয়াদযুক্ত ও সিলড)", "Medicine (Sealed & Valid)")}</option>
                      <option value="OTHER">{tr("অন্যান্য প্রয়োজনীয় সামগ্রী", "Other Essentials")}</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>{tr("পরিমাণ / সংখ্যা (বাল্ক সমর্থিত) *", "Quantity (Bulk supported) *")}</label>
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="1, 20, 50..."
                    />
                  </div>
                </div>

                <div className="form-grid" style={{ gap: 10 }}>
                  <div className="form-field">
                    <label>{tr("পণ্যের নাম / বিবরণ *", "Item Title *")}</label>
                    <input
                      required
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder={tr("যেমন: ২০টি একাডেমিক বই / ৫০টি শীতের কাপড়", "e.g. 20 textbooks / 50 winter jackets")}
                    />
                  </div>
                  <div className="form-field">
                    <label>{tr("অবস্থা (Condition)", "Condition")}</label>
                    <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                      <option value="NEW">{tr("নতুন", "New")}</option>
                      <option value="GOOD">{tr("ভালো", "Good")}</option>
                      <option value="USED">{tr("ব্যবহৃত (ব্যবহারযোগ্য)", "Used (Usable)")}</option>
                    </select>
                  </div>
                </div>

                <div className="form-field">
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <MapPin size={14} color="var(--color-primary)" />
                    <span>{tr("পিকআপ ঠিকানা * (পণ্য অনুদানের জন্য বাধ্যতামূলক)", "Pickup Address * (Required for product donations)")}</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder={tr("বাসা/অফিস, রোড, এলাকা, জেলা ও ল্যান্ডমার্ক লিখুন", "House/Office, Road, Area, District & landmark")}
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label>
                {mode === "MONEY"
                  ? tr("কী উদ্দেশ্যে দিচ্ছেন / বার্তা (ঐচ্ছিক)", "Purpose Message / Note (Optional)")
                  : tr("অতিরিক্ত নির্দেশনা / সময় (ঐচ্ছিক)", "Pickup Note / Message (Optional)")}
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  mode === "MONEY"
                    ? tr("যেমন: অসহায় শিক্ষার্থীদের বই কেনার জন্য...", "e.g. For students' academic books...")
                    : tr("যেমন: বিকেল ৫টার পর পিকআপ করলে সুবিধা হবে", "e.g. Available for pickup after 5 PM")
                }
              />
            </div>

            <button type="submit" className="btn-cta" style={{ width: "100%" }} disabled={submitting}>
              <Gift size={17} />
              <span>
                {submitting
                  ? tr("জমা হচ্ছে...", "Submitting...")
                  : mode === "MONEY"
                    ? tr(`অনুদান জমা দিন (${fmtMoney(amount || 0)})`, `Submit Money Donation (${fmtMoney(amount || 0)})`)
                    : tr("পণ্য অনুদান ও পিকআপ অনুরোধ পাঠান", "Submit Product Donation & Pickup")}
              </span>
            </button>
          </form>

          {/* ডান কলাম: গাইড + আমার অনুদান ইতিহাস */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="panel-card" style={{ marginBottom: 0 }}>
              <h3>{tr("কী কী দান করতে পারবেন?", "What You Can Donate")}</h3>
              <div className="list-stack" style={{ fontSize: "0.88rem" }}>
                <div className="list-row-card" style={{ background: "#fff" }}>
                  <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                    <Banknote size={17} color="#0f766e" />
                    {tr("টাকা অনুদান (নির্দিষ্ট উদ্দেশ্য ও বার্তাসহ)", "Money Donations (Purpose & Message)")}
                  </span>
                </div>
                <div className="list-row-card" style={{ background: "#fff" }}>
                  <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                    <BookOpen size={17} color="#b45309" />
                    {tr("একাডেমিক ও গল্পের বই (একক বা বাল্ক)", "Academic & Story Books (Single or Bulk)")}
                  </span>
                </div>
                <div className="list-row-card" style={{ background: "#fff" }}>
                  <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                    <Shirt size={17} color="#7e22ce" />
                    {tr("পরিষ্কার কাপড় ও শীতবস্ত্র", "Clean Clothes & Winter Wear")}
                  </span>
                </div>
                <div className="list-row-card" style={{ background: "#fff" }}>
                  <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                    <Pill size={17} color="#0369a1" />
                    {tr("সিলড ও মেয়াদযুক্ত ওষুধ (যাচাই সাপেক্ষে)", "Sealed Valid Medicines (Reviewed)")}
                  </span>
                </div>
              </div>
              <div
                style={{
                  marginTop: 12,
                  padding: "9px 11px",
                  borderRadius: 10,
                  background: "#fffbeb",
                  border: "1px solid #fcd34d",
                  fontSize: "0.79rem",
                  color: "#92400e",
                  display: "flex",
                  gap: 7,
                  alignItems: "flex-start",
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {tr(
                    "টাকা অনুদানে কোনো পিকআপ ঠিকানা লাগবে না। পণ্য/বাল্ক অনুদানে আমাদের টিম সংগ্রহের জন্য অবশ্যই পিকআপ ঠিকানা লাগবে।",
                    "Money donations never require a pickup address. Product/bulk donations require a pickup address so our team can collect them."
                  )}
                </span>
              </div>
            </div>

            {myDonations.length > 0 && (
              <div className="panel-card" style={{ marginBottom: 0 }}>
                <h3 style={{ fontSize: "0.96rem" }}>
                  {tr("আমার অনুদানসমূহ", "My Donations")} ({fmtDigits(myDonations.length)})
                </h3>
                <div className="list-stack">
                  {myDonations.slice(0, 6).map((d) => (
                    <div key={d.id} className="list-row-card" style={{ background: "#fff" }}>
                      <div>
                        <strong className="numeric" style={{ fontSize: "0.86rem" }}>{d.reference_code}</strong>
                        <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                          {d.donation_type === "MONEY"
                            ? `${fmtMoney(d.amount)} · ${d.purpose}`
                            : `${d.item_title} ×${fmtDigits(d.quantity)}`}
                        </div>
                        <div className="numeric" style={{ fontSize: "0.7rem", color: "var(--color-text-subtle)" }}>
                          {fmtDateTime(d.created_at, isBn)}
                        </div>
                      </div>
                      <span className={`status-pill ${d.status.toLowerCase()}`}>{d.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
