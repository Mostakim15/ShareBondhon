import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import { useLang } from "../context/LanguageContext";
import BdPhoneInput from "../components/BdPhoneInput";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { unwrapList } from "../services/apiClient";
import { addressesApi, shippingApi } from "../services/endpoints";

const DEFAULT_RATES = [
  { zone: "INSIDE_DHAKA", label_en: "Inside Dhaka", label_bn: "ঢাকার ভেতরে", charge: "80.00" },
  { zone: "OUTSIDE_DHAKA", label_en: "Outside Dhaka", label_bn: "ঢাকার বাইরে", charge: "120.00" },
];

// দারাজ-স্টাইল ডেডিকেটেড ফুল কার্ট ও চেকআউট পেজ (/cart)
// ২ কলাম: বামে বিক্রেতা অনুযায়ী পণ্যের তালিকা, ডানে Order Summary + Inside/Outside Dhaka শিপিং সিলেক্টর
export default function CartPage({
  items,
  isAuthenticated,
  onUpdateQty,
  onRemoveItem,
  onConfirmOrder,
  onOpenLogin,
  onGoToStore,
  onGoToAddresses,
  onNotify,
}) {
  const { lang, t, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [shippingRates, setShippingRates] = useState(DEFAULT_RATES);
  const [selectedZone, setSelectedZone] = useState("INSIDE_DHAKA");
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState("");
  const [addrForm, setAddrForm] = useState({
    full_name: "",
    phone: "",
    division: "Dhaka",
    district: "Dhaka",
    area: "",
    street_address: "",
    address_type: "HOME",
    is_default: true,
  });

  // Live shipping charges set by Manager
  useEffect(() => {
    shippingApi
      .rates()
      .then((res) => {
        const list = unwrapList(res);
        if (list.length) setShippingRates(list);
      })
      .catch(() => setShippingRates(DEFAULT_RATES));
  }, []);

  // Load saved customer addresses when logged in
  useEffect(() => {
    if (!isAuthenticated) {
      setAddresses([]);
      setSelectedAddressId("");
      return;
    }
    addressesApi
      .list()
      .then((res) => {
        const list = unwrapList(res);
        setAddresses(list);
        const def = list.find((a) => a.is_default) || list[0];
        if (def) setSelectedAddressId(def.id);
      })
      .catch(() => setAddresses([]));
  }, [isAuthenticated]);

  // Group items by seller shop (Daraz multi-vendor style)
  const groupedBySeller = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const shop = item.sellerName || tr("শেয়ারবন্ধন বিক্রেতা", "ShareBondhon Seller");
      if (!map.has(shop)) map.set(shop, []);
      map.get(shop).push(item);
    }
    return Array.from(map.entries());
  }, [items, isBn]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const uniqueSellers = groupedBySeller.length;
  const activeRate =
    shippingRates.find((r) => r.zone === selectedZone) || shippingRates[0] || DEFAULT_RATES[0];
  const zoneFee = Number(activeRate?.charge ?? 80);
  const shippingFee = uniqueSellers > 0 ? uniqueSellers * zoneFee : 0;
  const grandTotal = subtotal + shippingFee;

  const handleSaveInlineAddress = async (e) => {
    e.preventDefault();
    setAddrError("");
    setSavingAddr(true);
    try {
      const created = await addressesApi.create(addrForm);
      const list = unwrapList(await addressesApi.list());
      setAddresses(list);
      setSelectedAddressId(created?.id || list[0]?.id || "");
      setShowAddrForm(false);
      setAddrForm({
        full_name: "",
        phone: "",
        division: "Dhaka",
        district: "Dhaka",
        area: "",
        street_address: "",
        address_type: "HOME",
        is_default: false,
      });
      onNotify?.(
        tr(
          "ঠিকানা যোগ হয়েছে এবং আপনার প্রোফাইলে সংরক্ষিত হয়েছে!",
          "Address added and saved to your profile!"
        ),
        "success"
      );
    } catch (err) {
      setAddrError(err.message);
    } finally {
      setSavingAddr(false);
    }
  };

  const handleCheckout = async () => {
    if (!isAuthenticated) {
      onOpenLogin();
      return;
    }
    if (!selectedAddressId) {
      setShowAddrForm(true);
      onNotify?.(
        tr("চেকআউট করতে নিচে ডেলিভারি ঠিকানা যোগ করুন।", "Please add your delivery address below to continue."),
        "info"
      );
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmOrder(selectedAddressId, selectedZone);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel-page">
      {submitting && (
        <ShareBondhonLoader
          overlay
          message={tr("অর্ডার কনফার্ম হচ্ছে...", "Confirming your order...")}
          subtitle={tr(
            "দয়া করে পেজটি বন্ধ করবেন না",
            "Please do not close this page"
          )}
        />
      )}
      <div className="container" style={{ maxWidth: 1140 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
          <button type="button" className="auth-back-btn" onClick={onGoToStore}>
            <ArrowLeft size={16} />
            <span>{tr("কেনাকাটা চালিয়ে যান", "Continue Shopping")}</span>
          </button>
          <h1 className="panel-title" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <ShoppingBag size={24} color="var(--color-primary)" />
            <span>
              {t.yourCart} ({fmtDigits(items.length)})
            </span>
          </h1>
        </div>

        {items.length === 0 ? (
          <div className="panel-card empty-state" style={{ padding: "56px 24px" }}>
            <ShoppingBag size={48} strokeWidth={1.5} color="var(--color-primary)" />
            <h3 style={{ marginTop: 12 }}>{t.emptyCartTitle}</h3>
            <p style={{ marginBottom: 18 }}>{t.emptyCartDesc}</p>
            <button type="button" className="btn-cta" onClick={onGoToStore}>
              {tr("স্টোরে ঘুরে আসুন", "Browse Store")}
            </button>
          </div>
        ) : (
          <div className="cart-page-grid">
            {/* বাম কলাম: বিক্রেতা অনুযায়ী পণ্যের তালিকা */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {groupedBySeller.map(([shopName, shopItems]) => (
                <div key={shopName} className="panel-card" style={{ marginBottom: 0, padding: "14px 18px" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      paddingBottom: 10,
                      marginBottom: 12,
                      borderBottom: "1px solid var(--color-border)",
                      fontWeight: 700,
                      color: "var(--color-primary-dark)",
                    }}
                  >
                    <Store size={16} />
                    <span>{shopName}</span>
                    <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)", fontWeight: 500, marginLeft: "auto" }}>
                      {tr(
                        `ডেলিভারি: ${fmtMoney(zoneFee)}`,
                        `Shipping: ${fmtMoney(zoneFee)}`
                      )}
                    </span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {shopItems.map((item) => (
                      <div key={item.id} className="cart-page-item-row">
                        <div className="cart-page-thumb">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.title} />
                          ) : (
                            <ShoppingBag size={24} color="var(--color-primary)" />
                          )}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: "0.96rem", marginBottom: 2 }}>
                            {item.title}
                          </div>
                          <div className="numeric" style={{ fontSize: "0.84rem", color: "var(--color-text-subtle)" }}>
                            {tr("একক মূল্য:", "Unit:")} {fmtMoney(item.price)}
                          </div>
                        </div>

                        <div className="cart-page-item-actions">
                          <div className="qty-control">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="qty-value numeric">{fmtDigits(item.quantity)}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <div className="numeric" style={{ fontWeight: 800, color: "var(--color-primary-dark)", minWidth: 74, textAlign: "right" }}>
                            {fmtMoney(item.price * item.quantity)}
                          </div>

                          <button
                            type="button"
                            className="remove-item-btn"
                            onClick={() => onRemoveItem(item.id)}
                            title={tr("বাদ দিন", "Remove item")}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* ডান কলাম: Order Summary + Shipping Zone (Inside / Outside Dhaka) */}
            <aside className="panel-card cart-summary-card">
              <h3 style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 7 }}>
                <Truck size={18} color="var(--color-primary)" />
                <span>{tr("অর্ডার সারাংশ", "Order Summary")}</span>
              </h3>

              {/* Shipping Zone Selector */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: "0.86rem", fontWeight: 700, marginBottom: 8 }}>
                  {tr("ডেলিভারি এলাকা নির্বাচন করুন", "Select Delivery Area")}
                </div>
                <div className="shipping-zone-grid">
                  {shippingRates.map((rate) => {
                    const active = selectedZone === rate.zone;
                    return (
                      <button
                        key={rate.zone}
                        type="button"
                        className={`shipping-zone-btn ${active ? "active" : ""}`}
                        onClick={() => setSelectedZone(rate.zone)}
                      >
                        <span className="shipping-zone-radio" />
                        <span style={{ flex: 1, textAlign: "left" }}>
                          <strong style={{ display: "block", fontSize: "0.88rem" }}>
                            {isBn ? rate.label_bn : rate.label_en}
                          </strong>
                          <span style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>
                            {rate.zone === "INSIDE_DHAKA"
                              ? tr("১–২ কার্যদিবস", "1–2 business days")
                              : tr("৩–৫ কার্যদিবস", "3–5 business days")}
                          </span>
                        </span>
                        <strong className="numeric" style={{ color: "var(--color-primary-dark)", fontSize: "0.95rem" }}>
                          {fmtMoney(rate.charge)}
                        </strong>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Address Selector */}
              {isAuthenticated && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontSize: "0.86rem", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <MapPin size={14} /> {t.deliveryAddress}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddrError("");
                        setShowAddrForm((prev) => !prev);
                      }}
                      style={{ border: "none", background: "none", color: "var(--color-primary)", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}
                    >
                      {showAddrForm ? tr("বন্ধ করুন", "Cancel") : t.addAddress}
                    </button>
                  </div>
                  {showAddrForm && (
                    <form
                      onSubmit={handleSaveInlineAddress}
                      style={{
                        background: "var(--color-bg)",
                        border: "1px solid var(--color-border-strong)",
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 10,
                      }}
                    >
                      {addrError && <div className="form-error" style={{ marginBottom: 8 }}>{addrError}</div>}
                      <div className="form-field" style={{ marginBottom: 8 }}>
                        <label style={{ fontSize: "0.78rem" }}>{tr("প্রাপকের নাম *", "Full Name *")}</label>
                        <input
                          required
                          value={addrForm.full_name}
                          onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                          placeholder={tr("আপনার নাম", "Your full name")}
                          style={{ height: 36 }}
                        />
                      </div>
                      <div className="form-field" style={{ marginBottom: 8 }}>
                        <label style={{ fontSize: "0.78rem" }}>{tr("ফোন নম্বর *", "Phone *")}</label>
                        <BdPhoneInput
                          required
                          value={addrForm.phone}
                          onChange={(val) => setAddrForm({ ...addrForm, phone: val })}
                          style={{ "--bd-phone-h": "36px" }}
                        />
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
                        <div className="form-field" style={{ marginBottom: 0 }}>
                          <label style={{ fontSize: "0.78rem" }}>{tr("জেলা *", "District *")}</label>
                          <input
                            required
                            value={addrForm.district}
                            onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                            style={{ height: 36 }}
                          />
                        </div>
                        <div className="form-field" style={{ marginBottom: 0 }}>
                          <label style={{ fontSize: "0.78rem" }}>{tr("এলাকা", "Area")}</label>
                          <input
                            value={addrForm.area}
                            onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                            placeholder={tr("যেমন: মিরপুর-১০", "e.g. Mirpur-10")}
                            style={{ height: 36 }}
                          />
                        </div>
                      </div>
                      <div className="form-field" style={{ marginBottom: 10 }}>
                        <label style={{ fontSize: "0.78rem" }}>{tr("বিস্তারিত ঠিকানা *", "Street Address *")}</label>
                        <input
                          required
                          value={addrForm.street_address}
                          onChange={(e) => setAddrForm({ ...addrForm, street_address: e.target.value })}
                          placeholder={tr("বাসা/রোড নম্বর", "House / Road / Flat")}
                          style={{ height: 36 }}
                        />
                      </div>
                      <button type="submit" className="btn-primary" style={{ width: "100%", height: 36 }} disabled={savingAddr}>
                        {savingAddr
                          ? tr("সংরক্ষণ হচ্ছে...", "Saving...")
                          : tr("ঠিকানা সংরক্ষণ করুন", "Save Address")}
                      </button>
                    </form>
                  )}
                  {addresses.length > 0 ? (
                    <select
                      className="address-select"
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                    >
                      {addresses.map((addr) => (
                        <option key={addr.id} value={addr.id}>
                          {addr.full_name} — {addr.district} ({addr.street_address})
                        </option>
                      ))}
                    </select>
                  ) : !showAddrForm ? (
                    <p
                      onClick={() => setShowAddrForm(true)}
                      style={{ fontSize: "0.82rem", color: "#b45309", background: "#fef3c7", padding: "8px 10px", borderRadius: 8, cursor: "pointer" }}
                    >
                      {t.needAddress}
                    </p>
                  ) : null}
                </div>
              )}

              <div className="summary-row">
                <span>{t.subtotal}</span>
                <span className="numeric">{fmtMoney(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>
                  {tr("ডেলিভারি চার্জ", "Shipping Fee")} ({isBn ? activeRate?.label_bn : activeRate?.label_en} × {fmtDigits(uniqueSellers)})
                </span>
                <span className="numeric">{fmtMoney(shippingFee)}</span>
              </div>
              <div className="summary-row total">
                <span>{t.grandTotal}</span>
                <span className="numeric">{fmtMoney(grandTotal)}</span>
              </div>

              <button
                type="button"
                className="checkout-btn"
                disabled={submitting}
                onClick={handleCheckout}
              >
                <CheckCircle2 size={18} />
                <span>
                  {!isAuthenticated
                    ? t.loginToOrder
                    : submitting
                      ? t.creatingOrder
                      : tr(`অর্ডার কনফার্ম করুন (${fmtMoney(grandTotal)})`, `Proceed to Checkout (${fmtMoney(grandTotal)})`)}
                </span>
              </button>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
