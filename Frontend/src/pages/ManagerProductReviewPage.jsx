import { useState } from "react";
import { ArrowLeft, Check, Eye, Trash2, X } from "lucide-react";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import ProductCard from "../components/ProductCard";
import ProductModal from "../components/ProductModal";
import { useLang } from "../context/LanguageContext";
import { normalizeProduct } from "../services/api";
import { productsApi } from "../services/endpoints";

// ম্যানেজারের জন্য ডেডিকেটেড ফুল প্রোডাক্ট রিভিউ পেজ
export default function ManagerProductReviewPage({
  product,
  onBack,
  onDone,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const imgs = product.images || [];
  const [selectedIds, setSelectedIds] = useState(() => imgs.map((img) => img.id));
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const toggleImg = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDecision = async (action) => {
    if (action === "reject" && !remarks.trim()) {
      onNotify(
        tr(
          "পণ্য বাতিল করার জন্য নিচে অবশ্যই কারণ লিখুন।",
          "Please write a rejection reason below before rejecting."
        ),
        "info"
      );
      return;
    }
    if (action === "approve" && imgs.length > 0 && selectedIds.length === 0) {
      onNotify(
        tr(
          "প্রকাশ করার আগে কমপক্ষে ১টি ছবি সিলেক্ট করুন।",
          "Select at least 1 image before publishing."
        ),
        "info"
      );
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
        onNotify(
          tr(
            "পণ্য সফলভাবে মার্কেটপ্লেসে প্রকাশিত হয়েছে!",
            "Product published to the marketplace!"
          ),
          "success"
        );
      } else {
        await productsApi.reject(product.id, remarks.trim());
        onNotify(
          tr(
            "পণ্য প্রত্যাখ্যাত হয়েছে ও বিক্রেতাকে জানানো হয়েছে।",
            "Product rejected and seller notified."
          ),
          "info"
        );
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
          <span>{tr("পেন্ডিং তালিকায় ফিরুন", "Back to Pending List")}</span>
        </button>

        {/* শীর্ষ সারসংক্ষেপ */}
        <div className="panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <span className={`status-pill ${product.status.toLowerCase()}`}>{product.status}</span>
              <h1 className="panel-title" style={{ marginTop: 8 }}>{product.title}</h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                {tr("বিক্রেতা:", "Seller:")} <strong>{product.shop_name}</strong> · {product.category_name} / {product.subcategory_name}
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
              <span>{tr("লাইভ প্রিভিউ (পোস্টের পর)", "Live Preview (After Publish)")}</span>
            </button>
          </div>
        </div>

        {/* সম্পূর্ণ বিবরণ ও ক্যাটাগরি-ভিত্তিক স্পেসিফিকেশন */}
        <div className="panel-card">
          <h3>{tr("পণ্যের সম্পূর্ণ বিবরণ", "Full Product Details")}</h3>
          <p style={{ color: "var(--color-text)", marginBottom: 14, lineHeight: 1.7 }}>
            {product.description || tr("কোনো বিবরণ দেওয়া হয়নি।", "No description provided.")}
          </p>

          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <div className="detail-box">
              <div className="detail-label">{tr("মূল্য", "Price")}</div>
              <div className="detail-value numeric">{fmtMoney(product.price)}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("স্টক", "Stock")}</div>
              <div className="detail-value numeric">{fmtDigits(product.available_quantity ?? 0)}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("কন্ডিশন", "Condition")}</div>
              <div className="detail-value">{product.condition}</div>
            </div>
            <div className="detail-box">
              <div className="detail-label">{tr("ব্র্যান্ড", "Brand")}</div>
              <div className="detail-value">{product.brand || "—"}</div>
            </div>

            {product.book_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">{tr("লেখক", "Author")}</div>
                  <div className="detail-value">{product.book_details.author || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("প্রকাশনী", "Publisher")}</div>
                  <div className="detail-value">{product.book_details.publisher || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">ISBN</div>
                  <div className="detail-value numeric">{product.book_details.isbn || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("পৃষ্ঠা", "Pages")}</div>
                  <div className="detail-value numeric">{fmtDigits(product.book_details.pages || "—")}</div>
                </div>
              </>
            )}

            {product.medicine_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">{tr("জেনেরিক নাম", "Generic Name")}</div>
                  <div className="detail-value">{product.medicine_details.generic_name}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("প্রস্তুতকারক", "Manufacturer")}</div>
                  <div className="detail-value">{product.medicine_details.manufacturer}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("ব্যাচ নম্বর", "Batch Number")}</div>
                  <div className="detail-value numeric">{product.medicine_details.batch_number}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("মেয়াদোত্তীর্ণ তারিখ", "Expiry Date")}</div>
                  <div className="detail-value numeric">{fmtDigits(product.medicine_details.expiry_date)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("প্রেসক্রিপশন", "Prescription")}</div>
                  <div className="detail-value">
                    {product.medicine_details.prescription_required
                      ? tr("আবশ্যক", "Required")
                      : tr("প্রয়োজন নেই", "Not Required")}
                  </div>
                </div>
              </>
            )}

            {product.clothing_details && (
              <>
                <div className="detail-box">
                  <div className="detail-label">{tr("সাইজ", "Size")}</div>
                  <div className="detail-value">{product.clothing_details.size || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("রঙ", "Color")}</div>
                  <div className="detail-value">{product.clothing_details.color || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("উপাদান", "Material")}</div>
                  <div className="detail-value">{product.clothing_details.material || "—"}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("ধরণ", "Gender / Type")}</div>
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
              {tr(
                `আপলোড করা ছবি (${fmtDigits(selectedIds.length)}/${fmtDigits(imgs.length)} সিলেক্টেড)`,
                `Uploaded Photos (${selectedIds.length}/${imgs.length} selected)`
              )}
            </h3>
            {imgs.length > 0 && (
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="quick-role-btn" onClick={() => setSelectedIds(imgs.map((i) => i.id))}>
                  {tr("সব সিলেক্ট", "Select All")}
                </button>
                <button type="button" className="quick-role-btn" onClick={() => setSelectedIds([])}>
                  {tr("বাদ দিন", "Clear All")}
                </button>
              </div>
            )}
          </div>

          {imgs.length === 0 ? (
            <p style={{ color: "var(--color-text-muted)", marginTop: 10 }}>
              {tr(
                "বিক্রেতা এই পণ্যে এখনো কোনো ছবি আপলোড করেননি।",
                "The seller has not uploaded any photos for this product yet."
              )}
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
                        {isSelected ? tr("✓ দেখাবে", "✓ Show") : tr("লুকানো", "Hidden")}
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
                        {tr("বড় করে দেখুন", "View full size")}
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
          <h3 style={{ color: "var(--color-primary-dark)" }}>
            {tr("মন্তব্য ও সিদ্ধান্ত", "Remarks & Decision")}
          </h3>
          <div className="form-field">
            <label htmlFor="manager-review-remarks">
              {tr(
                "বিক্রেতার জন্য মন্তব্য / প্রত্যাখ্যানের কারণ (বাতিল করতে চাইলে আবশ্যক)",
                "Remarks / rejection reason for seller (required when rejecting)"
              )}
            </label>
            <textarea
              id="manager-review-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={tr(
                "যেমন: ছবির মান ভালো, মার্কেটপ্লেসে প্রকাশ করা হলো / বইয়ের শেষ পৃষ্ঠা ছেঁড়া, স্পষ্ট ছবি দিন...",
                "e.g. Photos are clear, approved for publishing / Last page is torn, please upload a clearer photo..."
              )}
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
                {tr("প্রকাশ করুন", "Publish")}
                {imgs.length > 0
                  ? tr(
                      ` (${fmtDigits(selectedIds.length)}/${fmtDigits(imgs.length)} ছবি)`,
                      ` (${selectedIds.length}/${imgs.length} photos)`
                    )
                  : ""}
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
              <span>{tr("বাতিল করুন", "Reject")}</span>
            </button>
          </div>
        </div>

        {/* Danger Zone (GitHub-style Delete Confirmation) */}
        <div className="panel-card" style={{ borderColor: "#fca5a5", background: "#fef2f2" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, color: "#991b1b" }}>{tr("ডেঞ্জার জোন", "Danger Zone")}</h3>
              <p style={{ fontSize: "0.84rem", color: "#7f1d1d", marginTop: 4 }}>
                {tr(
                  "পণ্যটি স্থায়ীভাবে মুছে ফেলুন (অর্ডারে যুক্ত থাকলে সুরক্ষার জন্য ব্লক করা হবে)।",
                  "Permanently delete this product (blocked safely if referenced in orders)."
                )}
              </p>
            </div>
            <button
              type="button"
              className="btn-danger"
              style={{ height: 40, padding: "0 16px", display: "inline-flex", alignItems: "center", gap: 6 }}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} /> {tr("পণ্য মুছুন", "Delete Product")}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title={tr("পণ্যটি মুছে ফেলবেন?", "Delete Product?")}
        itemLabel={`${product.title} (${product.shop_name})`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await productsApi.manageDelete(product.id);
            onNotify(tr("পণ্য স্থায়ীভাবে মুছে ফেলা হয়েছে।", "Product deleted permanently."), "success");
            await onDone();
          } catch (err) {
            onNotify(err.message, "info");
          }
        }}
      />

      {/* লাইভ মার্কেটপ্লেস প্রিভিউ */}
      {previewOpen &&
        (previewModalOpen ? (
          <ProductModal
            product={previewNormalized}
            onClose={() => {
              setPreviewModalOpen(false);
              setPreviewOpen(false);
            }}
            onAddToCart={() => onNotify(tr("এটি শুধুমাত্র প্রিভিউ।", "Preview mode only."), "info")}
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
                    {tr("মার্কেটপ্লেস কার্ড প্রিভিউ", "Marketplace Card Preview")}
                  </h2>
                  <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                    {tr(
                      `সিলেক্ট করা ${fmtDigits(selectedIds.length)}টি ছবি নিয়ে ক্রেতাদের কাছে এভাবে দেখাবে`,
                      `How buyers will see this product with ${selectedIds.length} selected photo(s)`
                    )}
                  </p>
                </div>
                <button type="button" className="close-btn" onClick={() => setPreviewOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <ProductCard
                product={previewNormalized}
                onAddToCart={() => onNotify(tr("এটি শুধুমাত্র প্রিভিউ।", "Preview mode only."), "info")}
                onOpenDetails={() => setPreviewModalOpen(true)}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ width: "100%", marginTop: 14 }}
                onClick={() => setPreviewModalOpen(true)}
              >
                {tr("বিস্তারিত পেজ প্রিভিউ দেখুন →", "Preview Full Details Modal →")}
              </button>
            </div>
          </div>
        ))}
    </section>
  );
}
