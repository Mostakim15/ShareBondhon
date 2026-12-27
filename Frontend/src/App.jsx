import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SearchX } from "lucide-react";

import CartDrawer from "./components/CartDrawer";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HelpRail from "./components/HelpRail";
import HeroBanner from "./components/HeroBanner";
import MobileBottomNav from "./components/MobileBottomNav";
import OfferBannerStrip from "./components/OfferBannerStrip";
import ProductCard from "./components/ProductCard";
import ShareBondhonLoader from "./components/ShareBondhonLoader";
import ToastContainer from "./components/Toast";
import TrackingModal from "./components/TrackingModal";
import { ENV } from "./config/env";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider, useLang } from "./context/LanguageContext";
import { DEMO_PRODUCTS } from "./data/demoProducts";
import { fetchPublishedProductsPage } from "./services/api";
import { cartApi, ordersApi, wishlistApi } from "./services/endpoints";
import { CATEGORY_FILTERS } from "./utils/format";
import { buildPath, parseRoute, pushRoute } from "./utils/router";

// Route-level code splitting: visitors only download the page they actually open
const AuthPage = lazy(() => import("./pages/AuthPage"));
const AccountDashboard = lazy(() => import("./pages/AccountDashboard"));
const CartPage = lazy(() => import("./pages/CartPage"));
const DonationPage = lazy(() => import("./pages/DonationPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const ManagerDashboard = lazy(() => import("./pages/ManagerDashboard"));
const ProductDetailPage = lazy(() => import("./pages/ProductDetailPage"));
const SellerDashboard = lazy(() => import("./pages/SellerDashboard"));
const LoadingPreviewPage = import.meta.env.DEV
  ? lazy(() => import("./pages/LoadingPreviewPage"))
  : null;

const GUEST_CART_KEY = "sharebondhon_guest_cart_v1";
const AUTH_RETURN_KEY = "sharebondhon_auth_return_v1";
const STORE_PAGE_SIZE = 8;

function ShareBondhonApp({ showToast, toasts }) {
  const { user, isAuthenticated, isSeller, isManagerOrAdmin, logout } = useAuth();
  const { lang, t, fmtDigits } = useLang();
  const isBn = lang === "bn";
  const tr = useCallback((bn, en) => (isBn ? bn : en), [isBn]);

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
  const [managerUserId, setManagerUserId] = useState(
    initialRoute.view === "manager" ? initialRoute.userId : null
  );
  const [managerPaymentId, setManagerPaymentId] = useState(
    initialRoute.view === "manager" ? initialRoute.paymentId : null
  );

  const [products, setProducts] = useState([]);
  const [totalProductCount, setTotalProductCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [dataSource, setDataSource] = useState("live");
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState(initialRoute.category || "ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("FEATURED");
  const [showHeroBanner, setShowHeroBanner] = useState(true);

  const productsReqRef = useRef(0);
  const loadMoreSentinelRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [authScreen, setAuthScreen] = useState(initialRoute.authScreen || "login");
  const [helpSection, setHelpSection] = useState("auto");
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);

  const openHelpSection = (section = "auto") => {
    setHelpSection(section);
    setActiveView("help");
    pushRoute(buildPath("help"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
      setManagerUserId(route.view === "manager" ? route.userId : null);
      setManagerPaymentId(route.view === "manager" ? route.paymentId : null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openAuthPage = (screen = "login") => {
    // Remember the exact page user was on (e.g. /cart, /products/:id, /donate) so login returns here
    if (activeView !== "auth") {
      const currentPath = window.location.pathname + window.location.search;
      if (!currentPath.startsWith("/login") && !currentPath.startsWith("/signup") && !currentPath.startsWith("/register")) {
        try {
          sessionStorage.setItem(AUTH_RETURN_KEY, currentPath);
        } catch {
          // ignore storage errors
        }
      }
    }
    setAuthScreen(screen);
    setActiveView("auth");
    pushRoute(buildPath("auth", { authScreen: screen }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateAfterAuth = (explicitTarget) => {
    let returnPath = null;
    try {
      returnPath = sessionStorage.getItem(AUTH_RETURN_KEY);
      sessionStorage.removeItem(AUTH_RETURN_KEY);
    } catch {
      returnPath = null;
    }

    // New Seller registration via Google should land directly in Seller Dashboard
    if (explicitTarget === "seller") {
      navigate("seller");
      return;
    }

    // Otherwise check ?next= param or saved return path
    const nextParam = new URLSearchParams(window.location.search).get("next");
    const targetPath =
      (nextParam && nextParam.startsWith("/") ? nextParam : null) ||
      (returnPath && returnPath.startsWith("/") ? returnPath : null);

    if (
      targetPath &&
      !targetPath.startsWith("/login") &&
      !targetPath.startsWith("/signup") &&
      !targetPath.startsWith("/register")
    ) {
      const urlObj = new URL(targetPath, window.location.origin);
      const route = parseRoute(urlObj.pathname, urlObj.search);
      setActiveView(route.view);
      if (route.category) setActiveCategory(route.category);
      setSelectedProductId(route.view === "product" ? route.productId : null);
      setManagerProductId(route.view === "manager" ? route.productId : null);
      setManagerSellerId(route.view === "manager" ? route.sellerId : null);
      setManagerUserId(route.view === "manager" ? route.userId : null);
      setManagerPaymentId(route.view === "manager" ? route.paymentId : null);
      pushRoute(targetPath, { replace: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    navigate(typeof explicitTarget === "string" ? explicitTarget : "store");
  };

  const openProductPage = (product) => {
    setSelectedProduct(product);
    setSelectedProductId(product.id);
    setActiveView("product");
    pushRoute(buildPath("product", { productId: product.id }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Django ব্যাকএন্ড থেকে পেজ বাই পেজ (Infinite Scroll) পণ্য লোড
  const loadProductsPage = useCallback(
    async ({ page = 1, append = false } = {}) => {
      const reqId = ++productsReqRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const res = await fetchPublishedProductsPage({
          page,
          pageSize: STORE_PAGE_SIZE,
          categoryKey: activeCategory,
          search: debouncedSearch,
          sortBy,
        });
        if (reqId !== productsReqRef.current) return;
        setProducts((prev) => {
          if (!append) return res.items;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.items.filter((p) => !seen.has(p.id))];
        });
        setTotalProductCount(res.count);
        setCurrentPage(page);
        setHasMoreProducts(res.hasNext);
        setDataSource("live");
      } catch {
        if (reqId !== productsReqRef.current) return;
        if (ENV.ENABLE_DEMO_FALLBACK) {
          const query = debouncedSearch.toLowerCase();
          let list = DEMO_PRODUCTS.filter((item) => {
            if (activeCategory !== "ALL" && item.categoryKey !== activeCategory) return false;
            if (!query) return true;
            return [item.title, item.description, item.sellerName]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(query);
          });
          if (sortBy === "PRICE_ASC") list = [...list].sort((a, b) => a.price - b.price);
          if (sortBy === "PRICE_DESC") list = [...list].sort((a, b) => b.price - a.price);
          const slice = list.slice((page - 1) * STORE_PAGE_SIZE, page * STORE_PAGE_SIZE);
          setProducts((prev) => (append ? [...prev, ...slice] : slice));
          setTotalProductCount(list.length);
          setCurrentPage(page);
          setHasMoreProducts(page * STORE_PAGE_SIZE < list.length);
          setDataSource("demo");
        } else {
          if (!append) setProducts([]);
          setHasMoreProducts(false);
          setDataSource("offline");
          showToast(
            tr("Django সার্ভারের সাথে সংযোগ পাওয়া যায়নি।", "Could not connect to the Django server."),
            "info"
          );
        }
      } finally {
        if (reqId === productsReqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeCategory, debouncedSearch, sortBy, showToast, tr]
  );

  const loadProducts = useCallback(() => loadProductsPage({ page: 1, append: false }), [loadProductsPage]);

  useEffect(() => {
    loadProductsPage({ page: 1, append: false });
  }, [loadProductsPage]);

  const handleLoadMoreProducts = useCallback(() => {
    if (loading || loadingMore || !hasMoreProducts) return;
    loadProductsPage({ page: currentPage + 1, append: true });
  }, [loading, loadingMore, hasMoreProducts, currentPage, loadProductsPage]);

  // IntersectionObserver — নিচে স্ক্রল করলেই পরের পেজ অটো লোড হবে
  useEffect(() => {
    if (activeView !== "store" || !hasMoreProducts || loading || loadingMore) return undefined;
    const node = loadMoreSentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMoreProducts();
        }
      },
      { rootMargin: "260px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeView, hasMoreProducts, loading, loadingMore, handleLoadMoreProducts]);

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
        imageUrl: item.product_image || null,
      }));
      setCart(mapped);
    } catch {
      setCart([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const filteredProducts = products;

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleAddToCart = async (product, { openCart = false } = {}) => {
    const thumb =
      product.images?.find((img) => img.is_primary && img.image_url)?.image_url ||
      product.images?.find((img) => img.angle_type === "FRONT" && img.image_url)?.image_url ||
      product.images?.find((img) => img.image_url)?.image_url ||
      null;

    if (isAuthenticated && product.isLive) {
      try {
        await cartApi.addItem(product.id, 1);
        await refreshCart();
        if (openCart) {
          navigate("cart");
        } else {
          showToast(tr(`"${product.title}" কার্টে যোগ হয়েছে!`, `"${product.title}" added to cart!`), "success");
        }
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
              ? { ...i, quantity: Math.min(i.quantity + 1, Math.max(1, product.stock)), imageUrl: i.imageUrl || thumb }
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
              imageUrl: thumb,
            },
          ];
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
      return next;
    });
    if (openCart) {
      navigate("cart");
    } else {
      showToast(tr(`"${product.title}" কার্টে যোগ হয়েছে!`, `"${product.title}" added to cart!`), "success");
    }
  };

  const handleBuyNow = async (product) => {
    await handleAddToCart(product, { openCart: true });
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
        showToast(tr("পণ্যটি কার্ট থেকে সরানো হয়েছে।", "Item removed from cart."), "info");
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
    showToast(tr("পণ্যটি কার্ট থেকে সরানো হয়েছে।", "Item removed from cart."), "info");
  };

  const handleAddToWishlist = async (product) => {
    if (!isAuthenticated) {
      openAuthPage("login");
      return;
    }
    try {
      await wishlistApi.addItem(product.id);
      showToast(tr(`"${product.title}" উইশলিস্টে যোগ হয়েছে!`, `"${product.title}" added to wishlist!`), "success");
    } catch (err) {
      showToast(err.message, "info");
    }
  };

  const handleConfirmOrder = async (addressId, shippingZone = "INSIDE_DHAKA") => {
    try {
      const order = await ordersApi.checkout(addressId, shippingZone);
      await refreshCart();
      await loadProducts();
      setIsCartOpen(false);
      showToast(
        tr(`অর্ডার সফল! নম্বর: ${order.order_number}`, `Order placed! Number: ${order.order_number}`),
        "success"
      );
      navigate("account");
    } catch (err) {
      showToast(err.message, "info");
    }
  };

  const navigate = (view, opts = {}) => {
    setActiveView(view);
    if (view !== "manager") {
      setManagerProductId(null);
      setManagerSellerId(null);
      setManagerUserId(null);
      setManagerPaymentId(null);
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
    setShowHeroBanner(false);
    setActiveCategory(nextCat);
    setActiveView("store");
    pushRoute(buildPath("store", { category: nextCat }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogoClick = () => {
    setShowHeroBanner(true);
    setActiveCategory("ALL");
    setActiveView("store");
    pushRoute(buildPath("store", { category: "ALL" }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStoreClick = () => {
    setShowHeroBanner(false);
    setActiveCategory("ALL");
    setActiveView("store");
    pushRoute(buildPath("store", { category: "ALL" }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenOfferBanner = (banner) => {
    if (!banner) return;
    const tType = (banner.target_type || "").toUpperCase();
    const val = (banner.target_value || "").trim();
    if (tType === "CATEGORY") {
      scrollToCatalog(val || "ALL");
      return;
    }
    if (tType === "PRODUCT" && val) {
      setSelectedProduct(null);
      setSelectedProductId(val);
      setActiveView("product");
      pushRoute(buildPath("product", { productId: val }));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (tType === "DONATION") {
      navigate("donation");
      return;
    }
    if (tType === "HELP") {
      openHelpSection(val || "auto");
      return;
    }
    if (tType === "CUSTOM_URL" && val) {
      if (val.startsWith("/")) {
        const route = parseRoute(val, "");
        setActiveView(route.view);
        if (route.category) setActiveCategory(route.category);
        pushRoute(val);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.open(val, "_blank", "noopener,noreferrer");
      }
    }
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
        onLogoClick={handleLogoClick}
        onStoreClick={handleStoreClick}
        cartCount={totalCartItems}
        onOpenCart={() => navigate("cart")}
        user={user}
        isSeller={isSeller}
        isManagerOrAdmin={isManagerOrAdmin}
        onOpenLogin={() => openAuthPage("login")}
        onOpenSignup={() => openAuthPage("choose_role")}
        onLogout={async () => {
          await logout();
          setActiveView("store");
          showToast(tr("সফলভাবে লগআউট হয়েছেন।", "Logged out successfully."), "info");
        }}
      />

      <main>
        <Suspense
          fallback={
            <div className="container" style={{ padding: "48px 16px" }}>
              <ShareBondhonLoader
                message={tr("পেজ লোড হচ্ছে...", "Loading page...")}
                subtitle={tr(
                  "সেলার, পণ্য ও ক্রেতার মধ্যে সংযোগ স্থাপন হচ্ছে",
                  "Connecting sellers, products, and customers"
                )}
              />
            </div>
          }
        >
        {activeView === "auth" && (
          <AuthPage
            initialScreen={authScreen}
            onSuccess={navigateAfterAuth}
            onBackToStore={() => {
              try {
                sessionStorage.removeItem(AUTH_RETURN_KEY);
              } catch {
                // ignore
              }
              navigate("store");
            }}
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
            initialUserId={managerUserId}
            initialPaymentId={managerPaymentId}
            onProductRouteChange={(pid) => {
              setManagerProductId(pid);
              setManagerSellerId(null);
              setManagerUserId(null);
              setManagerPaymentId(null);
              pushRoute(buildPath("manager", { productId: pid }));
            }}
            onSellerRouteChange={(sid) => {
              setManagerSellerId(sid);
              setManagerProductId(null);
              setManagerUserId(null);
              setManagerPaymentId(null);
              pushRoute(buildPath("manager", { sellerId: sid }));
            }}
            onUserRouteChange={(uid) => {
              setManagerUserId(uid);
              setManagerProductId(null);
              setManagerSellerId(null);
              setManagerPaymentId(null);
              pushRoute(buildPath("manager", { userId: uid }));
            }}
            onPaymentRouteChange={(payId) => {
              setManagerPaymentId(payId);
              setManagerProductId(null);
              setManagerSellerId(null);
              setManagerUserId(null);
              pushRoute(buildPath("manager", { paymentId: payId }));
            }}
            onNotify={showToast}
            onNavigate={navigate}
          />
        )}
        {activeView === "cart" && (
          <CartPage
            items={cart}
            isAuthenticated={isAuthenticated}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onConfirmOrder={handleConfirmOrder}
            onOpenLogin={() => openAuthPage("login")}
            onGoToStore={() => navigate("store")}
            onGoToAddresses={() => navigate("account")}
            onNotify={showToast}
          />
        )}
        {activeView === "product" && selectedProductId && (
          <ProductDetailPage
            productId={selectedProductId}
            initialProduct={selectedProduct?.id === selectedProductId ? selectedProduct : null}
            onBack={() => navigate("store")}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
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
            initialSection={helpSection}
            onNavigate={navigate}
            onOpenTracking={() => setIsTrackingOpen(true)}
          />
        )}
        {import.meta.env.DEV && activeView === "loading-preview" && LoadingPreviewPage && (
          <LoadingPreviewPage onBack={() => navigate("store")} />
        )}
        </Suspense>

        {activeView === "store" && (
          <>
            {showHeroBanner && (
              <HeroBanner
                onStartShopping={() => scrollToCatalog("ALL")}
                onExploreMedicine={() => scrollToCatalog("MEDICINE")}
                onSelectCategory={(catKey) => scrollToCatalog(catKey)}
                onDonate={() => navigate("donation")}
              />
            )}

            <OfferBannerStrip onOpenOffer={handleOpenOfferBanner} />

            <section className="catalog-section" id="catalog-section">
              <div className="container">
                <div className="catalog-header">
                  <div>
                    <h2 className="section-title">{t.popularTitle}</h2>
                    <p className="section-subtitle numeric">
                      {t.totalFoundPrefix} {fmtDigits(totalProductCount)} {t.totalFoundSuffix}
                      {filteredProducts.length > 0 && filteredProducts.length < totalProductCount && (
                        <span>
                          {" · "}
                          {tr(
                            `দেখানো হচ্ছে ${fmtDigits(filteredProducts.length)}টি`,
                            `Showing ${filteredProducts.length}`
                          )}
                        </span>
                      )}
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
                  <div className="empty-state" style={{ padding: "22px 16px" }}>
                    <ShareBondhonLoader
                      message={t.loadingProducts}
                      subtitle={tr(
                        "সেলার, পণ্য ও ক্রেতার মধ্যে সংযোগ স্থাপন হচ্ছে",
                        "Connecting sellers, products, and customers"
                      )}
                    />
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="empty-state">
                    <SearchX size={40} strokeWidth={1.6} />
                    <h3>{t.noProductsTitle}</h3>
                    <p>{t.noProductsDesc}</p>
                  </div>
                ) : (
                  <>
                    <div className="product-grid">
                      {filteredProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onAddToCart={handleAddToCart}
                          onBuyNow={handleBuyNow}
                          onOpenDetails={openProductPage}
                        />
                      ))}
                    </div>

                    <div
                      ref={loadMoreSentinelRef}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 10,
                        marginTop: 28,
                        minHeight: 36,
                      }}
                    >
                      {loadingMore && (
                        <ShareBondhonLoader
                          size="sm"
                          message={tr("আরো পণ্য লোড হচ্ছে...", "Loading more products...")}
                        />
                      )}
                      {!loadingMore && hasMoreProducts && (
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={handleLoadMoreProducts}
                        >
                          {tr(
                            `আরো পণ্য লোড করুন (${fmtDigits(filteredProducts.length)} / ${fmtDigits(totalProductCount)})`,
                            `Load More Products (${filteredProducts.length} / ${totalProductCount})`
                          )}
                        </button>
                      )}
                      {!hasMoreProducts && filteredProducts.length > 0 && (
                        <span style={{ fontSize: "0.82rem", color: "var(--color-text-subtle)" }}>
                          {tr(
                            `সব ${fmtDigits(totalProductCount)}টি পণ্য দেখানো হয়েছে`,
                            `All ${totalProductCount} product(s) shown`
                          )}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {activeView !== "store" && (
        <Footer
          onSelectCategory={scrollToCatalog}
          onOpenTracking={() => setIsTrackingOpen(true)}
          onOpenSignup={() => openAuthPage("choose_role")}
          onNavigate={navigate}
          isAuthenticated={isAuthenticated}
          dataSource={dataSource}
        />
      )}

      <HelpRail
        isAuthenticated={isAuthenticated}
        isSeller={isSeller}
        isManagerOrAdmin={isManagerOrAdmin}
        onNavigate={navigate}
        onOpenTracking={() => setIsTrackingOpen(true)}
        onOpenHelpSection={openHelpSection}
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
        onOpenCart={() => navigate("cart")}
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
