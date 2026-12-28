import {
  BookOpen,
  Package,
  Pill,
  Recycle,
  ShieldAlert,
  Shirt,
  ShoppingCart,
  Store,
  Zap,
} from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { CATEGORY_META } from "../utils/format";

function CategoryVisualIcon({ categoryKey }) {
  switch (categoryKey) {
    case "MEDICINE":
      return <Pill size={36} />;
    case "BOOKS":
      return <BookOpen size={36} />;
    case "CLOTHES":
      return <Shirt size={36} />;
    case "SECONDHAND":
      return <Recycle size={36} />;
    default:
      return <Package size={36} />;
  }
}

export default function ProductCard({ product, onAddToCart, onBuyNow, onOpenDetails }) {
  const { lang, t, fmtDigits, fmtMoney, fmtStatusChip } = useLang();
  const isBn = lang === "bn";
  const meta = CATEGORY_META[product.categoryKey] || CATEGORY_META.SECONDHAND;
  const outOfStock = product.stock <= 0;
  const primaryImage =
    product.images?.find((img) => img.is_primary && img.image_url) ||
    product.images?.find((img) => img.angle_type === "FRONT" && img.image_url) ||
    product.images?.find((img) => img.image_url);

  return (
    <article className="product-card">
      <div
        className={`product-media ${primaryImage ? "has-real-img" : meta.mediaClass}`}
        onClick={() => onOpenDetails(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onOpenDetails(product);
        }}
        aria-label={product.title}
      >
        <span className={`category-badge ${meta.badgeClass}`}>
          {t.categories[product.categoryKey] || meta.label}
        </span>

        {product.discountText && (
          <span
            className="discount-badge"
            style={product.isFree ? { background: "#15803d", color: "#fff" } : undefined}
          >
            {product.isFree ? (isBn ? "ফ্রি" : "FREE") : product.discountText}
          </span>
        )}

        {primaryImage ? (
          <img
            src={primaryImage.image_url}
            alt={primaryImage.alt_text || product.title}
            className="product-real-img"
          />
        ) : (
          <div className="product-visual-badge">
            <CategoryVisualIcon categoryKey={product.categoryKey} />
          </div>
        )}
      </div>

      <div className="product-body">
        <span className="product-seller">
          <Store size={13} />
          <span>{product.sellerName}</span>
        </span>

        <h3
          className="product-title"
          onClick={() => onOpenDetails(product)}
          title={product.title}
        >
          {product.title}
        </h3>

        <div className="product-meta-row">
          <span className="meta-chip">{fmtStatusChip(product)}</span>
          <span className="meta-chip">
            {outOfStock
              ? t.outOfStock
              : `${t.stockPrefix} ${fmtDigits(product.stock)}${t.stockUnit}`}
          </span>
          {product.medicineDetails?.prescriptionRequired && (
            <span className="meta-chip rx">
              <ShieldAlert size={12} />
              <span>{t.prescription}</span>
            </span>
          )}
        </div>

        <div className="product-footer">
          <div className="price-wrap">
            {product.isFree ? (
              <>
                <span className="price-current" style={{ color: "#15803d" }}>
                  {isBn ? "ফ্রি" : "FREE"}
                </span>
                {product.originalPrice && (
                  <span className="price-old numeric">{fmtMoney(product.originalPrice)}</span>
                )}
              </>
            ) : (
              <>
                <span className="price-current numeric">{fmtMoney(product.price)}</span>
                {product.originalPrice && (
                  <span className="price-old numeric">{fmtMoney(product.originalPrice)}</span>
                )}
              </>
            )}
          </div>

          <div className="product-card-actions">
            <button
              type="button"
              className="add-to-cart-btn"
              disabled={outOfStock}
              onClick={() => onAddToCart(product)}
            >
              <ShoppingCart size={14} />
              <span>{outOfStock ? t.outOfStockBtn : isBn ? "কার্টে যোগ" : "Add Cart"}</span>
            </button>

            <button
              type="button"
              className="buy-now-card-btn"
              disabled={outOfStock}
              onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
            >
              <Zap size={14} />
              <span>{outOfStock ? t.outOfStockBtn : isBn ? "এখনই কিনুন" : "Buy Now"}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
