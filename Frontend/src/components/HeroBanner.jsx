import { ArrowRight, ShieldCheck } from "lucide-react";
import { useLang } from "../context/LanguageContext";

export default function HeroBanner({ onStartShopping, onExploreMedicine }) {
  const { t } = useLang();

  return (
    <section className="hero-section" id="top">
      <div className="container">
        <div className="hero-card">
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
                {t.exploreMedicine}
              </button>
            </div>
          </div>

          <div className="hero-stats-grid">
            <div className="hero-stat-card">
              <div className="hero-stat-value">{t.stat1Val}</div>
              <div className="hero-stat-label">{t.stat1Label}</div>
            </div>
            <div className="hero-stat-card">
              <div className="hero-stat-value">{t.stat2Val}</div>
              <div className="hero-stat-label">{t.stat2Label}</div>
            </div>
            <div className="hero-stat-card">
              <div className="hero-stat-value">{t.stat3Val}</div>
              <div className="hero-stat-label">{t.stat3Label}</div>
            </div>
            <div className="hero-stat-card">
              <div className="hero-stat-value">{t.stat4Val}</div>
              <div className="hero-stat-label">{t.stat4Label}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
