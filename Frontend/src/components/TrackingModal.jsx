import { useState } from "react";
import { Search, Truck, X } from "lucide-react";
import { shippingApi } from "../services/endpoints";

// পাবলিক পার্সেল / শিপমেন্ট ট্র্যাকিং মডাল (লগইন ছাড়াই কাজ করে!)
export default function TrackingModal({ isOpen, onClose }) {
  const [trackingId, setTrackingId] = useState("STF-DEMO-10001");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleTrack = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const data = await shippingApi.track(trackingId.trim());
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 className="display-font" style={{ fontSize: "1.4rem", color: "var(--color-primary)" }}>
              <Truck size={20} style={{ verticalAlign: "middle", marginRight: 6 }} />
              অর্ডার / পার্সেল ট্র্যাক করুন
            </h2>
            <p style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>
              ডেমো ট্র্যাকিং নম্বর: <strong>STF-DEMO-10001</strong>
            </p>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleTrack} style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <input
            style={{
              flex: 1,
              height: 42,
              border: "1.5px solid var(--color-border)",
              borderRadius: 999,
              padding: "0 14px",
            }}
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="STF-DEMO-10001"
            required
          />
          <button type="submit" className="btn-primary" disabled={loading}>
            <Search size={16} />
            <span>{loading ? "খোঁজা হচ্ছে..." : "ট্র্যাক"}</span>
          </button>
        </form>

        {error && <div className="form-error">{error}</div>}
        {result && (
          <div>
            <div className="detail-grid">
              <div className="detail-box">
                <div className="detail-label">কুরিয়ার</div>
                <div className="detail-value">{result.courier}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">বর্তমান অবস্থা</div>
                <div className="detail-value">
                  <span className={`status-pill ${result.shipment_status.toLowerCase()}`}>
                    {result.shipment_status}
                  </span>
                </div>
              </div>
            </div>
            <h4 style={{ marginBottom: 8 }}>ট্র্যাকিং ইতিহাস</h4>
            {result.events?.length ? (
              result.events.map((ev, idx) => (
                <div key={idx} className="review-card">
                  <strong>{ev.status}</strong> {ev.location ? `· ${ev.location}` : ""}
                  <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                    {ev.description}
                  </div>
                </div>
              ))
            ) : (
              <p style={{ color: "var(--color-text-muted)" }}>এখনো কোনো ট্র্যাকিং ইভেন্ট নেই।</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
