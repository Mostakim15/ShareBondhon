import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { SeeMoreBar, useListLimits } from "../components/ListControls";
import { useLang } from "../context/LanguageContext";
import { sellersApi } from "../services/endpoints";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল সেলার রিভিউ পেজ (/manager/sellers/:id)
export default function ManagerSellerReviewPage({
  sellerId,
  onBack,
  onOpenUser,
  onChanged,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { getLimit, showMore, resetLimit } = useListLimits();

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
      onNotify(
        tr(
          "বাতিল বা সাসপেন্ড করার জন্য অবশ্যই কারণ লিখুন।",
          "Please provide a reason before rejecting or suspending."
        ),
        "info"
      );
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
      onNotify(
        tr(
          `সেলার স্ট্যাটাস আপডেট (${action.toUpperCase()}) সফল!`,
          `Seller status updated (${action.toUpperCase()}) successfully!`
        ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWarn = async (warningType) => {
    const text = message.trim();
    if (!text) {
      onNotify(
        tr(
          "দয়া করে মন্তব্য বা ওয়ার্নিংয়ের কারণ লিখুন।",
          "Please write a remark or warning reason first."
        ),
        "info"
      );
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
          ? tr(
              `ওয়ার্ন পাঠানো ও সেভ করা হয়েছে! মোট ওয়ার্নিং: ${fmtDigits(res.total_warnings)}টি`,
              `Warning sent and saved! Total warnings: ${res.total_warnings}`
            )
          : tr(
              "মন্তব্য সফলভাবে পাঠানো ও সংরক্ষণ করা হয়েছে!",
              "Remark sent and saved successfully!"
            ),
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
          <div className="empty-state" style={{ padding: "22px 16px" }}>
            <ShareBondhonLoader
              message={tr("সেলারের তথ্য লোড হচ্ছে...", "Loading seller details...")}
            />
          </div>
        </div>
      </section>
    );
  }

  if (!seller) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 960 }}>
          <button type="button" className="auth-back-btn" onClick={onBack}>
            <ArrowLeft size={16} /> <span>{tr("সেলার তালিকায় ফিরুন", "Back to Sellers List")}</span>
          </button>
          <div className="empty-state">
            <h3>{tr("সেলার পাওয়া যায়নি", "Seller not found")}</h3>
          </div>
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
          <span>{tr("সেলার তালিকায় ফিরুন", "Back to Sellers List")}</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
              {seller.profile_image_url && (
                <img
                  src={seller.profile_image_url}
                  alt={seller.shop_name}
                  style={{ width: 68, height: 68, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--color-primary)", flexShrink: 0 }}
                />
              )}
              <div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <span className={`status-pill ${seller.seller_status.toLowerCase()}`}>
                    {seller.seller_status}
                  </span>
                  {seller.profile_completion && (
                    <span className={`status-pill ${seller.profile_completion.is_complete ? "approved" : "pending"}`}>
                      {tr("প্রোফাইল:", "Profile:")} {fmtDigits(seller.profile_completion.percentage)}%
                    </span>
                  )}
                <span className={`status-pill ${seller.is_verified ? "verified" : "pending"}`}>
                  <ShieldCheck size={12} style={{ marginRight: 3 }} />
                  {seller.is_verified
                    ? tr("ইমেইল ভেরিফায়েড", "Email Verified")
                    : tr("ইমেইল আনভেরিফায়েড", "Email Unverified")}
                </span>
                {(seller.warning_count || 0) > 0 && (
                  <span className="status-pill suspended">
                    ⚠ {fmtDigits(seller.warning_count)} {tr("ওয়ার্নিং", "warning(s)")}
                  </span>
                )}
                {(seller.remark_count || 0) > 0 && (
                  <span className="status-pill pending">
                    💬 {fmtDigits(seller.remark_count)} {tr("মন্তব্য", "remark(s)")}
                  </span>
                )}
              </div>
              <h1 className="panel-title" style={{ marginTop: 8 }}>{seller.shop_name}</h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                {seller.email} · @{seller.username} · {seller.business_type}
              </p>
            </div>
            </div>
            {seller.user_id && onOpenUser && (
              <button
                type="button"
                className="btn-outline"
                onClick={() => onOpenUser(seller.user_id)}
              >
                <User size={15} />
                <span>{tr("ইউজার প্রোফাইল দেখুন →", "View User Account →")}</span>
              </button>
            )}
          </div>

          <div className="detail-grid" style={{ marginTop: 16, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
            <div className="detail-box">
              <div className="detail-label">{tr("ব্যবসার ধরণ", "Business Type")}</div>
              <div className="detail-value">{seller.business_type}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("মোট পণ্য", "Total Products")}</div>
              <div className="detail-value numeric">{fmtDigits(seller.product_count ?? 0)}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("মোট অর্ডার", "Total Orders")}</div>
              <div className="detail-value numeric">{fmtDigits(seller.order_count ?? 0)}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("আবেদনের তারিখ", "Applied On")}</div>
              <div className="detail-value numeric" style={{ fontSize: "0.84rem" }}>
                {new Date(seller.applied_at).toLocaleDateString(isBn ? "bn-BD" : "en-US")}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <strong style={{ fontSize: "0.88rem" }}>{tr("দোকানের বিবরণ:", "Shop Description:")}</strong>
            <p style={{ color: "var(--color-text-muted)", marginTop: 4 }}>
              {seller.shop_description || tr("কোনো বিবরণ দেওয়া হয়নি।", "No description provided.")}
            </p>
          </div>
        </div>

        {/* ব্যবসার ঠিকানা */}
        <div className="panel-card">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MapPin size={17} /> {tr("ব্যবসার ঠিকানা", "Business Address")}
          </h3>
          {addr ? (
            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
              <div className="detail-box"><div className="detail-label">{tr("নাম", "Name")}</div><div className="detail-value">{addr.full_name}</div></div>
              <div className="detail-box"><div className="detail-label">{tr("ফোন", "Phone")}</div><div className="detail-value numeric">{addr.phone}</div></div>
              <div className="detail-box"><div className="detail-label">{tr("জেলা / বিভাগ", "District / Division")}</div><div className="detail-value">{addr.district}{addr.division ? `, ${addr.division}` : ""}</div></div>
              <div className="detail-box"><div className="detail-label">{tr("এলাকা / পোস্টাল", "Area / Postal")}</div><div className="detail-value">{addr.area || "—"} {addr.postal_code ? `(${addr.postal_code})` : ""}</div></div>
              <div className="detail-box" style={{ gridColumn: "1 / -1" }}>
                <div className="detail-label">{tr("বিস্তারিত ঠিকানা", "Street Address")}</div>
                <div className="detail-value">{addr.street_address}</div>
              </div>
            </div>
          ) : (
            <p style={{ color: "var(--color-text-muted)" }}>
              {tr("কোনো ব্যবসার ঠিকানা যুক্ত করা হয়নি।", "No business address added yet.")}
            </p>
          )}
        </div>

        {/* আর্থিক বিবরণ: ওয়ালেট, আয়, কমিশন ও পেআউট */}
        {seller.wallet && (
          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Wallet size={17} /> {tr("সেলারের আর্থিক ও পেমেন্ট বিবরণ", "Seller Financials & Payouts")}
            </h3>
            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
              <div className="detail-box">
                <div className="detail-label">{tr("উত্তোলনযোগ্য ব্যালেন্স", "Available Balance")}</div>
                <div className="detail-value numeric" style={{ color: "var(--color-primary)" }}>
                  {fmtMoney(seller.wallet.available_balance)}
                </div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("পেন্ডিং ব্যালেন্স", "Pending Balance")}</div>
                <div className="detail-value numeric">{fmtMoney(seller.wallet.pending_balance)}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("মোট বিক্রয়", "Gross Sales")}</div>
                <div className="detail-value numeric">{fmtMoney(seller.wallet.gross_sales)}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("কমিশন (প্ল্যাটফর্ম)", "Platform Commission")}</div>
                <div className="detail-value numeric">{fmtMoney(seller.wallet.total_commission)}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("মোট নিট আয় (সক্রিয়)", "Total Net Earning")}</div>
                <div className="detail-value numeric">{fmtMoney(seller.wallet.total_earning)}</div>
              </div>
              <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                <div className="detail-label" style={{ color: "#065f46" }}>{tr("নিষ্পত্তি আয় (ডেলিভার্ড)", "Settled Earning")}</div>
                <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(seller.wallet.settled_earning ?? 0)}</div>
              </div>
              <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                <div className="detail-label" style={{ color: "#92400e" }}>{tr("পেন্ডিং আয় (চলমান)", "Pending Earning")}</div>
                <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(seller.wallet.pending_earning ?? 0)}</div>
              </div>
            </div>

            {seller.payouts?.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <h4 style={{ marginBottom: 8 }}>{tr("পেআউট ইতিহাস", "Payout History")}</h4>
                <div className="list-stack">
                  {seller.payouts.slice(0, getLimit("s_payouts")).map((po) => (
                    <div key={po.id} className="list-row-card" style={{ background: "#fff" }}>
                      <span>
                        <strong className="numeric">{po.payout_number}</strong> · {fmtMoney(po.amount)} ({po.payment_method}
                        {po.account_reference ? ` · ${po.account_reference}` : ""})
                      </span>
                      <span className={`status-pill ${po.status.toLowerCase()}`}>{po.status}</span>
                    </div>
                  ))}
                </div>
                <SeeMoreBar
                  total={seller.payouts.length}
                  visible={getLimit("s_payouts")}
                  onMore={() => showMore("s_payouts")}
                  onReset={() => resetLimit("s_payouts")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
              </div>
            )}

            {seller.recent_orders?.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <h4 style={{ marginBottom: 8 }}>{tr("সাম্প্রতিক সেলার অর্ডার", "Recent Seller Orders")}</h4>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{tr("অর্ডার #", "Order #")}</th>
                        <th>{tr("সাব-মোট", "Subtotal")}</th>
                        <th>{tr("কমিশন", "Commission")}</th>
                        <th>{tr("নিট আয়", "Earning")}</th>
                        <th>{tr("পেমেন্ট", "Payment")}</th>
                        <th>{tr("স্ট্যাটাস", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {seller.recent_orders.slice(0, getLimit("s_orders")).map((so) => (
                        <tr key={so.id}>
                          <td className="numeric"><strong>{so.order_number}</strong></td>
                          <td className="numeric">{fmtMoney(so.subtotal)}</td>
                          <td className="numeric">{fmtMoney(so.commission_amount)}</td>
                          <td className="numeric"><strong>{fmtMoney(so.seller_earning)}</strong></td>
                          <td><span className={`status-pill ${so.payment_status.toLowerCase()}`}>{so.payment_status}</span></td>
                          <td><span className={`status-pill ${so.order_status.toLowerCase()}`}>{so.order_status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <SeeMoreBar
                  total={seller.recent_orders.length}
                  visible={getLimit("s_orders")}
                  onMore={() => showMore("s_orders")}
                  onReset={() => resetLimit("s_orders")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
              </div>
            )}
          </div>
        )}

        {/* ২-স্তর KYC ডসিয়ার ও ছবি প্রিভিউ (Primary / Business) */}
        <div className="panel-card" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldCheck size={18} color="var(--color-primary)" />
              {tr("KYC যাচাই তথ্য ও আপলোডেড ছবি", "Seller KYC Dossier & Uploaded Files")}
            </h3>
            <span className={`status-pill ${seller.is_business_tier ? "approved" : "pending"}`}>
              {seller.is_business_tier ? tr("ব্যবসায়িক (BUSINESS)", "BUSINESS TIER") : tr("প্রাইমারি (PRIMARY)", "PRIMARY TIER")}
            </span>
          </div>

          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 12 }}>
            <div className="detail-box">
              <div className="detail-label">{tr("NID নম্বর", "NID Number")}</div>
              <div className="detail-value numeric">{seller.nid_number || "—"}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("NID ভেরিফায়েড ফোন", "NID-Verified Phone")}</div>
              <div className="detail-value numeric">{seller.verified_phone || "—"}</div>
            </div>
            {seller.is_business_tier && (
              <>
                <div className="detail-box">
                  <div className="detail-label">{tr("ট্রেড লাইসেন্স নম্বর", "Trade License #")}</div>
                  <div className="detail-value numeric">{seller.trade_license_number || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("TIN নম্বর", "TIN #")}</div>
                  <div className="detail-value numeric">{seller.tin_number || "—"}</div>
                </div>
                {seller.business_type === "PHARMACY" && (
                  <div className="detail-box">
                    <div className="detail-label">{tr("ড্রাগ লাইসেন্স নম্বর", "Drug License #")}</div>
                    <div className="detail-value numeric">{seller.drug_license_number || "—"}</div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            {[
              { label: tr("NID সামনের ছবি", "NID Front"), url: seller.nid_front_image_url },
              { label: tr("NID পেছনের ছবি", "NID Back"), url: seller.nid_back_image_url },
              ...(seller.is_business_tier
                ? [
                    { label: tr("ট্রেড লাইসেন্স", "Trade License"), url: seller.trade_license_file_url },
                    { label: tr("TIN সার্টিফিকেট", "TIN Certificate"), url: seller.tin_certificate_file_url },
                    ...(seller.business_type === "PHARMACY"
                      ? [{ label: tr("ড্রাগ লাইসেন্স", "Drug License"), url: seller.drug_license_file_url }]
                      : []),
                  ]
                : []),
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: 10,
                  padding: 10,
                  background: "#f8fafc",
                }}
              >
                <div style={{ fontSize: "0.76rem", fontWeight: 700, marginBottom: 6 }}>{item.label}</div>
                {item.url ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", textDecoration: "none" }}>
                    {/\.(jpe?g|png|webp)(\?|$)/i.test(item.url) ? (
                      <img
                        src={item.url}
                        alt={item.label}
                        style={{ width: "100%", height: 110, objectFit: "contain", background: "#fff", borderRadius: 6, border: "1px solid #e2e8f0" }}
                      />
                    ) : (
                      <div className="btn-outline" style={{ width: "100%", justifyContent: "center", height: 36, fontSize: "0.78rem" }}>
                        <FileText size={14} /> {tr("PDF / ফাইল খুলুন", "Open File")}
                      </div>
                    )}
                  </a>
                ) : (
                  <div style={{ fontSize: "0.78rem", color: "#b45309" }}>{tr("আপলোড করা হয়নি", "Not uploaded")}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* KYC ডকুমেন্ট ও ভেরিফিকেশন */}
        <div className="form-grid">
          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <FileText size={17} /> {tr("KYC ডকুমেন্টসমূহ", "KYC Documents")} ({fmtDigits(seller.documents?.length || 0)})
            </h3>
            {!seller.documents?.length ? (
              <p style={{ color: "var(--color-text-muted)" }}>
                {tr("কোনো ডকুমেন্ট আপলোড করা হয়নি।", "No documents uploaded yet.")}
              </p>
            ) : (
              <>
              <div className="list-stack">
                {seller.documents.slice(0, getLimit("s_docs")).map((doc) => (
                  <div key={doc.id} className="list-row-card" style={{ background: "#fff", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <strong>{doc.document_type}</strong>
                      <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                        {tr("নম্বর:", "Number:")} {doc.document_number_masked || "—"}
                        {doc.file_url && (
                          <>
                            {" · "}
                            <a href={doc.file_url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-primary)", fontWeight: 700 }}>
                              {tr("ফাইল দেখুন ↗", "View File ↗")}
                            </a>
                          </>
                        )}
                      </div>
                      {doc.rejection_reason && (
                        <div style={{ fontSize: "0.75rem", color: "#dc2626", marginTop: 2 }}>
                          {tr("কারণ:", "Reason:")} {doc.rejection_reason}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span className={`status-pill ${doc.status.toLowerCase()}`}>{doc.status}</span>
                      {doc.status !== "VERIFIED" && (
                        <button
                          type="button"
                          className="btn-success"
                          style={{ height: 28, fontSize: "0.72rem", padding: "0 8px" }}
                          disabled={submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            try {
                              await sellersApi.manageDocumentDecision(seller.id, doc.id, "VERIFIED");
                              await loadDetail();
                              onNotify(tr(`${doc.document_type} যাচাই হয়েছে!`, `${doc.document_type} verified!`), "success");
                            } catch (err) {
                              onNotify(err.message, "info");
                            } finally {
                              setSubmitting(false);
                            }
                          }}
                        >
                          <Check size={12} /> {tr("যাচাই", "Verify")}
                        </button>
                      )}
                      {doc.status !== "REJECTED" && (
                        <button
                          type="button"
                          className="btn-danger"
                          style={{ height: 28, fontSize: "0.72rem", padding: "0 8px" }}
                          disabled={submitting}
                          onClick={async () => {
                            const r = window.prompt(tr("বাতিলের কারণ লিখুন:", "Enter rejection reason:"));
                            if (!r || !r.trim()) return;
                            setSubmitting(true);
                            try {
                              await sellersApi.manageDocumentDecision(seller.id, doc.id, "REJECTED", r.trim());
                              await loadDetail();
                              onNotify(tr(`${doc.document_type} বাতিল হয়েছে।`, `${doc.document_type} rejected.`), "info");
                            } catch (err) {
                              onNotify(err.message, "info");
                            } finally {
                              setSubmitting(false);
                            }
                          }}
                        >
                          <X size={12} /> {tr("বাতিল", "Reject")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <SeeMoreBar
                total={seller.documents.length}
                visible={getLimit("s_docs")}
                onMore={() => showMore("s_docs")}
                onReset={() => resetLimit("s_docs")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
            )}
          </div>

          <div className="panel-card">
            <h3>{tr("ভেরিফিকেশন ও স্ট্যাটাস ইতিহাস", "Verification & Status History")}</h3>
            {seller.verifications?.map((v) => (
              <div key={v.id} className="list-row-card" style={{ background: "#fff", marginBottom: 8 }}>
                <div>
                  <strong>{v.verification_type}</strong>
                  {v.review_notes && <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>{v.review_notes}</div>}
                </div>
                <span className={`status-pill ${v.status.toLowerCase()}`}>{v.status}</span>
              </div>
            ))}
            {(seller.status_history || []).slice(0, getLimit("s_history")).map((h) => (
              <div key={h.id} className="review-card">
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <strong>{h.old_status || "NEW"} → {h.new_status}</strong>
                  <span className="numeric" style={{ color: "var(--color-text-subtle)" }}>
                    {new Date(h.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                  </span>
                </div>
                {h.reason && <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 2 }}>{h.reason}</div>}
              </div>
            ))}
            <SeeMoreBar
              total={(seller.status_history || []).length}
              visible={getLimit("s_history")}
              onMore={() => showMore("s_history")}
              onReset={() => resetLimit("s_history")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
        </div>

        {/* ওয়ার্নিং ও মন্তব্যের ইতিহাস */}
        <div className="panel-card">
          <h3>
            {tr(
              `মন্তব্য ও ওয়ার্নিং ইতিহাস (ওয়ার্নিং: ${fmtDigits(seller.warning_count || 0)} · মন্তব্য: ${fmtDigits(seller.remark_count || 0)})`,
              `Remarks & Warning History (Warnings: ${seller.warning_count || 0} · Remarks: ${seller.remark_count || 0})`
            )}
          </h3>
          {!seller.warnings?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>
              {tr("এখনো কোনো মন্তব্য বা ওয়ার্নিং পাঠানো হয়নি।", "No remarks or warnings sent yet.")}
            </p>
          ) : (
            <>
            <div className="list-stack">
              {seller.warnings.slice(0, getLimit("s_warnings")).map((w) => (
                <div key={w.id} className="review-card" style={{ marginBottom: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                    <span className={`status-pill ${w.warning_type === "WARNING" ? "suspended" : "pending"}`}>
                      {w.warning_type}
                    </span>
                    <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                      {w.issued_by_email || tr("ম্যানেজার", "Manager")} · {new Date(w.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                    </span>
                  </div>
                  <p style={{ marginTop: 6, fontSize: "0.9rem" }}>{w.message}</p>
                </div>
              ))}
            </div>
            <SeeMoreBar
              total={seller.warnings.length}
              visible={getLimit("s_warnings")}
              onMore={() => showMore("s_warnings")}
              onReset={() => resetLimit("s_warnings")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
            </>
          )}
        </div>

        {/* শেষ অংশ: মন্তব্য, ওয়ার্নিং ও চূড়ান্ত সিদ্ধান্ত */}
        <div className="panel-card" style={{ borderColor: "var(--color-primary)", background: "var(--color-primary-tint)" }}>
          <h3 style={{ color: "var(--color-primary-dark)" }}>
            {tr("মন্তব্য, সতর্কবার্তা ও সিদ্ধান্ত", "Remarks, Warnings & Decision")}
          </h3>
          <div className="form-field">
            <label htmlFor="seller-review-msg">
              {tr(
                "মন্তব্য / ওয়ার্নিং / বাতিল বা সাসপেন্ডের কারণ",
                "Remark / warning / reject or suspend reason"
              )}
            </label>
            <textarea
              id="seller-review-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={tr(
                "যেমন: আপনার ট্রেড লাইসেন্স স্পষ্ট ছবি আপলোড করুন / সব তথ্য সঠিক, অনুমোদন দেওয়া হলো...",
                "e.g. Please upload a clearer trade license / All details verified, approved..."
              )}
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
              <MessageSquare size={15} /> {tr("মন্তব্য পাঠান", "Send Remark")}
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ height: 42, padding: "0 18px", background: "var(--color-cta)" }}
              disabled={submitting}
              onClick={() => handleWarn("WARNING")}
            >
              <AlertTriangle size={15} /> {tr("ওয়ার্ন করুন", "Issue Warning")}
            </button>
            {seller.seller_status !== "APPROVED" && (
              <button
                type="button"
                className="btn-success"
                style={{ height: 42, padding: "0 18px" }}
                disabled={submitting}
                onClick={() => handleStatusAction("approve")}
              >
                <Check size={16} /> {tr("অনুমোদন করুন", "Approve")}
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
                <X size={16} /> {tr("বাতিল করুন", "Reject")}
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
                {tr("সাসপেন্ড করুন", "Suspend")}
              </button>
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
                  "সেলার প্রোফাইল স্থায়ীভাবে মুছে ফেলুন (অর্ডার/পণ্য থাকলে সুরক্ষার জন্য ব্লক করা হবে)।",
                  "Permanently delete this seller profile (blocked safely if linked orders/products exist)."
                )}
              </p>
            </div>
            <button
              type="button"
              className="btn-danger"
              style={{ height: 40, padding: "0 16px", display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} /> {tr("সেলার মুছুন", "Delete Seller")}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title={tr("সেলার প্রোফাইল মুছে ফেলবেন?", "Delete Seller Profile?")}
        itemLabel={`${seller.shop_name} (${seller.email})`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await sellersApi.manageDelete(seller.id);
            onNotify(tr("সেলার প্রোফাইল স্থায়ীভাবে মুছে ফেলা হয়েছে।", "Seller profile deleted permanently."), "success");
            onChanged?.();
            onBack();
          } catch (err) {
            onNotify(err.message, "info");
          }
        }}
      />
    </section>
  );
}
