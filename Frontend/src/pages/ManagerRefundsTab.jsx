// ম্যানেজারের জন্য কাস্টমার রিফান্ড আবেদন (Refund Appeals) যাচাই ও অনুমোদন/বাতিল ট্যাব

import { useState } from "react";
import { Copy, Eye, FileText, RotateCcw, X } from "lucide-react";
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

const CATEGORY_LABELS = {
  DAMAGED: { bn: "ক্ষতিগ্রস্ত পণ্য", en: "Damaged Item" },
  WRONG_ITEM: { bn: "ভুল পণ্য পেয়েছি", en: "Wrong Item" },
  DEFECTIVE: { bn: "নষ্ট / মেয়াদোত্তীর্ণ", en: "Defective / Expired" },
  MISSING_ITEM: { bn: "পণ্য কম পেয়েছি", en: "Missing Item" },
  QUALITY_ISSUE: { bn: "মানের সমস্যা", en: "Quality Issue" },
  OTHER: { bn: "অন্যান্য", en: "Other" },
};

export default function ManagerRefundsTab({ appeals = [], onChanged, onNotify }) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const { getLimit, showMore, resetLimit } = useListLimits();

  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("DESC");
  const [filter, setFilter] = useState("ALL");
  const [reviewing, setReviewing] = useState(null);
  const [managerNote, setManagerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const countBy = (st) => appeals.filter((a) => a.status === st).length;
  const sumBy = (st) =>
    appeals.filter((a) => a.status === st).reduce((acc, a) => acc + Number(a.amount || 0), 0);

  const filtered = sortByTime(
    appeals.filter((a) => {
      if (filter !== "ALL" && a.status !== filter) return false;
      return matchSearch(search, [
        a.order_number,
        a.customer_name,
        a.customer_email,
        a.refund_category,
        a.reason,
        a.payout_method,
        a.payout_account,
        a.status,
      ]);
    }),
    sortOrder
  );
  const limit = getLimit("mgr_refund_appeals");

  const handleDecision = async (action) => {
    if (!reviewing) return;
    if (action === "REJECT" && !managerNote.trim()) {
      onNotify(tr("বাতিলের কারণ লিখুন।", "Please provide a reason for rejecting this appeal."), "info");
      return;
    }
    setSubmitting(true);
    try {
      await paymentsApi.decideRefundRequest(reviewing.id, {
        action,
        manager_note: managerNote.trim(),
      });
      onNotify(
        action === "APPROVE"
          ? tr(
              "রিফান্ড আবেদন অনুমোদিত ও কমিশন/ওয়ালেট অ্যাডজাস্ট সম্পন্ন!",
              "Refund appeal approved & commissions/wallet adjusted!"
            )
          : tr("রিফান্ড আবেদন বাতিল করা হয়েছে।", "Refund appeal rejected."),
        action === "APPROVE" ? "success" : "info"
      );
      setReviewing(null);
      setManagerNote("");
      await onChanged?.();
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = async (val, label) => {
    try {
      await navigator.clipboard.writeText(String(val));
      onNotify(tr(`${label} কপি হয়েছে!`, `${label} copied!`), "success");
    } catch {
      onNotify(tr("কপি করা যায়নি।", "Could not copy."), "info");
    }
  };

  return (
    <div className="panel-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <RotateCcw size={17} /> {tr("কাস্টমার রিফান্ড আবেদনসমূহ", "Customer Refund Appeals")}
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
            {tr(
              "শুধুমাত্র ডেলিভারি সম্পন্ন (DELIVERED) ও PAID অর্ডারের আবেদন এখানে আসে। অনুমোদন করলে কমিশন থেকে অটো মাইনাস হবে।",
              "Only DELIVERED & PAID orders can submit appeals. Approving automatically adjusts commissions and wallets."
            )}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={tr("অর্ডার #, ক্রেতা, কারণ বা নম্বর...", "Search order #, customer, reason...")}
          />
          <TimeSortSelect value={sortOrder} onChange={setSortOrder} isBn={isBn} />
        </div>
      </div>

      <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}>
        <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
          <div className="detail-label" style={{ color: "#92400e" }}>{tr(`অপেক্ষমাণ (${fmtDigits(countBy("PENDING"))})`, `Pending (${countBy("PENDING")})`)}</div>
          <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(sumBy("PENDING"))}</div>
        </div>
        <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
          <div className="detail-label" style={{ color: "#065f46" }}>{tr(`সম্পন্ন (${fmtDigits(countBy("COMPLETED"))})`, `Completed (${countBy("COMPLETED")})`)}</div>
          <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(sumBy("COMPLETED"))}</div>
        </div>
        <div className="detail-box" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
          <div className="detail-label" style={{ color: "#991b1b" }}>{tr(`বাতিল (${fmtDigits(countBy("REJECTED"))})`, `Rejected (${countBy("REJECTED")})`)}</div>
          <div className="detail-value numeric" style={{ color: "#991b1b" }}>{fmtMoney(sumBy("REJECTED"))}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {[
          { key: "ALL", label: tr("সব", "All") },
          { key: "PENDING", label: tr("পেন্ডিং", "Pending") },
          { key: "COMPLETED", label: tr("অনুমোদিত", "Completed") },
          { key: "REJECTED", label: tr("বাতিল", "Rejected") },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            className={`panel-tab ${filter === f.key ? "active" : ""}`}
            style={{ height: 34, fontSize: "0.8rem" }}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: "var(--color-text-muted)" }}>
          {tr("কোনো রিফান্ড আবেদন পাওয়া যায়নি।", "No refund appeals found.")}
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr("অর্ডার # ও তারিখ", "Order # & Date")}</th>
                  <th>{tr("ক্রেতা", "Customer")}</th>
                  <th>{tr("কারণ", "Category")}</th>
                  <th>{tr("পরিমাণ", "Amount")}</th>
                  <th>{tr("স্ট্যাটাস", "Status")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((a) => (
                  <tr
                    key={a.id}
                    className="clickable-row"
                    onClick={() => {
                      setReviewing(a);
                      setManagerNote(a.manager_note || "");
                    }}
                  >
                    <td className="numeric">
                      <strong>{a.order_number}</strong>
                      <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>
                        {fmtDateTime(a.created_at, isBn)}
                      </div>
                    </td>
                    <td>
                      <div><strong>{a.customer_name}</strong></div>
                      <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)" }}>{a.customer_email}</div>
                    </td>
                    <td>
                      <span className="role-badge-header" style={{ fontSize: "0.72rem" }}>
                        {CATEGORY_LABELS[a.refund_category]?.[lang] || a.refund_category || "OTHER"}
                      </span>
                      {a.evidence_url && (
                        <div style={{ fontSize: "0.72rem", color: "var(--color-primary)", marginTop: 2 }}>
                          📎 {tr("প্রমাণ সংযুক্ত", "Evidence attached")}
                        </div>
                      )}
                    </td>
                    <td className="numeric"><strong>{fmtMoney(a.amount)}</strong></td>
                    <td><span className={`status-pill ${a.status.toLowerCase()}`}>{a.status}</span></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={a.status === "PENDING" ? "btn-primary" : "btn-outline"}
                        style={{ height: 32, fontSize: "0.78rem" }}
                        onClick={() => {
                          setReviewing(a);
                          setManagerNote(a.manager_note || "");
                        }}
                      >
                        <Eye size={13} /> {a.status === "PENDING" ? tr("যাচাই করুন →", "Review →") : tr("বিবরণ", "Details")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SeeMoreBar
            total={filtered.length}
            visible={limit}
            onMore={() => showMore("mgr_refund_appeals")}
            onReset={() => resetLimit("mgr_refund_appeals")}
            tr={tr}
            fmtDigits={fmtDigits}
          />
        </>
      )}

      {reviewing && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1050, display: "grid", placeItems: "center", padding: 16 }}
          onClick={() => setReviewing(null)}
        >
          <div
            className="panel-card"
            style={{ width: "100%", maxWidth: 600, maxHeight: "90vh", overflowY: "auto", margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>{tr("রিফান্ড আবেদন যাচাই", "Review Refund Appeal")}</h3>
                <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                  <strong className="numeric">{reviewing.order_number}</strong> · {reviewing.customer_name} ·{" "}
                  <span className={`status-pill ${reviewing.status.toLowerCase()}`}>{reviewing.status}</span>
                </div>
              </div>
              <button type="button" className="btn-outline" style={{ height: 34, padding: "0 10px" }} onClick={() => setReviewing(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="detail-grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 12 }}>
              <div className="detail-box">
                <div className="detail-label">{tr("আবেদনের পরিমাণ", "Requested Refund")}</div>
                <div className="detail-value numeric" style={{ color: "#b91c1c" }}>{fmtMoney(reviewing.amount)}</div>
                <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)" }}>
                  {tr("মূল পেমেন্ট:", "Paid:")} {fmtMoney(reviewing.payment_amount)} ({reviewing.payment_method})
                </div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("রিফান্ড নেওয়ার মাধ্যম", "Refund Destination")}</div>
                <div className="detail-value" style={{ fontSize: "0.9rem" }}>{reviewing.payout_method || "ORIGINAL_METHOD"}</div>
                {reviewing.payout_account && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                    <strong className="numeric" style={{ fontSize: "0.84rem" }}>{reviewing.payout_account}</strong>
                    <button
                      type="button"
                      style={{ border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--color-primary)" }}
                      onClick={() => copyText(reviewing.payout_account, tr("অ্যাকাউন্ট", "Account"))}
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="detail-box" style={{ marginBottom: 12, background: "#f8fafc" }}>
              <div className="detail-label">
                {tr("কারণ:", "Reason:")} {CATEGORY_LABELS[reviewing.refund_category]?.[lang] || reviewing.refund_category || "OTHER"}
              </div>
              <div style={{ fontSize: "0.9rem", marginTop: 4, lineHeight: 1.5 }}>{reviewing.reason}</div>
            </div>

            {reviewing.evidence_url && (
              <div className="detail-box" style={{ marginBottom: 12, background: "#f0fdfa", borderColor: "#99f6e4" }}>
                <div className="detail-label">{tr("সংযুক্ত প্রমাণপত্র", "Evidence Attachment")}</div>
                <a
                  href={reviewing.evidence_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 700, color: "var(--color-primary-dark)", fontSize: "0.86rem", marginTop: 4 }}
                >
                  <FileText size={14} /> {tr("নতুন ট্যাবে প্রমাণ দেখুন →", "Open Evidence →")}
                </a>
                {/\.(jpg|jpeg|png|webp)(\?|$)/i.test(reviewing.evidence_url) && (
                  <img
                    src={reviewing.evidence_url}
                    alt="Refund evidence"
                    style={{ display: "block", maxWidth: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 8, marginTop: 8, border: "1px solid var(--color-border)", background: "#fff" }}
                  />
                )}
              </div>
            )}

            {reviewing.status === "PENDING" ? (
              <div style={{ paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
                <div className="form-field">
                  <label>{tr("ম্যানেজারের মন্তব্য / বাতিলের কারণ", "Manager Note / Rejection Reason")}</label>
                  <textarea
                    rows={2}
                    value={managerNote}
                    onChange={(e) => setManagerNote(e.target.value)}
                    placeholder={tr("সিদ্ধান্তের কারণ বা ট্রান্সফার নোট লিখুন...", "Enter note for customer...")}
                  />
                </div>
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                  <button type="button" className="btn-danger" disabled={submitting} onClick={() => handleDecision("REJECT")}>
                    {tr("আবেদন বাতিল", "Reject Appeal")}
                  </button>
                  <button type="button" className="btn-success" disabled={submitting} onClick={() => handleDecision("APPROVE")}>
                    {tr("অনুমোদন ও রিফান্ড সম্পন্ন", "Approve & Process Refund")}
                  </button>
                </div>
              </div>
            ) : (
              reviewing.manager_note && (
                <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <div className="detail-label" style={{ color: "#92400e" }}>{tr("ম্যানেজারের মন্তব্য", "Manager Note")}</div>
                  <div style={{ fontSize: "0.86rem", color: "#78350f" }}>{reviewing.manager_note}</div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
