import { ImagePlus, X } from "lucide-react";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// প্রতিটি product type অনুযায়ী ৪টি আলাদা বক্সের নির্দেশনা
export function getAngleSlots(productType) {
  if (productType === "BOOK") {
    return [
      { angle: "FRONT", title: "১. সামনের কভার", hint: "বইয়ের সামনের পৃষ্ঠা স্পষ্টভাবে" },
      { angle: "BACK", title: "২. পেছনের কভার", hint: "পেছনের দিক ও মূল্য/ISBN" },
      { angle: "SIDE", title: "৩. পাশের / বাঁধাই", hint: "স্পাইন ও পৃষ্ঠার পুরুত্ব" },
      { angle: "DETAIL", title: "৪. ভেতর বা ক্ষতি", hint: "ছেঁড়া/দাগ থাকলে এখানে দেখান" },
    ];
  }
  if (productType === "MEDICINE") {
    return [
      { angle: "FRONT", title: "১. সামনের প্যাক", hint: "ওষুধের নাম ও ব্র্যান্ড" },
      { angle: "BACK", title: "২. পেছনের অংশ", hint: "উপাদান ও নির্দেশনা" },
      { angle: "SIDE", title: "৩. ব্যাচ নম্বর", hint: "ব্যাচ নম্বর স্পষ্টভাবে" },
      { angle: "DETAIL", title: "৪. মেয়াদোত্তীর্ণ তারিখ", hint: "Expiry date পরিষ্কার ছবি" },
    ];
  }
  if (productType === "CLOTHING") {
    return [
      { angle: "FRONT", title: "১. সামনের দিক", hint: "পুরো পোশাকের সামনের ছবি" },
      { angle: "BACK", title: "২. পেছনের দিক", hint: "পেছনের অংশ স্পষ্টভাবে" },
      { angle: "SIDE", title: "৩. পাশ / হাতা", hint: "সেলাই ও ফিটিং দেখান" },
      { angle: "DETAIL", title: "৪. লেবেল / দাগ", hint: "সাইজ ট্যাগ বা কোনো ত্রুটি" },
    ];
  }
  return [
    { angle: "FRONT", title: "১. সামনের দিক", hint: "পণ্যের সামনের পূর্ণ ছবি" },
    { angle: "BACK", title: "২. পেছনের দিক", hint: "পেছনের অংশ স্পষ্টভাবে" },
    { angle: "SIDE", title: "৩. পাশের দিক", hint: "পার্শ্ব দৃশ্য" },
    { angle: "DETAIL", title: "৪. ক্লোজআপ / ত্রুটি", hint: "কোনো দাগ বা ক্ষতি থাকলে" },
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
  const slots = getAngleSlots(productType);

  const handleChange = (angle, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onError?.("শুধুমাত্র JPG, PNG অথবা WEBP ছবি আপলোড করা যাবে।");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError?.("প্রতিটি ছবির সাইজ সর্বোচ্চ ৪ MB হতে হবে।");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onSelectFile(angle, { file, previewUrl, sizeMB: (file.size / (1024 * 1024)).toFixed(2) });
  };

  return (
    <div style={{ margin: "14px 0 18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
        <strong style={{ fontSize: "0.92rem" }}>পণ্যের ছবি আপলোড করুন (সর্বোচ্চ ৪টি)</strong>
        <span style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
          প্রতিটি সর্বোচ্চ ৪ MB · JPG / PNG / WEBP · ম্যানেজার যাচাই করে প্রকাশ করবেন
        </span>
      </div>

      <div className="image-slots-grid">
        {slots.map((slot) => {
          const picked = selectedFiles[slot.angle];
          const inputId = `slot-${productType}-${slot.angle}`;
          return (
            <div key={slot.angle} className={`image-slot-card ${picked ? "filled" : ""}`}>
              <div>
                <div className="image-slot-title">{slot.title}</div>
                <div className="image-slot-hint">{slot.hint}</div>
              </div>

              {picked ? (
                <>
                  <button
                    type="button"
                    className="image-slot-remove"
                    onClick={() => onRemoveFile(slot.angle)}
                    title="ছবি সরান"
                  >
                    <X size={13} />
                  </button>
                  <img
                    src={picked.previewUrl}
                    alt={slot.title}
                    className="image-slot-preview"
                  />
                  <span className="numeric" style={{ fontSize: "0.72rem", color: "#15803d", fontWeight: 700 }}>
                    {picked.sizeMB} MB ✓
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
                    <span>ছবি বেছে নিন</span>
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
