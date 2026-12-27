import { ImagePlus, X } from "lucide-react";
import { useLang } from "../context/LanguageContext";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// প্রতিটি product type অনুযায়ী ৪টি আলাদা বক্সের নির্দেশনা (বাংলা ও ইংরেজি)
export function getAngleSlots(productType, isBn = true) {
  if (productType === "BOOK") {
    return [
      {
        angle: "FRONT",
        title: isBn ? "১. সামনের কভার" : "1. Front Cover",
        hint: isBn ? "বইয়ের সামনের পৃষ্ঠা স্পষ্টভাবে" : "Clear photo of front cover",
      },
      {
        angle: "BACK",
        title: isBn ? "২. পেছনের কভার" : "2. Back Cover",
        hint: isBn ? "পেছনের দিক ও মূল্য/ISBN" : "Back cover with price/ISBN",
      },
      {
        angle: "SIDE",
        title: isBn ? "৩. পাশের / বাঁধাই" : "3. Spine / Binding",
        hint: isBn ? "স্পাইন ও পৃষ্ঠার পুরুত্ব" : "Spine and page thickness",
      },
      {
        angle: "DETAIL",
        title: isBn ? "৪. ভেতর বা ক্ষতি" : "4. Inside / Defects",
        hint: isBn ? "ছেঁড়া/দাগ থাকলে এখানে দেখান" : "Show tears, stains, or wear",
      },
    ];
  }
  if (productType === "MEDICINE") {
    return [
      {
        angle: "FRONT",
        title: isBn ? "১. সামনের প্যাক" : "1. Front Pack",
        hint: isBn ? "ওষুধের নাম ও ব্র্যান্ড" : "Medicine name and brand",
      },
      {
        angle: "BACK",
        title: isBn ? "২. পেছনের অংশ" : "2. Back Side",
        hint: isBn ? "উপাদান ও নির্দেশনা" : "Ingredients and directions",
      },
      {
        angle: "SIDE",
        title: isBn ? "৩. ব্যাচ নম্বর" : "3. Batch Number",
        hint: isBn ? "ব্যাচ নম্বর স্পষ্টভাবে" : "Clear batch number",
      },
      {
        angle: "DETAIL",
        title: isBn ? "৪. মেয়াদোত্তীর্ণ তারিখ" : "4. Expiry Date",
        hint: isBn ? "Expiry date পরিষ্কার ছবি" : "Readable expiry date photo",
      },
    ];
  }
  if (productType === "CLOTHING") {
    return [
      {
        angle: "FRONT",
        title: isBn ? "১. সামনের দিক" : "1. Front View",
        hint: isBn ? "পুরো পোশাকের সামনের ছবি" : "Full front photo of item",
      },
      {
        angle: "BACK",
        title: isBn ? "২. পেছনের দিক" : "2. Back View",
        hint: isBn ? "পেছনের অংশ স্পষ্টভাবে" : "Clear back side photo",
      },
      {
        angle: "SIDE",
        title: isBn ? "৩. পাশ / হাতা" : "3. Side / Sleeves",
        hint: isBn ? "সেলাই ও ফিটিং দেখান" : "Show stitching and fit",
      },
      {
        angle: "DETAIL",
        title: isBn ? "৪. লেবেল / দাগ" : "4. Tag / Defects",
        hint: isBn ? "সাইজ ট্যাগ বা কোনো ত্রুটি" : "Size tag or any flaw",
      },
    ];
  }
  return [
    {
      angle: "FRONT",
      title: isBn ? "১. সামনের দিক" : "1. Front View",
      hint: isBn ? "পণ্যের সামনের পূর্ণ ছবি" : "Full front product photo",
    },
    {
      angle: "BACK",
      title: isBn ? "২. পেছনের দিক" : "2. Back View",
      hint: isBn ? "পেছনের অংশ স্পষ্টভাবে" : "Clear back view",
    },
    {
      angle: "SIDE",
      title: isBn ? "৩. পাশের দিক" : "3. Side View",
      hint: isBn ? "পার্শ্ব দৃশ্য" : "Side angle",
    },
    {
      angle: "DETAIL",
      title: isBn ? "৪. ক্লোজআপ / ত্রুটি" : "4. Close-up / Defects",
      hint: isBn ? "কোনো দাগ বা ক্ষতি থাকলে" : "Show scratches or wear",
    },
  ];
}

