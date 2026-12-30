// বাম পাশের ~১ সেমি চওড়া ফ্লোটিং হেল্প আইকন রেল — হোভার করলে প্রতিটি আইকনের নাম দেখাবে, এবং মিনিমাইজ করা যাবে

import { useState } from "react";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  HelpCircle,
  MessageSquareWarning,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { useLang } from "../context/LanguageContext";

const STORAGE_KEY = "sb_help_rail_minimized";

export default function HelpRail({
  isAuthenticated,
  isSeller,
  isManagerOrAdmin,
  onNavigate,
  onOpenTracking,
  onOpenHelpSection,
}) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [minimized, setMinimized] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggleMinimized = () => {
    setMinimized((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const items = [
    {
      id: "help",
      icon: HelpCircle,
      label: tr("সাহায্য কেন্দ্র", "Help Center"),
      onClick: () => onOpenHelpSection?.("auto"),
    },
    {
      id: "track",
      icon: Truck,
      label: tr("পার্সেল ট্র্যাক", "Track Order"),
      onClick: () => onOpenTracking?.(),
    },
    {
      id: "medicine",
      icon: ShieldCheck,
      label: tr("ওষুধ নিরাপত্তা", "Medicine Safety"),
      onClick: () => onOpenHelpSection?.("medicine"),
    },
    {
      id: "support",
      icon: MessageSquareWarning,
      label: tr("অভিযোগ ও সাপোর্ট", "Complaints & Support"),
      onClick: () => (isAuthenticated ? onNavigate("account") : onOpenHelpSection?.("contact")),
    },
    {
      id: "donate",
      icon: HeartHandshake,
      label: tr("অনুদান", "Donate"),
      onClick: () => onNavigate("donation"),
    },
  ];

  if (isSeller) {
    items.push({
      id: "seller-guide",
      icon: Store,
      label: tr("বিক্রেতা গাইড", "Seller Guide"),
      onClick: () => onOpenHelpSection?.("seller"),
    });
  } else if (isManagerOrAdmin) {
    items.push({
      id: "manager-guide",
      icon: Store,
      label: tr("ম্যানেজার গাইড", "Manager Guide"),
      onClick: () => onOpenHelpSection?.("manager"),
    });
  }

  if (minimized) {
    return (
      <aside className="help-rail help-rail--minimized" aria-label={tr("গ্রাহক সহায়তা মেনু", "Customer Help Rail")}>
        <button
          type="button"
          className="help-rail-btn help-rail-toggle"
          aria-label={tr("সাহায্য মেনু দেখুন", "Show Help Menu")}
          onClick={toggleMinimized}
        >
          <ChevronRight size={15} strokeWidth={2.4} />
          <span className="help-rail-tooltip">{tr("সাহায্য মেনু দেখুন", "Show Help Menu")}</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="help-rail" aria-label={tr("গ্রাহক সহায়তা মেনু", "Customer Help Rail")}>
      <button
        type="button"
        className="help-rail-btn help-rail-toggle"
        aria-label={tr("মিনিমাইজ করুন", "Minimize")}
        onClick={toggleMinimized}
      >
        <ChevronLeft size={15} strokeWidth={2.4} />
        <span className="help-rail-tooltip">{tr("মিনিমাইজ করুন", "Minimize")}</span>
      </button>
      <div className="help-rail-divider" />
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            className="help-rail-btn"
            aria-label={item.label}
            onClick={item.onClick}
          >
            <Icon size={17} strokeWidth={2} />
            <span className="help-rail-tooltip">{item.label}</span>
          </button>
        );
      })}
      <div className="help-rail-divider" />
      <button
        type="button"
        className="help-rail-btn"
        aria-label={tr("উপরে যান", "Back to Top")}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <ArrowUp size={16} strokeWidth={2.2} />
        <span className="help-rail-tooltip">{tr("উপরে যান", "Back to Top")}</span>
      </button>
    </aside>
  );
}
