import { useState } from "react";
import { Banknote, Gift, MapPin, Package } from "lucide-react";
import { SearchInput, SeeMoreBar, matchSearch, useListLimits } from "../components/ListControls";
import { useLang } from "../context/LanguageContext";
import { dashboardApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

export default function ManagerDonationsTab({ donations = [], stats = {}, onChanged, onNotify }) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | MONEY | PRODUCT
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const { getLimit, showMore, resetLimit } = useListLimits();

  const filtered = donations.filter((d) => {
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
  });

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

      <div className="panel-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <Gift size={18} color="var(--color-primary)" />
            {tr("অনুদান ব্যবস্থাপনা (টাকা ও পণ্য)", "Donations Management (Money & Items)")} ({fmtDigits(filtered.length)})
          </h3>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={tr("দাতা, ফোন, ঠিকানা বা রেফ...", "Search donor, phone, address, ref...")}
          />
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
                  <div style={{ flex: 1, minWidth: 220 }}>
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
                        {fmtMoney(d.amount)} · {d.purpose} {d.payment_method ? `(${d.payment_method}${d.transaction_ref ? `: ${d.transaction_ref}` : ""})` : ""}
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: "0.85rem", fontWeight: 600, marginTop: 2 }}>
                          {d.item_title} ×{fmtDigits(d.quantity)} ({d.item_category || "OTHER"} · {d.condition})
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