// ৪-বক্স প্রোডাক্ট ইমেজ আপলোডার (সর্বোচ্চ ৪টি ছবি, প্রতিটি সর্বোচ্চ ৪ MB)
export default function ProductImageSlots({
  productType = "GENERAL",
  selectedFiles,
  onSelectFile,
  onRemoveFile,
  onError,
}) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const slots = getAngleSlots(productType, isBn);

  const handleChange = (angle, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onError?.(
        tr(
          "শুধুমাত্র JPG, PNG অথবা WEBP ছবি আপলোড করা যাবে।",
          "Only JPG, PNG, or WEBP images are allowed."
        )
      );
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError?.(
        tr(
          "প্রতিটি ছবির সাইজ সর্বোচ্চ ৪ MB হতে হবে।",
          "Each image must be 4 MB or smaller."
        )
      );
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onSelectFile(angle, { file, previewUrl, sizeMB: (file.size / (1024 * 1024)).toFixed(2) });
  };

  return (
    <div style={{ margin: "14px 0 18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
        <strong style={{ fontSize: "0.92rem" }}>
          {tr("পণ্যের ছবি আপলোড করুন (সর্বোচ্চ ৪টি)", "Upload product photos (max 4)")}
        </strong>
        <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
          {tr(
            "প্রতিটি সর্বোচ্চ ৪ MB · JPG / PNG / WEBP · ম্যানেজার যাচাই করে প্রকাশ করবেন",
            "Max 4 MB each · JPG / PNG / WEBP · Manager reviews before publishing"
          )}
        </span>
      </div>

      <div className="image-slots-grid">
        {slots.map((slot, idx) => {
          const isPrimarySlot = idx === 0 || slot.angle === "FRONT";
          const picked = selectedFiles[slot.angle];
          const inputId = `slot-${productType}-${slot.angle}`;
          return (
            <div
              key={slot.angle}
              className={`image-slot-card ${isPrimarySlot ? "primary-slot" : ""} ${picked ? "filled" : ""}`}
            >
              <div>
                {isPrimarySlot && (
                  <span className="image-slot-primary-badge">
                    ★ {tr("প্রাইমারি ছবি (Primary)", "Primary · Store Cover")}
                  </span>
                )}
                <div className="image-slot-title">{slot.title}</div>
                <div className="image-slot-hint">{slot.hint}</div>
                {isPrimarySlot && (
                  <div className="image-slot-req-note">
                    {tr(
                      "স্টোরে এটিই মূল ছবি হিসেবে পুরো দেখাবে · সেরা ফলাফলের জন্য ১:১ স্কয়ার (৮০০×৮০০ px+), আলোযুক্ত ও পরিষ্কার ব্যাকগ্রাউন্ডের ছবি দিন।",
                      "Shown in full as the main store card photo · Best: 1:1 square (800×800 px+), bright & clean background."
                    )}
                  </div>
                )}
              </div>

              {picked ? (
                <>
                  <button
                    type="button"
                    className="image-slot-remove"
                    onClick={() => onRemoveFile(slot.angle)}
                    title={tr("ছবি সরান", "Remove image")}
                  >
                    <X size={13} />
                  </button>
                  <img
                    src={picked.previewUrl}
                    alt={slot.title}
                    className="image-slot-preview"
                  />
                  <span className="numeric" style={{ fontSize: "0.72rem", color: "#15803d", fontWeight: 700 }}>
                    {fmtDigits(picked.sizeMB)} MB ✓
                  </span>
                </>
              ) : (
                <div style={{ marginTop: 12 }}>
                  <input
                    id={inputId}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: "none" }}
                    onChange={(e) => handleChange(slot.angle, e)}
                  />
                  <label htmlFor={inputId} className="image-slot-label-btn">
                    <ImagePlus size={14} />
                    <span>{tr("ছবি বেছে নিন", "Choose photo")}</span>
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
