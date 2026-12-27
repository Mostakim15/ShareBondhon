import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  CreditCard,
  MapPin,
  RotateCcw,
  Store,
  Trash2,
  User,
} from "lucide-react";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useLang } from "../context/LanguageContext";
import { apiRequest } from "../services/apiClient";
import { paymentsApi } from "../services/endpoints";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল পেমেন্ট ও লেনদেন বিবরণ পেজ (/manager/payments/:id)
export default function ManagerPaymentReviewPage({
  paymentId,
  onBack,
  onOpenUser,
  onOpenSeller,
  onChanged,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifyTxId, setVerifyTxId] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [openRawTx, setOpenRawTx] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/payments/${paymentId}/`);
      setPayment(data);
      const rem = data?.remaining_refundable ?? data?.amount;
      if (rem !== undefined && rem !== null) setRefundAmount(String(rem));
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setLoading(false);
    }
  }, [paymentId, onNotify]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleVerify = async (e) => {
    e.preventDefault();
    const txId = verifyTxId.trim() || `TXN-${Date.now()}`;
    setSubmitting(true);
    try {
      await paymentsApi.verify(payment.id, txId);
      setVerifyTxId("");
      await loadDetail();
      onChanged?.();
      onNotify(tr("পেমেন্ট ভেরিফাই সম্পন্ন হয়েছে!", "Payment verified successfully!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefund = async (e) => {
    e.preventDefault();
    if (!refundReason.trim()) {
      onNotify(tr("রিফান্ডের কারণ লিখুন।", "Please write a refund reason."), "info");
      return;
    }
    setSubmitting(true);
    try {
      await paymentsApi.refund(payment.id, refundAmount, refundReason.trim());
      setRefundReason("");
      await loadDetail();
      onChanged?.();
      onNotify(tr("রিফান্ড অনুমোদিত হয়েছে!", "Refund approved!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 980 }}>
          <div className="empty-state" style={{ padding: "22px 16px" }}>
            <ShareBondhonLoader
              message={tr("পেমেন্ট তথ্য লোড হচ্ছে...", "Loading payment details...")}
            />
          </div>
        </div>
      </section>
    );
  }

  if (!payment) {
    return (
      <section className="panel-page">
        <div className="container" style={{ maxWidth: 980 }}>
          <button type="button" className="auth-back-btn" onClick={onBack}>
            <ArrowLeft size={16} /> <span>{tr("পেমেন্ট তালিকায় ফিরুন", "Back to Payments")}</span>
          </button>
          <div className="empty-state">
            <h3>{tr("পেমেন্ট পাওয়া যায়নি", "Payment not found")}</h3>
          </div>
        </div>
      </section>
    );
  }

  const locale = isBn ? "bn-BD" : "en-US";
  const order = payment.order_details;
  const customer = payment.customer_details;
  const addr = order?.shipping_address_snapshot;

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 980 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>{tr("পেমেন্ট তালিকায় ফিরুন", "Back to Payments")}</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span className={`status-pill ${payment.status.toLowerCase()}`}>{payment.status}</span>
                <span className="role-badge-header">{payment.payment_method}</span>
              </div>
              <h1 className="panel-title" style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                <CreditCard size={24} /> {fmtMoney(payment.amount)}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                {tr("অর্ডার:", "Order:")} <strong className="numeric">{payment.order_number}</strong> ·{" "}
                {tr("তৈরি:", "Created:")} {new Date(payment.created_at).toLocaleString(locale)}
                {payment.paid_at ? ` · ${tr("পরিশোধ:", "Paid:")} ${new Date(payment.paid_at).toLocaleString(locale)}` : ""}
              </p>
            </div>
            {customer && onOpenUser && (
              <button
                type="button"
                className="btn-outline"
                onClick={() => onOpenUser(customer.user_id)}
              >
                <User size={15} />
                <span>{tr("ক্রেতার প্রোফাইল →", "View Customer →")}</span>
              </button>
            )}
          </div>

          <div className="detail-grid" style={{ marginTop: 16, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
            <div className="detail-box">
              <div className="detail-label">{tr("পেমেন্ট ID", "Payment ID")}</div>
              <div className="detail-value numeric" style={{ fontSize: "0.78rem", wordBreak: "break-all" }}>{payment.id}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("ক্রেতা", "Customer")}</div>
              <div className="detail-value">{customer?.full_name || payment.customer_name}</div>
              <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>{customer?.email || payment.customer_email}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("অর্ডার স্ট্যাটাস", "Order Status")}</div>
              <div className="detail-value">{order?.order_status || payment.order_status}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("সাব-মোট / ডেলিভারি", "Subtotal / Shipping")}</div>
              <div className="detail-value numeric">
                {fmtMoney(order?.subtotal || payment.amount)} / {fmtMoney(order?.shipping_total || 0)}
              </div>
            </div>
          </div>

          {addr && (
            <div style={{ marginTop: 12, fontSize: "0.86rem", color: "var(--color-text-muted)", display: "flex", gap: 6, alignItems: "center" }}>
              <MapPin size={15} />
              <span>
                {tr("ডেলিভারি ঠিকানা:", "Shipping:")} <strong>{addr.full_name}</strong> ({addr.phone}) —{" "}
                {addr.street_address}, {addr.area ? `${addr.area}, ` : ""}{addr.district}
              </span>
            </div>
          )}
        </div>

        {/* মাল্টি-সেলার স্প্লিট ও কমিশন বিবরণ */}
        {payment.seller_orders?.length > 0 && (
          <div className="panel-card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Store size={17} /> {tr("সেলার-ভিত্তিক বিভাজন ও কমিশন", "Seller Split & Commission Breakdown")}
            </h3>
            <div className="list-stack">
              {payment.seller_orders.map((so) => (
                <div key={so.id} className="panel-card" style={{ marginBottom: 0, background: "var(--color-bg)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenSeller?.(so.seller_id)}
                        style={{ background: "none", border: "none", padding: 0, fontWeight: 700, color: "var(--color-primary)", cursor: "pointer", fontSize: "0.96rem" }}
                      >
                        {so.shop_name} →
                      </button>
                      <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
                        {tr("সাব-মোট:", "Subtotal:")} {fmtMoney(so.subtotal)} ·{" "}
                        {tr("কমিশন:", "Commission:")} {fmtMoney(so.commission_amount)} ·{" "}
                        {tr("সেলারের আয়:", "Seller Earning:")} <strong>{fmtMoney(so.seller_earning)}</strong>
                      </div>
                    </div>
                    <span className={`status-pill ${so.status.toLowerCase()}`}>{so.status}</span>
                  </div>
                  {so.items?.length > 0 && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--color-border)", fontSize: "0.84rem" }}>
                      {so.items.map((it) => (
                        <div key={it.id} style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                          <span>• {it.product_title} × {fmtDigits(it.quantity)}</span>
                          <span className="numeric">{fmtMoney(it.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* গেটওয়ে ট্রানজেকশন ইতিহাস */}
        <div className="panel-card">
          <h3>{tr("গেটওয়ে ট্রানজেকশন লগ", "Gateway Transactions")} ({fmtDigits(payment.transactions?.length || 0)})</h3>
          {!payment.transactions?.length ? (
            <p style={{ color: "var(--color-text-muted)" }}>
              {tr("এখনো কোনো ট্রানজেকশন রেকর্ড নেই।", "No gateway transactions recorded yet.")}
            </p>
          ) : (
            <div className="list-stack">
              {payment.transactions.map((tx) => (
                <div key={tx.id} className="review-card" style={{ marginBottom: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <strong className="numeric">{tx.provider_transaction_id || "—"}</strong>{" "}
                      <span className="role-badge-header">{tx.transaction_type}</span>{" "}
                      <span className={`status-pill ${tx.status.toLowerCase()}`}>{tx.status}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <strong className="numeric">{fmtMoney(tx.amount)}</strong>
                      <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                        {new Date(tx.created_at).toLocaleString(locale)}
                      </span>
                      {tx.provider_response && (
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ height: 28, fontSize: "0.75rem" }}
                          onClick={() => setOpenRawTx(openRawTx === tx.id ? null : tx.id)}
                        >
                          <Code2 size={13} /> JSON
                        </button>
                      )}
                    </div>
                  </div>
                  {openRawTx === tx.id && tx.provider_response && (
                    <pre
                      style={{
                        marginTop: 8,
                        padding: 10,
                        background: "#0f172a",
                        color: "#e2e8f0",
                        borderRadius: 8,
                        fontSize: "0.75rem",
                        overflowX: "auto",
                        maxHeight: 260,
                      }}
                    >
                      {JSON.stringify(tx.provider_response, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* রিফান্ড ইতিহাস */}
        {payment.refunds?.length > 0 && (
          <div className="panel-card">
            <h3>{tr("রিফান্ড ইতিহাস", "Refund History")} ({fmtDigits(payment.refunds.length)})</h3>
            <div className="list-stack">
              {payment.refunds.map((rf) => (
                <div key={rf.id} className="list-row-card" style={{ background: "#fff" }}>
                  <div>
                    <strong className="numeric">{fmtMoney(rf.amount)}</strong> ·{" "}
                    <span className={`status-pill ${rf.status.toLowerCase()}`}>{rf.status}</span>
                    <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
                      {rf.reason} {rf.manager_email ? `(${rf.manager_email})` : ""}
                    </div>
                  </div>
                  <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                    {new Date(rf.created_at).toLocaleString(locale)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* অ্যাকশন: ভেরিফাই বা রিফান্ড */}
        <div className="form-grid">
          {payment.status === "PENDING" && (
            <form onSubmit={handleVerify} className="panel-card" style={{ borderColor: "#6ee7b7", background: "#ecfdf5" }}>
              <h3 style={{ display: "flex", alignItems: "center", gap: 6, color: "#065f46" }}>
                <CheckCircle2 size={17} /> {tr("পেমেন্ট ম্যানুয়াল ভেরিফাই", "Verify Payment Manually")}
              </h3>
              <div className="form-field">
                <label>{tr("ট্রানজেকশন ID (ঐচ্ছিক)", "Provider Transaction ID (Optional)")}</label>
                <input
                  value={verifyTxId}
                  onChange={(e) => setVerifyTxId(e.target.value)}
                  placeholder="TXN-..."
                />
              </div>
              <button type="submit" className="btn-success" disabled={submitting}>
                {tr("ভেরিফাই ও PAID করুন", "Verify & Mark Paid")}
              </button>
            </form>
          )}

          {payment.status === "PAID" && (
            <form onSubmit={handleRefund} className="panel-card" style={{ borderColor: "#fdba74", background: "#fff7ed" }}>
              <h3 style={{ display: "flex", alignItems: "center", gap: 6, color: "#9a3412" }}>
                <RotateCcw size={17} /> {tr("রিফান্ড ইস্যু করুন", "Issue Refund")}
              </h3>
              <div style={{ fontSize: "0.82rem", color: "#7c2d12", marginBottom: 10 }}>
                {tr("ইতিমধ্যে রিফান্ড:", "Already Refunded:")}{" "}
                <strong className="numeric">{fmtMoney(payment.already_refunded || 0)}</strong> ·{" "}
                {tr("সর্বোচ্চ রিফান্ডযোগ্য:", "Remaining Refundable:")}{" "}
                <strong className="numeric">{fmtMoney(payment.remaining_refundable ?? payment.amount)}</strong>
              </div>
              <div className="form-field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <label style={{ margin: 0 }}>{tr("রিফান্ড পরিমাণ (৳)", "Refund Amount (৳)")}</label>
                  <button
                    type="button"
                    style={{ border: "none", background: "none", color: "#9a3412", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer", padding: 0 }}
                    onClick={() => setRefundAmount(String(payment.remaining_refundable ?? payment.amount))}
                  >
                    {tr("সর্বোচ্চ বসান:", "Fill exact:")}{" "}
                    <span className="numeric">{fmtMoney(payment.remaining_refundable ?? payment.amount)}</span>
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payment.remaining_refundable ?? payment.amount}
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>{tr("রিফান্ডের কারণ *", "Reason *")}</label>
                <textarea
                  rows={2}
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder={tr("রিফান্ডের কারণ লিখুন...", "Enter refund reason...")}
                />
              </div>
              <button type="submit" className="btn-danger" disabled={submitting}>
                {tr("রিফান্ড অনুমোদন করুন", "Approve Refund")}
              </button>
            </form>
          )}
        </div>

        {/* Danger Zone (GitHub-style Delete Confirmation) */}
        <div className="panel-card" style={{ borderColor: "#fca5a5", background: "#fef2f2" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, color: "#991b1b" }}>{tr("ডেঞ্জার জোন", "Danger Zone")}</h3>
              <p style={{ fontSize: "0.84rem", color: "#7f1d1d", marginTop: 4 }}>
                {tr(
                  "এই পেমেন্ট রেকর্ডটি স্থায়ীভাবে মুছে ফেলুন (রিফান্ড রেকর্ড যুক্ত থাকলে ব্লক করা হবে)।",
                  "Permanently delete this payment record (blocked if linked refund records exist)."
                )}
              </p>
            </div>
            <button
              type="button"
              className="btn-danger"
              style={{ height: 40, padding: "0 16px", display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} /> {tr("পেমেন্ট মুছুন", "Delete Payment")}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title={tr("পেমেন্ট রেকর্ড মুছে ফেলবেন?", "Delete Payment Record?")}
        itemLabel={`${payment.order_number} · ${payment.payment_method} · ${fmtMoney(payment.amount)}`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await paymentsApi.manageDelete(payment.id);
            onNotify(tr("পেমেন্ট রেকর্ড স্থায়ীভাবে মুছে ফেলা হয়েছে।", "Payment record deleted permanently."), "success");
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
