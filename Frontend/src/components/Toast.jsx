import { CheckCircle2, Info } from "lucide-react";

// নিচে দেখানো কনফার্মেশন টোস্ট নোটিফিকেশন
export default function ToastContainer({ toasts }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.type || "success"}`}>
          {toast.type === "info" ? (
            <Info size={18} color="#fdba74" />
          ) : (
            <CheckCircle2 size={18} color="#4ade80" />
          )}
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
