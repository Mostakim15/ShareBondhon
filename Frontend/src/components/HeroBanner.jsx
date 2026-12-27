import {
  ArrowRight,
  BookOpen,
  HeartHandshake,
  Pill,
  Recycle,
  ShieldCheck,
  Shirt,
} from "lucide-react";
import HeroVideoBackground from "./HeroVideoBackground";
import { useLang } from "../context/LanguageContext";

export default function HeroBanner({
  onStartShopping,
  onExploreMedicine,
  onSelectCategory,
  onDonate,
}) {
  const { lang, t } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const quickCategories = [
    {
      key: "MEDICINE",
      label: t.categories.MEDICINE,
      sub: tr("মেয়াদ যাচাইকৃত", "Expiry Verified"),
      icon: Pill,
      accentClass: "tile-medicine",
      animClass: "anim-pulse-float",
    },
    {
      key: "BOOKS",
      label: t.categories.BOOKS,
      sub: tr("সাশ্রয়ী ও একাডেমিক", "Affordable Books"),
      icon: BookOpen,
      accentClass: "tile-books",
      animClass: "anim-sway",
    },
    {
      key: "CLOTHES",
      label: t.categories.CLOTHES,
      sub: tr("পরিচ্ছন্ন পোশাক", "Clean Apparel"),
      icon: Shirt,
      accentClass: "tile-clothes",
      animClass: "anim-bob",
    },
    {
      key: "SECONDHAND",
      label: t.categories.SECONDHAND,
      sub: tr("পুনর্ব্যবহারযোগ্য", "Quality Reuse"),
      icon: Recycle,
      accentClass: "tile-secondhand",
      animClass: "anim-spin-slow",
    },
  ];

  const handleCatClick = (key) => {
    if (onSelectCategory) {
      onSelectCategory(key);
    } else if (key === "MEDICINE") {
      onExploreMedicine?.();
    } else {
      onStartShopping?.();
    }
  };

  return (
    <section className="hero-section" id="top">
      <div className="container">
        <div className="hero-card hero-video-card">
          <HeroVideoBackground />

          {/* বাম কলাম: শিরোনাম ও মূল CTA */}
          <div className="hero-content">
            <div className="hero-eyebrow">
              <ShieldCheck size={16} />
              <span>{t.heroEyebrow}</span>
            </div>

            <h1 className="hero-title">{t.heroTitle}</h1>
            <p className="hero-subtitle">{t.heroSubtitle}</p>

            <div className="hero-actions">
              <button type="button" className="btn-cta" onClick={onStartShopping}>
                <span>{t.startShopping}</span>
                <ArrowRight size={18} />
              </button>
              <button type="button" className="btn-ghost-light" onClick={onExploreMedicine}>
                <Pill size={16} className="anim-pulse-float" />
                <span>{t.exploreMedicine}</span>
              </button>
            </div>
          </div>

          {/* ডান কলাম: অ্যানিমেটেড ক্লিকেবল ক্যাটাগরি ও ডোনেট কার্ড */}
          <div className="hero-quick-hub">
            <div className="hero-quick-grid">
              {quickCategories.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`hero-cat-tile ${item.accentClass}`}
                    onClick={() => handleCatClick(item.key)}
                  >
                    <span className="hero-cat-icon-wrap">
                      <Icon size={24} className={item.animClass} />
                    </span>
                    <span className="hero-cat-text">
                      <span className="hero-cat-title">{item.label}</span>
                      <span className="hero-cat-sub">{item.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Donate Highlight Card */}
            <button
              type="button"
              className="hero-donate-tile"
              onClick={onDonate}
            >
              <span className="hero-donate-icon-wrap">
                <HeartHandshake size={24} className="anim-heartbeat" />
              </span>
              <span className="hero-donate-text">
                <strong>{tr("অনুদান ও সহায়তা", "Donate & Share")}</strong>
                <span>
                  {tr(
                    "বই, কাপড় ও প্রয়োজনীয় পণ্য বিনামূল্যে দান করুন",
                    "Share books, clothes & essentials for free"
                  )}
                </span>
              </span>
              <ArrowRight size={18} className="hero-donate-arrow" />
            </button>
          </div>

          {/* নিচের কমপ্যাক্ট ট্রাস্ট স্ট্যাটস বার */}
          <div className="hero-stats-ribbon">
            <div className="hero-mini-stat">
              <strong className="numeric">{t.stat1Val}</strong>
              <span>{t.stat1Label}</span>
            </div>
            <div className="hero-mini-stat">
              <strong className="numeric">{t.stat2Val}</strong>
              <span>{t.stat2Label}</span>
            </div>
            <div className="hero-mini-stat">
              <strong className="numeric">{t.stat3Val}</strong>
              <span>{t.stat3Label}</span>
            </div>
            <div className="hero-mini-stat">
              <strong className="numeric">{t.stat4Val}</strong>
              <span>{t.stat4Label}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
