// সেলার ও ম্যানেজারের জন্য শেয়ার্ড পেআউট মেথড ফিল্ড ও বিবরণ ভিউ কম্পোনেন্ট

import { Copy, FileText } from "lucide-react";
import BdPhoneInput from "./BdPhoneInput";

export const EMPTY_PAYOUT_DETAILS = {
  mobile_number: "",
  account_type: "Personal",
  account_holder_name: "",
  bank_name: "",
  branch_name: "",
  account_number: "",
  routing_number: "",
  note: "",
};

export function buildPayoutFormData({ amount, payment_method, details, docFile }) {
  const method = (payment_method || "BKASH").toUpperCase();
  const payloadDetails =
    method === "BANK"
      ? {
          bank_name: (details.bank_name || "").trim(),
          branch_name: (details.branch_name || "").trim(),
          account_holder_name: (details.account_holder_name || "").trim(),
          account_number: (details.account_number || "").trim(),
          routing_number: (details.routing_number || "").trim(),
          note: (details.note || "").trim(),
        }
      : {
          mobile_number: (details.mobile_number || "").trim(),
          account_type: (details.account_type || "Personal").trim(),
          account_holder_name: (details.account_holder_name || "").trim(),
          note: (details.note || "").trim(),
        };

  const account_reference =
    method === "BANK"
      ? [payloadDetails.bank_name, payloadDetails.account_number].filter(Boolean).join(" · ")
      : payloadDetails.mobile_number;

  const fd = new FormData();
  if (amount !== undefined && amount !== null && String(amount).trim() !== "") {
    fd.append("amount", String(amount).trim());
  }
  fd.append("payment_method", method);
  fd.append("account_reference", account_reference);
  fd.append("payment_details", JSON.stringify(payloadDetails));
  if (docFile) {
    fd.append("supporting_document", docFile);
  }
  return fd;
}

export function validatePayoutInput({ amount, payment_method, details }, tr) {
  if (amount !== undefined && amount !== null) {
    const num = Number(amount);
    if (!num || num <= 0) {
      return tr("সঠিক উত্তোলনের পরিমাণ লিখুন।", "Please enter a valid payout amount.");
    }
  }
  const method = (payment_method || "").toUpperCase();
  if (method === "BANK") {
    if (!details.bank_name?.trim()) return tr("ব্যাংকের নাম লিখুন।", "Bank name is required.");
    if (!details.branch_name?.trim()) return tr("ব্রাঞ্চের নাম লিখুন।", "Branch name is required.");
    if (!details.account_holder_name?.trim()) {
      return tr("অ্যাকাউন্ট হোল্ডারের নাম লিখুন।", "Account holder name is required.");
    }
    if (!details.account_number?.trim()) {
      return tr("ব্যাংক অ্যাকাউন্ট নম্বর লিখুন।", "Bank account number is required.");
    }
    if (!details.routing_number?.trim()) {
      return tr("রাউটিং নম্বর লিখুন।", "Routing number is required.");
    }
  } else {
    const digits = String(details.mobile_number || "").replace(/\D/g, "");
    const normalized = digits.startsWith("8801") && digits.length === 13 ? digits.slice(2) : digits;
    if (!/^01[3-9]\d{8}$/.test(normalized)) {
      return tr(
        `সঠিক বাংলাদেশি ${method} নম্বর দিন (01XXXXXXXXX — যেমন 013 থেকে 019)।`,
        `Enter a valid Bangladeshi ${method} number (01XXXXXXXXX, starting with 013–019).`
      );
    }
  }
  return null;
}

