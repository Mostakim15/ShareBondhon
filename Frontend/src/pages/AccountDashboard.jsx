import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Banknote,
  Bell,
  CreditCard,
  Heart,
  KeyRound,
  MapPin,
  MessageSquare,
  Package,
  RotateCcw,
  Star,
  Store,
  Trash2,
  User,
} from "lucide-react";
import AccountRefundsTab from "./AccountRefundsTab";
import BdPhoneInput from "../components/BdPhoneInput";
import ChatInboxPanel from "../components/ChatInboxPanel";
import PasswordInput from "../components/PasswordInput";
import {
  SearchInput,
  SeeMoreBar,
  TimeSortSelect,
  matchSearch,
  sortByTime,
  useListLimits,
  useTimeSort,
} from "../components/ListControls";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { fmtDateTime } from "../utils/format";
import {
  accountsApi,
  addressesApi,
  chatApi,
  complaintsApi,
  notificationsApi,
  ordersApi,
  paymentsApi,
  reviewsApi,
  sellersApi,
  wishlistApi,
} from "../services/endpoints";

export default function AccountDashboard({ onNotify, onNavigate, onRefreshCart }) {
  const { user, isSeller, refreshProfile } = useAuth();
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [tab, setTab] = useState(() => {
    const p = new URLSearchParams(window.location.search).get("tab");
    return p === "chat" ? "chat" : "orders";
  });
  const [chatThreadId, setChatThreadId] = useState(() => {
    try {
      const saved = sessionStorage.getItem("sb_open_chat_thread") || "";
      if (saved) sessionStorage.removeItem("sb_open_chat_thread");
      return saved;
    } catch {
      return "";
    }
  });
  const [loading, setLoading] = useState(false);

  // Data
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState({ items: [] });
  const [complaints, setComplaints] = useState([]);
  const [refundAppeals, setRefundAppeals] = useState([]);
  const [refundOrderId, setRefundOrderId] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [prefs, setPrefs] = useState({ in_app_enabled: true, email_enabled: true, sms_enabled: false });

  // Forms
  const [profileName, setProfileName] = useState(user?.customer_profile?.full_name || "");
  const [profilePhone, setProfilePhone] = useState(user?.customer_profile?.phone || "");
  const [addrForm, setAddrForm] = useState({
    full_name: "",
    phone: "",
    division: "Dhaka",
    district: "Dhaka",
    upazila: "",
    area: "",
    street_address: "",
    postal_code: "",
    address_type: "HOME",
    is_default: false,
  });
  const [complaintForm, setComplaintForm] = useState({
    complaint_type: "DELIVERY_DELAY",
    order: "",
    description: "",
  });
  const [pwForm, setPwForm] = useState({ old_password: "", password: "", password_confirm: "" });
  const [applyForm, setApplyForm] = useState({
    shop_name: "",
    shop_description: "",
    seller_tier: "PRIMARY",
    business_type: "INDIVIDUAL",
    business_address: "",
    nid_number: "",
    verified_phone: "",
    trade_license_number: "",
    tin_number: "",
    drug_license_number: "",
  });
  const [reviewDraft, setReviewDraft] = useState({ order_item: "", rating: 5, comment: "" });
  const [payMethod, setPayMethod] = useState("SSLCOMMERZ");
  const [trackingMap, setTrackingMap] = useState({});
  const [paymentBanner, setPaymentBanner] = useState(null);
  const paymentHandledRef = useRef(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [complaintSearch, setComplaintSearch] = useState("");
  const [notifSearch, setNotifSearch] = useState("");
  const { getLimit, showMore, resetLimit } = useListLimits();
  const { getSort, setSort } = useTimeSort("DESC");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [addrRes, ordRes, wlRes, compRes, notifRes, prefRes, refRes] = await Promise.all([
        addressesApi.list().catch(() => []),
        ordersApi.list().catch(() => []),
        wishlistApi.get().catch(() => ({ items: [] })),
        complaintsApi.myComplaints().catch(() => []),
        notificationsApi.list().catch(() => []),
        notificationsApi.preferences().catch(() => null),
        paymentsApi.myRefundRequests().catch(() => []),
      ]);
      setAddresses(unwrapList(addrRes));
      setOrders(unwrapList(ordRes));
      setWishlist(wlRes || { items: [] });
      setComplaints(unwrapList(compRes));
      setNotifications(unwrapList(notifRes));
      setRefundAppeals(unwrapList(refRes));
      if (prefRes) setPrefs(prefRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle redirect return from SSLCommerz (?payment=success|fail|cancel&tran_id=...&order=...) ONCE
  useEffect(() => {
    if (paymentHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("payment");
    if (!status) return;
    paymentHandledRef.current = true;

    const tranId = params.get("tran_id") || "";
    const orderNo = params.get("order") || "";
    const reason = params.get("reason") || "";
    // Clear query params immediately so refresh / StrictMode never repeats the popup
    window.history.replaceState({}, "", window.location.pathname);

    setTab("orders");
    setPaymentBanner({ status, tranId, orderNo, reason });
    if (status === "success") {
      onNotify(
        isBn
          ? `পেমেন্ট সফল হয়েছে! অর্ডার: ${orderNo || tranId}`
          : `Payment successful! Order: ${orderNo || tranId}`,
        "success"
      );
    } else if (status === "cancel") {
      onNotify(
        isBn
          ? "পেমেন্ট বাতিল হয়েছে। আপনার অর্ডারটি নিচে সংরক্ষিত আছে—চাইলে আবার পেমেন্ট বা COD বেছে নিন।"
          : "Payment cancelled. Your order is saved below — retry online payment or choose COD anytime.",
        "info"
      );
    } else {
      onNotify(
        isBn
          ? `পেমেন্ট ব্যর্থ হয়েছে${reason ? `: ${reason}` : ""}। নিচে থেকে আবার চেষ্টা করুন।`
          : `Payment failed${reason ? `: ${reason}` : ""}. Please retry from your order below.`,
        "info"
      );
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user?.customer_profile) {
      setProfileName(user.customer_profile.full_name || "");
      setProfilePhone(user.customer_profile.phone || "");
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await accountsApi.updateMe({
        customer_profile: { full_name: profileName, phone: profilePhone },
      });
      await refreshProfile();
      onNotify(tr("প্রোফাইল আপডেট হয়েছে!", "Profile updated!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await addressesApi.create(addrForm);
      setAddrForm({ ...addrForm, full_name: "", phone: "", street_address: "", area: "" });
      await loadData();
      onNotify(tr("নতুন ঠিকানা যোগ হয়েছে!", "New address saved!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      await ordersApi.cancel(orderId, "Cancelled by customer from web app.");
      await loadData();
      onNotify(
        tr("অর্ডার বাতিল করা হয়েছে ও স্টক রিলিজ হয়েছে।", "Order cancelled and stock released."),
        "info"
      );
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleInitiatePayment = async (orderId) => {
    try {
      if (payMethod === "SSLCOMMERZ") {
        const res = await paymentsApi.sslcommerzInit(orderId);
        if (res?.gateway_url) {
          onNotify(
            tr(
              "SSLCommerz পেমেন্ট গেটওয়েতে রিডাইরেক্ট হচ্ছে...",
              "Redirecting to SSLCommerz payment gateway..."
            ),
            "info"
          );
          window.location.href = res.gateway_url;
          return;
        }
      }
      await paymentsApi.initiate(orderId, payMethod);
      await loadData();
      onNotify(
        tr(`${payMethod} পেমেন্ট শুরু করা হয়েছে!`, `${payMethod} payment initiated!`),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleMoveToCart = async (itemId) => {
    try {
      await wishlistApi.moveToCart(itemId);
      await loadData();
      if (onRefreshCart) await onRefreshCart();
      onNotify(tr("পণ্যটি কার্টে স্থানান্তর করা হয়েছে!", "Moved item to cart!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await reviewsApi.create(reviewDraft.order_item, Number(reviewDraft.rating), reviewDraft.comment);
      setReviewDraft({ order_item: "", rating: 5, comment: "" });
      onNotify(tr("রিভিউ জমা দেওয়া হয়েছে!", "Review submitted!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleApplySeller = async (e) => {
    e.preventDefault();
    try {
      await sellersApi.apply({
        ...applyForm,
        business_address: applyForm.business_address || null,
      });
      await refreshProfile();
      onNotify(
        tr(
          "বিক্রেতা আবেদন জমা হয়েছে! ম্যানেজার অনুমোদন করলে বিক্রি শুরু করতে পারবেন।",
          "Seller application submitted! You can start selling after manager approval."
        ),
        "success"
      );
      onNavigate("seller");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  return (
    <section className="panel-page">
      <div className="container">
        <div className="panel-header">
          <div>
            <h1 className="panel-title">{tr("আমার অ্যাকাউন্ট", "My Account")}</h1>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
              {user?.email} · {tr("রোল:", "Roles:")}{" "}
              {(user?.roles || []).map((r) => (
                <span key={r} className="role-badge-header" style={{ marginRight: 6 }}>
                  {r}
                </span>
              ))}
            </p>
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            {tr("← মার্কেটে ফিরুন", "← Back to Store")}
          </button>
        </div>

        <div className="panel-tabs">
          {[
            { id: "orders", label: tr(`অর্ডার (${fmtDigits(orders.length)})`, `Orders (${orders.length})`), icon: Package },
            { id: "addresses", label: tr(`ঠিকানা (${fmtDigits(addresses.length)})`, `Addresses (${addresses.length})`), icon: MapPin },
            { id: "wishlist", label: tr(`উইশলিস্ট (${fmtDigits(wishlist.items?.length || 0)})`, `Wishlist (${wishlist.items?.length || 0})`), icon: Heart },
            {
              id: "refunds",
              label: tr(
                `রিফান্ড আবেদন${refundAppeals.filter((r) => r.status === "PENDING").length ? ` (${fmtDigits(refundAppeals.filter((r) => r.status === "PENDING").length)})` : ""}`,
                `Refunds${refundAppeals.filter((r) => r.status === "PENDING").length ? ` (${refundAppeals.filter((r) => r.status === "PENDING").length})` : ""}`
              ),
              icon: RotateCcw,
            },
            { id: "chat", label: tr("মেসেজ / চ্যাট", "Messages"), icon: MessageSquare },
            { id: "complaints", label: tr(`অভিযোগ (${fmtDigits(complaints.length)})`, `Complaints (${complaints.length})`), icon: AlertCircle },
            {
              id: "notifications",
              label: tr(
                `নোটিফিকেশন (${fmtDigits(notifications.filter((n) => !n.is_read).length)})`,
                `Notifications (${notifications.filter((n) => !n.is_read).length})`
              ),
              icon: Bell,
            },
            { id: "profile", label: tr("প্রোফাইল ও পাসওয়ার্ড", "Profile & Password"), icon: User },
            ...(!isSeller ? [{ id: "become_seller", label: tr("বিক্রেতা হোন", "Become a Seller"), icon: Store }] : []),
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`panel-tab ${tab === item.id ? "active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {loading && (
          <ShareBondhonLoader
            size="sm"
            message={tr("ডেটা লোড হচ্ছে...", "Loading data...")}
          />
        )}

        {/* অর্ডার */}
        {tab === "orders" && (
          <div className="panel-card">
            {paymentBanner && (
              <div
                className={paymentBanner.status === "success" ? "panel-card" : "form-error"}
                style={
                  paymentBanner.status === "success"
                    ? { background: "#ecfdf5", borderColor: "#6ee7b7", color: "#065f46", marginBottom: 14 }
                    : { marginBottom: 14 }
                }
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span>
                    {paymentBanner.status === "success"
                      ? tr(
                          `SSLCommerz পেমেন্ট সফল হয়েছে! অর্ডার: ${paymentBanner.orderNo || "—"} · Txn: ${paymentBanner.tranId || "—"}`,
                          `SSLCommerz payment successful! Order: ${paymentBanner.orderNo || "—"} · Txn: ${paymentBanner.tranId || "—"}`
                        )
                      : paymentBanner.status === "cancel"
                        ? tr(
                            `পেমেন্ট বাতিল হয়েছে। আপনার অর্ডারটি${paymentBanner.orderNo ? ` (${paymentBanner.orderNo})` : ""} এখানে সংরক্ষিত আছে — নিচের বাটনে ক্লিক করে আবার পেমেন্ট অথবা COD নিশ্চিত করতে পারবেন।`,
                            `Payment cancelled. Your order${paymentBanner.orderNo ? ` (${paymentBanner.orderNo})` : ""} is saved below — click Pay Now or Confirm COD anytime.`
                          )
                        : tr(
                            `SSLCommerz পেমেন্ট ব্যর্থ হয়েছে${paymentBanner.reason ? ` (${paymentBanner.reason})` : ""}।`,
                            `SSLCommerz payment failed${paymentBanner.reason ? ` (${paymentBanner.reason})` : ""}.`
                          )}
                  </span>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ height: 28, fontSize: "0.75rem" }}
                    onClick={() => setPaymentBanner(null)}
                  >
                    {tr("বন্ধ", "Dismiss")}
                  </button>
                </div>
              </div>
            )}
            <div style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 10 }}>{tr("আমার অর্ডারসমূহ", "My Orders")}</h3>

              {/* ২টি সহজ পেমেন্ট অপশন কার্ড: Pay Now vs Cash on Delivery */}
              <div className="payment-choice-grid">
                <button
                  type="button"
                  className={`payment-choice-card ${payMethod === "SSLCOMMERZ" ? "active" : ""}`}
                  onClick={() => setPayMethod("SSLCOMMERZ")}
                >
                  <span className="payment-choice-icon online">
                    <CreditCard size={20} />
                  </span>
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <strong style={{ display: "block", fontSize: "0.94rem" }}>
                      {tr("এখনই পেমেন্ট করুন", "Pay Online Now")}
                    </strong>
                    <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                      {tr(
                        "SSLCommerz — কার্ড, বিকাশ, নগদ ও নেট ব্যাংকিং",
                        "SSLCommerz — Card, bKash, Nagad & Net Banking"
                      )}
                    </span>
                  </span>
                  <span className="shipping-zone-radio" />
                </button>

                <button
                  type="button"
                  className={`payment-choice-card cod ${payMethod === "COD" ? "active" : ""}`}
                  onClick={() => setPayMethod("COD")}
                >
                  <span className="payment-choice-icon cod">
                    <Banknote size={20} />
                  </span>
                  <span style={{ flex: 1, textAlign: "left" }}>
                    <strong style={{ display: "block", fontSize: "0.94rem" }}>
                      {tr("ক্যাশ অন ডেলিভারি (COD)", "Cash on Delivery (COD)")}
                    </strong>
                    <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                      {tr(
                        "পণ্য হাতে পেয়ে ডেলিভারি ম্যানের কাছে পরিশোধ",
                        "Pay in cash when your parcel arrives"
                      )}
                    </span>
                  </span>
                  <span className="shipping-zone-radio" />
                </button>
              </div>

              <div
                className={`payment-choice-note ${payMethod === "COD" ? "cod" : "online"}`}
              >
                {payMethod === "SSLCOMMERZ" ? (
                  <>
                    <CreditCard size={16} />
                    <span>
                      {tr(
                        "নিচের যেকোনো 'UNPAID' অর্ডারে 'এখনই পেমেন্ট করুন' ক্লিক করলে নিরাপদ SSLCommerz পেমেন্ট পেজে নিয়ে যাবে।",
                        "Click 'Pay Now' on any UNPAID order below to complete payment securely via SSLCommerz."
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <Banknote size={16} />
                    <span>
                      {tr(
                        "আপনি ক্যাশ অন ডেলিভারি বেছে নিয়েছেন — 'COD নিশ্চিত করুন' ক্লিক করলে এখন কোনো টাকা কাটা হবে না, পণ্য হাতে পেয়ে পরিশোধ করবেন।",
                        "Cash on Delivery selected — click 'Confirm COD' below and pay only when your parcel is delivered."
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
            {orders.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)" }}>
                {tr("এখনো কোনো অর্ডার নেই।", "You have not placed any orders yet.")}
              </p>
            ) : (() => {
              const filteredOrders = sortByTime(
                orders.filter((ord) =>
                  matchSearch(orderSearch, [
                    ord.order_number,
                    ord.order_status,
                    ord.payment_status,
                    ord.grand_total,
                    ...(ord.seller_orders || []).map((so) => so.shop_name),
                  ])
                ),
                getSort("acct_orders")
              );
              const orderLimit = getLimit("acct_orders");
              return (
              <>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
                <SearchInput
                  value={orderSearch}
                  onChange={setOrderSearch}
                  placeholder={tr("অর্ডার #, দোকান বা স্ট্যাটাস খুঁজুন...", "Search order #, shop, or status...")}
                />
                <TimeSortSelect
                  value={getSort("acct_orders")}
                  onChange={(v) => setSort("acct_orders", v)}
                  isBn={isBn}
                />
              </div>
              <div className="list-stack">
                {filteredOrders.slice(0, orderLimit).map((ord) => (
                  <div key={ord.id} className="panel-card" style={{ marginBottom: 0, background: "var(--color-bg)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <strong className="numeric">{ord.order_number}</strong>
                        <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                          {tr("মোট:", "Total:")} <strong className="numeric">{fmtMoney(ord.grand_total)}</strong> · {tr("ডেলিভারি:", "Delivery:")} {fmtMoney(ord.shipping_total)}
                        </div>
                        {ord.created_at && (
                          <div className="numeric" style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>
                            {tr("অর্ডার তারিখ:", "Ordered:")} {fmtDateTime(ord.created_at, isBn)}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <span className={`status-pill ${ord.order_status.toLowerCase()}`}>{ord.order_status}</span>
                        <span className={`status-pill ${ord.payment_status.toLowerCase()}`}>{ord.payment_status}</span>
                        {["UNPAID", "PENDING", "FAILED"].includes(ord.payment_status) && ord.order_status !== "CANCELLED" && (
                          <button
                            type="button"
                            className={payMethod === "COD" ? "btn-cta" : "btn-primary"}
                            style={{ height: 34, fontSize: "0.8rem", padding: "0 14px" }}
                            onClick={() => handleInitiatePayment(ord.id)}
                          >
                            {payMethod === "COD" ? (
                              <>
                                <Banknote size={14} />
                                <span>{tr("COD নিশ্চিত করুন", "Confirm COD")}</span>
                              </>
                            ) : (
                              <>
                                <CreditCard size={14} />
                                <span>
                                  {tr(
                                    `এখনই পেমেন্ট (${fmtMoney(ord.grand_total)})`,
                                    `Pay Now (${fmtMoney(ord.grand_total)})`
                                  )}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                        {!["DELIVERED", "CANCELLED"].includes(ord.order_status) && (
                          <button type="button" className="btn-danger" style={{ height: 32, fontSize: "0.8rem" }} onClick={() => handleCancelOrder(ord.id)}>
                            {tr("বাতিল", "Cancel")}
                          </button>
                        )}
                        {ord.order_status === "DELIVERED" && ord.payment_status === "PAID" && (
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ height: 32, fontSize: "0.8rem", borderColor: "#fdba74", color: "#9a3412" }}
                            onClick={() => {
                              setRefundOrderId(ord.id);
                              setTab("refunds");
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            <RotateCcw size={13} /> {tr("রিফান্ড আবেদন", "Request Refund")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ height: 32, fontSize: "0.8rem" }}
                          onClick={async () => {
                            try {
                              const trData = await ordersApi.tracking(ord.id);
                              setTrackingMap((prev) => ({ ...prev, [ord.id]: trData }));
                            } catch (err) {
                              onNotify(err.message, "info");
                            }
                          }}
                        >
                          {tr("ট্র্যাকিং", "Tracking")}
                        </button>
                      </div>
                    </div>
                    {trackingMap[ord.id] && (
                      <div className="demo-hint" style={{ marginTop: 10 }}>
                        <div style={{ marginBottom: 6 }}>
                          <strong>{tr("ট্র্যাকিং স্ট্যাটাস", "Tracking Status")} ({trackingMap[ord.id].order_status}):</strong>{" "}
                          {(trackingMap[ord.id].history || [])
                            .map(
                              (h) =>
                                `${h.new_status}${h.note ? ` (${h.note})` : ""}${h.created_at ? ` [${fmtDateTime(h.created_at, isBn)}]` : ""}`
                            )
                            .join(" → ") || tr("কোনো আপডেট নেই", "No status updates yet")}
                        </div>
                        {(trackingMap[ord.id].shipments || []).length > 0 ? (
                          (trackingMap[ord.id].shipments || []).map((sh) => (
                            <div
                              key={sh.id}
                              style={{
                                marginTop: 6,
                                padding: "8px 10px",
                                borderRadius: 8,
                                background: "#fff",
                                border: "1px solid #cbd5e1",
                                fontSize: "0.82rem",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                                <span>
                                  <strong>{sh.courier_name}</strong> · #{sh.tracking_number}
                                  {sh.shop_name ? ` (${sh.shop_name})` : ""}
                                </span>
                                <span className={`status-pill ${String(sh.shipment_status || "").toLowerCase()}`}>
                                  {sh.shipment_status}
                                </span>
                              </div>
                              {sh.tracking_url && (
                                <a
                                  href={sh.tracking_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ display: "inline-block", marginTop: 4, color: "#0f766e", fontWeight: 600 }}
                                >
                                  {tr("কুরিয়ার লাইভ ট্র্যাক করুন →", "Track on Courier Site →")}
                                </a>
                              )}
                              {(sh.tracking_events || []).length > 0 && (
                                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                                  {sh.tracking_events.map((ev) => (
                                    <li key={ev.id}>
                                      <strong>{ev.status}</strong>
                                      {ev.location ? ` — ${ev.location}` : ""}
                                      {ev.description ? ` (${ev.description})` : ""}{" "}
                                      <span className="numeric" style={{ color: "#64748b", fontSize: "0.75rem" }}>
                                        [{fmtDateTime(ev.event_time, isBn)}]
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))
                        ) : (
                          <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                            {tr(
                              "কুরিয়ার বুকিং সম্পন্ন হলে এখানে লাইভ ট্র্যাকিং নম্বর ও আপডেট দেখা যাবে।",
                              "Live courier tracking number and updates will appear here once booked."
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {ord.seller_orders?.map((so) => (
                      <div key={so.id} style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--color-border)", fontSize: "0.86rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <div>
                            <strong>{so.shop_name}</strong> · {tr("সাব-মোট:", "Subtotal:")} {fmtMoney(so.subtotal)}
                            {so.shipments?.[0]?.tracking_number && (
                              <span style={{ marginLeft: 8, fontSize: "0.76rem", color: "#0f766e" }}>
                                ({so.shipments[0].courier_name}: #{so.shipments[0].tracking_number} · {so.shipments[0].shipment_status})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ height: 28, fontSize: "0.74rem", padding: "0 10px" }}
                            onClick={async () => {
                              try {
                                const th = await chatApi.openThread({
                                  seller_id: so.seller,
                                  order_id: ord.id,
                                });
                                setChatThreadId(th.id);
                                setTab("chat");
                              } catch (err) {
                                onNotify(err.message, "error");
                              }
                            }}
                          >
                            <MessageSquare size={12} /> {tr("চ্যাট", "Chat Seller")}
                          </button>
                        </div>
                        {so.items?.map((it) => (
                          <div key={it.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                            <span>• {it.product_title} × {fmtDigits(it.quantity)} ({fmtMoney(it.subtotal)})</span>
                            {ord.order_status === "DELIVERED" && (
                              <button
                                type="button"
                                className="btn-outline"
                                style={{ height: 28, fontSize: "0.75rem" }}
                                onClick={() => setReviewDraft({ order_item: it.id, rating: 5, comment: "" })}
                              >
                                <Star size={12} /> {tr("রিভিউ", "Review")}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <SeeMoreBar
                total={filteredOrders.length}
                visible={orderLimit}
                onMore={() => showMore("acct_orders")}
                onReset={() => resetLimit("acct_orders")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
              );
            })()}

            {reviewDraft.order_item && (
              <form onSubmit={handleSubmitReview} className="panel-card" style={{ marginTop: 16 }}>
                <h3>{tr("ভেরিফায়েড পারচেজ রিভিউ লিখুন", "Write a Verified Purchase Review")}</h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label>{tr("রেটিং (১–৫)", "Rating (1–5)")}</label>
                    <select value={reviewDraft.rating} onChange={(e) => setReviewDraft({ ...reviewDraft, rating: e.target.value })}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{fmtDigits(n)} {tr("স্টার", "star(s)")}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>{tr("মতামত", "Comment")}</label>
                    <input
                      value={reviewDraft.comment}
                      onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })}
                      placeholder={tr("পণ্যের মান কেমন ছিল?", "How was the product quality?")}
                    />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="submit" className="btn-primary">{tr("রিভিউ জমা দিন", "Submit Review")}</button>
                  <button type="button" className="btn-outline" onClick={() => setReviewDraft({ order_item: "", rating: 5, comment: "" })}>{tr("বাতিল", "Cancel")}</button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ঠিকানা */}
        {tab === "addresses" && (
          <div className="panel-card">
            <h3>{tr("সংরক্ষিত ঠিকানা", "Saved Addresses")}</h3>
            <div className="list-stack" style={{ marginBottom: 18 }}>
              {addresses.slice(0, getLimit("acct_addresses")).map((addr) => (
                <div key={addr.id} className="list-row-card">
                  <div>
                    <strong>{addr.full_name}</strong> ({addr.address_type}){" "}
                    {addr.is_default && <span className="status-pill approved">{tr("ডিফল্ট", "Default")}</span>}
                    <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>
                      {addr.street_address}, {addr.area}, {addr.district} · {addr.phone}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {!addr.is_default && (
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={async () => {
                          await addressesApi.setDefault(addr.id);
                          loadData();
                          onNotify(tr("ডিফল্ট ঠিকানা সেট হয়েছে!", "Default address updated!"), "success");
                        }}
                      >
                        {tr("ডিফল্ট করুন", "Set Default")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={async () => {
                        await addressesApi.remove(addr.id);
                        loadData();
                        onNotify(tr("ঠিকানা মুছে ফেলা হয়েছে।", "Address removed."), "info");
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <SeeMoreBar
                total={addresses.length}
                visible={getLimit("acct_addresses")}
                onMore={() => showMore("acct_addresses")}
                onReset={() => resetLimit("acct_addresses")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </div>

            <h3>{tr("নতুন ঠিকানা যোগ করুন", "Add New Address")}</h3>
            <form onSubmit={handleAddAddress}>
              <div className="form-grid-3">
                <div className="form-field">
                  <label>{tr("নাম *", "Full Name *")}</label>
                  <input required value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>{tr("ফোন *", "Phone *")}</label>
                  <BdPhoneInput required value={addrForm.phone} onChange={(val) => setAddrForm({ ...addrForm, phone: val })} />
                </div>
                <div className="form-field">
                  <label>{tr("ধরণ", "Address Type")}</label>
                  <select value={addrForm.address_type} onChange={(e) => setAddrForm({ ...addrForm, address_type: e.target.value })}>
                    <option value="HOME">HOME</option>
                    <option value="OFFICE">OFFICE</option>
                    <option value="PICKUP">PICKUP</option>
                    <option value="BUSINESS">BUSINESS</option>
                  </select>
                </div>
              </div>
              <div className="form-grid-3">
                <div className="form-field">
                  <label>{tr("বিভাগ", "Division")}</label>
                  <input value={addrForm.division} onChange={(e) => setAddrForm({ ...addrForm, division: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>{tr("জেলা *", "District *")}</label>
                  <input required value={addrForm.district} onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>{tr("এলাকা", "Area")}</label>
                  <input value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>{tr("বিস্তারিত ঠিকানা *", "Street Address *")}</label>
                <input required value={addrForm.street_address} onChange={(e) => setAddrForm({ ...addrForm, street_address: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">{tr("ঠিকানা সংরক্ষণ করুন", "Save Address")}</button>
            </form>
          </div>
        )}

        {/* উইশলিস্ট */}
        {tab === "wishlist" && (
          <div className="panel-card">
            <h3>{tr("আমার উইশলিস্ট", "My Wishlist")}</h3>
            {!wishlist.items?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>
                {tr("উইশলিস্টে কোনো পণ্য নেই।", "Your wishlist is empty.")}
              </p>
            ) : (
              <>
              <div className="list-stack">
                {wishlist.items.slice(0, getLimit("acct_wishlist")).map((item) => (
                  <div key={item.id} className="list-row-card">
                    <div>
                      <strong>{item.product_title}</strong>
                      <div className="numeric" style={{ color: "var(--color-primary)", fontWeight: 700 }}>
                        {fmtMoney(item.product_price)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn-primary" onClick={() => handleMoveToCart(item.id)}>
                        {tr("কার্টে নিন", "Move to Cart")}
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={async () => {
                          await wishlistApi.removeItem(item.id);
                          loadData();
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <SeeMoreBar
                total={wishlist.items.length}
                visible={getLimit("acct_wishlist")}
                onMore={() => showMore("acct_wishlist")}
                onReset={() => resetLimit("acct_wishlist")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
            )}
          </div>
        )}

        {/* রিফান্ড আবেদন */}
        {tab === "refunds" && (
          <AccountRefundsTab
            orders={orders}
            appeals={refundAppeals}
            preselectedOrderId={refundOrderId}
            onSubmitted={loadData}
            onNotify={onNotify}
          />
        )}

        {/* সরাসরি ক্রেতা-বিক্রেতা চ্যাট */}
        {tab === "chat" && (
          <div className="panel-card">
            <h3 style={{ marginBottom: 12 }}>{tr("বিক্রেতার সাথে সরাসরি চ্যাট", "Direct Messages")}</h3>
            <ChatInboxPanel initialThreadId={chatThreadId} role="customer" onNotify={onNotify} />
          </div>
        )}

        {/* অভিযোগ */}
        {tab === "complaints" && (
          <div className="panel-card">
            <h3>{tr("নতুন অভিযোগ জমা দিন", "Submit a Complaint")}</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await complaintsApi.create({
                    complaint_type: complaintForm.complaint_type,
                    order: complaintForm.order || null,
                    description: complaintForm.description,
                  });
                  setComplaintForm({ complaint_type: "DELIVERY_DELAY", order: "", description: "" });
                  await loadData();
                  onNotify(tr("অভিযোগ জমা হয়েছে!", "Complaint submitted!"), "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
              style={{ marginBottom: 20 }}
            >
              <div className="form-grid">
                <div className="form-field">
                  <label>{tr("ধরণ", "Type")}</label>
                  <select value={complaintForm.complaint_type} onChange={(e) => setComplaintForm({ ...complaintForm, complaint_type: e.target.value })}>
                    <option value="DELIVERY_DELAY">Delivery Delay</option>
                    <option value="ITEM_CONDITION">Item Condition</option>
                    <option value="PAYMENT_ISSUE">Payment Issue</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>{tr("অর্ডার (ঐচ্ছিক)", "Order (Optional)")}</label>
                  <select value={complaintForm.order} onChange={(e) => setComplaintForm({ ...complaintForm, order: e.target.value })}>
                    <option value="">{tr("নির্বাচন করুন", "Select an order")}</option>
                    {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>{tr("বিস্তারিত বিবরণ *", "Details *")}</label>
                <textarea rows={2} required value={complaintForm.description} onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">{tr("অভিযোগ পাঠান", "Submit Complaint")}</button>
            </form>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>{tr("আমার অভিযোগসমূহ", "My Complaints")}</h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <SearchInput
                  value={complaintSearch}
                  onChange={setComplaintSearch}
                  placeholder={tr("অভিযোগ খুঁজুন...", "Search complaints...")}
                />
                <TimeSortSelect
                  value={getSort("acct_complaints")}
                  onChange={(v) => setSort("acct_complaints", v)}
                  isBn={isBn}
                />
              </div>
            </div>
            {(() => {
              const filteredComplaints = sortByTime(
                complaints.filter((c) =>
                  matchSearch(complaintSearch, [c.complaint_type, c.description, c.status, c.resolution])
                ),
                getSort("acct_complaints")
              );
              const compLimit = getLimit("acct_complaints");
              return (
                <>
                <div className="list-stack">
                  {filteredComplaints.slice(0, compLimit).map((c) => (
                    <div key={c.id} className="list-row-card">
                      <div>
                        <strong>{c.complaint_type}</strong> — <span className={`status-pill ${c.status.toLowerCase()}`}>{c.status}</span>
                        {c.created_at && (
                          <span className="numeric" style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)", marginLeft: 8 }}>
                            {fmtDateTime(c.created_at, isBn)}
                          </span>
                        )}
                        <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{c.description}</div>
                        {c.resolution && (
                          <div style={{ fontSize: "0.86rem", color: "#15803d", fontWeight: 600 }}>
                            {tr("সমাধান:", "Resolution:")} {c.resolution}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <SeeMoreBar
                  total={filteredComplaints.length}
                  visible={compLimit}
                  onMore={() => showMore("acct_complaints")}
                  onReset={() => resetLimit("acct_complaints")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
                </>
              );
            })()}
          </div>
        )}

        {/* নোটিফিকেশন */}
        {tab === "notifications" && (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <h3 style={{ margin: 0 }}>{tr("নোটিফিকেশনসমূহ", "Notifications")}</h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <SearchInput
                  value={notifSearch}
                  onChange={setNotifSearch}
                  placeholder={tr("নোটিফিকেশন খুঁজুন...", "Search notifications...")}
                />
                <TimeSortSelect
                  value={getSort("acct_notifs")}
                  onChange={(v) => setSort("acct_notifs", v)}
                  isBn={isBn}
                />
                <button
                  type="button"
                  className="btn-outline"
                  onClick={async () => {
                    await notificationsApi.readAll();
                    loadData();
                    onNotify(tr("সব নোটিফিকেশন পড়া হয়েছে!", "All notifications marked as read!"), "success");
                  }}
                >
                  {tr("সব পড়া হিসেবে চিহ্নিত করুন", "Mark All as Read")}
                </button>
              </div>
            </div>
            {(() => {
              const filteredNotifs = sortByTime(
                notifications.filter((n) =>
                  matchSearch(notifSearch, [n.title, n.message])
                ),
                getSort("acct_notifs")
              );
              const notifLimit = getLimit("acct_notifs");
              return (
                <>
                <div className="list-stack" style={{ marginBottom: 10 }}>
                  {filteredNotifs.slice(0, notifLimit).map((n) => (
                    <div key={n.id} className="list-row-card" style={{ opacity: n.is_read ? 0.72 : 1 }}>
                      <div>
                        {!n.is_read && <span className="unread-dot" style={{ marginRight: 8 }} />}
                        <strong>{n.title}</strong>
                        <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{n.message}</div>
                        {n.created_at && (
                          <div className="numeric" style={{ fontSize: "0.73rem", color: "var(--color-text-subtle)", marginTop: 2 }}>
                            {fmtDateTime(n.created_at, isBn)}
                          </div>
                        )}
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={async () => {
                            await notificationsApi.markRead(n.id);
                            loadData();
                          }}
                        >
                          {tr("পড়েছি", "Mark Read")}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ marginBottom: 14 }}>
                  <SeeMoreBar
                    total={filteredNotifs.length}
                    visible={notifLimit}
                    onMore={() => showMore("acct_notifs")}
                    onReset={() => resetLimit("acct_notifs")}
                    tr={tr}
                    fmtDigits={fmtDigits}
                  />
                </div>
                </>
              );
            })()}
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
              <strong>{tr("নোটিফিকেশন পছন্দ:", "Notification Preferences:")}</strong>
              {["in_app_enabled", "email_enabled", "sms_enabled"].map((k) => (
                <label key={k} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: "0.88rem" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[k])}
                    onChange={async (e) => {
                      const updated = await notificationsApi.updatePreferences({ [k]: e.target.checked });
                      setPrefs(updated);
                      onNotify(tr("পছন্দ আপডেট হয়েছে।", "Preferences updated."), "success");
                    }}
                  />
                  <span>{k.replace("_enabled", "").toUpperCase()}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* প্রোফাইল ও পাসওয়ার্ড */}
        {tab === "profile" && (
          <div className="form-grid">
            <form onSubmit={handleSaveProfile} className="panel-card">
              <h3>{tr("প্রোফাইল তথ্য", "Profile Details")}</h3>
              <div className="form-field">
                <label>{tr("পূর্ণ নাম", "Full Name")}</label>
                <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div className="form-field">
                <label>{tr("ফোন নম্বর", "Phone Number")}</label>
                <BdPhoneInput value={profilePhone} onChange={setProfilePhone} />
              </div>
              <button type="submit" className="btn-primary">{tr("সংরক্ষণ করুন", "Save Changes")}</button>
            </form>

            {user?.has_usable_password === false ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await accountsApi.setPassword({
                      password: pwForm.password,
                      password_confirm: pwForm.password_confirm,
                    });
                    setPwForm({ old_password: "", password: "", password_confirm: "" });
                    await refreshProfile();
                    onNotify(
                      tr(
                        "পাসওয়ার্ড সফলভাবে সেট হয়েছে! এখন ইমেইল ও পাসওয়ার্ড দিয়েও লগইন করতে পারবেন।",
                        res.message || "Password set successfully!"
                      ),
                      "success"
                    );
                  } catch (err) {
                    onNotify(err.message, "info");
                  }
                }}
                className="panel-card"
              >
                <h3><KeyRound size={16} /> {tr("পাসওয়ার্ড সেট করুন (ঐচ্ছিক)", "Set a Password (Optional)")}</h3>
                <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: 12 }}>
                  {tr(
                    "আপনি Google দিয়ে সাইন-ইন করেছেন, তাই পাসওয়ার্ড বাধ্যতামূলক নয়। চাইলে ভবিষ্যতে ইমেইল+পাসওয়ার্ড লগইনের জন্য একটি পাসওয়ার্ড সেট করতে পারেন।",
                    "You signed in with Google, so a password is optional. Set one here if you also want to log in with email and password."
                  )}
                </p>
                <div className="form-field">
                  <label>{tr("নতুন পাসওয়ার্ড", "New Password")}</label>
                  <PasswordInput required minLength={8} value={pwForm.password} onChange={(e) => setPwForm({ ...pwForm, password: e.target.value })} autoComplete="new-password" />
                </div>
                <div className="form-field">
                  <label>{tr("নিশ্চিত করুন", "Confirm Password")}</label>
                  <PasswordInput required minLength={8} value={pwForm.password_confirm} onChange={(e) => setPwForm({ ...pwForm, password_confirm: e.target.value })} autoComplete="new-password" />
                </div>
                <button type="submit" className="btn-primary">{tr("পাসওয়ার্ড সেট করুন", "Set Password")}</button>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await accountsApi.changePassword(pwForm);
                    setPwForm({ old_password: "", password: "", password_confirm: "" });
                    onNotify(res.message, "success");
                  } catch (err) {
                    onNotify(err.message, "info");
                  }
                }}
                className="panel-card"
              >
                <h3><KeyRound size={16} /> {tr("পাসওয়ার্ড পরিবর্তন", "Change Password")}</h3>
                <div className="form-field">
                  <label>{tr("বর্তমান পাসওয়ার্ড", "Current Password")}</label>
                  <PasswordInput required value={pwForm.old_password} onChange={(e) => setPwForm({ ...pwForm, old_password: e.target.value })} autoComplete="current-password" />
                </div>
                <div className="form-field">
                  <label>{tr("নতুন পাসওয়ার্ড", "New Password")}</label>
                  <PasswordInput required value={pwForm.password} onChange={(e) => setPwForm({ ...pwForm, password: e.target.value })} autoComplete="new-password" />
                </div>
                <div className="form-field">
                  <label>{tr("নিশ্চিত করুন", "Confirm New Password")}</label>
                  <PasswordInput required value={pwForm.password_confirm} onChange={(e) => setPwForm({ ...pwForm, password_confirm: e.target.value })} autoComplete="new-password" />
                </div>
                <button type="submit" className="btn-primary">{tr("পাসওয়ার্ড বদলান", "Update Password")}</button>
              </form>
            )}
          </div>
        )}

        {/* কাস্টমার থেকে একই অ্যাকাউন্টে বিক্রেতা হওয়ার আবেদন (২-ধাপ সহজ অনবোর্ডিং) */}
        {tab === "become_seller" && !isSeller && (
          <form onSubmit={handleApplySeller} className="panel-card" style={{ maxWidth: 680 }}>
            <h3 style={{ marginBottom: 4 }}>
              {tr("সহজেই বিক্রি শুরু করুন (একই অ্যাকাউন্টে!)", "Start Selling Easily (Same Account!)")}
            </h3>
            <p style={{ margin: "0 0 14px", fontSize: "0.86rem", color: "var(--color-text-muted)" }}>
              {tr(
                "আপনার প্রয়োজন অনুযায়ী বিক্রেতার ধরন বেছে নিন — পরের ধাপে NID বা দোকানের কাগজপত্র আপলোড করতে পারবেন।",
                "Choose the seller type that fits you — upload your NID or business documents in the next step."
              )}
            </p>

            <div className="form-grid" style={{ gap: 10, marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => setApplyForm({ ...applyForm, seller_tier: "PRIMARY", business_type: "INDIVIDUAL" })}
                style={{
                  textAlign: "left",
                  padding: 12,
                  borderRadius: 12,
                  border: `2px solid ${applyForm.seller_tier === "PRIMARY" ? "var(--color-primary)" : "var(--color-border)"}`,
                  background: applyForm.seller_tier === "PRIMARY" ? "var(--color-primary-tint)" : "#fff",
                  cursor: "pointer",
                }}
              >
                <strong style={{ color: "var(--color-primary-dark)", display: "block" }}>
                  {tr("প্রাইমারি / ব্যক্তিগত বিক্রেতা", "Primary / Personal Seller")}
                </strong>
                <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                  {tr(
                    "বাসার পুরনো বই, কাপড় বা ব্যক্তিগত পণ্য বিক্রি (শুধু NID ও ভেরিফায়েড ফোন)।",
                    "Sell personal/home items (only NID & verified phone needed)."
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setApplyForm({
                    ...applyForm,
                    seller_tier: "BUSINESS",
                    business_type: applyForm.business_type === "INDIVIDUAL" ? "SHOP" : applyForm.business_type,
                  })
                }
                style={{
                  textAlign: "left",
                  padding: 12,
                  borderRadius: 12,
                  border: `2px solid ${applyForm.seller_tier === "BUSINESS" ? "var(--color-primary)" : "var(--color-border)"}`,
                  background: applyForm.seller_tier === "BUSINESS" ? "var(--color-primary-tint)" : "#fff",
                  cursor: "pointer",
                }}
              >
                <strong style={{ color: "var(--color-primary-dark)", display: "block" }}>
                  {tr("দোকান / ব্যবসায়িক বিক্রেতা", "Business / Shop Seller")}
                </strong>
                <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                  {tr(
                    "নিয়মিত দোকান, ফার্মেসি বা প্রতিষ্ঠান (NID + ট্রেড লাইসেন্স / ড্রাগ লাইসেন্স)।",
                    "Shops, pharmacies, or orgs (NID + Trade / Drug License)."
                  )}
                </span>
              </button>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>
                  {applyForm.seller_tier === "BUSINESS"
                    ? tr("দোকানের নাম *", "Shop Name *")
                    : tr("বিক্রেতার প্রদর্শিত নাম *", "Seller Display Name *")}
                </label>
                <input required value={applyForm.shop_name} onChange={(e) => setApplyForm({ ...applyForm, shop_name: e.target.value })} />
              </div>
              {applyForm.seller_tier === "BUSINESS" && (
                <div className="form-field">
                  <label>{tr("ব্যবসার ধরণ", "Business Type")}</label>
                  <select value={applyForm.business_type} onChange={(e) => setApplyForm({ ...applyForm, business_type: e.target.value })}>
                    <option value="SHOP">{tr("দোকান (Shop)", "Shop")}</option>
                    <option value="PHARMACY">{tr("ফার্মেসি (Pharmacy)", "Pharmacy")}</option>
                    <option value="ORGANIZATION">{tr("প্রতিষ্ঠান (Organization)", "Organization")}</option>
                  </select>
                </div>
              )}
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>{tr("NID নম্বর (ঐচ্ছিক — পরেও দিতে পারবেন)", "NID Number (Optional now)")}</label>
                <input value={applyForm.nid_number} onChange={(e) => setApplyForm({ ...applyForm, nid_number: e.target.value })} placeholder="10 / 13 / 17 digits" />
              </div>
              <div className="form-field">
                <label>{tr("NID ভেরিফায়েড ফোন নম্বর", "NID-Verified Phone")}</label>
                <BdPhoneInput value={applyForm.verified_phone} onChange={(val) => setApplyForm({ ...applyForm, verified_phone: val })} />
              </div>
            </div>

            {applyForm.seller_tier === "BUSINESS" && (
              <div className="form-grid">
                <div className="form-field">
                  <label>{tr("ট্রেড লাইসেন্স নম্বর", "Trade License Number")}</label>
                  <input value={applyForm.trade_license_number} onChange={(e) => setApplyForm({ ...applyForm, trade_license_number: e.target.value })} />
                </div>
                {applyForm.business_type === "PHARMACY" ? (
                  <div className="form-field">
                    <label>{tr("ড্রাগ লাইসেন্স নম্বর", "Drug License Number")}</label>
                    <input value={applyForm.drug_license_number} onChange={(e) => setApplyForm({ ...applyForm, drug_license_number: e.target.value })} />
                  </div>
                ) : (
                  <div className="form-field">
                    <label>{tr("TIN নম্বর (ঐচ্ছিক)", "TIN Number (Optional)")}</label>
                    <input value={applyForm.tin_number} onChange={(e) => setApplyForm({ ...applyForm, tin_number: e.target.value })} />
                  </div>
                )}
              </div>
            )}

            <div className="form-field">
              <label>{tr("পিকআপ ঠিকানা (ঐচ্ছিক — পরেও যোগ করা যাবে)", "Pickup Address (Optional now)")}</label>
              <select value={applyForm.business_address} onChange={(e) => setApplyForm({ ...applyForm, business_address: e.target.value })}>
                <option value="">{tr("নির্বাচন করুন", "Select an address")}</option>
                {addresses.map((a) => <option key={a.id} value={a.id}>{a.full_name} — {a.district}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>{tr("বিবরণ", "Description")}</label>
              <textarea rows={2} value={applyForm.shop_description} onChange={(e) => setApplyForm({ ...applyForm, shop_description: e.target.value })} />
            </div>
            <button type="submit" className="btn-cta">
              {tr("আবেদন জমা দিন ও KYC পূরণ করুন →", "Submit & Complete KYC →")}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
