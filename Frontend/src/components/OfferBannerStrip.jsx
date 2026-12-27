// All Products সেকশনের উপরে ~1.4–2 ইঞ্চি (136px–178px) কমপ্যাক্ট অফার / নোটিশ / বিজ্ঞাপন ক্যারোসেল

import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone, Sparkles, Tag } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { dashboardApi } from "../services/endpoints";

export const OFFER_THEMES = {
  TEAL: "linear-gradient(120deg, #0b4f4a 0%, #0f766e 55%, #14b8a6 100%)",
  ORANGE: "linear-gradient(120deg, #9a3412 0%, #ea580c 58%, #fb923c 100%)",
  BLUE: "linear-gradient(120deg, #075985 0%, #0284c7 60%, #38bdf8 100%)",
  PURPLE: "linear-gradient(120deg, #581c87 0%, #7e22ce 60%, #a855f7 100%)",
  GREEN: "linear-gradient(120deg, #14532d 0%, #15803d 60%, #22c55e 100%)",
};

export function OfferBannerPreview({ banner, onClick, compact = false, tr }) {
  const type = (banner?.banner_type || "OFFER").toUpperCase();
  const bg = OFFER_THEMES[banner?.bg_theme] || OFFER_THEMES.TEAL;
  const TypeIcon = type === "NOTICE" ? Megaphone : type === "AD" ? Sparkles : Tag;

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      style={{
        position: "relative",
        height: compact ? 132 : "clamp(138px, 15vw, 178px)",
        width: "100%",
        borderRadius: 16,
        background: bg,
        color: "#fff",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 18,
        padding: compact ? "16px 22px" : "20px 32px",
        cursor: onClick ? "pointer" : "default",
        boxShadow: "0 10px 26px rgba(15, 23, 42, 0.14)",
        transition: "transform 180ms ease, box-shadow 180ms ease",
      }}
    >
      {/* হালকা ডেকোরেটিভ গ্লো */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          right: -50,
          top: -50,
          width: 220,
          height: 220,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.12)",
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "relative", zIndex: 2, minWidth: 0, flex: 1 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "2px 9px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.22)",
              fontSize: "0.7rem",
              fontWeight: 700,
              letterSpacing: "0.02em",
            }}
          >
            <TypeIcon size={12} />
            {banner?.badge_text || (type === "NOTICE" ? tr("নোটিশ", "NOTICE") : type === "AD" ? tr("বিজ্ঞাপন", "AD") : tr("অফার", "OFFER"))}
          </span>
        </div>

        <h3
          style={{
            margin: 0,
            color: "#fff",
            fontSize: compact ? "1.05rem" : "clamp(1.1rem, 2.1vw, 1.55rem)",
            fontWeight: 800,
            lineHeight: 1.25,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {banner?.title || tr("অফারের শিরোনাম এখানে দেখাবে", "Offer title preview")}
        </h3>

        {banner?.subtitle && (
          <p
            style={{
              margin: "5px 0 0",
              color: "rgba(255,255,255,0.92)",
              fontSize: compact ? "0.78rem" : "0.9rem",
              lineHeight: 1.35,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {banner.subtitle}
          </p>
        )}
      </div>

      <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
        {banner?.image_url && (
          <img
            src={banner.image_url}
            alt={banner.title}
            style={{
              width: compact ? 84 : 112,
              height: compact ? 84 : 112,
              borderRadius: 12,
              objectFit: "cover",
              border: "2px solid rgba(255,255,255,0.45)",
              background: "#fff",
            }}
          />
        )}
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            height: 36,
            padding: "0 14px",
            borderRadius: 999,
            background: "#fff",
            color: "#0f172a",
            fontWeight: 700,
            fontSize: "0.8rem",
            whiteSpace: "nowrap",
          }}
        >
          <span>{tr("দেখুন", "View")}</span>
          <ArrowRight size={14} />
        </span>
      </div>
    </div>
  );
}

export default function OfferBannerStrip({ onOpenOffer }) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [banners, setBanners] = useState([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    dashboardApi
      .offers()
      .then((res) => {
        if (!active) return;
        const list = unwrapList(res);
        setBanners(list);
        setIndex(0);
      })
      .catch(() => {
        if (active) setBanners([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused || banners.length <= 1) return undefined;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused, banners.length]);

  if (banners.length === 0) return null;

  const current = banners[index % banners.length];
  const goPrev = () => setIndex((prev) => (prev - 1 + banners.length) % banners.length);
  const goNext = () => setIndex((prev) => (prev + 1) % banners.length);

  return (
    <section
      style={{ padding: "14px 0 2px" }}
      aria-label={tr("অফার ও বিজ্ঞাপন", "Offers and Notices")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container">
        <div style={{ position: "relative" }}>
          <OfferBannerPreview
            banner={current}
            onClick={() => onOpenOffer?.(current)}
            tr={tr}
          />

          {banners.length > 1 && (
            <>
              <button
                type="button"
                aria-label={tr("আগের অফার", "Previous offer")}
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                style={{
                  position: "absolute",
                  left: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(15,23,42,0.38)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  zIndex: 5,
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label={tr("পরের অফার", "Next offer")}
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(15,23,42,0.38)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  zIndex: 5,
                }}
              >
                <ChevronRight size={16} />
              </button>

              <div
                style={{
                  position: "absolute",
                  bottom: 10,
                  left: "50%",
                  transform: "translateX(-50%)",
                  display: "flex",
                  gap: 6,
                  zIndex: 5,
                }}
              >
                {banners.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Slide ${i + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIndex(i);
                    }}
                    style={{
                      width: i === index ? 20 : 7,
                      height: 7,
                      borderRadius: 999,
                      border: "none",
                      background: i === index ? "#fff" : "rgba(255,255,255,0.45)",
                      cursor: "pointer",
                      transition: "width 200ms ease",
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