export function PayoutMethodFields({ method, details, onChange, tr }) {
  const m = (method || "BKASH").toUpperCase();
  const set = (key) => (e) => onChange({ ...details, [key]: e.target.value });

  return (
    <>
      {m === "BANK" ? (
        <>
          <div className="form-grid" style={{ gap: 10 }}>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr("ব্যাংকের নাম *", "Bank Name *")}</label>
              <input
                required
                value={details.bank_name || ""}
                onChange={set("bank_name")}
                placeholder={tr("যেমন: Dutch-Bangla Bank", "e.g. Dutch-Bangla Bank")}
              />
            </div>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr("ব্রাঞ্চের নাম *", "Branch Name *")}</label>
              <input
                required
                value={details.branch_name || ""}
                onChange={set("branch_name")}
                placeholder={tr("যেমন: মিরপুর-১০ শাখা", "e.g. Mirpur-10 Branch")}
              />
            </div>
          </div>
          <div className="form-field" style={{ marginBottom: 8 }}>
            <label>{tr("অ্যাকাউন্ট হোল্ডারের নাম *", "Account Holder Name *")}</label>
            <input
              required
              value={details.account_holder_name || ""}
              onChange={set("account_holder_name")}
              placeholder={tr("ব্যাংক অ্যাকাউন্টে থাকা পূর্ণ নাম", "Exact name on the bank account")}
            />
          </div>
          <div className="form-grid" style={{ gap: 10 }}>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr("অ্যাকাউন্ট নম্বর *", "Account Number *")}</label>
              <input
                required
                value={details.account_number || ""}
                onChange={set("account_number")}
                placeholder="1101510000000"
              />
            </div>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr("রাউটিং নম্বর *", "Routing Number *")}</label>
              <input
                required
                value={details.routing_number || ""}
                onChange={set("routing_number")}
                placeholder="090261234"
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="form-grid" style={{ gap: 10 }}>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr(`${m} মোবাইল নম্বর *`, `${m} Mobile Number *`)}</label>
              <BdPhoneInput
                required
                value={details.mobile_number || ""}
                onChange={(val) => onChange({ ...details, mobile_number: val })}
              />
            </div>
            <div className="form-field" style={{ marginBottom: 8 }}>
              <label>{tr("অ্যাকাউন্টের ধরণ *", "Account Type *")}</label>
              <select value={details.account_type || "Personal"} onChange={set("account_type")}>
                <option value="Personal">{tr("পার্সোনাল (Personal)", "Personal")}</option>
                <option value="Merchant">{tr("মার্চেন্ট (Merchant)", "Merchant")}</option>
                <option value="Agent">{tr("এজেন্ট (Agent)", "Agent")}</option>
              </select>
            </div>
          </div>
          <div className="form-field" style={{ marginBottom: 8 }}>
            <label>{tr("অ্যাকাউন্ট হোল্ডারের নাম (ঐচ্ছিক)", "Account Holder Name (Optional)")}</label>
            <input
              value={details.account_holder_name || ""}
              onChange={set("account_holder_name")}
              placeholder={tr("যার নামে অ্যাকাউন্ট", "Account owner's name")}
            />
          </div>
        </>
      )}

      <div className="form-field" style={{ marginBottom: 10 }}>
        <label>{tr("নোট / অতিরিক্ত তথ্য (ঐচ্ছিক)", "Note / Extra Info (Optional)")}</label>
        <input
          value={details.note || ""}
          onChange={set("note")}
          placeholder={tr("প্রয়োজন হলে কোনো নির্দেশনা লিখুন", "Optional transfer instructions")}
        />
      </div>
    </>
  );
}

export function PayoutDetailsGrid({ payout, tr, onCopy }) {
  const d = payout?.payment_details || {};
  const m = (payout?.payment_method || "").toUpperCase();
  const rows =
    m === "BANK"
      ? [
          { label: tr("ব্যাংকের নাম", "Bank Name"), value: d.bank_name },
          { label: tr("ব্রাঞ্চ", "Branch"), value: d.branch_name },
          { label: tr("হোল্ডারের নাম", "Account Holder"), value: d.account_holder_name },
          { label: tr("অ্যাকাউন্ট নম্বর", "Account Number"), value: d.account_number, copy: true },
          { label: tr("রাউটিং নম্বর", "Routing Number"), value: d.routing_number, copy: true },
        ]
      : [
          { label: tr(`${m} নম্বর`, `${m} Number`), value: d.mobile_number || payout?.account_reference, copy: true },
          { label: tr("অ্যাকাউন্টের ধরণ", "Account Type"), value: d.account_type },
          { label: tr("হোল্ডারের নাম", "Account Holder"), value: d.account_holder_name },
        ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
      {rows
        .filter((r) => r.value)
        .map((r) => (
          <div key={r.label} className="detail-box" style={{ background: "#fff" }}>
            <div className="detail-label">{r.label}</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <strong className="numeric" style={{ fontSize: "0.88rem", wordBreak: "break-word" }}>{r.value}</strong>
              {r.copy && onCopy && (
                <button
                  type="button"
                  title={tr("কপি করুন", "Copy")}
                  style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "var(--color-primary)" }}
                  onClick={() => onCopy(r.value, r.label)}
                >
                  <Copy size={13} />
                </button>
              )}
            </div>
          </div>
        ))}
      {d.note && (
        <div className="detail-box" style={{ background: "#fff", gridColumn: "1 / -1" }}>
          <div className="detail-label">{tr("সেলারের নোট", "Seller Note")}</div>
          <div style={{ fontSize: "0.86rem" }}>{d.note}</div>
        </div>
      )}
      {payout?.supporting_document_url && (
        <div className="detail-box" style={{ background: "#f0fdfa", borderColor: "#99f6e4", gridColumn: "1 / -1" }}>
          <div className="detail-label">{tr("সংযুক্ত ডকুমেন্ট", "Supporting Document")}</div>
          <a
            href={payout.supporting_document_url}
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--color-primary-dark)", fontWeight: 700, fontSize: "0.86rem", display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            <FileText size={14} />
            <span>{payout.supporting_document_name || tr("ডকুমেন্ট দেখুন", "View Document")}</span>
          </a>
        </div>
      )}
      {payout?.transfer_reference && (
        <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0", gridColumn: "1 / -1" }}>
          <div className="detail-label" style={{ color: "#065f46" }}>{tr("ট্রান্সফার রেফারেন্স / TrxID", "Transfer Reference / TrxID")}</div>
          <strong className="numeric" style={{ color: "#065f46", fontSize: "0.9rem" }}>{payout.transfer_reference}</strong>
        </div>
      )}
      {payout?.manager_note && (
        <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a", gridColumn: "1 / -1" }}>
          <div className="detail-label" style={{ color: "#92400e" }}>{tr("ম্যানেজারের মন্তব্য", "Manager Note")}</div>
          <div style={{ fontSize: "0.86rem", color: "#78350f" }}>{payout.manager_note}</div>
        </div>
      )}
    </div>
  );
}
