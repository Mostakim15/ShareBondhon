import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  MapPin,
  Package,
  Pencil,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { shippingApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

function formatAddressText(addr, fallbackName = "", fallbackPhone = "") {
  if (!addr) return "";
  const lines = [
    addr.full_name || fallbackName,
    addr.phone || fallbackPhone,
    addr.street_address,
    [addr.area, addr.upazila, addr.district, addr.division].filter(Boolean).join(", "),
    addr.postal_code ? `Postal: ${addr.postal_code}` : "",
  ].filter(Boolean);
  return lines.join("\n");
}

// ম্যানেজারের জন্য ক্লিন ২-কলাম শিপমেন্ট ও কুরিয়ার বুকিং ডেস্ক
export default function ManagerFulfillmentDetailPage({
  fulfillment,
  couriers = [],
  onBack,
  onUpdated,
  onOpenSeller,
  onOpenUser,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [item, setItem] = useState(fulfillment);
  const [courierName, setCourierName] = useState(
    fulfillment?.shipment?.courier_name || couriers[0]?.name || ""
  );
  const [trackingNumber, setTrackingNumber] = useState(
    fulfillment?.shipment?.tracking_number || ""
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // ট্র্যাকিং নম্বর ও কুরিয়ার লক করা থাকবে — 'এডিট' বাটনে ক্লিক করলেই বদলানো যাবে
  const [isEditingCourier, setIsEditingCourier] = useState(!fulfillment?.shipment?.tracking_number);

  const copyText = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(tr(`${label} কপি হয়েছে!`, `${label} copied!`), "success");
    } catch {
      onNotify(tr("কপি করা যায়নি।", "Could not copy."), "info");
    }
  };

  const isPaid = item.payment_status === "PAID";
  const isCod = Boolean(item.is_cod || (item.payment_method === "COD" && item.payment_status !== "PAID" && item.payment_status !== "REFUNDED"));
  const canShip = Boolean(item.can_ship || isPaid || isCod);

  const handleStatus = async (targetStatus) => {
    if (!canShip) {
      onNotify(
        tr(
          "শুধুমাত্র PAID অথবা নিশ্চিত Cash on Delivery (COD) অর্ডারে কুরিয়ার ও ডেলিভারি আপডেট করা যাবে।",
          "Courier & delivery actions unlock only for PAID or confirmed Cash on Delivery (COD) orders."
        ),
        "info"
      );
      return;
    }
    setSaving(true);
    try {
      const updated = await shippingApi.updateFulfillmentStatus(item.seller_order_id, {
        status: targetStatus,
        courier_name: courierName.trim(),
        tracking_number: trackingNumber.trim(),
        note: note.trim(),
      });
      setItem(updated);
      setNote("");
      if (updated?.shipment?.tracking_number) {
        setCourierName(updated.shipment.courier_name || courierName);
        setTrackingNumber(updated.shipment.tracking_number);
        setIsEditingCourier(false);
      }
      await onUpdated?.(updated);
      onNotify(
        targetStatus === "DELIVERED"
          ? tr("সম্পন্ন (Completed)!", "Marked Completed!")
          : targetStatus === "SHIPPED"
            ? tr("শিপিং চলছে (Ongoing)!", "Marked Shipping Ongoing!")
            : tr("কুরিয়ার তথ্য আপডেট হয়েছে!", "Courier info saved!"),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTrackingOnly = async () => {
    if (!trackingNumber.trim()) {
      onNotify(tr("ট্র্যাকিং নম্বর লিখুন।", "Enter a tracking number."), "info");
      return;
    }
    const statusToKeep =
      item.fulfillment_status === "DELIVERED"
        ? "DELIVERED"
        : item.fulfillment_status === "SHIPPED"
          ? "SHIPPED"
          : "PROCESSING";
    await handleStatus(statusToKeep);
  };

  const pickup = item.seller?.pickup_address;
  const drop = item.drop_address;
  const pickupText = formatAddressText(pickup, item.seller?.shop_name, item.seller?.phone);
  const dropText = formatAddressText(drop, item.customer?.name, item.customer?.phone);
  const statusLabel =
    item.fulfillment_status === "DELIVERED"
      ? tr("সম্পন্ন", "Completed")
      : item.fulfillment_status === "SHIPPED"
        ? tr("শিপিং চলছে", "Ongoing")
        : item.fulfillment_status;

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 1180 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>{tr("শিপিং তালিকায় ফিরুন", "Back to Shipping")}</span>
        </button>

        {/* শীর্ষ কমপ্যাক্ট হেডার */}
        <div className="panel-card" style={{ padding: "16px 20px", marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span className={`status-pill ${item.fulfillment_status.toLowerCase()}`}>{statusLabel}</span>
                <span className={`status-pill ${item.payment_status.toLowerCase()}`}>{item.payment_status}</span>
                <span className="role-badge-header">{item.order_status}</span>
              </div>
              <h1 className="panel-title numeric" style={{ marginTop: 6, marginBottom: 2, fontSize: "1.45rem" }}>
                {item.order_number}
              </h1>
              <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>
                {tr("সাব-মোট:", "Subtotal:")} <strong>{fmtMoney(item.subtotal)}</strong> ·{" "}
                {tr("শিপিং:", "Shipping:")} <strong>{fmtMoney(item.shipping_charge)}</strong> ·{" "}
                {tr("অর্ডার:", "Ordered:")} <span className="numeric">{fmtDateTime(item.created_at, isBn)}</span>
                {item.shipment?.booked_at && (
                  <>
                    {" · "}
                    {tr("বুকড:", "Booked:")} <span className="numeric">{fmtDateTime(item.shipment.booked_at, isBn)}</span>
                  </>
                )}
                {item.shipment?.delivered_at && (
                  <>
                    {" · "}
                    {tr("সম্পন্ন:", "Delivered:")} <span className="numeric">{fmtDateTime(item.shipment.delivered_at, isBn)}</span>
                  </>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-outline" style={{ height: 36 }} onClick={() => onOpenSeller?.(item.seller.id)}>
                <Store size={14} /> {tr("সেলার", "Seller")}
              </button>
              <button type="button" className="btn-outline" style={{ height: 36 }} onClick={() => onOpenUser?.(item.customer.user_id)}>
                <User size={14} /> {tr("ক্রেতা", "Customer")}
              </button>
            </div>
          </div>
        </div>

        {/* ২-কলাম লেআউট: বামে ঠিকানা ও পণ্য, ডানে কুরিয়ার বুকিং ও স্ট্যাটাস */}
        <div className="fulfillment-grid">
          {/* বাম কলাম */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="form-grid" style={{ marginBottom: 0 }}>
              {/* পিকআপ (সেলার) */}
              <div className="panel-card" style={{ marginBottom: 0, borderColor: pickup ? "#99f6e4" : "#fdba74", background: pickup ? "#f0fdfa" : "#fff7ed" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <h3 style={{ margin: 0, fontSize: "0.96rem", display: "flex", alignItems: "center", gap: 6, color: pickup ? "var(--color-primary-dark)" : "#9a3412" }}>
                    <Store size={16} /> {tr("পিকআপ (সেলার)", "Pickup (Seller)")}
                  </h3>
                  {pickup && (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 30, fontSize: "0.76rem", padding: "0 10px" }}
                      onClick={() => copyText(tr("পিকআপ ঠিকানা", "Pickup"), pickupText)}
                    >
                      <Copy size={12} /> {tr("কপি", "Copy")}
                    </button>
                  )}
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{item.seller?.shop_name}</div>
                <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: 8 }}>{item.seller?.email}</div>
                {pickup ? (
                  <div style={{ fontSize: "0.86rem", lineHeight: 1.55, whiteSpace: "pre-line", background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid var(--color-border)" }}>
                    {pickupText}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 6, alignItems: "center", color: "#9a3412", fontSize: "0.82rem", fontWeight: 600 }}>
                    <AlertTriangle size={15} />
                    <span>{tr("পিকআপ ঠিকানা যুক্ত নেই", "No pickup address")}</span>
                  </div>
                )}
              </div>

              {/* ড্রপ (কাস্টমার) */}
              <div className="panel-card" style={{ marginBottom: 0, borderColor: "#bae6fd", background: "#f0f9ff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <h3 style={{ margin: 0, fontSize: "0.96rem", display: "flex", alignItems: "center", gap: 6, color: "#0369a1" }}>
                    <MapPin size={16} /> {tr("ড্রপ (কাস্টমার)", "Drop (Customer)")}
                  </h3>
                  {drop && (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 30, fontSize: "0.76rem", padding: "0 10px", background: "#0369a1" }}
                      onClick={() => copyText(tr("ড্রপ ঠিকানা", "Drop"), dropText)}
                    >
                      <Copy size={12} /> {tr("কপি", "Copy")}
                    </button>
                  )}
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{item.customer?.name}</div>
                <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", marginBottom: 8 }}>
                  {item.customer?.email} {item.customer?.phone ? `· ${item.customer.phone}` : ""}
                </div>
                <div style={{ fontSize: "0.86rem", lineHeight: 1.55, whiteSpace: "pre-line", background: "#fff", borderRadius: 10, padding: "8px 10px", border: "1px solid var(--color-border)" }}>
                  {dropText || "—"}
                </div>
              </div>
            </div>

            {/* পণ্য তালিকা */}
            <div className="panel-card" style={{ marginBottom: 0 }}>
              <h3 style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, fontSize: "0.98rem" }}>
                <Package size={16} /> {tr("পণ্যসমূহ", "Items")} ({fmtDigits(item.items?.length || 0)})
              </h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{tr("পণ্য", "Product")}</th>
                      <th>{tr("মূল্য", "Price")}</th>
                      <th>{tr("পরিমাণ", "Qty")}</th>
                      <th>{tr("মোট", "Total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(item.items || []).map((it) => (
                      <tr key={it.id}>
                        <td><strong>{it.product_title}</strong></td>
                        <td className="numeric">{fmtMoney(it.unit_price)}</td>
                        <td className="numeric">{fmtDigits(it.quantity)}</td>
                        <td className="numeric"><strong>{fmtMoney(it.subtotal)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* সময়রেখা / তারিখ ইতিহাস */}
            {(item.timeline?.length > 0 || item.shipment?.booked_at || item.shipment?.delivered_at) && (
              <div className="panel-card" style={{ marginBottom: 0 }}>
                <h3 style={{ margin: "0 0 10px", fontSize: "0.96rem" }}>
                  {tr("শিপিং ও অর্ডার টাইমলাইন", "Order & Shipping Timeline")}
                </h3>
                <div className="list-stack">
                  {item.shipment?.delivered_at && (
                    <div className="list-row-card" style={{ background: "#ecfdf5", padding: "8px 12px" }}>
                      <strong>{tr("ডেলিভারি সম্পন্ন (DELIVERED)", "Delivered")}</strong>
                      <span className="numeric" style={{ fontSize: "0.8rem", color: "#065f46" }}>
                        {fmtDateTime(item.shipment.delivered_at, isBn)}
                      </span>
                    </div>
                  )}
                  {item.shipment?.booked_at && (
                    <div className="list-row-card" style={{ background: "#eff6ff", padding: "8px 12px" }}>
                      <strong>{tr("কুরিয়ার বুকড (BOOKED)", "Courier Booked")}</strong>
                      <span className="numeric" style={{ fontSize: "0.8rem", color: "#1e40af" }}>
                        {fmtDateTime(item.shipment.booked_at, isBn)}
                      </span>
                    </div>
                  )}
                  {(item.timeline || []).map((ev) => (
                    <div key={ev.id} className="list-row-card" style={{ background: "#fff", padding: "8px 12px" }}>
                      <div>
                        <strong>{ev.old_status ? `${ev.old_status} → ` : ""}{ev.new_status}</strong>
                        {ev.note && (
                          <div style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>{ev.note}</div>
                        )}
                      </div>
                      <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)", whiteSpace: "nowrap" }}>
                        {fmtDateTime(ev.created_at, isBn)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ডান কলাম: কুরিয়ার বুকিং ও স্ট্যাটাস আপডেট (PAID বা COD না হলে Blur ও Lock থাকবে) */}
          <aside
            className="panel-card fulfillment-sidebar"
            style={{
              position: "relative",
              overflow: "hidden",
              borderColor: isPaid ? "var(--color-primary)" : isCod ? "#f59e0b" : "#cbd5e1",
              background: isPaid ? "var(--color-primary-tint)" : isCod ? "#fffbeb" : "#f8fafc",
            }}
          >
            {!canShip && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 10,
                  background: "rgba(248, 250, 252, 0.58)",
                  backdropFilter: "blur(3px)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  padding: "24px 18px",
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#dc2626",
                    display: "grid",
                    placeItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <Lock size={22} />
                </div>
                <strong style={{ fontSize: "0.98rem", color: "#0f172a", marginBottom: 4 }}>
                  {tr("কুরিয়ার সেকশন লকড", "Courier Details Locked")}
                </strong>
                <span className={`status-pill ${item.payment_status.toLowerCase()}`} style={{ marginBottom: 8 }}>
                  {tr("পেমেন্ট:", "Payment:")} {item.payment_status}
                </span>
                <p style={{ margin: 0, fontSize: "0.82rem", color: "#475569", lineHeight: 1.5 }}>
                  {tr(
                    "কাস্টমার অনলাইনে পেমেন্ট (PAID) অথবা COD নিশ্চিত করলেই এই কুরিয়ার সেকশন আনলক হবে।",
                    "Unlocks automatically once payment is PAID or Cash on Delivery (COD) is confirmed."
                  )}
                </p>
              </div>
            )}

            <div
              style={
                !canShip
                  ? { filter: "blur(5px)", pointerEvents: "none", userSelect: "none", opacity: 0.65 }
                  : undefined
              }
            >
              <h3 style={{ margin: "0 0 12px", color: isCod ? "#92400e" : "var(--color-primary-dark)", display: "flex", alignItems: "center", gap: 6, fontSize: "1rem" }}>
                <Truck size={18} /> {tr("কুরিয়ার ও স্ট্যাটাস", "Courier & Status")}
              </h3>

              {isCod && item.fulfillment_status !== "DELIVERED" && (
                <div
                  style={{
                    background: "#fef3c7",
                    border: "1px solid #fcd34d",
                    color: "#92400e",
                    borderRadius: 10,
                    padding: "8px 10px",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    marginBottom: 10,
                    lineHeight: 1.45,
                  }}
                >
                  💵{" "}
                  {tr(
                    `Cash on Delivery: ডেলিভারিতে ${fmtMoney(item.order_grand_total || item.subtotal)} সংগ্রহ করুন। 'সম্পন্ন' ক্লিক করলে পেমেন্ট PAID ও কমিশন অটো যুক্ত হবে।`,
                    `Cash on Delivery: Collect ${fmtMoney(item.order_grand_total || item.subtotal)} on delivery. Marking Completed auto-sets payment PAID and adds commission.`
                  )}
                </div>
              )}

            {/* Read-only locked view by default when tracking exists; click Edit to change */}
            {!isEditingCourier ? (
              <div style={{ background: "#fff", border: "1px solid var(--color-border)", borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)", fontWeight: 600 }}>
                    {tr("কুরিয়ার তথ্য", "Courier Info")}
                  </span>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ height: 28, fontSize: "0.74rem", padding: "0 10px" }}
                    onClick={() => setIsEditingCourier(true)}
                  >
                    <Pencil size={12} /> {tr("এডিট", "Edit")}
                  </button>
                </div>
                <div style={{ fontSize: "0.84rem", marginBottom: 4 }}>
                  <span style={{ color: "var(--color-text-subtle)" }}>{tr("কুরিয়ার:", "Courier:")}</span>{" "}
                  <strong>{item.shipment?.courier_name || courierName || "—"}</strong>
                </div>
                <div style={{ fontSize: "0.84rem", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ color: "var(--color-text-subtle)" }}>{tr("ট্র্যাকিং:", "Tracking:")}</span>
                  <strong className="numeric" style={{ userSelect: "all" }}>
                    {item.shipment?.tracking_number || trackingNumber || "—"}
                  </strong>
                </div>
              </div>
            ) : (
              <div style={{ background: "#fff", border: "1px solid #99f6e4", borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("কুরিয়ার নাম", "Courier Name")}</label>
                  <input
                    list="courier-name-list"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="Steadfast / Pathao / RedX"
                    style={{ height: 36 }}
                  />
                  <datalist id="courier-name-list">
                    {couriers.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("ট্র্যাকিং নম্বর", "Tracking Number")}</label>
                  <input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="STF-123456"
                    style={{ height: 36 }}
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("নোট (ঐচ্ছিক)", "Note (Optional)")}</label>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={tr("সংক্ষিপ্ত নোট", "Short note")}
                    style={{ height: 36 }}
                  />
                </div>
                {item.shipment?.tracking_number && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 1, height: 34, fontSize: "0.8rem" }}
                      disabled={saving}
                      onClick={handleSaveTrackingOnly}
                    >
                      <Check size={14} /> {tr("সেভ", "Save")}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 34, fontSize: "0.8rem" }}
                      onClick={() => {
                        setCourierName(item.shipment?.courier_name || "");
                        setTrackingNumber(item.shipment?.tracking_number || "");
                        setIsEditingCourier(false);
                      }}
                    >
                      <X size={14} /> {tr("বাতিল", "Cancel")}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* স্ট্যাটাস অ্যাকশন বাটন */}
            {item.fulfillment_status === "DELIVERED" ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#ecfdf5",
                  border: "1px solid #6ee7b7",
                  color: "#065f46",
                  fontWeight: 700,
                  fontSize: "0.88rem",
                }}
              >
                <CheckCircle2 size={18} />
                <span>{tr("শিপমেন্ট সম্পন্ন হয়েছে", "Shipment Completed")}</span>
              </div>
            ) : item.fulfillment_status !== "CANCELLED" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: "100%", height: 40 }}
                  disabled={saving}
                  onClick={() => handleStatus("SHIPPED")}
                >
                  <Truck size={16} />
                  <span>{tr("শিপিং চলছে", "Shipping Ongoing")}</span>
                </button>
                <button
                  type="button"
                  className="btn-success"
                  style={{ width: "100%", height: 40 }}
                  disabled={saving}
                  onClick={() => handleStatus("DELIVERED")}
                >
                  <CheckCircle2 size={16} />
                  <span>
                    {isCod
                      ? tr("সম্পন্ন ও COD সংগ্রহ", "Complete & Collect COD")
                      : tr("সম্পন্ন (Completed)", "Mark Completed")}
                  </span>
                </button>
              </div>
            ) : null}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
