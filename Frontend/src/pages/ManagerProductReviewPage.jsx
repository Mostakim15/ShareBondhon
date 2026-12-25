import { useState } from "react";
import { ArrowLeft, Check, Eye, X } from "lucide-react";
import ProductCard from "../components/ProductCard";
import ProductModal from "../components/ProductModal";
import { normalizeProduct } from "../services/api";
import { productsApi } from "../services/endpoints";
import { formatBDT } from "../utils/format";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল প্রোডাক্ট রিভিউ পেজ:
// উপরে সংক্ষিপ্ত হেডার + প্রিভিউ -> পূর্ণ বিবরণ -> ৪ দিকের ছবি নির্বাচন -> শেষে মন্তব্য ও সিদ্ধান্ত
export default function ManagerProductReviewPage({
  product,
  onBack,
  onDone,
  onNotify,
}) {
  const imgs = product.images || [];
  const [selectedIds, setSelectedIds] = useState(() => imgs.map((img) => img.id));
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const toggleImg = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDecision = async (action) => {
    if (action === "reject" && !remarks.trim()) {
      onNotify("পণ্য বাতিল করার জন্য নিচে অবশ্যই কারণ লিখুন।", "info");
      return;
    }
    if (action === "approve" && imgs.length > 0 && selectedIds.length === 0) {
      onNotify("প্রকাশ করার আগে কমপক্ষে ১টি ছবি সিলেক্ট করুন।", "info");
      return;
    }
    setSubmitting(true);
    try {
      if (action === "approve") {
        await productsApi.approve(
          product.id,
          remarks.trim() || "Approved after quality review.",
          imgs.length > 0 ? selectedIds : undefined
        );
        onNotify("পণ্য সফলভাবে মার্কেটপ্লেসে প্রকাশিত হয়েছে!", "success");
      } else {
        await productsApi.reject(product.id, remarks.trim());
        onNotify("পণ্য প্রত্যাখ্যাত হয়েছে ও বিক্রেতাকে জানানো হয়েছে।", "info");
      }
      await onDone();
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const previewNormalized = normalizeProduct({
    ...product,
    images: imgs
      .filter((img) => selectedIds.includes(img.id))
      .map((img, i) => ({ ...img, is_primary: i === 0 })),
  });
  previewNormalized.isLive = false;

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 960 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} />
          <span>পেন্ডিং তালিকায় ফিরুন</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <span className={`status-pill ${product.status.toLowerCase()}`}>{product.status}</span>
              <h1 className="panel-title" style={{ marginTop: 8 }}>{product.title}</h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                বিক্রেতা: <strong>{product.shop_name}</strong> · {product.category_name} / {product.subcategory_name}
              </p>
            </div>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setPreviewOpen(true);
                setPreviewModalOpen(false);
              }}
            >
              <Eye size={15} />
              <span>লাইভ প্রিভিউ (পোস্টের পর)</span>
            </button>
          </div>
        </div>

        {/* সম্পূর্ণ বিবরণ ও ক্যাটাগরি-ভিত্তিক স্পেসিফিকেশন */}
        <div className="panel-card">
          <h3>পণ্যের সম্পূর্ণ বিবরণ</h3>
          <p style={{ color: "var(--color-text)", marginBottom: 14, lineHeight: 1.7 }}>
            {product.description || "কোনো বিবরণ দেওয়া হয়নি।"}
          </p>

          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <div className="detail-box">
              <div className="detail-label">মূল্য</div>
              <div className="detail-value numeric">{formatBDT(product.price)}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">স্টক</div>
              <div className="detail-value numeric">{product.available_quantity ?? 0}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">কন্ডিশন</div>
              <div className="detail-value">{product.condition}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">ব্র্যান্ড</div>
              <div className="detail-value">{product.brand || "—"}</div>
            </div>

            {product.book_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">লেখক</div>
                  <div className="detail-value">{product.book_details.author || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">প্রকাশনী</div>
                  <div className="detail-value">{product.book_details.publisher || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">ISBN</div>
                  <div className="detail-value numeric">{product.book_details.isbn || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">পৃষ্ঠা</div>
                  <div className="detail-value numeric">{product.book_details.pages || "—"}</div>
                </div>
              </>
            )}

            {product.medicine_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">জেনেরিক নাম</div>
                  <div className="detail-value">{product.medicine_details.generic_name}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">প্রস্তুতকারক</div>
                  <div className="detail-value">{product.medicine_details.manufacturer}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">ব্যাচ নম্বর</div>
                  <div className="detail-value numeric">{product.medicine_details.batch_number}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">মেয়াদোত্তীর্ণ তারিখ</div>
                  <div className="detail-value numeric">{product.medicine_details.expiry_date}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">প্রেসক্রিপশন</div>
                  <div className="detail-value">
                    {product.medicine_details.prescription_required ? "আবশ্যক" : "প্রয়োজন নেই"}
                  </div>
                </div>
              </>
            )}

            {product.clothing_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">সাইজ</div>
                  <div className="detail-value">{product.clothing_details.size || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">রঙ</div>
                  <div className="detail-value">{product.clothing_details.color || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">উপাদান</div>
                  <div className="detail-value">{product.clothing_details.material || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">ধরণ</div>
                  <div className="detail-value">{product.clothing_details.gender || "—"}</div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ৪ দিকের ছবি যাচাই ও নির্বাচন */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <h3 style={{ margin: 0 }}>
              আপলোড করা ছবি ({selectedIds.length}/{imgs.length} সিলেক্টেড)
            </h3>
            {imgs.length > 0 && (
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="quick-role-btn" onClick={() => setSelectedIds(imgs.map((i) => i.id))}>
                  সব সিলেক্ট
                </button>
                <button type="button" className="quick-role-btn" onClick={() => setSelectedIds([])}>
                  বাদ দিন
                </button>
              </div>
            )}
          </div>

          {imgs.length === 0 ? (
            <p style={{ color: "var(--color-text-muted)", marginTop: 10 }}>
              বিক্রেতা এই পণ্যে এখনো কোনো ছবি আপলোড করেননি।
            </p>
          ) : (
            <div className="manager-img-grid" style={{ marginTop: 14 }}>
              {imgs.map((img) => {
                const isSelected = selectedIds.includes(img.id);
                return (
                  <div
                    key={img.id}
                    className={`manager-img-tile ${isSelected ? "selected" : ""}`}
                    onClick={() => toggleImg(img.id)}
                  >
                    {img.image_url ? (
                      <img src={img.image_url} alt={img.alt_text || img.angle_type} style={{ height: 150 }} />
                    ) : (
                      <div style={{ height: 150, display: "grid", placeItems: "center", background: "#f1f5f9", borderRadius: 8, fontSize: "0.75rem" }}>
                        {img.image_key}
                      </div>
                    )}
                    <div className="manager-img-meta">
                      <span>{img.angle_type}</span>
                      <span style={{ color: isSelected ? "#15803d" : "#64748b" }}>
                        {isSelected ? "✓ Show" : "Hidden"}
                      </span>
                    </div>
                    {img.image_url && (
                      <a
                        href={img.image_url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{ fontSize: "0.74rem", color: "var(--color-primary)", textDecoration: "underline" }}
                      >
                        বড় করে দেখুন
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* শেষ অংশ: মন্তব্য ও চূড়ান্ত সিদ্ধান্ত */}
        <div className="panel-card" style={{ borderColor: "var(--color-primary)", background: "var(--color-primary-tint)" }}>
          <h3 style={{ color: "var(--color-primary-dark)" }}>মন্তব্য ও সিদ্ধান্ত</h3>
          <div className="form-field">
            <label htmlFor="manager-review-remarks">
              বিক্রেতার জন্য মন্তব্য / প্রত্যাখ্যানের কারণ (বাতিল করতে চাইলে আবশ্যক)
            </label>
            <textarea
              id="manager-review-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="যেমন: ছবির মান ভালো, মার্কেটপ্লেসে প্রকাশ করা হলো / বইয়ের শেষ পৃষ্ঠা ছেঁড়া, স্পষ্ট ছবি দিন..."
            />
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-success"
              style={{ height: 42, padding: "0 20px", fontSize: "0.94rem" }}
              disabled={submitting}
              onClick={() => handleDecision("approve")}
            >
              <Check size={16} />
              <span>
                প্রকাশ করুন{imgs.length > 0 ? ` (${selectedIds.length}/${imgs.length} ছবি)` : ""}
              </span>
            </button>
            <button
              type="button"
              className="btn-danger"
              style={{ height: 42, padding: "0 20px", fontSize: "0.94rem" }}
              disabled={submitting}
              onClick={() => handleDecision("reject")}
            >
              <X size={16} />
              <span>বাতিল করুন</span>
            </button>
          </div>
        </div>
      </div>

      {/* লাইভ মার্কেটপ্লেস প্রিভিউ */}
      {previewOpen &&
        (previewModalOpen ? (
          <ProductModal
            product={previewNormalized}
            onClose={() => {
              setPreviewModalOpen(false);
              setPreviewOpen(false);
            }}
            onAddToCart={() => onNotify("এটি শুধুমাত্র প্রিভিউ।", "info")}
          />
        ) : (
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewOpen(false);
            }}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="modal-header">
                <div>
                  <h2 className="display-font" style={{ fontSize: "1.3rem", color: "var(--color-primary)" }}>
                    মার্কেটপ্লেস কার্ড প্রিভিউ
                  </h2>
                  <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                    সিলেক্ট করা {selectedIds.length}টি ছবি নিয়ে ক্রেতাদের কাছে এভাবে দেখাবে
                  </p>
                </div>
                <button type="button" className="close-btn" onClick={() => setPreviewOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <ProductCard
                product={previewNormalized}
                onAddToCart={() => onNotify("এটি শুধুমাত্র প্রিভিউ।", "info")}
                onOpenDetails={() => setPreviewModalOpen(true)}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ width: "100%", marginTop: 14 }}
                onClick={() => setPreviewModalOpen(true)}
              >
                বিস্তারিত পেজ প্রিভিউ দেখুন →
              </button>
            </div>
          </div>
        ))}
    </section>
  );
}
