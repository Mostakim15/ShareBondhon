import { Mail, MapPin, Phone } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { CATEGORY_FILTERS } from "../utils/format";

// সমৃদ্ধ ফুটার — ব্র্যান্ড মিশন, ক্যাটাগরি, দ্রুত লিংক (অর্ডার ট্র্যাকসহ), নীতিমালা ও যোগাযোগ
export default function Footer({
  onSelectCategory,
  onOpenTracking,
  onOpenSignup,
  onNavigate,
  isAuthenticated,
  dataSource,
}) {
  const { lang, t } = useLang();
  const isBn = lang === "bn";

  const goTo = (key) => {
    onSelectCategory(key);
    const el = document.getElementById("catalog-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-col">
            <picture className="footer-brand-logo-wrap">
              <source srcSet="/brand/sharebondhon-logo-pill.webp" type="image/webp" />
              <img
                src="/brand/sharebondhon-logo-pill.png"
                alt={t.brandName}
                className="footer-brand-logo"
                width="172"
                height="88"
              />
            </picture>
            <p style={{ fontSize: "0.88rem", opacity: 0.85, maxWidth: 340, marginBottom: 14 }}>
              {isBn
                ? "বাংলাদেশজুড়ে অপচয় কমানো, ব্যবহারযোগ্য পণ্য পুনর্ব্যবহার, অনুদান ও আইনসম্মত ওষুধ সহায়তার একটি বিশ্বস্ত সামাজিক প্ল্যাটফর্ম।"
                : "A social impact platform reducing waste and expanding access to affordable essentials, donations, and compliant medicines across Bangladesh."}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem", opacity: 0.84 }}>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
                <MapPin size={14} /> {isBn ? "ঢাকা, বাংলাদেশ" : "Dhaka, Bangladesh"}
              </span>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
                <Mail size={14} /> support@sharebondhon.test
              </span>
              <span style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
                <Phone size={14} /> +880 1700-000000
              </span>
            </div>
          </div>

          <div className="footer-col">
            <h4>{t.footerCatHeading}</h4>
            <ul>
              {CATEGORY_FILTERS.map((cat) => (
                <li key={cat.key}>
                  <button type="button" className="footer-link-btn" onClick={() => goTo(cat.key)}>
                    {t.categories[cat.key]}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>{isBn ? "দ্রুত লিংক" : "Quick Links"}</h4>
            <ul>
              <li>
                <button
                  type="button"
                  className="footer-link-btn"
                  onClick={() => (isAuthenticated ? onNavigate("account") : onOpenSignup())}
                >
                  {isAuthenticated
                    ? isBn ? "আমার অ্যাকাউন্ট ও অর্ডার" : "My Account & Orders"
                    : isBn ? "বিক্রেতা হিসেবে যোগ দিন" : "Become a Seller"}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-btn" onClick={() => onNavigate("donation")}>
                  {isBn ? "অনুদান ও সহায়তা" : "Donations & Sharing"}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-btn" onClick={() => onNavigate("help")}>
                  {isBn ? "সাহায্য ও FAQ" : "Help Center & FAQ"}
                </button>
              </li>
              <li>
                <button type="button" className="footer-link-btn" onClick={onOpenTracking}>
                  {isBn ? "পার্সেল ট্র্যাক করুন" : "Track a Shipment"}
                </button>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>{t.footerPolicyHeading}</h4>
            <ul>
              <li>{t.footerPolicy1}</li>
              <li>{t.footerPolicy2}</li>
              <li>{t.footerPolicy3}</li>
              <li>{t.footerPolicy4}</li>
              <li style={{ marginTop: 8, fontSize: "0.8rem", opacity: 0.78 }}>
                {t.dataSourceLabel}{" "}
                <strong>{dataSource === "live" ? "Live Django API" : "Demo Catalog"}</strong>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>{t.copyright}</span>
          <span>
            {isBn
              ? "CSE 3292 প্রজেক্ট · আলিনুর নক্ষত্র · Hind Siliguri · Inter"
              : "CSE 3292 Project · Alinur Nakkhatra · Hind Siliguri · Inter"}
          </span>
        </div>
      </div>
    </footer>
  );
}
