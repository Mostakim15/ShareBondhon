// কাস্টমারের জন্য রিফান্ড আবেদন (Refund Appeal) ফর্ম ও ইতিহাস — শুধুমাত্র DELIVERED ও PAID অর্ডারের জন্য

import { useEffect, useState } from "react";
import { FileText, RotateCcw } from "lucide-react";
import BdPhoneInput from "../components/BdPhoneInput";
import {
  SearchInput,
  SeeMoreBar,
  TimeSortSelect,
  matchSearch,
  sortByTime,
  useListLimits,
} from "../components/ListControls";
import { useLang } from "../context/LanguageContext";
import { paymentsApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

const CATEGORIES = [
  { value: "DAMAGED", bn: "ক্ষতিগ্রস্ত পণ্য", en: "Damaged Item" },
  { value: "WRONG_ITEM", bn: "ভুল পণ্য পেয়েছি", en: "Wrong Item Received" },
  { value: "DEFECTIVE", bn: "নষ্ট / মেয়াদোত্তীর্ণ", en: "Defective / Expired" },
  { value: "MISSING_ITEM", bn: "পণ্য কম পেয়েছি", en: "Missing Item" },
  { value: "QUALITY_ISSUE", bn: "মানের সমস্যা", en: "Quality Issue" },
  { value: "OTHER", bn: "অন্যান্য", en: "Other" },
];

export default function AccountRefundsTab({
  orders = [],
  appeals = [],
  preselectedOrderId = "",
  onSubmitted,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const { getLimit, showMore, resetLimit } = useListLimits();

  // শুধুমাত্র DELIVERED এবং PAID অর্ডারেই রিফান্ড আবেদন করা যাবে
  const eligibleOrders = orders.filter(
    (o) => o.order_status === "DELIVERED" && o.payment_status === "PAID"
  );

  const [orderId, setOrderId] = useState(preselectedOrderId || eligibleOrders[0]?.id || "");
  const [category, setCategory] = useState("DAMAGED");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("ORIGINAL_METHOD");
  const [payoutAccount, setPayoutAccount] = useState("");
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("DESC");

  useEffect(() => {
    if (preselectedOrderId) {
      setOrderId(preselectedOrderId);
    } else if (!orderId && eligibleOrders.length > 0) {
      setOrderId(eligibleOrders[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedOrderId, eligibleOrders.length]);

  const selectedOrder = eligibleOrders.find((o) => String(o.id) === String(orderId));

  useEffect(() => {
    if (selectedOrder) {
      setAmount(String(selectedOrder.grand_total));
    }
  }, [selectedOrder]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!orderId) {
      onNotify(tr("একটি ডেলিভার্ড অর্ডার নির্বাচন করুন।", "Please select a delivered order."), "info");
      return;
    }
    if (!reason.trim()) {
      onNotify(tr("রিফান্ডের বিস্তারিত কারণ লিখুন।", "Please describe why you are appealing."), "info");
      return;
    }
    if (payoutMethod !== "ORIGINAL_METHOD" && !payoutAccount.trim()) {
      onNotify(
        tr("রিফান্ড গ্রহণের অ্যাকাউন্ট/মোবাইল নম্বর লিখুন।", "Please enter your refund account/number."),
        "info"
      );
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("order", orderId);
      fd.append("refund_category", category);
      fd.append("amount", amount);
      fd.append("reason", reason.trim());
      fd.append("payout_method", payoutMethod);
      fd.append("payout_account", payoutMethod === "ORIGINAL_METHOD" ? "" : payoutAccount.trim());
      if (evidenceFile) fd.append("evidence_file", evidenceFile);

      await paymentsApi.submitRefundRequest(fd);
      setReason("");
      setPayoutAccount("");
      setEvidenceFile(null);
      await onSubmitted?.();
      onNotify(
        tr(
          "আপনার রিফান্ড আবেদন সফলভাবে জমা হয়েছে! ম্যানেজার যাচাই করে সিদ্ধান্ত জানাবেন।",
          "Your refund appeal has been submitted! A manager will review and notify you."
        ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredAppeals = sortByTime(
    appeals.filter((a) =>
      matchSearch(search, [a.order_number, a.refund_category, a.reason, a.status, a.payout_method, a.amount])
    ),
    sortOrder
  );
  const limit = getLimit("acct_refunds");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="panel-card">
        <h3 style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
          <RotateCcw size={17} /> {tr("রিফান্ড আবেদন (Refund Appeal)", "Submit a Refund Appeal")}
        </h3>
        <p style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginBottom: 14 }}>
          {tr(
            "নিয়ম: ডেলিভারি সম্পন্ন হওয়ার আগে রিফান্ড আবেদন করা যাবে না। শুধুমাত্র DELIVERED এবং PAID অর্ডারের জন্য নিচের ফর্মে প্রমাণ ও তথ্যসহ আবেদন করুন।",
            "Policy: Refund appeals are only accepted after an order is DELIVERED and PAID. Provide full details and optional proof below."
          )}
        </p>

        {eligibleOrders.length === 0 ? (
          <div className="demo-hint" style={{ margin: 0 }}>
            {tr(
              "এই মুহূর্তে আপনার কোনো DELIVERED ও PAID অর্ডার নেই যেখানে রিফান্ড আবেদন করা যাবে।",
              "You currently have no DELIVERED & PAID orders eligible for a refund appeal."
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-grid-3">
              <div className="form-field">
                <label>{tr("অর্ডার নির্বাচন করুন *", "Select Delivered Order *")}</label>
                <select required value={orderId} onChange={(e) => setOrderId(e.target.value)}>
                  {eligibleOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_number} — {fmtMoney(o.grand_total)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>{tr("সমস্যার ধরণ *", "Refund Category *")}</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{isBn ? c.bn : c.en}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>{tr("আবেদনের পরিমাণ (৳) *", "Requested Amount (৳) *")}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedOrder?.grand_total || undefined}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>{tr("রিফান্ড নেওয়ার মাধ্যম *", "Refund Payout Method *")}</label>
                <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)}>
                  <option value="ORIGINAL_METHOD">{tr("যে মাধ্যমে পেমেন্ট করেছি", "Original Payment Method")}</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>
              {payoutMethod !== "ORIGINAL_METHOD" && (
                <div className="form-field">
                  <label>{tr(`${payoutMethod} নম্বর / অ্যাকাউন্ট *`, `${payoutMethod} Number / Account *`)}</label>
                  {payoutMethod === "BANK" ? (
                    <input
                      required
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccount(e.target.value)}
                      placeholder={tr("ব্যাংক, ব্রাঞ্চ ও অ্যাকাউন্ট নম্বর", "Bank, branch & account no.")}
                    />
                  ) : (
                    <BdPhoneInput
                      required
                      value={payoutAccount}
                      onChange={setPayoutAccount}
                    />
                  )}
                </div>
              )}
            </div>

            <div className="form-field">
              <label>{tr("বিস্তারিত কারণ ও আপিল বার্তা *", "Detailed Reason / Appeal Message *")}</label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={tr("পণ্যে কী সমস্যা হয়েছে বিস্তারিত লিখুন...", "Explain the issue clearly...")}
              />
            </div>

            <div className="form-field">
              <label>{tr("প্রমাণের ছবি বা PDF (ঐচ্ছিক, সর্বোচ্চ ৫ MB)", "Evidence Photo or PDF (Optional, max 5 MB)")}</label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    e.target.value = "";
                    onNotify(tr("ফাইলের সাইজ সর্বোচ্চ ৫ MB হতে হবে।", "File must be 5 MB or smaller."), "info");
                    return;
                  }
                  setEvidenceFile(file);
                }}
              />
              {evidenceFile && (
                <div style={{ fontSize: "0.75rem", color: "var(--color-primary)", marginTop: 4 }}>
                  📎 {evidenceFile.name}
                </div>
              )}
            </div>

            <button type="submit" className="btn-cta" disabled={submitting}>
              {submitting
                ? tr("জমা হচ্ছে...", "Submitting...")
                : tr("রিফান্ড আবেদন জমা দিন", "Submit Refund Appeal")}
            </button>
          </form>
        )}
      </div>

      <div className="panel-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>
            {tr("আমার রিফান্ড আবেদনসমূহ", "My Refund Appeals")} ({fmtDigits(appeals.length)})
          </h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={tr("অর্ডার #, কারণ বা স্ট্যাটাস...", "Search order #, reason, status...")}
            />
            <TimeSortSelect value={sortOrder} onChange={setSortOrder} isBn={isBn} />
          </div>
        </div>

        {filteredAppeals.length === 0 ? (
          <p style={{ color: "var(--color-text-muted)" }}>
            {tr("এখনো কোনো রিফান্ড আবেদন নেই।", "No refund appeals yet.")}
          </p>
        ) : (
          <>
            <div className="list-stack">
              {filteredAppeals.slice(0, limit).map((a) => (
                <div key={a.id} className="list-row-card" style={{ background: "#fff", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <strong className="numeric">{a.order_number}</strong>
                      <span className={`status-pill ${a.status.toLowerCase()}`}>{a.status}</span>
                      <strong className="numeric" style={{ color: "#b91c1c" }}>{fmtMoney(a.amount)}</strong>
                    </div>
                    <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                      {a.reason}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)", marginTop: 3 }}>
                      {fmtDateTime(a.created_at, isBn)}
                      {a.evidence_url && (
                        <>
                          {" · "}
                          <a href={a.evidence_url} target="_blank" rel="noreferrer" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
                            <FileText size={11} style={{ verticalAlign: "middle" }} /> {tr("প্রমাণ দেখুন", "View Proof")}
                          </a>
                        </>
                      )}
                    </div>
                    {a.manager_note && (
                      <div style={{ fontSize: "0.8rem", marginTop: 5, color: "#92400e", fontWeight: 600 }}>
                        {tr("ম্যানেজারের মন্তব্য:", "Manager Note:")} {a.manager_note}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <SeeMoreBar
              total={filteredAppeals.length}
              visible={limit}
              onMore={() => showMore("acct_refunds")}
              onReset={() => resetLimit("acct_refunds")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </>
        )}
      </div>
    </div>
  );
}
