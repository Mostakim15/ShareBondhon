import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageSquare,
  Package,
  Pill,
  Recycle,
  ShieldAlert,
  Shirt,
  ShoppingCart,
  Star,
  Store,
  Zap,
} from "lucide-react";
import { SeeMoreBar, useListLimits } from "../components/ListControls";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { normalizeProduct } from "../services/api";
import { unwrapList } from "../services/apiClient";
import { chatApi, ordersApi, productsApi, reviewsApi } from "../services/endpoints";
import { CATEGORY_META } from "../utils/format";

function FallbackIcon({ categoryKey }) {
  switch (categoryKey) {
    case "MEDICINE":
      return <Pill size={56} />;
    case "BOOKS":
      return <BookOpen size={56} />;
    case "CLOTHES":
      return <Shirt size={56} />;
    case "SECONDHAND":
      return <Recycle size={56} />;
    default:
      return <Package size={56} />;
  }
}

// ডেডিকেটেড ফুল প্রোডাক্ট ডিটেইল পেজ (/products/:id) — গ্যালারি, স্পেসিফিকেশন ও রিভিউ/রেটিং সহ
export default function ProductDetailPage({
  productId,
  initialProduct,
  onBack,
  onAddToCart,
  onBuyNow,
  onAddToWishlist,
  onOpenLogin,
  onNotify,
}) {
  const { isAuthenticated } = useAuth();
  const { lang, t, fmtDigits, fmtMoney, fmtStatusChip } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const { getLimit, showMore, resetLimit } = useListLimits();

  const [product, setProduct] = useState(initialProduct || null);
  const [loading, setLoading] = useState(!initialProduct);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const [reviews, setReviews] = useState([]);
  const [eligibleOrderItemId, setEligibleOrderItemId] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // পণ্য ও রিভিউ লোড
  useEffect(() => {
    let active = true;
    setActiveImgIdx(0);
    if (!productId) return undefined;

    setLoading(true);
    productsApi
      .detail(productId)
      .then((data) => {
        if (active) setProduct(normalizeProduct(data));
      })
      .catch(() => {
        if (active && !initialProduct) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    reviewsApi
      .byProduct(productId)
      .then((res) => {
        if (active) setReviews(unwrapList(res));
      })
      .catch(() => {
        if (active) setReviews([]);
      });

    return () => {
      active = false;
    };
  }, [productId, initialProduct]);

  // লগইন ইউজারের ক্রয়কৃত order_item খুঁজে বের করি যাতে সরাসরি এখান থেকেই রিভিউ দিতে পারে
  useEffect(() => {
    if (!isAuthenticated || !productId) {
      setEligibleOrderItemId("");
      return;
    }
    ordersApi
      .list()
      .then((res) => {
        const orders = unwrapList(res);
        for (const ord of orders) {
          for (const so of ord.seller_orders || []) {
            for (const item of so.items || []) {
              if (String(item.product) === String(productId)) {
                setEligibleOrderItemId(item.id);
                return;
              }
            }
          }
        }
        setEligibleOrderItemId("");
      })
      .catch(() => setEligibleOrderItemId(""));
  }, [isAuthenticated, productId]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!eligibleOrderItemId) return;
    setSubmittingReview(true);
    try {
      await reviewsApi.create(eligibleOrderItemId, rating, comment.trim());
      setComment("");
      setRating(5);
      const refreshed = await reviewsApi.byProduct(productId);
      setReviews(unwrapList(refreshed));
      onNotify(
        isBn ? "আপনার মতামত ও রেটিং জমা হয়েছে!" : "Thank you! Your review has been posted.",
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <section className="panel-page">
        <div className="container">
          <div className="empty-state" style={{ padding: "22px 16px" }}>
            <ShareBondhonLoader
              message={t.loadingProducts}
              subtitle={tr(
                "পণ্যের বিস্তারিত ও রিভিউ লোড হচ্ছে",
                "Loading product details and reviews"
              )}
            />
          </div>
        </div>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="panel-page">
        <div className="container">
          <button type="button" className="auth-back-btn" onClick={onBack}>
            <ArrowLeft size={16} /> <span>{isBn ? "স্টোরে ফিরুন" : "Back to Store"}</span>
          </button>
          <div className="empty-state">
            <h3>{isBn ? "পণ্যটি পাওয়া যায়নি" : "Product not found"}</h3>
          </div>
        </div>
      </section>
    );
  }

  const meta = CATEGORY_META[product.categoryKey] || CATEGORY_META.SECONDHAND;
  const gallery = (product.images || []).filter((img) => img.image_url);
  const currentImg = gallery[activeImgIdx] || gallery[0] || null;
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
    : null;

  return (
    <section className="panel-page">
      <div className="container" style={{ maxWidth: 1080 }}>
        <button type="button" className="auth-back-btn" onClick={onBack} style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} />
          <span>{isBn ? "স্টোরে ফিরে যান" : "Back to Store"}</span>
        </button>

        {/* মূল প্রোডাক্ট ভিউ */}
        <div className="panel-card" style={{ padding: 26 }}>
          <div className="pdp-grid">
            {/* বাম: ছবি গ্যালারি (যেকোনো সাইজের ছবি নিখুঁতভাবে দেখাবে) */}
            <div>
              <div
                className={`pdp-gallery-frame ${!currentImg ? meta.mediaClass : ""}`}
                tabIndex={gallery.length > 1 ? 0 : undefined}
                onKeyDown={(e) => {
                  if (gallery.length <= 1) return;
                  if (e.key === "ArrowRight") setActiveImgIdx((i) => (i + 1) % gallery.length);
                  if (e.key === "ArrowLeft") setActiveImgIdx((i) => (i - 1 + gallery.length) % gallery.length);
                }}
              >
                {currentImg ? (
                  <img
                    src={currentImg.image_url}
                    alt={currentImg.alt_text || product.title}
                    className="pdp-gallery-img"
                  />
                ) : (
                  <div className="product-visual-badge" style={{ width: 120, height: 120 }}>
                    <FallbackIcon categoryKey={product.categoryKey} />
                  </div>
                )}

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="pdp-nav-arrow left"
                      onClick={() => setActiveImgIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                      aria-label={isBn ? "আগের ছবি" : "Previous image"}
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      type="button"
                      className="pdp-nav-arrow right"
                      onClick={() => setActiveImgIdx((i) => (i + 1) % gallery.length)}
                      aria-label={isBn ? "পরের ছবি" : "Next image"}
                    >
                      <ChevronRight size={22} />
                    </button>
                    <span className="pdp-img-counter numeric">
                      {fmtDigits(activeImgIdx + 1)} / {fmtDigits(gallery.length)}
                    </span>
                  </>
                )}
              </div>
              {gallery.length > 1 && (
                <div className="modal-gallery-thumbs" style={{ marginTop: 12, marginBottom: 0 }}>
                  {gallery.map((img, idx) => (
                    <img
                      key={img.id}
                      src={img.image_url}
                      alt={img.angle_type}
                      className={`modal-gallery-thumb ${idx === activeImgIdx ? "active" : ""}`}
                      style={{ objectFit: "contain", background: "#fff", padding: 3 }}
                      onClick={() => setActiveImgIdx(idx)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ডান: শিরোনাম, মূল্য, স্টক, বিবরণ ও CTA */}
            <div>
              <span className={`category-badge ${meta.badgeClass}`} style={{ position: "static" }}>
                {t.categories[product.categoryKey] || meta.label}
              </span>

              <h1 style={{ fontSize: "clamp(1.45rem, 2.5vw, 1.9rem)", marginTop: 10, marginBottom: 6 }}>
                {product.title}
              </h1>

              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
                <span className="product-seller" style={{ fontSize: "0.92rem" }}>
                  <Store size={15} /> {product.sellerName}
                </span>
                {avgRating && (
                  <span className="numeric" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, color: "#b45309", fontSize: "0.9rem" }}>
                    <Star size={15} fill="#f59e0b" color="#f59e0b" />
                    {fmtDigits(avgRating)} ({fmtDigits(reviews.length)} {isBn ? "রিভিউ" : "reviews"})
                  </span>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                {product.isFree ? (
                  <>
                    <span className="price-current" style={{ fontSize: "2rem", color: "#15803d" }}>
                      {isBn ? "ফ্রি (শুধু ডেলিভারি চার্জ)" : "FREE (Delivery fee only)"}
                    </span>
                    {product.originalPrice && (
                      <span className="price-old numeric" style={{ fontSize: "1.1rem" }}>
                        {fmtMoney(product.originalPrice)}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="price-current numeric" style={{ fontSize: "2rem", color: "var(--color-primary-dark)" }}>
                      {fmtMoney(product.price)}
                    </span>
                    {product.originalPrice && (
                      <span className="price-old numeric" style={{ fontSize: "1.1rem" }}>
                        {fmtMoney(product.originalPrice)}
                      </span>
                    )}
                    {product.discountText && (
                      <span className="status-pill verified" style={{ fontSize: "0.78rem" }}>
                        {product.discountText}
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="product-meta-row" style={{ marginBottom: 16 }}>
                <span className="meta-chip">{fmtStatusChip(product)}</span>
                <span className="meta-chip">
                  {product.stock <= 0
                    ? t.outOfStock
                    : `${t.stockPrefix} ${fmtDigits(product.stock)}${t.stockUnit}`}
                </span>
                {product.medicineDetails?.prescriptionRequired && (
                  <span className="meta-chip rx">
                    <ShieldAlert size={13} /> {t.prescription}
                  </span>
                )}
              </div>

              <p style={{ color: "var(--color-text-muted)", lineHeight: 1.75, marginBottom: 18 }}>
                {product.description}
              </p>

              {product.medicineDetails?.prescriptionRequired && (
                <div className="form-error" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <ShieldAlert size={18} />
                  <span>{t.rxWarning}</span>
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-buy-now"
                  style={{ flex: 1, minWidth: 160 }}
                  disabled={product.stock <= 0}
                  onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
                >
                  <Zap size={18} />
                  <span>{product.stock <= 0 ? t.outOfStockBtn : isBn ? "এখনই কিনুন" : "Buy Now"}</span>
                </button>
                <button
                  type="button"
                  className="btn-cta"
                  style={{ flex: 1, minWidth: 160 }}
                  disabled={product.stock <= 0}
                  onClick={() => onAddToCart(product)}
                >
                  <ShoppingCart size={18} />
                  <span>{product.stock <= 0 ? t.outOfStockBtn : t.addToCart}</span>
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ height: 48 }}
                  onClick={() => onAddToWishlist(product)}
                >
                  <Heart size={18} />
                  <span>{t.wishlist}</span>
                </button>
                {product.sellerId && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ height: 48 }}
                    onClick={async () => {
                      if (!isAuthenticated) {
                        onNotify?.(
                          isBn ? "চ্যাট করতে প্রথমে লগইন করুন।" : "Please sign in to chat with the seller.",
                          "info"
                        );
                        onOpenLogin?.();
                        return;
                      }
                      try {
                        const th = await chatApi.openThread({
                          seller_id: product.sellerId,
                          product_id: product.id,
                        });
                        if (th?.id) {
                          sessionStorage.setItem("sb_open_chat_thread", th.id);
                        }
                        onNotify?.(
                          isBn ? "চ্যাট খোলা হয়েছে — অ্যাকাউন্ট → মেসেজ ট্যাবে যান।" : "Chat opened — go to Account → Messages tab.",
                          "success"
                        );
                        window.location.href = "/account?tab=chat";
                      } catch (err) {
                        onNotify?.(err.message, "error");
                      }
                    }}
                  >
                    <MessageSquare size={17} />
                    <span>{isBn ? "বিক্রেতার সাথে চ্যাট" : "Chat Seller"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* বিস্তারিত স্পেসিফিকেশন */}
          <div style={{ marginTop: 26, paddingTop: 20, borderTop: "1px solid var(--color-border)" }}>
            <h3 style={{ marginBottom: 12 }}>{isBn ? "বিস্তারিত তথ্য" : "Specifications"}</h3>
            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
              <div className="detail-box">
                <div className="detail-label">{isBn ? "ক্যাটাগরি" : "Category"}</div>
                <div className="detail-value">{product.categoryName || meta.label}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{isBn ? "সাব-ক্যাটাগরি" : "Subcategory"}</div>
                <div className="detail-value">{product.subcategoryName || "—"}</div>
              </div>

              {product.bookDetails && (
                <>
                  <div className="detail-box"><div className="detail-label">{isBn ? "লেখক" : "Author"}</div><div className="detail-value">{product.bookDetails.author || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "প্রকাশনী" : "Publisher"}</div><div className="detail-value">{product.bookDetails.publisher || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">ISBN</div><div className="detail-value numeric">{product.bookDetails.isbn || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "পৃষ্ঠা" : "Pages"}</div><div className="detail-value numeric">{product.bookDetails.pages ? fmtDigits(product.bookDetails.pages) : "—"}</div></div>
                </>
              )}

              {product.medicineDetails && (
                <>
                  <div className="detail-box"><div className="detail-label">{isBn ? "জেনেরিক নাম" : "Generic Name"}</div><div className="detail-value">{product.medicineDetails.genericName}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "প্রস্তুতকারক" : "Manufacturer"}</div><div className="detail-value">{product.medicineDetails.manufacturer}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "ব্যাচ নম্বর" : "Batch No"}</div><div className="detail-value numeric">{product.medicineDetails.batchNumber}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "মেয়াদোত্তীর্ণের তারিখ" : "Expiry Date"}</div><div className="detail-value numeric">{product.medicineDetails.expiryDate}</div></div>
                  {product.medicineDetails.unitsPerStrip && (
                    <div className="detail-box"><div className="detail-label">{isBn ? "প্রতি পাতায় সংখ্যা" : "Units / Strip"}</div><div className="detail-value numeric">{fmtDigits(product.medicineDetails.unitsPerStrip)}</div></div>
                  )}
                  {product.medicineDetails.unitPrice != null && (
                    <div className="detail-box"><div className="detail-label">{isBn ? "একক দাম (প্রতি পিস)" : "Unit Price"}</div><div className="detail-value numeric">{fmtMoney(product.medicineDetails.unitPrice)}</div></div>
                  )}
                  {product.medicineDetails.stripPrice != null && (
                    <div className="detail-box"><div className="detail-label">{isBn ? "পাতার দাম (স্ট্রিপ)" : "Strip Price"}</div><div className="detail-value numeric">{fmtMoney(product.medicineDetails.stripPrice)}</div></div>
                  )}
                </>
              )}

              {product.clothingDetails && (
                <>
                  <div className="detail-box"><div className="detail-label">{isBn ? "সাইজ" : "Size"}</div><div className="detail-value">{product.clothingDetails.size || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "রঙ" : "Color"}</div><div className="detail-value">{product.clothingDetails.color || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "উপাদান" : "Material"}</div><div className="detail-value">{product.clothingDetails.material || "—"}</div></div>
                  <div className="detail-box"><div className="detail-label">{isBn ? "ধরণ" : "Gender"}</div><div className="detail-value">{product.clothingDetails.gender || "—"}</div></div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ক্রেতাদের ফিডব্যাক ও রেটিং সেকশন */}
        <div className="panel-card">
          <h3>
            {isBn ? "ক্রেতাদের রিভিউ ও রেটিং" : "Customer Reviews & Ratings"}{" "}
            <span className="numeric">({fmtDigits(reviews.length)})</span>
          </h3>

          {/* ফিডব্যাক ফর্ম */}
          {!isAuthenticated ? (
            <div className="demo-hint" style={{ marginTop: 0, marginBottom: 16 }}>
              {isBn
                ? "এই পণ্যটি কিনে থাকলে রিভিউ দিতে "
                : "Bought this item? Please "}
              <button type="button" className="auth-link-btn" onClick={onOpenLogin}>
                {isBn ? "লগইন করুন" : "log in"}
              </button>
              {isBn ? "।" : " to leave a rating."}
            </div>
          ) : eligibleOrderItemId ? (
            <form
              onSubmit={handleSubmitReview}
              style={{
                padding: 16,
                borderRadius: 12,
                background: "var(--color-primary-tint)",
                border: "1px solid #99f6e4",
                marginBottom: 18,
              }}
            >
              <div style={{ marginBottom: 10 }}>
                <strong style={{ display: "block", marginBottom: 6 }}>
                  {isBn ? "আপনার রেটিং দিন:" : "Rate this product:"}
                </strong>
                <div className="star-picker">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className="star-btn"
                      onClick={() => setRating(star)}
                      aria-label={`${star} star`}
                    >
                      <Star
                        size={26}
                        fill={star <= rating ? "#f59e0b" : "transparent"}
                        color={star <= rating ? "#f59e0b" : "#94a3b8"}
                      />
                    </button>
                  ))}
                  <span className="numeric" style={{ fontWeight: 700, marginLeft: 6 }}>
                    {fmtDigits(rating)}/{fmtDigits(5)}
                  </span>
                </div>
              </div>

              <div className="form-field">
                <label>{isBn ? "আপনার মতামত" : "Your feedback"}</label>
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={isBn ? "পণ্যের মান ও ডেলিভারি কেমন ছিল?" : "How was the product quality?"}
                />
              </div>
              <button type="submit" className="btn-primary" disabled={submittingReview}>
                {submittingReview
                  ? isBn ? "জমা হচ্ছে..." : "Submitting..."
                  : isBn ? "রিভিউ জমা দিন" : "Submit Review"}
              </button>
            </form>
          ) : (
            <p style={{ fontSize: "0.86rem", color: "var(--color-text-muted)", marginBottom: 16 }}>
              {isBn
                ? "বিশ্বাসযোগ্যতা বজায় রাখতে শুধু এই পণ্যটি ক্রয়কৃত ক্রেতারাই রিভিউ দিতে পারবেন।"
                : "Only verified buyers who purchased this product can submit a rating."}
            </p>
          )}

          {/* রিভিউ তালিকা */}
          {reviews.length === 0 ? (
            <p style={{ color: "var(--color-text-muted)" }}>
              {isBn ? "এখনো কোনো রিভিউ নেই।" : "No reviews yet."}
            </p>
          ) : (
            <>
              <div className="list-stack">
                {reviews.slice(0, getLimit("pdp_reviews")).map((rev) => (
                  <div key={rev.id} className="review-card" style={{ marginBottom: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong>{rev.customer_name || (isBn ? "ক্রেতা" : "Buyer")}</strong>
                      <span className="numeric" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "#b45309", fontWeight: 700 }}>
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                        {fmtDigits(rev.rating)}/{fmtDigits(5)}
                      </span>
                    </div>
                    {rev.comment && (
                      <p style={{ fontSize: "0.9rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <SeeMoreBar
                total={reviews.length}
                visible={getLimit("pdp_reviews")}
                onMore={() => showMore("pdp_reviews")}
                onReset={() => resetLimit("pdp_reviews")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
