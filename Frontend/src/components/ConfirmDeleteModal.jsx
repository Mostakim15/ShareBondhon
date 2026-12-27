import { useEffect, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { useLang } from "../context/LanguageContext";

function makeRandomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "DEL-";
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// GitHub-style Danger Zone double-step confirmation modal.
// Generates a fresh random code each time it opens; Delete unlocks only on exact match.
export default function ConfirmDeleteModal({
  isOpen,
  title,
  itemLabel,
  description,
  onConfirm,
  onClose,
}) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [code, setCode] = useState("");
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCode(makeRandomCode());
      setTyped("");
      setDeleting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isMatch = typed.trim() === code;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isMatch || deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal-card" style={{ maxWidth: 460, border: "2px solid #fca5a5" }}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#991b1b" }}>
            <AlertTriangle size={22} />
            <h2 style={{ fontSize: "1.2rem", margin: 0 }}>
              {title || tr("স্থায়ীভাবে মুছে ফেলা নিশ্চিত করুন", "Confirm Permanent Deletion")}
            </h2>
          </div>
          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            disabled={deleting}
            aria-label={tr("বন্ধ করুন", "Close")}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 10,
            padding: "10px 12px",
            marginBottom: 14,
            fontSize: "0.88rem",
            color: "#7f1d1d",
            lineHeight: 1.55,
          }}
        >
          <strong>{itemLabel}</strong>
          <div style={{ marginTop: 4 }}>
            {description ||
              tr(
                "এই কাজটি স্থায়ী এবং ফিরিয়ে আনা যাবে না (GitHub repo delete-এর মতো)।",
                "This action is permanent and cannot be undone."
              )}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="confirm-delete-code-input" style={{ fontSize: "0.86rem" }}>
              {tr("মুছে ফেলতে নিচের কোডটি হুবহু লিখুন:", "To confirm, type this code exactly:")}{" "}
              <code
                style={{
                  background: "#fee2e2",
                  color: "#991b1b",
                  padding: "2px 8px",
                  borderRadius: 6,
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  userSelect: "all",
                }}
              >
                {code}
              </code>
            </label>
            <input
              id="confirm-delete-code-input"
              type="text"
              autoComplete="off"
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={code}
              style={{
                borderColor: isMatch ? "#10b981" : typed ? "#ef4444" : "var(--color-border-strong)",
                fontFamily: "Consolas, monospace",
                fontWeight: 700,
                letterSpacing: "0.05em",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={deleting}
            >
              {tr("বাতিল", "Cancel")}
            </button>
            <button
              type="submit"
              className="btn-danger"
              disabled={!isMatch || deleting}
              style={{
                height: 40,
                padding: "0 18px",
                opacity: !isMatch || deleting ? 0.45 : 1,
                cursor: !isMatch || deleting ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Trash2 size={15} />
              <span>
                {deleting
                  ? tr("মুছে ফেলা হচ্ছে...", "Deleting...")
                  : tr("হ্যাঁ, স্থায়ীভাবে মুছুন", "Permanently Delete")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
