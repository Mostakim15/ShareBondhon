import { useEffect, useState } from "react";
import { Heart, ShoppingCart, ShieldAlert, Star, X } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { reviewsApi } from "../services/endpoints";
import { unwrapList } from "../services/apiClient";
import { CATEGORY_META } from "../utils/format";

// প্রোডাক্ট ডিটেইল মডাল + লাইভ রিভিউ + উইশলিস্ট
export default function ProductModal({
  product,
  onClose,
  onAddToCart,
  onAddToWishlist,
}) {
  const { lang, t, fmtDigits, fmtMoney, fmtStatusChip } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const [reviews, setReviews] = useState([]);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  useEffect(() => {
    setActiveImgIdx(0);
    if (!product?.id || !product.isLive) {
      setReviews([]);
      return;
    }
    reviewsApi
      .byProduct(product.id)
      .then((res) => setReviews(unwrapList(res)))
      .catch(() => setReviews([]));
  }, [product]);

  if (!product) return null;
  const meta = CATEGORY_META[product.categoryKey] || CATEGORY_META.SECONDHAND;
  const gallery = (product.images || []).filter((img) => img.image_url);
  const currentImg = gallery[activeImgIdx] || gallery[0] || null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className={`category-badge ${meta.badgeClass}`} style={{ position: "static" }}>
              {t.categories[product.categoryKey] || meta.label}
            </span>
            <h2 style={{ marginTop: 10, fontSize: "1.35rem" }}>{product.title}</h2>
            <p style={{ color: "var(--color-primary)", fontWeight: 600, fontSize: "0.9rem" }}>
              {t.sellerLabel} {product.sellerName}
            </p>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label={tr("বন্ধ করুন", "Close")}>
            <X size={18} />
          </button>
        </div>

        <p style={{ color: "var(--color-text-muted)", marginBottom: 14 }}>{product.description}</p>

        {currentImg && (
          <div>
            <img
              src={currentImg.image_url}
              alt={currentImg.alt_text || product.title}
              className="modal-gallery-main"
            />
            {gallery.length > 1 && (
              <div className="modal-gallery-thumbs">
                {gallery.map((img, idx) => (
                  <img
                    key={img.id}
                    src={img.image_url}
                    alt={img.angle_type}
                    className={`modal-gallery-thumb ${idx === activeImgIdx ? "active" : ""}`}
                    onClick={() => setActiveImgIdx(idx)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="detail-grid">
          <div className="detail-box">
            <div className="detail-label">{t.priceLabel}</div>
            <div className="detail-value numeric">{fmtMoney(product.price)}</div>
          </div>
          <div className="detail-box">
            <div className="detail-label">{t.statusStockLabel}</div>
            <div className="detail-value">
              {fmtStatusChip(product)} · {fmtDigits(product.stock)}{t.stockUnit}
            </div>
          </div>

          {product.medicineDetails && (
            <>
              <div className="detail-box">
                <div className="detail-label">{tr("জেনেরিক নাম", "Generic Name")}</div>
                <div className="detail-value">{product.medicineDetails.genericName}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("প্রস্তুতকারক", "Manufacturer")}</div>
                <div className="detail-value">{product.medicineDetails.manufacturer}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("ব্যাচ নম্বর", "Batch Number")}</div>
                <div className="detail-value numeric">{product.medicineDetails.batchNumber}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("মেয়াদোত্তীর্ণের তারিখ", "Expiry Date")}</div>
                <div className="detail-value numeric">{product.medicineDetails.expiryDate}</div>
              </div>
            </>
          )}

          {product.bookDetails && (
            <>
              <div className="detail-box">
                <div className="detail-label">{tr("লেখক", "Author")}</div>
                <div className="detail-value">{product.bookDetails.author}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("প্রকাশনী", "Publisher")}</div>
                <div className="detail-value">{product.bookDetails.publisher || "—"}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">ISBN</div>
                <div className="detail-value numeric">{product.bookDetails.isbn || "—"}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("পৃষ্ঠা", "Pages")}</div>
                <div className="detail-value numeric">
                  {product.bookDetails.pages ? fmtDigits(product.bookDetails.pages) : "—"}
                </div>
              </div>
            </>
          )}

          {product.clothingDetails && (
            <>
              <div className="detail-box">
                <div className="detail-label">{tr("সাইজ", "Size")}</div>
                <div className="detail-value">{product.clothingDetails.size || "—"}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("রঙ", "Color")}</div>
                <div className="detail-value">{product.clothingDetails.color || "—"}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("উপাদান", "Material")}</div>
                <div className="detail-value">{product.clothingDetails.material || "—"}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("ধরণ", "Type / Gender")}</div>
                <div className="detail-value">{product.clothingDetails.gender || "—"}</div>
              </div>
            </>
          )}
        </div>

        {product.medicineDetails?.prescriptionRequired && (
          <div className="form-error" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <ShieldAlert size={18} />
            <span>{t.rxWarning}</span>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
          <button
            type="button"
            className="checkout-btn"
            style={{ marginTop: 0, flex: 1 }}
            disabled={product.stock <= 0}
            onClick={() => {
              onAddToCart(product);
              onClose();
            }}
          >
            <ShoppingCart size={18} />
            <span>{product.stock <= 0 ? t.outOfStockBtn : t.addToCart}</span>
          </button>
          {onAddToWishlist && (
            <button
              type="button"
              className="btn-outline"
              style={{ height: 48 }}
              onClick={() => onAddToWishlist(product)}
              title={t.wishlist}
            >
              <Heart size={18} />
              <span>{t.wishlist}</span>
            </button>
          )}
        </div>

        {/* ক্রেতাদের লাইভ রিভিউ */}
        {reviews.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <h4 style={{ marginBottom: 8 }}>{t.reviews} ({fmtDigits(reviews.length)})</h4>
            {reviews.map((rev) => (
              <div key={rev.id} className="review-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{rev.customer_name || "Buyer"}</strong>
                  <span className="numeric" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "#b45309", fontWeight: 700 }}>
                    <Star size={14} fill="#f59e0b" color="#f59e0b" />
                    {fmtDigits(rev.rating)}/{fmtDigits(5)}
                  </span>
                </div>
                {rev.comment && (
                  <p style={{ fontSize: "0.88rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                    {rev.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
