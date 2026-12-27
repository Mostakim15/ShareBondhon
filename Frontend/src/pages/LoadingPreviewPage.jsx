import { useState } from "react";
import { ArrowLeft, Eye } from "lucide-react";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useLang } from "../context/LanguageContext";

/**
 * Interactive preview page (/loading-preview) to inspect every size/mode of
 * ShareBondhonLoader without having to throttle the network.
 */
export default function LoadingPreviewPage({ onBack }) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const [showOverlay, setShowOverlay] = useState(false);

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 960 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>{tr("স্টোরে ফিরুন", "Back to Store")}</span>
        </button>

        <div className="panel-card" style={{ marginBottom: 16 }}>
          <h1 className="panel-title" style={{ marginBottom: 4 }}>
            {tr("লোডিং অ্যানিমেশন প্রিভিউ", "Loading Animation Preview")}
          </h1>
          <p style={{ margin: 0, color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
            {tr(
              "সেলার, পণ্য ও ক্রেতা — এই ৩টি আইকনের চারপাশে ঘুরতে থাকা ShareBondhon লোডারের ৩টি ধরন এখানে একসাথে দেখতে পারবেন।",
              "Preview all 3 variants of the ShareBondhon Seller ↔ Product ↔ Customer loader in one place."
            )}
          </p>
        </div>

        {/* 1. Standard section / page loader */}
        <div className="panel-card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 4 }}>
            {tr("১. পূর্ণ সেকশন / পেজ লোডার (size=\"md\")", "1. Full Section / Page Loader (size=\"md\")")}
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: "var(--color-text-subtle)" }}>
            {tr(
              "ব্যবহৃত হয়েছে: স্টোর ক্যাটালগ, প্রোডাক্ট ডিটেইলস, সেলার ও ম্যানেজার ড্যাশবোর্ড।",
              "Used in: Store catalog, Product details, Seller & Manager dashboards, and review pages."
            )}
          </p>
          <div style={{ border: "1px dashed var(--color-border)", borderRadius: 16, background: "#f8fafc" }}>
            <ShareBondhonLoader
              message={tr("পণ্য লোড হচ্ছে...", "Loading products...")}
              subtitle={tr(
                "সেলার, পণ্য ও ক্রেতার মধ্যে সংযোগ স্থাপন হচ্ছে",
                "Connecting sellers, products, and customers"
              )}
            />
          </div>
        </div>

        {/* 2. Compact inline loader */}
        <div className="panel-card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 4 }}>
            {tr("২. কমপ্যাক্ট ইনলাইন লোডার (size=\"sm\")", "2. Compact Inline Loader (size=\"sm\")")}
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: "var(--color-text-subtle)" }}>
            {tr(
              "ব্যবহৃত হয়েছে: ইনফিনিট স্ক্রল, কাস্টমার অ্যাকাউন্ট ডেটা ও অটো শিপিং প্রোভাইডার লোড।",
              "Used in: Infinite scroll, Customer account data, and Auto Shipping provider list."
            )}
          </p>
          <div
            style={{
              border: "1px dashed var(--color-border)",
              borderRadius: 16,
              background: "#f8fafc",
              display: "flex",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <ShareBondhonLoader
              size="sm"
              message={tr("আরো পণ্য লোড হচ্ছে...", "Loading more products...")}
            />
          </div>
        </div>

        {/* 3. Full-screen blocking overlay loader */}
        <div className="panel-card">
          <h3 style={{ marginBottom: 4 }}>
            {tr("৩. ফুল-স্ক্রিন ওভারলে লোডার (overlay)", "3. Full-Screen Overlay Loader (overlay)")}
          </h3>
          <p style={{ margin: "0 0 14px", fontSize: "0.82rem", color: "var(--color-text-subtle)" }}>
            {tr(
              "ব্যবহৃত হয়েছে: চেকআউট ও অর্ডার কনফার্ম করার সময় যেন ডাবল ক্লিক না হয়।",
              "Used in: Cart checkout / order confirmation to prevent double-submit."
            )}
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setShowOverlay(true);
              setTimeout(() => setShowOverlay(false), 3200);
            }}
          >
            <Eye size={16} />
            <span>{tr("৩.২ সেকেন্ডের জন্য ওভারলে দেখুন", "Preview Overlay (3.2s)")}</span>
          </button>
        </div>
      </div>

      {showOverlay && (
        <div onClick={() => setShowOverlay(false)} style={{ cursor: "pointer" }}>
          <ShareBondhonLoader
            overlay
            message={tr("অর্ডার কনফার্ম হচ্ছে...", "Confirming your order...")}
            subtitle={tr(
              "বন্ধ করতে যেকোনো জায়গায় ক্লিক করুন",
              "Click anywhere to close preview"
            )}
          />
        </div>
      )}
    </section>
  );
}
