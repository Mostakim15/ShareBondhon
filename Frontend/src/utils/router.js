// লাইটওয়েট History API রাউটার — কোনো এক্সট্রা প্যাকেজ ছাড়াই clean slug URLs
// Paths:
//   /                      -> { view: "store" }
//   /store?category=books  -> { view: "store", category: "BOOKS" }
//   /products/:id          -> { view: "product", id }
//   /donate                -> { view: "donation" }
//   /help                  -> { view: "help" }
//   /cart                  -> { view: "cart" }
//   /login                 -> { view: "auth", screen: "login" }
//   /signup                -> { view: "auth", screen: "choose_role" }
//   /account               -> { view: "account" }
//   /seller                -> { view: "seller" }
//   /manager               -> { view: "manager" }
//   /manager/products/:id  -> { view: "manager", productId }
//   /manager/sellers/:id   -> { view: "manager", sellerId }
//   /manager/users/:id     -> { view: "manager", userId }
//   /manager/payments/:id  -> { view: "manager", paymentId }

const CAT_TO_SLUG = {
  ALL: "",
  MEDICINE: "medicine",
  BOOKS: "books",
  CLOTHES: "clothes",
  SECONDHAND: "second-hand",
};

const SLUG_TO_CAT = {
  medicine: "MEDICINE",
  books: "BOOKS",
  clothes: "CLOTHES",
  "second-hand": "SECONDHAND",
};

export function parseRoute(pathname = window.location.pathname, search = window.location.search) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(search);

  if (clean === "/" || clean === "/store") {
    const slug = (params.get("category") || "").toLowerCase();
    return {
      view: "store",
      isStoreAll: clean === "/store",
      category: SLUG_TO_CAT[slug] || "ALL",
      productId: null,
      authScreen: "login",
    };
  }
  if (clean.startsWith("/products/")) {
    return { view: "product", productId: clean.split("/")[2] || null };
  }
  if (clean === "/donate" || clean === "/donations") {
    return { view: "donation" };
  }
  if (clean === "/help" || clean === "/faq") {
    return { view: "help" };
  }
  if (clean === "/cart") {
    return { view: "cart" };
  }
  if (clean === "/loading-preview") {
    return { view: "loading-preview" };
  }
  if (clean === "/login") {
    return { view: "auth", authScreen: "login" };
  }
  if (clean === "/signup" || clean === "/register") {
    return { view: "auth", authScreen: "choose_role" };
  }
  if (clean === "/account") {
    return { view: "account" };
  }
  if (clean === "/seller") {
    return { view: "seller" };
  }
  if (clean.startsWith("/manager/products/")) {
    return { view: "manager", productId: clean.split("/")[3] || null, sellerId: null, userId: null, paymentId: null };
  }
  if (clean.startsWith("/manager/sellers/")) {
    return { view: "manager", productId: null, sellerId: clean.split("/")[3] || null, userId: null, paymentId: null };
  }
  if (clean.startsWith("/manager/users/")) {
    return { view: "manager", productId: null, sellerId: null, userId: clean.split("/")[3] || null, paymentId: null };
  }
  if (clean.startsWith("/manager/payments/")) {
    return { view: "manager", productId: null, sellerId: null, userId: null, paymentId: clean.split("/")[3] || null };
  }
  if (clean === "/manager") {
    return { view: "manager", productId: null, sellerId: null, userId: null, paymentId: null };
  }
  return { view: "store", category: "ALL", productId: null };
}

export function buildPath(view, opts = {}) {
  switch (view) {
    case "home":
      return "/";
    case "store": {
      const slug = CAT_TO_SLUG[opts.category || "ALL"];
      return slug ? `/store?category=${slug}` : "/store";
    }
    case "product":
      return `/products/${opts.productId}`;
    case "donation":
      return "/donate";
    case "help":
      return "/help";
    case "cart":
      return "/cart";
    case "loading-preview":
      return "/loading-preview";
    case "auth":
      return opts.authScreen === "choose_role" ? "/signup" : "/login";
    case "account":
      return "/account";
    case "seller":
      return "/seller";
    case "manager":
      if (opts.productId) return `/manager/products/${opts.productId}`;
      if (opts.sellerId) return `/manager/sellers/${opts.sellerId}`;
      if (opts.userId) return `/manager/users/${opts.userId}`;
      if (opts.paymentId) return `/manager/payments/${opts.paymentId}`;
      return "/manager";
    default:
      return "/";
  }
}

export function pushRoute(path, { replace = false } = {}) {
  const current = window.location.pathname + window.location.search;
  if (current === path) return;
  if (replace) {
    window.history.replaceState({}, "", path);
  } else {
    window.history.pushState({}, "", path);
  }
}
