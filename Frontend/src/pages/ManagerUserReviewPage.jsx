import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  User,
} from "lucide-react";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { SeeMoreBar, useListLimits } from "../components/ListControls";
import { useLang } from "../context/LanguageContext";
import { dashboardApi } from "../services/endpoints";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল ইউজার প্রোফাইল ও অ্যাক্টিভিটি পেজ (/manager/users/:id)
export default function ManagerUserReviewPage({
  userId,
  onBack,
  onOpenSeller,
  onOpenPayment,
  onDeleted,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { getLimit, showMore, resetLimit } = useListLimits();

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const data = await dashboardApi.userDetail(userId);
      setDetail(data);
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setLoading(false);
    }
  }, [userId, onNotify]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 980 }}>
          <div className="empty-state" style={{ padding: "22px 16px" }}>
            <ShareBondhonLoader
              message={tr("ইউজারের তথ্য লোড হচ্ছে...", "Loading user details...")}
            />
          </div>
        </div>
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 980 }}>
          <button type="button" className="auth-back-btn" onClick={onBack}>
            <ArrowLeft size={16} /> <span>{tr("ইউজার তালিকায় ফিরুন", "Back to Users List")}</span>
          </button>
          <div className="empty-state">
            <h3>{tr("ইউজার পাওয়া যায়নি", "User not found")}</h3>
          </div>
        </div>
      </section>
    );
  }

  const locale = isBn ? "bn-BD" : "en-US";

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 980 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>{tr("ইউজার তালিকায় ফিরুন", "Back to Users List")}</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {(detail.roles || []).map((role) => (
                  <span key={role} className="role-badge-header">{role}</span>
                ))}
                <span className={`status-pill ${detail.is_verified ? "verified" : "pending"}`}>
                  <ShieldCheck size={12} style={{ marginRight: 3 }} />
                  {detail.is_verified ? tr("ইমেইল ভেরিফায়েড", "Email Verified") : tr("আনভেরিফায়েড", "Unverified")}
                </span>
                <span className={`status-pill ${detail.is_active ? "approved" : "suspended"}`}>
                  {detail.is_active ? tr("সক্রিয়", "Active") : tr("নিষ্ক্রিয়", "Inactive")}
                </span>
              </div>
              <h1 className="panel-title" style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                <User size={24} /> {detail.full_name}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                {detail.email} · @{detail.username} {detail.phone ? `· ${detail.phone}` : ""}
              </p>
            </div>
            {detail.seller_summary && onOpenSeller && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => onOpenSeller(detail.seller_summary.id)}
              >
                <Store size={15} />
                <span>{tr("সেলার প্রোফাইল দেখুন →", "Open Seller Profile →")}</span>
              </button>
            )}
          </div>

          <div className="kpi-grid" style={{ marginTop: 16, marginBottom: 0 }}>
            <div className="kpi-card">
              <div className="kpi-label">{tr("মোট অর্ডার", "Total Orders")}</div>
              <div className="kpi-value">{fmtDigits(detail.stats?.total_orders || 0)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("মোট অর্ডার মূল্য", "Total Ordered")}</div>
              <div className="kpi-value">{fmtMoney(detail.stats?.total_spent || 0)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("পরিশোধিত টাকা", "Total Paid")}</div>
              <div className="kpi-value accent">{fmtMoney(detail.stats?.total_paid || 0)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("অভিযোগ / রিভিউ", "Complaints / Reviews")}</div>
              <div className="kpi-value">
                {fmtDigits(detail.stats?.total_complaints || 0)} / {fmtDigits(detail.stats?.total_reviews || 0)}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 12, fontSize: "0.84rem", color: "var(--color-text-subtle)" }}>
            {tr("যোগদানের তারিখ:", "Joined:")} {new Date(detail.created_at).toLocaleString(locale)} ·{" "}
            {tr("সর্বশেষ লগইন:", "Last login:")}{" "}
            {detail.last_login ? new Date(detail.last_login).toLocaleString(locale) : "—"}
          </div>
        </div>

        {/* সেলার সারাংশ (যদি ইউজার বিক্রেতাও হন) */}
        {detail.seller_summary && (
          <div className="panel-card" style={{ borderColor: "var(--color-primary)", background: "var(--color-primary-tint)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, color: "var(--color-primary-dark)" }}>
                  <Store size={17} /> {detail.seller_summary.shop_name} ({detail.seller_summary.business_type})
                </h3>
                <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                  {tr("পণ্য:", "Products:")} {fmtDigits(detail.seller_summary.product_count)} ·{" "}
                  {tr("সেলার অর্ডার:", "Seller Orders:")} {fmtDigits(detail.seller_summary.order_count)} ·{" "}
                  {tr("ব্যালেন্স:", "Available:")} <strong>{fmtMoney(detail.seller_summary.available_balance)}</strong> ·{" "}
                  {tr("পেন্ডিং:", "Pending:")} {fmtMoney(detail.seller_summary.pending_balance)}
                </div>
              </div>
              <span className={`status-pill ${detail.seller_summary.seller_status.toLowerCase()}`}>
                {detail.seller_summary.seller_status}
              </span>
            </div>
          </div>
        )}

        {/* সংরক্ষিত ঠিকানা */}
        <div className="panel-card">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MapPin size={17} /> {tr("সংরক্ষিত ঠিকানা", "Saved Addresses")} ({fmtDigits(detail.addresses?.length || 0)})
          </h3>
          {!detail.addresses?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো ঠিকানা নেই।", "No saved addresses.")}</p>
          ) : (
            <div className="list-stack">
              {detail.addresses.map((a) => (
                <div key={a.id} className="list-row-card" style={{ background: "#fff" }}>
                  <div>
                    <strong>{a.full_name}</strong> ({a.address_type}){" "}
                    {a.is_default && <span className="status-pill approved">{tr("ডিফল্ট", "Default")}</span>}
                    <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                      {a.street_address}, {a.area ? `${a.area}, ` : ""}{a.district}
                      {a.division ? `, ${a.division}` : ""} {a.postal_code ? `(${a.postal_code})` : ""} · {a.phone}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* পেমেন্ট ইতিহাস */}
        <div className="panel-card">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <CreditCard size={17} /> {tr("পেমেন্ট ইতিহাস", "Payment History")} ({fmtDigits(detail.payments?.length || 0)})
          </h3>
          {!detail.payments?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো পেমেন্ট রেকর্ড নেই।", "No payment records yet.")}</p>
          ) : (
            <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("অর্ডার #", "Order #")}</th>
                    <th>{tr("মেথড", "Method")}</th>
                    <th>{tr("পরিমাণ", "Amount")}</th>
                    <th>{tr("Txn ID", "Txn ID")}</th>
                    <th>{tr("স্ট্যাটাস", "Status")}</th>
                    <th>{tr("তারিখ", "Date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.payments.slice(0, getLimit("u_payments")).map((p) => (
                    <tr
                      key={p.id}
                      className="clickable-row"
                      onClick={() => onOpenPayment?.(p.id)}
                    >
                      <td className="numeric"><strong>{p.order_number}</strong></td>
                      <td>{p.payment_method}</td>
                      <td className="numeric">{fmtMoney(p.amount)}</td>
                      <td className="numeric" style={{ fontSize: "0.8rem" }}>{p.latest_tx_id || "—"}</td>
                      <td><span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span></td>
                      <td className="numeric" style={{ fontSize: "0.8rem" }}>
                        {new Date(p.created_at).toLocaleDateString(locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={detail.payments.length}
              visible={getLimit("u_payments")}
              onMore={() => showMore("u_payments")}
              onReset={() => resetLimit("u_payments")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
            </>
          )}
        </div>

        {/* অর্ডার ইতিহাস */}
        <div className="panel-card">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Package size={17} /> {tr("অর্ডার ইতিহাস", "Order History")} ({fmtDigits(detail.orders?.length || 0)})
          </h3>
          {!detail.orders?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো অর্ডার নেই।", "No orders yet.")}</p>
          ) : (
            <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("অর্ডার #", "Order #")}</th>
                    <th>{tr("মোট", "Grand Total")}</th>
                    <th>{tr("অর্ডার স্ট্যাটাস", "Order Status")}</th>
                    <th>{tr("পেমেন্ট স্ট্যাটাস", "Payment Status")}</th>
                    <th>{tr("তারিখ", "Date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.orders.slice(0, getLimit("u_orders")).map((o) => (
                    <tr key={o.id}>
                      <td className="numeric"><strong>{o.order_number}</strong></td>
                      <td className="numeric">{fmtMoney(o.grand_total)}</td>
                      <td><span className={`status-pill ${o.order_status.toLowerCase()}`}>{o.order_status}</span></td>
                      <td><span className={`status-pill ${o.payment_status.toLowerCase()}`}>{o.payment_status}</span></td>
                      <td className="numeric" style={{ fontSize: "0.8rem" }}>
                        {new Date(o.created_at).toLocaleDateString(locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={detail.orders.length}
              visible={getLimit("u_orders")}
              onMore={() => showMore("u_orders")}
              onReset={() => resetLimit("u_orders")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
            </>
          )}
        </div>

        {/* অভিযোগ ও রিভিউ */}
        <div className="form-grid">
          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <AlertCircle size={17} /> {tr("অভিযোগসমূহ", "Complaints")} ({fmtDigits(detail.complaints?.length || 0)})
            </h3>
            {!detail.complaints?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো অভিযোগ নেই।", "No complaints found.")}</p>
            ) : (
              <>
              {detail.complaints.slice(0, getLimit("u_complaints")).map((c) => (
                <div key={c.id} className="review-card">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                    <strong>{c.complaint_type} ({c.role})</strong>
                    <span className={`status-pill ${c.status.toLowerCase()}`}>{c.status}</span>
                  </div>
                  <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: 4 }}>{c.description}</p>
                </div>
              ))}
              <SeeMoreBar
                total={detail.complaints.length}
                visible={getLimit("u_complaints")}
                onMore={() => showMore("u_complaints")}
                onReset={() => resetLimit("u_complaints")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
            )}
          </div>

          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Star size={17} /> {tr("রিভিউসমূহ", "Product Reviews")} ({fmtDigits(detail.reviews?.length || 0)})
            </h3>
            {!detail.reviews?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো রিভিউ নেই।", "No reviews yet.")}</p>
            ) : (
              <>
              {detail.reviews.slice(0, getLimit("u_reviews")).map((r) => (
                <div key={r.id} className="review-card">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                    <strong>{r.product_title}</strong>
                    <span className="numeric" style={{ color: "#b45309", fontWeight: 700 }}>
                      ★ {fmtDigits(r.rating)}/{fmtDigits(5)}
                    </span>
                  </div>
                  {r.comment && <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: 4 }}>{r.comment}</p>}
                </div>
              ))}
              <SeeMoreBar
                total={detail.reviews.length}
                visible={getLimit("u_reviews")}
                onMore={() => showMore("u_reviews")}
                onReset={() => resetLimit("u_reviews")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
            )}
          </div>
        </div>

        {/* Danger Zone (GitHub-style Delete Confirmation) */}
        <div className="panel-card" style={{ borderColor: "#fca5a5", background: "#fef2f2" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, color: "#991b1b" }}>{tr("ডেঞ্জার জোন", "Danger Zone")}</h3>
              <p style={{ fontSize: "0.84rem", color: "#7f1d1d", marginTop: 4 }}>
                {tr(
                  "এই ইউজার অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলুন (অর্ডার বা পেমেন্ট যুক্ত থাকলে সুরক্ষার কারণে ব্লক করা হবে)।",
                  "Permanently delete this user account (blocked safely if linked orders/payments exist)."
                )}
              </p>
            </div>
            <button
              type="button"
              className="btn-danger"
              style={{ height: 40, padding: "0 16px", display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} /> {tr("ইউজার মুছুন", "Delete User")}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title={tr("ইউজার অ্যাকাউন্ট মুছে ফেলবেন?", "Delete User Account?")}
        itemLabel={`${detail.full_name} (${detail.email})`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await dashboardApi.deleteUser(detail.id);
            onNotify(tr("ইউজার অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে।", "User account deleted permanently."), "success");
            onDeleted?.();
            onBack();
          } catch (err) {
            onNotify(err.message, "info");
          }
        }}
      />
    </section>
  );
}
