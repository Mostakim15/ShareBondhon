import { LayoutDashboard, LogOut, Search, ShoppingCart, Store, User, X } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { CATEGORY_FILTERS } from "../utils/format";

// পরিচ্ছন্ন স্টিকি হেডার + নিচে ক্যাটাগরি রিবন
// Navbar: Store | Donate | Lang | Role | Login/Signup | Cart (Help সরানো হয়েছে -> Footer এ আছে)
export default function Header({
  searchQuery,
  onSearchChange,
  activeView,
  activeCategory,
  onSelectCategory,
  onNavigate,
  cartCount,
  onOpenCart,
  user,
  isSeller,
  isManagerOrAdmin,
  onOpenLogin,
  onOpenSignup,
  onLogout,
}) {
  const { lang, setLang, t, fmtDigits } = useLang();

  return (
    <header className="site-header">
      <div className="container header-inner">
        {/* বাম: ব্র্যান্ড লোগো */}
        <a
          href="#top"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("store");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 3L4 7.5V16.5L12 21L20 16.5V7.5L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M9 12.2L11.2 14.4L15.4 9.8" stroke="#FDBA74" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-text-wrap">
            <span className="brand-title">{t.brandName}</span>
            <span className="brand-tagline">{t.brandTagline}</span>
          </span>
        </a>

        {/* মাঝখান: লাইভ সার্চ বার (ডেস্কটপ) */}
        <div className="header-search desktop-only">
          <Search size={18} className="header-search-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeView !== "store") onNavigate("store");
            }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
          />
          {searchQuery && (
            <button type="button" className="header-search-clear" onClick={() => onSearchChange("")} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {/* ডান: স্টোর, অনুদান, ভাষা সুইচ, রোল প্যানেল, Log in / Sign up এবং Cart */}
        <div className="header-actions">
          <nav className="header-nav" aria-label="Primary links">
            <button
              type="button"
              className={`nav-pill ${activeView === "store" ? "active" : ""}`}
              onClick={() => {
                onSelectCategory?.("ALL");
                onNavigate("store");
              }}
            >
              {lang === "bn" ? "স্টোর" : "Store"}
            </button>
            <button
              type="button"
              className={`nav-pill ${activeView === "donation" ? "active" : ""}`}
              onClick={() => onNavigate("donation")}
            >
              {lang === "bn" ? "অনুদান" : "Donate"}
            </button>
          </nav>

          <div className="lang-toggle" role="group" aria-label="Language switch">
            <button type="button" className={lang === "bn" ? "active" : ""} onClick={() => setLang("bn")}>
              বাং
            </button>
            <button type="button" className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>
              EN
            </button>
          </div>

          {isSeller && (
            <button
              type="button"
              className={`nav-pill ${activeView === "seller" ? "active" : ""}`}
              onClick={() => onNavigate("seller")}
              style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
            >
              <Store size={15} />
              <span>{t.seller}</span>
            </button>
          )}

          {isManagerOrAdmin && (
            <button
              type="button"
              className={`nav-pill ${activeView === "manager" ? "active" : ""}`}
              onClick={() => onNavigate("manager")}
              style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
            >
              <LayoutDashboard size={15} />
              <span>{t.manager}</span>
            </button>
          )}

          {user ? (
            <>
              <button
                type="button"
                className={`icon-btn ${activeView === "account" ? "active" : ""}`}
                style={
                  activeView === "account"
                    ? { borderColor: "var(--color-primary)", color: "var(--color-primary)" }
                    : undefined
                }
                onClick={() => onNavigate("account")}
              >
                <User size={16} />
                <span>{user.username || t.account}</span>
              </button>
              <button type="button" className="icon-btn" onClick={onLogout} title={lang === "bn" ? "লগআউট" : "Log out"}>
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <button type="button" className="nav-pill" onClick={onOpenLogin}>
                {lang === "bn" ? "লগইন" : "Log in"}
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ height: 40, padding: "0 16px" }}
                onClick={onOpenSignup}
              >
                {lang === "bn" ? "সাইনআপ" : "Sign up"}
              </button>
            </>
          )}

          <button type="button" className="cart-btn" onClick={onOpenCart}>
            <ShoppingCart size={18} />
            <span className="cart-label">{t.cart}</span>
            <span className="cart-badge">{fmtDigits(cartCount)}</span>
          </button>
        </div>
      </div>

      {/* মোবাইল সার্চ বার */}
      <div className="mobile-search-bar">
        <div className="header-search">
          <Search size={18} className="header-search-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activeView !== "store") onNavigate("store");
            }}
            placeholder={t.searchPlaceholderMobile}
            aria-label={t.searchPlaceholderMobile}
          />
        </div>
      </div>

      {/* ন্যাভবারের ঠিক নিচেই সব ক্যাটাগরি সেকশন */}
      <div className="category-ribbon" aria-label="Categories">
        <div className="container category-ribbon-inner">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.key}
              type="button"
              className={`ribbon-chip ${activeView === "store" && activeCategory === cat.key ? "active" : ""}`}
              onClick={() => onSelectCategory?.(cat.key)}
            >
              {t.categories[cat.key]}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
