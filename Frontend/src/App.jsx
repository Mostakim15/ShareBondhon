import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, CreditCard, SearchX, ShieldCheck, Truck } from "lucide-react";

import CartDrawer from "./components/CartDrawer";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HeroBanner from "./components/HeroBanner";
import LoginModal from "./components/LoginModal";
import MissionSection from "./components/MissionSection";
import ProductCard from "./components/ProductCard";
import ProductModal from "./components/ProductModal";
import ToastContainer from "./components/Toast";
import TrackingModal from "./components/TrackingModal";
import { ENV } from "./config/env";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider, useLang } from "./context/LanguageContext";
import { DEMO_PRODUCTS } from "./data/demoProducts";
import AccountDashboard from "./pages/AccountDashboard";
import DonationPage from "./pages/DonationPage";
import HelpPage from "./pages/HelpPage";
import ManagerDashboard from "./pages/ManagerDashboard";
import SellerDashboard from "./pages/SellerDashboard";
import { fetchPublishedProducts } from "./services/api";
import { cartApi, ordersApi, wishlistApi } from "./services/endpoints";
import { CATEGORY_FILTERS } from "./utils/format";

const GUEST_CART_KEY = "sharebondhon_guest_cart_v1";

function ShareBondhonApp({ showToast, toasts }) {
  const { user, isAuthenticated, isSeller, isManagerOrAdmin, logout } = useAuth();
  const { t, fmtDigits } = useLang();
  const [activeView, setActiveView] = useState("store"); // store | account | seller | manager

  const [products, setProducts] = useState([]);
  const [dataSource, setDataSource] = useState("live");
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("FEATURED");

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authScreen, setAuthScreen] = useState("login");
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);

  // Django ব্যাকএন্ড থেকে লাইভ পণ্য লোড
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const liveProducts = await fetchPublishedProducts({ page_size: 100 });
      setProducts(liveProducts);
      setDataSource("live");
    } catch {
      if (ENV.ENABLE_DEMO_FALLBACK) {
        setProducts(DEMO_PRODUCTS);
        setDataSource("demo");
      } else {
        setProducts([]);
        setDataSource("offline");
        showToast("Django সার্ভারের সাথে সংযোগ পাওয়া যায়নি।", "info");
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // কার্ট সিঙ্ক: লগইন থাকলে অতিথি কার্ট সার্ভার কার্টে মার্জ করে তারপর Django `/api/v1/cart/` লোড
  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      try {
        const saved = localStorage.getItem(GUEST_CART_KEY);
        setCart(saved ? JSON.parse(saved) : []);
      } catch {
        setCart([]);
      }
      return;
    }

    // Merge guest cart items into authenticated server cart once on login
    try {
      const savedGuest = localStorage.getItem(GUEST_CART_KEY);
      const guestItems = savedGuest ? JSON.parse(savedGuest) : [];
      if (guestItems.length > 0) {
        await Promise.allSettled(
          guestItems.map((gi) => cartApi.addItem(gi.productId || gi.id, gi.quantity || 1))
        );
        localStorage.removeItem(GUEST_CART_KEY);
      }
    } catch {
      // ignore invalid localStorage data
    }

    try {
      const serverCart = await cartApi.get();
      const mapped = (serverCart.items || []).map((item) => ({
        id: item.id,
        productId: item.product,
        title: item.product_title,
        sellerName: item.shop_name,
        price: Number(item.unit_price),
        quantity: item.quantity,
        maxStock: item.available_quantity,
      }));
      setCart(mapped);
    } catch {
      setCart([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((item) => {
      if (activeCategory !== "ALL" && item.categoryKey !== activeCategory) return false;
      if (!query) return true;
      return [
        item.title,
        item.description,
        item.sellerName,
        item.medicineDetails?.genericName,
        item.bookDetails?.author,
        item.clothingDetails?.color,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
    if (sortBy === "PRICE_ASC") return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "PRICE_DESC") return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, activeCategory, searchQuery, sortBy]);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleAddToCart = async (product) => {
    if (isAuthenticated && product.isLive) {
      try {
        await cartApi.addItem(product.id, 1);
        await refreshCart();
        showToast(`"${product.title}" কার্টে যোগ হয়েছে!`, "success");
      } catch (err) {
        showToast(err.message, "info");
      }
      return;
    }

    // Guest local cart
    setCart((prev) => {
      const existing = prev.find((i) => (i.productId || i.id) === product.id);
      const next = existing
        ? prev.map((i) =>
            (i.productId || i.id) === product.id
              ? { ...i, quantity: Math.min(i.quantity + 1, Math.max(1, product.stock)) }
              : i
          )
        : [
            ...prev,
            {
              id: product.id,
              productId: product.id,
              title: product.title,
              sellerName: product.sellerName,
              price: product.price,
              quantity: 1,
              maxStock: product.stock,
            },
          ];
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
      return next;
    });
    showToast(`"${product.title}" কার্টে যোগ হয়েছে!`, "success");
  };

  const handleUpdateQty = async (itemId, nextQty) => {
    if (nextQty <= 0) {
      handleRemoveItem(itemId);
      return;
    }
    if (isAuthenticated) {
      try {
        await cartApi.updateItem(itemId, nextQty);
        await refreshCart();
      } catch (err) {
        showToast(err.message, "info");
      }
      return;
    }
    setCart((prev) => {
      const next = prev.map((i) => (i.id === itemId ? { ...i, quantity: nextQty } : i));
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleRemoveItem = async (itemId) => {
    if (isAuthenticated) {
      try {
        await cartApi.removeItem(itemId);
        await refreshCart();
        showToast("পণ্যটি কার্ট থেকে সরানো হয়েছে।", "info");
      } catch (err) {
        showToast(err.message, "info");
      }
      return;
    }
    setCart((prev) => {
      const next = prev.filter((i) => i.id !== itemId);
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
      return next;
    });
    showToast("পণ্যটি কার্ট থেকে সরানো হয়েছে।", "info");
  };

  const handleAddToWishlist = async (product) => {
    if (!isAuthenticated) {
      setIsLoginOpen(true);
      return;
    }
    try {
      await wishlistApi.addItem(product.id);
      showToast(`"${product.title}" উইশলিস্টে যোগ হয়েছে!`, "success");
    } catch (err) {
      showToast(err.message, "info");
    }
  };

  const handleConfirmOrder = async (addressId) => {
    try {
      const order = await ordersApi.checkout(addressId, String(ENV.DEFAULT_SHIPPING_FEE));
      await refreshCart();
      await loadProducts();
      setIsCartOpen(false);
      showToast(`অর্ডার সফল! নম্বর: ${order.order_number}`, "success");
      setActiveView("account");
    } catch (err) {
      showToast(err.message, "info");
    }
  };

  const navigate = (view) => {
    setActiveView(view);
    if (view === "store") loadProducts();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToCatalog = (categoryKey = null) => {
    if (categoryKey) setActiveCategory(categoryKey);
    if (activeView !== "store") setActiveView("store");
    setTimeout(() => {
      document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  return (
    <div className="app-shell">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeView={activeView}
        onNavigate={navigate}
        cartCount={totalCartItems}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        isSeller={isSeller}
        isManagerOrAdmin={isManagerOrAdmin}
        onOpenLogin={() => {
          setAuthScreen("login");
          setIsLoginOpen(true);
        }}
        onOpenSignup={() => {
          setAuthScreen("choose_role");
          setIsLoginOpen(true);
        }}
        onLogout={async () => {
          await logout();
          setActiveView("store");
          showToast("সফলভাবে লগআউট হয়েছেন।", "info");
        }}
      />

      <main>
        {activeView === "account" && isAuthenticated && (
          <AccountDashboard onNotify={showToast} onNavigate={navigate} onRefreshCart={refreshCart} />
        )}
        {activeView === "seller" && isSeller && (
          <SellerDashboard onNotify={showToast} onNavigate={navigate} />
        )}
        {activeView === "manager" && isManagerOrAdmin && (
          <ManagerDashboard onNotify={showToast} onNavigate={navigate} />
        )}
        {activeView === "donation" && (
          <DonationPage onNotify={showToast} onNavigate={navigate} />
        )}
        {activeView === "help" && (
          <HelpPage
            onNavigate={navigate}
            onOpenTracking={() => setIsTrackingOpen(true)}
          />
        )}

        {activeView === "store" && (
          <>
            <HeroBanner
              onStartShopping={() => scrollToCatalog("ALL")}
              onExploreMedicine={() => scrollToCatalog("MEDICINE")}
            />

            <section className="trust-strip">
              <div className="container trust-grid">
                <div className="trust-item">
                  <span className="trust-icon"><ShieldCheck size={20} /></span>
                  <div>
                    <div className="trust-title">{t.trust1Title}</div>
                    <div className="trust-desc">{t.trust1Desc}</div>
                  </div>
                </div>
                <div className="trust-item">
                  <span className="trust-icon"><BadgeCheck size={20} /></span>
                  <div>
                    <div className="trust-title">{t.trust2Title}</div>
                    <div className="trust-desc">{t.trust2Desc}</div>
                  </div>
                </div>
                <div className="trust-item">
                  <span className="trust-icon"><CreditCard size={20} /></span>
                  <div>
                    <div className="trust-title">{t.trust3Title}</div>
                    <div className="trust-desc">{t.trust3Desc}</div>
                  </div>
                </div>
                <div className="trust-item">
                  <span className="trust-icon"><Truck size={20} /></span>
                  <div>
                    <div className="trust-title">{t.trust4Title}</div>
                    <div className="trust-desc">{t.trust4Desc}</div>
                  </div>
                </div>
              </div>
            </section>

            <section className="catalog-section" id="catalog-section">
              <div className="container">
                <div className="catalog-header">
                  <div>
                    <h2 className="section-title">{t.popularTitle}</h2>
                    <p className="section-subtitle numeric">
                      {t.totalFoundPrefix} {fmtDigits(filteredProducts.length)} {t.totalFoundSuffix}
                    </p>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span className="source-indicator">
                      <span className={`source-dot ${dataSource === "live" ? "" : "demo"}`} />
                      <span>
                        {dataSource === "live"
                          ? "Live Django API"
                          : dataSource === "demo"
                            ? "Demo Data"
                            : "API Offline"}
                      </span>
                    </span>
                    <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                      <option value="FEATURED">{t.sortFeatured}</option>
                      <option value="PRICE_ASC">{t.sortLow}</option>
                      <option value="PRICE_DESC">{t.sortHigh}</option>
                    </select>
                  </div>
                </div>

                <div className="filter-bar">
                  <div className="filter-pills" role="tablist">
                    {CATEGORY_FILTERS.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        role="tab"
                        aria-selected={activeCategory === cat.key}
                        className={`filter-pill ${activeCategory === cat.key ? "active" : ""}`}
                        onClick={() => setActiveCategory(cat.key)}
                      >
                        {t.categories[cat.key]}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className="empty-state"><h3>{t.loadingProducts}</h3></div>
                ) : filteredProducts.length === 0 ? (
                  <div className="empty-state">
                    <SearchX size={40} strokeWidth={1.6} />
                    <h3>{t.noProductsTitle}</h3>
                    <p>{t.noProductsDesc}</p>
                  </div>
                ) : (
                  <div className="product-grid">
                    {filteredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onAddToCart={handleAddToCart}
                        onOpenDetails={setSelectedProduct}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            <MissionSection />
          </>
        )}
      </main>

      <Footer
        onSelectCategory={scrollToCatalog}
        onOpenTracking={() => setIsTrackingOpen(true)}
        onOpenSignup={() => {
          setAuthScreen("choose_role");
          setIsLoginOpen(true);
        }}
        onNavigate={navigate}
        isAuthenticated={isAuthenticated}
        dataSource={dataSource}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        isAuthenticated={isAuthenticated}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onConfirmOrder={handleConfirmOrder}
        onOpenLogin={() => setIsLoginOpen(true)}
        onGoToAddresses={() => {
          setIsCartOpen(false);
          setActiveView("account");
        }}
      />

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onAddToWishlist={handleAddToWishlist}
      />

      <LoginModal
        isOpen={isLoginOpen}
        initialScreen={authScreen}
        onClose={() => setIsLoginOpen(false)}
        onNotify={showToast}
      />

      <TrackingModal isOpen={isTrackingOpen} onClose={() => setIsTrackingOpen(false)} />

      <ToastContainer toasts={toasts} />
    </div>
  );
}

export default function App() {
  const [toasts, setToasts] = useState([]);
  const timerMap = useRef(new Map());

  const showToast = useCallback((message, type = "success") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    const t = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      timerMap.current.delete(id);
    }, 3500);
    timerMap.current.set(id, t);
  }, []);

  useEffect(() => {
    const timers = timerMap.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider onNotify={showToast}>
        <ShareBondhonApp showToast={showToast} toasts={toasts} />
      </AuthProvider>
    </LanguageProvider>
  );
}
