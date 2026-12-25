import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  MapPin,
  MessageSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import { sellersApi } from "../services/endpoints";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল সেলার রিভিউ পেজ (/manager/sellers/:id)
// শপের তথ্য, ঠিকানা, KYC ডকুমেন্ট, ভেরিফিকেশন, স্ট্যাটাস ইতিহাস, ওয়ার্নিং ও শেষে মন্তব্য/সিদ্ধান্ত
export default function ManagerSellerReviewPage({
  sellerId,
  onBack,
  onChanged,
  onNotify,
}) {
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sellersApi.manageDetail(sellerId);
      setSeller(data);
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setLoading(false);
    }
  }, [sellerId, onNotify]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusAction = async (action) => {
    const reason = message.trim();
    if ((action === "reject" || action === "suspend") && !reason) {
      onNotify("বাতিল বা সাসপেন্ড করার জন্য অবশ্যই কারণ লিখুন।", "info");
      return;
    }
    setSubmitting(true);
    try {
      if (action === "approve") await sellersApi.manageApprove(sellerId, reason || "Approved by manager.");
      if (action === "reject") await sellersApi.manageReject(sellerId, reason);
      if (action === "suspend") await sellersApi.manageSuspend(sellerId, reason);
      setMessage("");
      await loadDetail();
      onChanged?.();
      onNotify(`সেলার স্ট্যাটাস আপডেট (${action.toUpperCase()}) সফল!`, "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWarn = async (warningType) => {
    const text = message.trim();
    if (!text) {
      onNotify("দয়া করে মন্তব্য বা ওয়ার্নিংয়ের কারণ লিখুন।", "info");
      return;
    }
    setSubmitting(true);
    try {
      const res = await sellersApi.manageWarn(sellerId, text, warningType);
      setMessage("");
      await loadDetail();
      onChanged?.();
      onNotify(
        warningType === "WARNING"
          ? `ওয়ার্ন পাঠানো ও সেভ করা হয়েছে! মোট ওয়ার্নিং: ${res.total_warnings}টি`
          : "মন্তব্য সফলভাবে পাঠানো ও সংরক্ষণ করা হয়েছে!",
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 960 }}>
          <div className="empty-state"><h3>সেলারের তথ্য লোড হচ্ছে...</h3></div>
        </div>
      </section>
    );
  }

  if (!seller) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 960 }}>
          <button type="button" className="auth-back-btn" onClick={onBack}>
            <ArrowLeft size={16} /> <span>সেলার তালিকায় ফিরুন</span>
          </button>
          <div className="empty-state"><h3>সেলার পাওয়া যায়নি</h3></div>
        </div>
      </section>
    );
  }

  const addr = seller.business_address_details;

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 960 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>সেলার তালিকায় ফিরুন</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span className={`status-pill ${seller.seller_status.toLowerCase()}`}>
                  {seller.seller_status}
                </span>
                <span className={`status-pill ${seller.is_verified ? "verified" : "pending"}`}>
                  <ShieldCheck size={12} style={{ marginRight: 3 }} />
                  {seller.is_verified ? "Email Verified" : "Email Unverified"}
                </span>
                {(seller.warning_count || 0) > 0 && (
                  <span className="status-pill suspended">
                    ⚠ {seller.warning_count} ওয়ার্নিং
                  </span>
                )}
                {(seller.remark_count || 0) > 0 && (
                  <span className="status-pill pending">
                    💬 {seller.remark_count} মন্তব্য
                  </span>
                )}
              </div>
              <h1 className="panel-title" style={{ marginTop: 8 }}>{seller.shop_name}</h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                {seller.email} · @{seller.username} · {seller.business_type}
              </p>
            </div>
          </div>

          <div className="detail-grid" style={{ marginTop: 16, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
            <div className="detail-box">
              <div className="detail-label">ব্যবসার ধরণ</div>
              <div className="detail-value">{seller.business_type}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">মোট পণ্য</div>
              <div className="detail-value numeric">{seller.product_count ?? 0}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">মোট অর্ডার</div>
              <div className="detail-value numeric">{seller.order_count ?? 0}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">আবেদনের তারিখ</div>
              <div className="detail-value numeric" style={{ fontSize: "0.84rem" }}>
                {new Date(seller.applied_at).toLocaleDateString()}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <strong style={{ fontSize: "0.88rem" }}>দোকানের বিবরণ:</strong>
            <p style={{ color: "var(--color-text-muted)", marginTop: 4 }}>
              {seller.shop_description || "কোনো বিবরণ দেওয়া হয়নি।"}
            </p>
          </div>
        </div>

        {/* ব্যবসার ঠিকানা */}
        <div className="panel-card">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MapPin size={17} /> ব্যবসার ঠিকানা
          </h3>
          {addr ? (
            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
              <div className="detail-box"><div className="detail-label">নাম</div><div className="detail-value">{addr.full_name}</div></div>
              <div className="detail-box"><div className="detail-label">ফোন</div><div className="detail-value numeric">{addr.phone}</div></div>
              <div className="detail-box"><div className="detail-label">জেলা / বিভাগ</div><div className="detail-value">{addr.district}{addr.division ? `, ${addr.division}` : ""}</div></div>
              <div className="detail-box"><div className="detail-label">এলাকা / পোস্টাল</div><div className="detail-value">{addr.area || "—"} {addr.postal_code ? `(${addr.postal_code})` : ""}</div></div>
              <div className="detail-box" style={{ gridColumn: "1 / -1" }}>
                <div className="detail-label">বিস্তারিত ঠিকানা</div>
                <div className="detail-value">{addr.street_address}</div>
              </div>
            </div>
          ) : (
            <p style={{ color: "var(--color-text-muted)" }}>কোনো ব্যবসার ঠিকানা যুক্ত করা হয়নি।</p>
          )}
        </div>

        {/* KYC ডকুমেন্ট ও ভেরিফিকেশন */}
        <div className="form-grid">
          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <FileText size={17} /> KYC ডকুমেন্টসমূহ ({seller.documents?.length || 0})
            </h3>
            {!seller.documents?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>কোনো ডকুমেন্ট আপলোড করা হয়নি।</p>
            ) : (
              <div className="list-stack">
                {seller.documents.map((doc) => (
                  <div key={doc.id} className="list-row-card" style={{ background: "#fff" }}>
                    <div>
                      <strong>{doc.document_type}</strong>
                      <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                        নম্বর: {doc.document_number_masked || "—"} · ফাইল: {doc.private_file_key}
                      </div>
                    </div>
                    <span className={`status-pill ${doc.status.toLowerCase()}`}>{doc.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel-card">
            <h3>ভেরিফিকেশন ও স্ট্যাটাস ইতিহাস</h3>
            {seller.verifications?.map((v) => (
              <div key={v.id} className="list-row-card" style={{ background: "#fff", marginBottom: 8 }}>
                <div>
                  <strong>{v.verification_type}</strong>
                  {v.review_notes && <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>{v.review_notes}</div>}
                </div>
                <span className={`status-pill ${v.status.toLowerCase()}`}>{v.status}</span>
              </div>
            ))}
            {(seller.status_history || []).map((h) => (
              <div key={h.id} className="review-card">
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <strong>{h.old_status || "NEW"} → {h.new_status}</strong>
                  <span className="numeric" style={{ color: "var(--color-text-subtle)" }}>
                    {new Date(h.created_at).toLocaleString()}
                  </span>
                </div>
                {h.reason && <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 2 }}>{h.reason}</div>}
              </div>
            ))}
          </div>
        </div>

        {/* ওয়ার্নিং ও মন্তব্যের ইতিহাস */}
        <div className="panel-card">
          <h3>
            মন্তব্য ও ওয়ার্নিং ইতিহাস (ওয়ার্নিং: {seller.warning_count || 0} · মন্তব্য: {seller.remark_count || 0})
          </h3>
          {!seller.warnings?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>এখনো কোনো মন্তব্য বা ওয়ার্নিং পাঠানো হয়নি।</p>
          ) : (
            <div className="list-stack">
              {seller.warnings.map((w) => (
                <div key={w.id} className="review-card" style={{ marginBottom: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                    <span className={`status-pill ${w.warning_type === "WARNING" ? "suspended" : "pending"}`}>
                      {w.warning_type}
                    </span>
                    <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                      {w.issued_by_email || "Manager"} · {new Date(w.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p style={{ marginTop: 6, fontSize: "0.9rem" }}>{w.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* শেষ অংশ: মন্তব্য, ওয়ার্নিং ও চূড়ান্ত সিদ্ধান্ত */}
        <div className="panel-card" style={{ borderColor: "var(--color-primary)", background: "var(--color-primary-tint)" }}>
          <h3 style={{ color: "var(--color-primary-dark)" }}>মন্তব্য, সতর্কবার্তা ও সিদ্ধান্ত</h3>
          <div className="form-field">
            <label htmlFor="seller-review-msg">
              মন্তব্য / ওয়ার্নিং / বাতিল বা সাসপেন্ডের কারণ
            </label>
            <textarea
              id="seller-review-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="যেমন: আপনার ট্রেড লাইসেন্স স্পষ্ট ছবি আপলোড করুন / সব তথ্য সঠিক, অনুমোদন দেওয়া হলো..."
            />
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-outline"
              style={{ height: 42, padding: "0 18px" }}
              disabled={submitting}
              onClick={() => handleWarn("REMARK")}
            >
              <MessageSquare size={15} /> মন্তব্য পাঠান
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ height: 42, padding: "0 18px", background: "var(--color-cta)" }}
              disabled={submitting}
              onClick={() => handleWarn("WARNING")}
            >
              <AlertTriangle size={15} /> ওয়ার্ন করুন
            </button>
            {seller.seller_status !== "APPROVED" && (
              <button
                type="button"
                className="btn-success"
                style={{ height: 42, padding: "0 18px" }}
                disabled={submitting}
                onClick={() => handleStatusAction("approve")}
              >
                <Check size={16} /> অনুমোদন করুন
              </button>
            )}
            {seller.seller_status === "PENDING" && (
              <button
                type="button"
                className="btn-danger"
                style={{ height: 42, padding: "0 18px" }}
                disabled={submitting}
                onClick={() => handleStatusAction("reject")}
              >
                <X size={16} /> বাতিল করুন
              </button>
            )}
            {seller.seller_status === "APPROVED" && (
              <button
                type="button"
                className="btn-danger"
                style={{ height: 42, padding: "0 18px" }}
                disabled={submitting}
                onClick={() => handleStatusAction("suspend")}
              >
                সাসপেন্ড করুন
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
