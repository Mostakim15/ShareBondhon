import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, CreditCard, SearchX, ShieldCheck, Truck } from "lucide-react";

import CartDrawer from "./components/CartDrawer";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HeroBanner from "./components/HeroBanner";
import MissionSection from "./components/MissionSection";
import MobileBottomNav from "./components/MobileBottomNav";
import ProductCard from "./components/ProductCard";
import ToastContainer from "./components/Toast";
import TrackingModal from "./components/TrackingModal";
import { ENV } from "./config/env";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider, useLang } from "./context/LanguageContext";
import { DEMO_PRODUCTS } from "./data/demoProducts";
import AuthPage from "./pages/AuthPage";
import AccountDashboard from "./pages/AccountDashboard";
import DonationPage from "./pages/DonationPage";
import HelpPage from "./pages/HelpPage";
import ManagerDashboard from "./pages/ManagerDashboard";
import ProductDetailPage from "./pages/ProductDetailPage";
import SellerDashboard from "./pages/SellerDashboard";
import { fetchPublishedProducts } from "./services/api";
import { cartApi, ordersApi, wishlistApi } from "./services/endpoints";
import { CATEGORY_FILTERS } from "./utils/format";
import { buildPath, parseRoute, pushRoute } from "./utils/router";

const GUEST_CART_KEY = "sharebondhon_guest_cart_v1";

function ShareBondhonApp({ showToast, toasts }) {
  const { user, isAuthenticated, isSeller, isManagerOrAdmin, logout } = useAuth();
  const { t, fmtDigits } = useLang();

  const initialRoute = useMemo(() => parseRoute(), []);
  const [activeView, setActiveView] = useState(initialRoute.view);
  const [selectedProductId, setSelectedProductId] = useState(
    initialRoute.view === "product" ? initialRoute.productId : null
  );
  const [managerProductId, setManagerProductId] = useState(
    initialRoute.view === "manager" ? initialRoute.productId : null
  );
  const [managerSellerId, setManagerSellerId] = useState(
    initialRoute.view === "manager" ? initialRoute.sellerId : null
  );

  const [products, setProducts] = useState([]);
  const [dataSource, setDataSource] = useState("live");
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState(initialRoute.category || "ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("FEATURED");

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [authScreen, setAuthScreen] = useState(initialRoute.authScreen || "login");
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);

  // Browser Back / Forward sync
  useEffect(() => {
    const onPopState = () => {
      const route = parseRoute();
      setActiveView(route.view);
      if (route.category) setActiveCategory(route.category);
      if (route.authScreen) setAuthScreen(route.authScreen);
      setSelectedProductId(route.view === "product" ? route.productId : null);
      setManagerProductId(route.view === "manager" ? route.productId : null);
      setManagerSellerId(route.view === "manager" ? route.sellerId : null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openAuthPage = (screen = "login") => {
    setAuthScreen(screen);
    setActiveView("auth");
    pushRoute(buildPath("auth", { authScreen: screen }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openProductPage = (product) => {
    setSelectedProduct(product);
    setSelectedProductId(product.id);
    setActiveView("product");
    pushRoute(buildPath("product", { productId: product.id }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
      openAuthPage("login");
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

  const navigate = (view, opts = {}) => {
    setActiveView(view);
    if (view !== "manager") {
      setManagerProductId(null);
      setManagerSellerId(null);
    }
    if (view !== "product") setSelectedProductId(null);
    if (view === "store") {
      loadProducts();
      pushRoute(buildPath("store", { category: opts.category ?? activeCategory }));
    } else {
      pushRoute(buildPath(view, opts));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToCatalog = (categoryKey = null) => {
    const nextCat = categoryKey || activeCategory || "ALL";
    setActiveCategory(nextCat);
    setActiveView("store");
    pushRoute(buildPath("store", { category: nextCat }));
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
        activeCategory={activeCategory}
        onSelectCategory={scrollToCatalog}
        onNavigate={navigate}
        cartCount={totalCartItems}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        isSeller={isSeller}
        isManagerOrAdmin={isManagerOrAdmin}
        onOpenLogin={() => openAuthPage("login")}
        onOpenSignup={() => openAuthPage("choose_role")}
        onLogout={async () => {
          await logout();
          setActiveView("store");
          showToast("সফলভাবে লগআউট হয়েছেন।", "info");
        }}
      />

      <main>
        {activeView === "auth" && (
          <AuthPage
            initialScreen={authScreen}
            onSuccess={() => navigate("store")}
            onBackToStore={() => navigate("store")}
            onNotify={showToast}
          />
        )}
        {activeView === "account" && isAuthenticated && (
          <AccountDashboard onNotify={showToast} onNavigate={navigate} onRefreshCart={refreshCart} />
        )}
        {activeView === "seller" && isSeller && (
          <SellerDashboard onNotify={showToast} onNavigate={navigate} />
        )}
        {activeView === "manager" && isManagerOrAdmin && (
          <ManagerDashboard
            initialProductId={managerProductId}
            initialSellerId={managerSellerId}
            onProductRouteChange={(pid) => {
              setManagerProductId(pid);
              setManagerSellerId(null);
              pushRoute(buildPath("manager", { productId: pid }));
            }}
            onSellerRouteChange={(sid) => {
              setManagerSellerId(sid);
              setManagerProductId(null);
              pushRoute(buildPath("manager", { sellerId: sid }));
            }}
            onNotify={showToast}
            onNavigate={navigate}
          />
        )}
        {activeView === "product" && selectedProductId && (
          <ProductDetailPage
            productId={selectedProductId}
            initialProduct={selectedProduct?.id === selectedProductId ? selectedProduct : null}
            onBack={() => navigate("store")}
            onAddToCart={handleAddToCart}
            onAddToWishlist={handleAddToWishlist}
            onOpenLogin={() => openAuthPage("login")}
            onNotify={showToast}
          />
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
                        onOpenDetails={openProductPage}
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
        onOpenSignup={() => openAuthPage("choose_role")}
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
        onOpenLogin={() => openAuthPage("login")}
        onGoToAddresses={() => {
          setIsCartOpen(false);
          setActiveView("account");
        }}
      />

      <TrackingModal isOpen={isTrackingOpen} onClose={() => setIsTrackingOpen(false)} />

      <MobileBottomNav
        activeView={activeView}
        cartCount={totalCartItems}
        isAuthenticated={isAuthenticated}
        onNavigate={navigate}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenLogin={() => openAuthPage("login")}
      />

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
