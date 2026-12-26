import { HeartHandshake, Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { useLang } from "../context/LanguageContext";

// দারাজ-স্টাইল ফিক্সড মোবাইল বটম নেভিগেশন বার (শুধু মোবাইল/ছোট স্ক্রিনে দেখায়)
export default function MobileBottomNav({
  activeView,
  cartCount,
  isAuthenticated,
  onNavigate,
  onOpenCart,
  onOpenLogin,
}) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";

  return (
    <nav className="mobile-bottom-nav" aria-label={isBn ? "মোবাইল নেভিগেশন" : "Mobile navigation"}>
      <button
        type="button"
        className={`mobile-nav-item ${activeView === "store" ? "active" : ""}`}
        onClick={() => {
          onNavigate("store");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        <Home size={20} />
        <span>{isBn ? "হোম" : "Home"}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activeView === "store" ? "" : ""}`}
        onClick={() => {
          onNavigate("store");
          setTimeout(() => {
            document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
          }, 60);
        }}
      >
        <LayoutGrid size={20} />
        <span>{isBn ? "স্টোর" : "Store"}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activeView === "donation" ? "active" : ""}`}
        onClick={() => onNavigate("donation")}
      >
        <HeartHandshake size={20} />
        <span>{isBn ? "অনুদান" : "Donate"}</span>
      </button>

      <button type="button" className="mobile-nav-item" onClick={onOpenCart}>
        <span className="mobile-nav-cart-wrap">
          <ShoppingCart size={20} />
          {cartCount > 0 && (
            <span className="mobile-nav-badge numeric">{fmtDigits(cartCount)}</span>
          )}
        </span>
        <span>{isBn ? "কার্ট" : "Cart"}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${["account", "seller", "manager", "auth"].includes(activeView) ? "active" : ""}`}
        onClick={() => (isAuthenticated ? onNavigate("account") : onOpenLogin())}
      >
        <User size={20} />
        <span>{isBn ? "অ্যাকাউন্ট" : "Account"}</span>
      </button>
    </nav>
  );
}
