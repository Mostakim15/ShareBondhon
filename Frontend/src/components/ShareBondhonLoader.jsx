import { useId } from "react";
import { Package, Store, UserRound } from "lucide-react";
import { useLang } from "../context/LanguageContext";

const LOOP_PATH = "M 46 82 Q 86 24 140 28 Q 194 24 234 82 Q 140 112 46 82 Z";

/**
 * ShareBondhon 3-icon animated loader:
 * Seller (Store), Product (Package), and Customer (UserRound) connected by a
 * continuous flying loop representing the marketplace bond.
 *
 * Props:
 * - message: optional loading text (defaults to bilingual "লোড হচ্ছে..." / "Loading...")
 * - subtitle: optional subtle line under the message
 * - size: "md" (default section/page loader) | "sm" (compact inline loader)
 * - overlay: when true, renders as a full-screen frosted blocking overlay
 */
export default function ShareBondhonLoader({
  message,
  subtitle,
  size = "md",
  overlay = false,
}) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const isSm = !overlay && size === "sm";
  const uid = useId().replace(/:/g, "");
  const gradId = `sbLoopGrad-${uid}`;
  const glowId = `sbDotGlow-${uid}`;

  const label = message ?? tr("লোড হচ্ছে...", "Loading...");

  const inner = (
    <div
      className={`sb-loader ${isSm ? "sb-loader--sm" : "sb-loader--md"} ${overlay ? "sb-loader--in-overlay" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="sb-loader-stage" aria-hidden="true">
        <div className="sb-loader-halo" />

        <svg className="sb-loader-svg" viewBox="0 0 280 120" fill="none">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#EA580C" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.65" />
            </linearGradient>
            <filter id={glowId} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path
            d={LOOP_PATH}
            stroke={`url(#${gradId})`}
            strokeWidth={isSm ? "2.6" : "2.2"}
            strokeDasharray="6 6"
            className="sb-loader-path"
          />

          <g filter={`url(#${glowId})`}>
            <circle r={isSm ? "6" : "5.5"} fill="#EA580C">
              <animateMotion
                dur="2.4s"
                repeatCount="indefinite"
                path={LOOP_PATH}
                keyPoints="0;1"
                keyTimes="0;1"
                calcMode="linear"
              />
            </circle>
            <circle r={isSm ? "2.8" : "2.4"} fill="#FFF7ED">
              <animateMotion
                dur="2.4s"
                repeatCount="indefinite"
                path={LOOP_PATH}
                keyPoints="0;1"
                keyTimes="0;1"
                calcMode="linear"
              />
            </circle>
          </g>

          <circle r={isSm ? "4" : "3.6"} fill="#0F766E" opacity="0.8">
            <animateMotion
              dur="2.4s"
              begin="-1.2s"
              repeatCount="indefinite"
              path={LOOP_PATH}
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="linear"
            />
          </circle>
        </svg>

        <div className="sb-loader-node sb-loader-node--seller">
          <div className="sb-loader-badge">
            <Store size={isSm ? 15 : 22} strokeWidth={2.1} />
          </div>
          {!isSm && <span className="sb-loader-cap">{tr("সেলার", "Seller")}</span>}
        </div>

        <div className="sb-loader-node sb-loader-node--product">
          <div className="sb-loader-badge">
            <Package size={isSm ? 15 : 22} strokeWidth={2.1} />
          </div>
          {!isSm && <span className="sb-loader-cap">{tr("পণ্য", "Product")}</span>}
        </div>

        <div className="sb-loader-node sb-loader-node--customer">
          <div className="sb-loader-badge">
            <UserRound size={isSm ? 15 : 22} strokeWidth={2.1} />
          </div>
          {!isSm && <span className="sb-loader-cap">{tr("ক্রেতা", "Customer")}</span>}
        </div>
      </div>

      {label && <div className="sb-loader-text">{label}</div>}
      {!isSm && subtitle && <div className="sb-loader-sub">{subtitle}</div>}
    </div>
  );

  if (overlay) {
    return (
      <div className="sb-loader-overlay" role="dialog" aria-modal="true" aria-label={label}>
        <div className="sb-loader-overlay-card">{inner}</div>
      </div>
    );
  }

  return inner;
}
