import { useCallback, useEffect, useState } from "react";
import { Banknote, Gift, MapPin, Package, Plus, Trash2 } from "lucide-react";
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
import { dashboardApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

const PURPOSE_MAP = {
  MEDICINE_FUND: { bn: "ওষুধ সহায়তা ফান্ড", en: "Medicine Support Fund" },
  EDUCATION_BOOKS: { bn: "বই ও শিক্ষা সহায়তা", en: "Books & Education" },
  WINTER_CLOTHES: { bn: "কাপড় ও শীতবস্ত্র", en: "Clothing & Winter Relief" },
  EMERGENCY_RELIEF: { bn: "জরুরি মানবিক সহায়তা", en: "Emergency Relief" },
  GENERAL_WELFARE: { bn: "সাধারণ সামাজিক কল্যাণ", en: "General Social Welfare" },
};

const CONDITION_MAP = {
  NEW: { bn: "নতুন", en: "New" },
  GOOD: { bn: "ভালো", en: "Good" },
  USED: { bn: "ব্যবহৃত", en: "Used" },
};

export default function ManagerDonationsTab({ donations = [], stats = {}, onChanged, onNotify }) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | MONEY | PRODUCT
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("DESC");
  const [busyId, setBusyId] = useState(null);
  const { getLimit, showMore, resetLimit } = useListLimits();

  // Manual donation receiving accounts management
  const [accounts, setAccounts] = useState([]);
  const [showAccForm, setShowAccForm] = useState(false);
  const [savingAcc, setSavingAcc] = useState(false);
  const [accForm, setAccForm] = useState({
    method: "BKASH",
    account_title: "",
    account_number: "",
    account_type: "Personal",
    bank_name: "",
    branch_name: "",
    routing_number: "",
    instructions: "",
  });

  const loadAccounts = useCallback(async () => {
    try {
      const res = await dashboardApi.manageDonationAccounts();
      setAccounts(res?.results || []);
    } catch {
      setAccounts([]);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setSavingAcc(true);
    try {
      await dashboardApi.createDonationAccount(accForm);
      setAccForm({
        method: "BKASH",
        account_title: "",
        account_number: "",
        account_type: "Personal",
        bank_name: "",
        branch_name: "",
        routing_number: "",
        instructions: "",
      });
      setShowAccForm(false);
      await loadAccounts();
      onNotify(tr("ডোনেশন অ্যাকাউন্ট যোগ হয়েছে!", "Donation account added!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSavingAcc(false);
    }
  };

  const filtered = sortByTime(
    donations.filter((d) => {
      if (typeFilter !== "ALL" && d.donation_type !== typeFilter) return false;
      return matchSearch(search, [
        d.reference_code,
        d.donor_name,
        d.phone,
        d.purpose,
        d.item_title,
        d.pickup_address,
        d.message,
        d.status,
      ]);
    }),
    sortOrder
  );

  const handleStatus = async (id, status) => {
    setBusyId(id);
    try {
      await dashboardApi.updateDonation(id, { status });
      await onChanged?.();
      onNotify(tr(`অনুদান স্ট্যাটাস '${status}' আপডেট হয়েছে!`, `Donation updated to ${status}!`), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setBusyId(null);
    }
  };

  const limit = getLimit("mgr_donations");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <div className="kpi-label">{tr("মোট টাকা অনুদান", "Total Money Donations")}</div>
          <div className="kpi-value accent numeric">{fmtMoney(stats?.money_total || 0)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{tr("মোট পণ্য অনুদান (পিস)", "Total Donated Items")}</div>
          <div className="kpi-value numeric">{fmtDigits(stats?.product_units || 0)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">{tr("অপেক্ষমাণ (Pending)", "Pending Review")}</div>
          <div className="kpi-value numeric">{fmtDigits(stats?.pending_count || 0)}</div>
        </div>
      </div>

      <div className="panel-card" style={{ borderColor: "#99f6e4", background: "#f0fdfa" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: showAccForm || accounts.length ? 12 : 0 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--color-primary-dark)", display: "flex", alignItems: "center", gap: 6 }}>
              <Banknote size={17} />
              {tr("ম্যানুয়াল অনুদান অ্যাকাউন্টসমূহ", "Manual Donation Receiving Accounts")} ({fmtDigits(accounts.length)})
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
              {tr(
                "দাতারা bKash/Nagad/Bank ম্যানুয়াল সিলেক্ট করলে এই অ্যাকাউন্ট নম্বরগুলো কপি বাটনসহ দেখবে।",
                "Donors choosing manual bKash/Nagad/Bank will see these active accounts with Copy buttons."
              )}
            </p>
          </div>
          <button
            type="button"
            className={showAccForm ? "btn-outline" : "btn-primary"}
            style={{ height: 34, fontSize: "0.8rem" }}
            onClick={() => setShowAccForm((v) => !v)}
          >
            <Plus size={14} />
            <span>{showAccForm ? tr("বন্ধ করুন", "Close") : tr("অ্যাকাউন্ট যোগ করুন", "Add Account")}</span>
          </button>
        </div>

        {showAccForm && (
          <form onSubmit={handleSaveAccount} style={{ background: "#fff", borderRadius: 12, padding: 14, border: "1px solid var(--color-border)", marginBottom: 12 }}>
            <div className="form-grid-3" style={{ gap: 10 }}>
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label>{tr("মাধ্যম *", "Method *")}</label>
                <select value={accForm.method} onChange={(e) => setAccForm({ ...accForm, method: e.target.value })}>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">{tr("ব্যাংক (Bank)", "Bank Transfer")}</option>
                  <option value="CASH">{tr("সরাসরি / ক্যাশ", "Cash / Handover")}</option>
                </select>
              </div>
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label>{tr("অ্যাকাউন্টের নাম *", "Account Title *")}</label>
                <input required value={accForm.account_title} onChange={(e) => setAccForm({ ...accForm, account_title: e.target.value })} placeholder="ShareBondhon Foundation" />
              </div>
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label>{tr("ধরণ", "Account Type")}</label>
                <select value={accForm.account_type} onChange={(e) => setAccForm({ ...accForm, account_type: e.target.value })}>
                  <option value="Personal">Personal</option>
                  <option value="Merchant">Merchant</option>
                  <option value="Agent">Agent</option>
                  <option value="Current">Current (Bank)</option>
                  <option value="Savings">Savings (Bank)</option>
                </select>
              </div>
            </div>

            {accForm.method === "BKASH" || accForm.method === "NAGAD" ? (
              <div className="form-field" style={{ maxWidth: 320, marginBottom: 8 }}>
                <label>{tr(`${accForm.method} নম্বর *`, `${accForm.method} Number *`)}</label>
                <BdPhoneInput required value={accForm.account_number} onChange={(val) => setAccForm({ ...accForm, account_number: val })} />
              </div>
            ) : accForm.method === "BANK" ? (
              <div className="form-grid-3" style={{ gap: 10 }}>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label>{tr("ব্যাংকের নাম *", "Bank Name *")}</label>
                  <input required value={accForm.bank_name} onChange={(e) => setAccForm({ ...accForm, bank_name: e.target.value })} placeholder="Dutch-Bangla Bank" />
                </div>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label>{tr("অ্যাকাউন্ট নম্বর *", "Account Number *")}</label>
                  <input required value={accForm.account_number} onChange={(e) => setAccForm({ ...accForm, account_number: e.target.value })} placeholder="1234567890" />
                </div>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label>{tr("ব্রাঞ্চ ও রাউটিং (ঐচ্ছিক)", "Branch & Routing (Optional)")}</label>
                  <input value={accForm.branch_name} onChange={(e) => setAccForm({ ...accForm, branch_name: e.target.value })} placeholder="Mirpur Branch" />
                </div>
              </div>
            ) : null}

            <div className="form-field" style={{ marginBottom: 10 }}>
              <label>{tr("নির্দেশনা (ঐচ্ছিক)", "Instructions for Donor (Optional)")}</label>
              <input value={accForm.instructions} onChange={(e) => setAccForm({ ...accForm, instructions: e.target.value })} placeholder={tr("যেমন: সেন্ড মানি করে রেফারেন্সে আপনার নাম লিখুন", "e.g. Send money and write your name in reference")} />
            </div>

            <button type="submit" className="btn-primary" style={{ height: 36 }} disabled={savingAcc}>
              {savingAcc ? tr("সংরক্ষণ হচ্ছে...", "Saving...") : tr("অ্যাকাউন্ট সেভ করুন", "Save Account")}
            </button>
          </form>
        )}

        {accounts.length > 0 && (
          <div className="list-stack">
            {accounts.map((acc) => (
              <div key={acc.id} className="list-row-card" style={{ background: "#fff", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    <span className="status-pill verified" style={{ fontSize: "0.68rem" }}>{acc.method}</span>
                    <strong>{acc.account_title}</strong>
                    {acc.account_type && <span style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)" }}>({acc.account_type})</span>}
                  </div>
                  <div className="numeric" style={{ fontSize: "0.84rem", marginTop: 2 }}>
                    {acc.bank_name ? `${acc.bank_name} · ` : ""}
                    <strong>{acc.account_number || "—"}</strong>
                    {acc.branch_name ? ` · ${acc.branch_name}` : ""}
                  </div>
                  {acc.instructions && <div style={{ fontSize: "0.76rem", color: "var(--color-text-muted)" }}>{acc.instructions}</div>}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    className={acc.is_active ? "btn-outline" : "btn-success"}
                    style={{ height: 30, fontSize: "0.74rem", padding: "0 9px" }}
                    onClick={async () => {
                      await dashboardApi.updateDonationAccount(acc.id, { is_active: !acc.is_active });
                      await loadAccounts();
                      onNotify(acc.is_active ? tr("অ্যাকাউন্ট বন্ধ করা হয়েছে।", "Account disabled.") : tr("অ্যাকাউন্ট চালু করা হয়েছে।", "Account enabled."), "info");
                    }}
                  >
                    {acc.is_active ? tr("চালু আছে", "Active") : tr("চালু করুন", "Enable")}
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    style={{ height: 30, fontSize: "0.74rem", padding: "0 8px" }}
                    onClick={async () => {
                      await dashboardApi.deleteDonationAccount(acc.id);
                      await loadAccounts();
                      onNotify(tr("অ্যাকাউন্ট মুছে ফেলা হয়েছে।", "Account deleted."), "info");
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <Gift size={18} color="var(--color-primary)" />
            {tr("অনুদান ব্যবস্থাপনা (টাকা ও পণ্য)", "Donations Management (Money & Items)")} ({fmtDigits(filtered.length)})
          </h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={tr("দাতা, ফোন, ঠিকানা বা রেফ...", "Search donor, phone, address, ref...")}
            />
            <TimeSortSelect value={sortOrder} onChange={setSortOrder} isBn={isBn} />
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {[
            { key: "ALL", label: tr("সব", "All") },
            { key: "MONEY", label: tr("টাকা অনুদান", "Money") },
            { key: "PRODUCT", label: tr("পণ্য / বাল্ক", "Product / Bulk") },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              className={`panel-tab ${typeFilter === f.key ? "active" : ""}`}
              style={{ height: 34, fontSize: "0.8rem" }}
              onClick={() => setTypeFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p style={{ color: "var(--color-text-muted)" }}>{tr("কোনো অনুদান পাওয়া যায়নি।", "No donations found.")}</p>
        ) : (
          <div className="list-stack">
            {filtered.slice(0, limit).map((d) => {
              const isMoney = d.donation_type === "MONEY";
              return (
                <div key={d.id} className="list-row-card" style={{ background: "#fff", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0, width: "100%" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                      <span className={`status-pill ${isMoney ? "verified" : "pending"}`} style={{ fontSize: "0.68rem" }}>
                        {isMoney ? <><Banknote size={11} /> MONEY</> : <><Package size={11} /> PRODUCT</>}
                      </span>
                      <strong className="numeric">{d.reference_code}</strong>
                      <span className={`status-pill ${d.status.toLowerCase()}`}>{d.status}</span>
                      <span className="numeric" style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>
                        {fmtDateTime(d.created_at, isBn)}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.88rem" }}>
                      <strong>{d.donor_name}</strong> · <span className="numeric">{d.phone}</span>
                    </div>
                    {isMoney ? (
                      <div style={{ fontSize: "0.85rem", color: "var(--color-primary-dark)", fontWeight: 700, marginTop: 2 }}>
                        {fmtMoney(d.amount)} · {PURPOSE_MAP[d.purpose] ? (isBn ? PURPOSE_MAP[d.purpose].bn : PURPOSE_MAP[d.purpose].en) : d.purpose} {d.payment_method ? `(${d.payment_method}${d.transaction_ref ? `: ${d.transaction_ref}` : ""})` : ""}
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: "0.85rem", fontWeight: 600, marginTop: 2 }}>
                          {d.item_title} ×{fmtDigits(d.quantity)} ({d.item_category || "OTHER"} · {CONDITION_MAP[d.condition] ? (isBn ? CONDITION_MAP[d.condition].bn : CONDITION_MAP[d.condition].en) : d.condition})
                        </div>
                        <div style={{ fontSize: "0.8rem", color: "#0369a1", display: "flex", gap: 4, alignItems: "flex-start", marginTop: 3 }}>
                          <MapPin size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                          <span><strong>{tr("পিকআপ:", "Pickup:")}</strong> {d.pickup_address}</span>
                        </div>
                      </>
                    )}
                    {d.message && (
                      <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", marginTop: 3 }}>
                        💬 {d.message}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {d.status === "PENDING" && (
                      <button type="button" className="btn-primary" style={{ height: 30, fontSize: "0.74rem", padding: "0 9px" }} disabled={busyId === d.id} onClick={() => handleStatus(d.id, "CONFIRMED")}>
                        {tr("নিশ্চিত", "Confirm")}
                      </button>
                    )}
                    {["PENDING", "CONFIRMED"].includes(d.status) && (
                      <button type="button" className="btn-success" style={{ height: 30, fontSize: "0.74rem", padding: "0 9px" }} disabled={busyId === d.id} onClick={() => handleStatus(d.id, "RECEIVED")}>
                        {tr("গ্রহণকৃত", "Received")}
                      </button>
                    )}
                    {d.status === "RECEIVED" && (
                      <button type="button" className="btn-success" style={{ height: 30, fontSize: "0.74rem", padding: "0 9px" }} disabled={busyId === d.id} onClick={() => handleStatus(d.id, "DISTRIBUTED")}>
                        {tr("বিতরণ সম্পন্ন", "Distributed")}
                      </button>
                    )}
                    {!["DISTRIBUTED", "CANCELLED"].includes(d.status) && (
                      <button type="button" className="btn-danger" style={{ height: 30, fontSize: "0.74rem", padding: "0 9px" }} disabled={busyId === d.id} onClick={() => handleStatus(d.id, "CANCELLED")}>
                        {tr("বাতিল", "Cancel")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <SeeMoreBar
          total={filtered.length}
          visible={limit}
          onMore={() => showMore("mgr_donations")}
          onReset={() => resetLimit("mgr_donations")}
          tr={tr}
          fmtDigits={fmtDigits}
        />
      </div>
    </div>
  );
}
