import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  Heart,
  KeyRound,
  MapPin,
  Package,
  Star,
  Store,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { unwrapList } from "../services/apiClient";
import {
  accountsApi,
  addressesApi,
  complaintsApi,
  notificationsApi,
  ordersApi,
  paymentsApi,
  reviewsApi,
  sellersApi,
  wishlistApi,
} from "../services/endpoints";
import { formatBDT } from "../utils/format";

export default function AccountDashboard({ onNotify, onNavigate, onRefreshCart }) {
  const { user, isSeller, refreshProfile } = useAuth();
  const [tab, setTab] = useState("orders");
  const [loading, setLoading] = useState(false);

  // Data
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState({ items: [] });
  const [complaints, setComplaints] = useState([]);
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
    business_type: "INDIVIDUAL",
    business_address: "",
  });
  const [reviewDraft, setReviewDraft] = useState({ order_item: "", rating: 5, comment: "" });
  const [payMethod, setPayMethod] = useState("BKASH");
  const [trackingMap, setTrackingMap] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [addrRes, ordRes, wlRes, compRes, notifRes, prefRes] = await Promise.all([
        addressesApi.list().catch(() => []),
        ordersApi.list().catch(() => []),
        wishlistApi.get().catch(() => ({ items: [] })),
        complaintsApi.myComplaints().catch(() => []),
        notificationsApi.list().catch(() => []),
        notificationsApi.preferences().catch(() => null),
      ]);
      setAddresses(unwrapList(addrRes));
      setOrders(unwrapList(ordRes));
      setWishlist(wlRes || { items: [] });
      setComplaints(unwrapList(compRes));
      setNotifications(unwrapList(notifRes));
      if (prefRes) setPrefs(prefRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      onNotify("প্রোফাইল আপডেট হয়েছে!", "success");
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
      onNotify("নতুন ঠিকানা যোগ হয়েছে!", "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      await ordersApi.cancel(orderId, "Cancelled by customer from web app.");
      await loadData();
      onNotify("অর্ডার বাতিল করা হয়েছে ও স্টক রিলিজ হয়েছে।", "info");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleInitiatePayment = async (orderId) => {
    try {
      await paymentsApi.initiate(orderId, payMethod);
      await loadData();
      onNotify(`${payMethod} পেমেন্ট শুরু করা হয়েছে!`, "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleMoveToCart = async (itemId) => {
    try {
      await wishlistApi.moveToCart(itemId);
      await loadData();
      if (onRefreshCart) await onRefreshCart();
      onNotify("পণ্যটি কার্টে স্থানান্তর করা হয়েছে!", "success");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await reviewsApi.create(reviewDraft.order_item, Number(reviewDraft.rating), reviewDraft.comment);
      setReviewDraft({ order_item: "", rating: 5, comment: "" });
      onNotify("রিভিউ জমা দেওয়া হয়েছে!", "success");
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
      onNotify("বিক্রেতা আবেদন জমা হয়েছে! ম্যানেজার অনুমোদন করলে বিক্রি শুরু করতে পারবেন।", "success");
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
            <h1 className="panel-title">আমার অ্যাকাউন্ট</h1>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
              {user?.email} · রোল:{" "}
              {(user?.roles || []).map((r) => (
                <span key={r} className="role-badge-header" style={{ marginRight: 6 }}>
                  {r}
                </span>
              ))}
            </p>
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            ← মার্কেটে ফিরুন
          </button>
        </div>

        <div className="panel-tabs">
          {[
            { id: "orders", label: `অর্ডার (${orders.length})`, icon: Package },
            { id: "addresses", label: `ঠিকানা (${addresses.length})`, icon: MapPin },
            { id: "wishlist", label: `উইশলিস্ট (${wishlist.items?.length || 0})`, icon: Heart },
            { id: "complaints", label: `অভিযোগ (${complaints.length})`, icon: AlertCircle },
            { id: "notifications", label: `নোটিফিকেশন (${notifications.filter((n) => !n.is_read).length})`, icon: Bell },
            { id: "profile", label: "প্রোফাইল ও পাসওয়ার্ড", icon: User },
            ...(!isSeller ? [{ id: "become_seller", label: "বিক্রেতা হোন", icon: Store }] : []),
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

        {loading && <p style={{ color: "var(--color-text-muted)", marginBottom: 12 }}>ডেটা লোড হচ্ছে...</p>}

        {/* অর্ডার */}
        {tab === "orders" && (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>আমার অর্ডারসমূহ</h3>
              <select className="sort-select" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="BKASH">পেমেন্ট মেথড: bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="SSLCOMMERZ">SSLCommerz</option>
                <option value="COD">Cash on Delivery</option>
              </select>
            </div>
            {orders.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)" }}>এখনো কোনো অর্ডার নেই।</p>
            ) : (
              <div className="list-stack">
                {orders.map((ord) => (
                  <div key={ord.id} className="panel-card" style={{ marginBottom: 0, background: "var(--color-bg)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <strong className="numeric">{ord.order_number}</strong>
                        <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                          মোট: <strong className="numeric">{formatBDT(ord.grand_total)}</strong> · ডেলিভারি: {formatBDT(ord.shipping_total)}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <span className={`status-pill ${ord.order_status.toLowerCase()}`}>{ord.order_status}</span>
                        <span className={`status-pill ${ord.payment_status.toLowerCase()}`}>{ord.payment_status}</span>
                        {ord.payment_status === "UNPAID" && ord.order_status !== "CANCELLED" && (
                          <button type="button" className="btn-primary" style={{ height: 32, fontSize: "0.8rem" }} onClick={() => handleInitiatePayment(ord.id)}>
                            পেমেন্ট করুন
                          </button>
                        )}
                        {!["DELIVERED", "CANCELLED"].includes(ord.order_status) && (
                          <button type="button" className="btn-danger" style={{ height: 32, fontSize: "0.8rem" }} onClick={() => handleCancelOrder(ord.id)}>
                            বাতিল
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ height: 32, fontSize: "0.8rem" }}
                          onClick={async () => {
                            try {
                              const tr = await ordersApi.tracking(ord.id);
                              setTrackingMap((prev) => ({ ...prev, [ord.id]: tr }));
                            } catch (err) {
                              onNotify(err.message, "info");
                            }
                          }}
                        >
                          ট্র্যাকিং
                        </button>
                      </div>
                    </div>
                    {trackingMap[ord.id] && (
                      <div className="demo-hint" style={{ marginTop: 10 }}>
                        <strong>ট্র্যাকিং ({trackingMap[ord.id].order_status}):</strong>{" "}
                        {(trackingMap[ord.id].history || [])
                          .map((h) => `${h.new_status}${h.note ? ` (${h.note})` : ""}`)
                          .join(" → ") || "কোনো আপডেট নেই"}
                      </div>
                    )}
                    {ord.seller_orders?.map((so) => (
                      <div key={so.id} style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--color-border)", fontSize: "0.86rem" }}>
                        <strong>{so.shop_name}</strong> · সাব-মোট: {formatBDT(so.subtotal)}
                        {so.items?.map((it) => (
                          <div key={it.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                            <span>• {it.product_title} × {it.quantity} ({formatBDT(it.subtotal)})</span>
                            {ord.order_status === "DELIVERED" && (
                              <button
                                type="button"
                                className="btn-outline"
                                style={{ height: 28, fontSize: "0.75rem" }}
                                onClick={() => setReviewDraft({ order_item: it.id, rating: 5, comment: "" })}
                              >
                                <Star size={12} /> রিভিউ
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {reviewDraft.order_item && (
              <form onSubmit={handleSubmitReview} className="panel-card" style={{ marginTop: 16 }}>
                <h3>ভেরিফায়েড পারচেজ রিভিউ লিখুন</h3>
                <div className="form-grid">
                  <div className="form-field">
                    <label>রেটিং (১–৫)</label>
                    <select value={reviewDraft.rating} onChange={(e) => setReviewDraft({ ...reviewDraft, rating: e.target.value })}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} স্টার</option>)}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>মতামত</label>
                    <input value={reviewDraft.comment} onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })} placeholder="পণ্যের মান কেমন ছিল?" />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="submit" className="btn-primary">রিভিউ জমা দিন</button>
                  <button type="button" className="btn-outline" onClick={() => setReviewDraft({ order_item: "", rating: 5, comment: "" })}>বাতিল</button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ঠিকানা */}
        {tab === "addresses" && (
          <div className="panel-card">
            <h3>সংরক্ষিত ঠিকানা</h3>
            <div className="list-stack" style={{ marginBottom: 18 }}>
              {addresses.map((addr) => (
                <div key={addr.id} className="list-row-card">
                  <div>
                    <strong>{addr.full_name}</strong> ({addr.address_type}){" "}
                    {addr.is_default && <span className="status-pill approved">Default</span>}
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
                          onNotify("ডিফল্ট ঠিকানা সেট হয়েছে!", "success");
                        }}
                      >
                        ডিফল্ট করুন
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={async () => {
                        await addressesApi.remove(addr.id);
                        loadData();
                        onNotify("ঠিকানা মুছে ফেলা হয়েছে।", "info");
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <h3>নতুন ঠিকানা যোগ করুন</h3>
            <form onSubmit={handleAddAddress}>
              <div className="form-grid-3">
                <div className="form-field">
                  <label>নাম *</label>
                  <input required value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>ফোন *</label>
                  <input required value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} placeholder="01711000000" />
                </div>
                <div className="form-field">
                  <label>ধরণ</label>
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
                  <label>বিভাগ</label>
                  <input value={addrForm.division} onChange={(e) => setAddrForm({ ...addrForm, division: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>জেলা *</label>
                  <input required value={addrForm.district} onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>এলাকা</label>
                  <input value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>বিস্তারিত ঠিকানা *</label>
                <input required value={addrForm.street_address} onChange={(e) => setAddrForm({ ...addrForm, street_address: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">ঠিকানা সংরক্ষণ করুন</button>
            </form>
          </div>
        )}

        {/* উইশলিস্ট */}
        {tab === "wishlist" && (
          <div className="panel-card">
            <h3>আমার উইশলিস্ট</h3>
            {!wishlist.items?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>উইশলিস্টে কোনো পণ্য নেই।</p>
            ) : (
              <div className="list-stack">
                {wishlist.items.map((item) => (
                  <div key={item.id} className="list-row-card">
                    <div>
                      <strong>{item.product_title}</strong>
                      <div className="numeric" style={{ color: "var(--color-primary)", fontWeight: 700 }}>
                        {formatBDT(item.product_price)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn-primary" onClick={() => handleMoveToCart(item.id)}>
                        কার্টে নিন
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
            )}
          </div>
        )}

        {/* অভিযোগ */}
        {tab === "complaints" && (
          <div className="panel-card">
            <h3>নতুন অভিযোগ জমা দিন</h3>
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
                  onNotify("অভিযোগ জমা হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
              style={{ marginBottom: 20 }}
            >
              <div className="form-grid">
                <div className="form-field">
                  <label>ধরণ</label>
                  <select value={complaintForm.complaint_type} onChange={(e) => setComplaintForm({ ...complaintForm, complaint_type: e.target.value })}>
                    <option value="DELIVERY_DELAY">Delivery Delay</option>
                    <option value="ITEM_CONDITION">Item Condition</option>
                    <option value="PAYMENT_ISSUE">Payment Issue</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>অর্ডার (ঐচ্ছিক)</label>
                  <select value={complaintForm.order} onChange={(e) => setComplaintForm({ ...complaintForm, order: e.target.value })}>
                    <option value="">নির্বাচন করুন</option>
                    {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>বিস্তারিত বিবরণ *</label>
                <textarea rows={2} required value={complaintForm.description} onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">অভিযোগ পাঠান</button>
            </form>

            <h3>আমার অভিযোগসমূহ</h3>
            <div className="list-stack">
              {complaints.map((c) => (
                <div key={c.id} className="list-row-card">
                  <div>
                    <strong>{c.complaint_type}</strong> — <span className={`status-pill ${c.status.toLowerCase()}`}>{c.status}</span>
                    <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{c.description}</div>
                    {c.resolution && <div style={{ fontSize: "0.86rem", color: "#15803d", fontWeight: 600 }}>সমাধান: {c.resolution}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* নোটিফিকেশন */}
        {tab === "notifications" && (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>নোটিফিকেশনসমূহ</h3>
              <button
                type="button"
                className="btn-outline"
                onClick={async () => {
                  await notificationsApi.readAll();
                  loadData();
                  onNotify("সব নোটিফিকেশন পড়া হয়েছে!", "success");
                }}
              >
                সব পড়া হিসেবে চিহ্নিত করুন
              </button>
            </div>
            <div className="list-stack" style={{ marginBottom: 18 }}>
              {notifications.map((n) => (
                <div key={n.id} className="list-row-card" style={{ opacity: n.is_read ? 0.72 : 1 }}>
                  <div>
                    {!n.is_read && <span className="unread-dot" style={{ marginRight: 8 }} />}
                    <strong>{n.title}</strong>
                    <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{n.message}</div>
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
                      পড়েছি
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
              <strong>নোটিফিকেশন পছন্দ:</strong>
              {["in_app_enabled", "email_enabled", "sms_enabled"].map((k) => (
                <label key={k} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: "0.88rem" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[k])}
                    onChange={async (e) => {
                      const updated = await notificationsApi.updatePreferences({ [k]: e.target.checked });
                      setPrefs(updated);
                      onNotify("পছন্দ আপডেট হয়েছে।", "success");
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
              <h3>প্রোফাইল তথ্য</h3>
              <div className="form-field">
                <label>পূর্ণ নাম</label>
                <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div className="form-field">
                <label>ফোন নম্বর</label>
                <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary">সংরক্ষণ করুন</button>
            </form>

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
              <h3><KeyRound size={16} /> পাসওয়ার্ড পরিবর্তন</h3>
              <div className="form-field">
                <label>বর্তমান পাসওয়ার্ড</label>
                <input type="password" required value={pwForm.old_password} onChange={(e) => setPwForm({ ...pwForm, old_password: e.target.value })} />
              </div>
              <div className="form-field">
                <label>নতুন পাসওয়ার্ড</label>
                <input type="password" required value={pwForm.password} onChange={(e) => setPwForm({ ...pwForm, password: e.target.value })} />
              </div>
              <div className="form-field">
                <label>নিশ্চিত করুন</label>
                <input type="password" required value={pwForm.password_confirm} onChange={(e) => setPwForm({ ...pwForm, password_confirm: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">পাসওয়ার্ড বদলান</button>
            </form>
          </div>
        )}

        {/* কাস্টমার থেকে একই অ্যাকাউন্টে বিক্রেতা হওয়ার আবেদন */}
        {tab === "become_seller" && !isSeller && (
          <form onSubmit={handleApplySeller} className="panel-card" style={{ maxWidth: 640 }}>
            <h3>বিক্রেতা হিসেবে আবেদন করুন (একই অ্যাকাউন্টে!)</h3>
            <div className="form-grid">
              <div className="form-field">
                <label>দোকানের নাম *</label>
                <input required value={applyForm.shop_name} onChange={(e) => setApplyForm({ ...applyForm, shop_name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>ব্যবসার ধরণ</label>
                <select value={applyForm.business_type} onChange={(e) => setApplyForm({ ...applyForm, business_type: e.target.value })}>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="SHOP">Shop</option>
                  <option value="PHARMACY">Pharmacy</option>
                  <option value="ORGANIZATION">Organization</option>
                </select>
              </div>
            </div>
            <div className="form-field">
              <label>ব্যবসার ঠিকানা (ঐচ্ছিক)</label>
              <select value={applyForm.business_address} onChange={(e) => setApplyForm({ ...applyForm, business_address: e.target.value })}>
                <option value="">নির্বাচন করুন</option>
                {addresses.map((a) => <option key={a.id} value={a.id}>{a.full_name} — {a.district}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>দোকানের বিবরণ</label>
              <textarea rows={2} value={applyForm.shop_description} onChange={(e) => setApplyForm({ ...applyForm, shop_description: e.target.value })} />
            </div>
            <button type="submit" className="btn-cta">আবেদন জমা দিন</button>
          </form>
        )}
      </div>
    </section>
  );
}
