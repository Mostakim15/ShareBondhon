import { useEffect, useState } from "react";
import { CheckCircle2, MapPin, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { ENV } from "../config/env";
import { addressesApi } from "../services/endpoints";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";

// ডান দিক থেকে স্লাইড-ওভার কার্ট ড্রয়ার (লাইভ ঠিকানা নির্বাচন ও চেকআউটসহ)
export default function CartDrawer({
  isOpen,
  items,
  isAuthenticated,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onConfirmOrder,
  onOpenLogin,
  onGoToAddresses,
}) {
  const { lang, t, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    addressesApi
      .list()
      .then((res) => {
        const list = unwrapList(res);
        setAddresses(list);
        if (list.length) {
          const def = list.find((a) => a.is_default) || list[0];
          setSelectedAddressId((prev) => prev || def.id);
        }
      })
      .catch(() => setAddresses([]));
  }, [isOpen, isAuthenticated]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const uniqueSellers = new Set(items.map((item) => item.sellerName)).size;
  const deliveryCharge = items.length > 0 ? uniqueSellers * ENV.DEFAULT_SHIPPING_FEE : 0;
  const grandTotal = subtotal + deliveryCharge;

  const handleCheckout = async () => {
    if (!isAuthenticated) {
      onClose();
      onOpenLogin();
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmOrder(selectedAddressId);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr("শপিং কার্ট", "Shopping Cart")}
    >
      <aside className="cart-drawer">
        <div className="drawer-header">
          <h2 className="drawer-title">
            <ShoppingBag size={20} />
            <span>{t.yourCart} ({fmtDigits(items.length)})</span>
          </h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label={tr("কার্ট বন্ধ করুন", "Close cart")}>
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: "40px 16px" }}>
              <ShoppingBag size={36} strokeWidth={1.6} />
              <h3>{t.emptyCartTitle}</h3>
              <p>{t.emptyCartDesc}</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="cart-item-card">
                <div className="cart-item-top">
                  <div>
                    <div className="cart-item-title">{item.title}</div>
                    <div className="cart-item-seller">{item.sellerName}</div>
                  </div>
                  <button
                    type="button"
                    className="remove-item-btn"
                    onClick={() => onRemoveItem(item.id)}
                    title={tr("বাদ দিন", "Remove item")}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="cart-item-bottom">
                  <div className="qty-control">
                    <button type="button" onClick={() => onUpdateQty(item.id, item.quantity - 1)}>
                      <Minus size={14} />
                    </button>
                    <span className="qty-value numeric">{fmtDigits(item.quantity)}</span>
                    <button type="button" onClick={() => onUpdateQty(item.id, item.quantity + 1)}>
                      <Plus size={14} />
                    </button>
                  </div>
                  <strong className="numeric">{fmtMoney(item.price * item.quantity)}</strong>
                </div>
              </div>
            ))
          )}

          {/* ডেলিভারি ঠিকানা নির্বাচন (লগইন থাকলে) */}
          {isAuthenticated && items.length > 0 && (
            <div className="panel-card" style={{ padding: 12, marginBottom: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <strong style={{ fontSize: "0.86rem", display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <MapPin size={14} /> {t.deliveryAddress}
                </strong>
                <button type="button" className="quick-role-btn" onClick={onGoToAddresses}>
                  {t.addAddress}
                </button>
              </div>
              {addresses.length === 0 ? (
                <p style={{ fontSize: "0.82rem", color: "#b91c1c" }}>
                  {t.needAddress}
                </p>
              ) : (
                <select
                  style={{ width: "100%", height: 38, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 8px" }}
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                >
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.full_name} — {a.area ? `${a.area}, ` : ""}{a.district}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <div className="summary-row">
            <span>{t.subtotal}</span>
            <span className="numeric">{fmtMoney(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>
              {t.deliveryCharge} {uniqueSellers > 0 ? `(${fmtDigits(uniqueSellers)} ${t.sellersCount})` : ""}
            </span>
            <span className="numeric">{fmtMoney(deliveryCharge)}</span>
          </div>
          <div className="summary-row total">
            <span>{t.grandTotal}</span>
            <span className="numeric">{fmtMoney(grandTotal)}</span>
          </div>

          <button
            type="button"
            className="checkout-btn"
            disabled={items.length === 0 || submitting || (isAuthenticated && !selectedAddressId)}
            onClick={handleCheckout}
          >
            <CheckCircle2 size={18} />
            <span>
              {!isAuthenticated
                ? t.loginToOrder
                : submitting
                  ? t.creatingOrder
                  : t.confirmOrder}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
