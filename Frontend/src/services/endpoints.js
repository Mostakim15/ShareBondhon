// ShareBondhon এর ১৮টি Django অ্যাপের সব API endpoint এক জায়গায়

import { ENV } from "../config/env";
import { apiRequest } from "./apiClient";

// [00] System
export const systemApi = {
  health: () => apiRequest(`${ENV.API_ORIGIN}/api/health/`, { auth: false }),
};

// [01] Accounts & Authentication
export const accountsApi = {
  registerCustomer: (data) =>
    apiRequest("/accounts/register/customer/", { method: "POST", body: data, auth: false }),
  registerSeller: (data) =>
    apiRequest("/accounts/register/seller/", { method: "POST", body: data, auth: false }),
  googleAuth: (id_token, role = "customer", shop_name = "") =>
    apiRequest("/accounts/google/", {
      method: "POST",
      body: { id_token, role, shop_name },
      auth: false,
    }),
  verifyEmail: (data) =>
    apiRequest("/accounts/email/verify/", { method: "POST", body: data, auth: false }),
  resendOtp: (email) =>
    apiRequest("/accounts/email/resend-otp/", { method: "POST", body: { email }, auth: false }),
  login: (email, password) =>
    apiRequest("/accounts/login/", { method: "POST", body: { email, password }, auth: false }),
  logout: (refresh) =>
    apiRequest("/accounts/logout/", { method: "POST", body: { refresh } }),
  me: () => apiRequest("/accounts/me/"),
  updateMe: (data) => apiRequest("/accounts/me/", { method: "PATCH", body: data }),
  verifications: () => apiRequest("/accounts/verifications/"),
  changePassword: (data) =>
    apiRequest("/accounts/password/change/", { method: "POST", body: data }),
  setPassword: (data) =>
    apiRequest("/accounts/password/set/", { method: "POST", body: data }),
  requestPasswordReset: (email) =>
    apiRequest("/accounts/password/reset/", { method: "POST", body: { email }, auth: false }),
  verifyPasswordResetOtp: (email, otp) =>
    apiRequest("/accounts/password/reset/verify-otp/", {
      method: "POST",
      body: { email, otp },
      auth: false,
    }),
  confirmPasswordReset: (data) =>
    apiRequest("/accounts/password/reset/confirm/", {
      method: "POST",
      body: data,
      auth: false,
    }),
};

// [02] Addresses
export const addressesApi = {
  list: () => apiRequest("/addresses/?page_size=200"),
  create: (data) => apiRequest("/addresses/", { method: "POST", body: data }),
  update: (id, data) => apiRequest(`/addresses/${id}/`, { method: "PATCH", body: data }),
  remove: (id) => apiRequest(`/addresses/${id}/`, { method: "DELETE" }),
  setDefault: (id) => apiRequest(`/addresses/${id}/set-default/`, { method: "POST" }),
};

// [03] Sellers
export const sellersApi = {
  apply: (data) => apiRequest("/sellers/apply/", { method: "POST", body: data }),
  me: () => apiRequest("/sellers/me/"),
  updateMe: (data) => apiRequest("/sellers/me/", { method: "PATCH", body: data }),
  uploadAvatar: (formData) =>
    apiRequest("/sellers/me/avatar/", { method: "POST", body: formData }),
  uploadKyc: (formData) =>
    apiRequest("/sellers/me/kyc-upload/", { method: "POST", body: formData }),
  submitKyc: () =>
    apiRequest("/sellers/me/kyc-submit/", { method: "POST" }),
  documents: () => apiRequest("/sellers/documents/"),
  addDocument: (data) => apiRequest("/sellers/documents/", { method: "POST", body: data }),
  verifications: () => apiRequest("/sellers/verifications/"),
  requestVerification: (verification_type) =>
    apiRequest("/sellers/verifications/", { method: "POST", body: { verification_type } }),
  history: () => apiRequest("/sellers/history/"),
  myWarnings: () => apiRequest("/sellers/warnings/?page_size=200"),
  manageList: (status) =>
    apiRequest(`/sellers/manage/?page_size=200${status ? `&status=${encodeURIComponent(status)}` : ""}`),
  manageDetail: (id) => apiRequest(`/sellers/manage/${id}/`),
  manageDocumentDecision: (sellerId, docId, status, rejection_reason = "") =>
    apiRequest(`/sellers/manage/${sellerId}/documents/${docId}/`, {
      method: "PATCH",
      body: { status, rejection_reason },
    }),
  manageApprove: (id, reason = "") =>
    apiRequest(`/sellers/manage/${id}/approve/`, { method: "PATCH", body: { reason } }),
  manageReject: (id, reason) =>
    apiRequest(`/sellers/manage/${id}/reject/`, { method: "PATCH", body: { reason } }),
  manageSuspend: (id, reason) =>
    apiRequest(`/sellers/manage/${id}/suspend/`, { method: "PATCH", body: { reason } }),
  manageDelete: (id) =>
    apiRequest(`/sellers/manage/${id}/delete/`, { method: "DELETE" }),
  manageWarn: (id, message, warning_type = "WARNING") =>
    apiRequest(`/sellers/manage/${id}/warn/`, {
      method: "POST",
      body: { message, warning_type },
    }),
  manageWarnings: (id) => apiRequest(`/sellers/manage/${id}/warnings/`),
};

// [04] Categories & SubCategories
export const categoriesApi = {
  list: () => apiRequest("/categories/?page_size=100", { auth: false }),
  create: (data) => apiRequest("/categories/", { method: "POST", body: data }),
  update: (id, data) => apiRequest(`/categories/${id}/`, { method: "PATCH", body: data }),
  archive: (id) => apiRequest(`/categories/${id}/`, { method: "DELETE" }),
  listSubs: (categoryId) =>
    apiRequest(`/categories/subcategories/${categoryId ? `?category=${categoryId}` : ""}`, {
      auth: false,
    }),
  createSub: (data) => apiRequest("/categories/subcategories/", { method: "POST", body: data }),
};

// [05] Products
export const productsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== "" && v != null)
    ).toString();
    return apiRequest(`/products/${qs ? `?${qs}` : ""}`, { auth: false });
  },
  detail: (id) => apiRequest(`/products/${id}/`, { auth: false }),
  myProducts: () => apiRequest("/products/my-products/?page_size=200"),
  create: (data) => apiRequest("/products/", { method: "POST", body: data }),
  update: (id, data) => apiRequest(`/products/${id}/`, { method: "PATCH", body: data }),
  archive: (id) => apiRequest(`/products/${id}/`, { method: "DELETE" }),
  submit: (id) => apiRequest(`/products/${id}/submit/`, { method: "POST" }),
  addImage: (id, data) => apiRequest(`/products/${id}/images/`, { method: "POST", body: data }),
  uploadImage: (id, formData) =>
    apiRequest(`/products/${id}/images/`, { method: "POST", body: formData }),
  pending: () => apiRequest("/products/pending/?page_size=100"),
  approve: (id, remarks = "", approved_image_ids) => {
    const body = { remarks };
    if (Array.isArray(approved_image_ids)) {
      body.approved_image_ids = approved_image_ids;
    }
    return apiRequest(`/products/${id}/approve/`, { method: "PATCH", body });
  },
  reject: (id, remarks) =>
    apiRequest(`/products/${id}/reject/`, { method: "PATCH", body: { remarks } }),
  manageDelete: (id) =>
    apiRequest(`/products/${id}/manage-delete/`, { method: "DELETE" }),
};

// [06] Inventory
export const inventoryApi = {
  list: () => apiRequest("/inventory/?page_size=200"),
  detail: (productId) => apiRequest(`/inventory/${productId}/`),
  adjust: (data) => apiRequest("/inventory/adjust/", { method: "POST", body: data }),
  history: (productId) =>
    apiRequest(`/inventory/history/${productId ? `?product_id=${productId}` : ""}`),
};

// [07] Cart
export const cartApi = {
  get: () => apiRequest("/cart/"),
  addItem: (product, quantity = 1) =>
    apiRequest("/cart/items/", { method: "POST", body: { product, quantity } }),
  updateItem: (itemId, quantity) =>
    apiRequest(`/cart/items/${itemId}/`, { method: "PATCH", body: { quantity } }),
  removeItem: (itemId) => apiRequest(`/cart/items/${itemId}/`, { method: "DELETE" }),
};

// [08] Wishlist
export const wishlistApi = {
  get: () => apiRequest("/wishlist/"),
  addItem: (product) => apiRequest("/wishlist/items/", { method: "POST", body: { product } }),
  removeItem: (itemId) => apiRequest(`/wishlist/items/${itemId}/`, { method: "DELETE" }),
  moveToCart: (itemId) =>
    apiRequest(`/wishlist/items/${itemId}/move-to-cart/`, { method: "POST" }),
};

// [09] Orders
export const ordersApi = {
  checkout: (address_id, shipping_zone = "INSIDE_DHAKA") =>
    apiRequest("/orders/checkout/", {
      method: "POST",
      body: { address_id, shipping_zone },
    }),
  list: () => apiRequest("/orders/?page_size=200"),
  detail: (id) => apiRequest(`/orders/${id}/`),
  cancel: (id, reason = "") =>
    apiRequest(`/orders/${id}/cancel/`, { method: "POST", body: { reason } }),
  tracking: (id) => apiRequest(`/orders/${id}/tracking/`),
  sellerOrders: () => apiRequest("/orders/seller-orders/?page_size=200"),
};

// Direct Customer <-> Seller Chat (under notifications)
export const chatApi = {
  listThreads: () => apiRequest("/notifications/chat/threads/"),
  openThread: ({ seller_id, product_id, order_id }) =>
    apiRequest("/notifications/chat/threads/", {
      method: "POST",
      body: { seller_id, product_id, order_id },
    }),
  getMessages: (threadId) => apiRequest(`/notifications/chat/threads/${threadId}/messages/`),
  sendMessage: (threadId, body) =>
    apiRequest(`/notifications/chat/threads/${threadId}/messages/`, {
      method: "POST",
      body: { body },
    }),
};

// [10] Payments
export const paymentsApi = {
  initiate: (order, payment_method) =>
    apiRequest("/payments/initiate/", { method: "POST", body: { order, payment_method } }),
  sslcommerzInit: (order) =>
    apiRequest("/payments/sslcommerz/init/", { method: "POST", body: { order } }),
  verify: (payment_id, provider_transaction_id) =>
    apiRequest("/payments/verify/", {
      method: "POST",
      body: { payment_id, provider_transaction_id },
    }),
  history: () => apiRequest("/payments/history/?page_size=200"),
  refund: (paymentId, amount, reason) =>
    apiRequest(`/payments/${paymentId}/refund/`, {
      method: "POST",
      body: { amount, reason },
    }),
  submitRefundRequest: (data) =>
    apiRequest("/payments/refund-requests/", { method: "POST", body: data }),
  myRefundRequests: () => apiRequest("/payments/refund-requests/my/?page_size=200"),
  manageRefundRequests: () => apiRequest("/payments/manage/refund-requests/?page_size=200"),
  decideRefundRequest: (id, payload) =>
    apiRequest(`/payments/manage/refund-requests/${id}/`, {
      method: "PATCH",
      body: payload,
    }),
  manageDelete: (paymentId) =>
    apiRequest(`/payments/${paymentId}/delete/`, { method: "DELETE" }),
};

// [11] Shipping
export const shippingApi = {
  rates: () => apiRequest("/shipping/rates/", { auth: false }),
  updateRate: (zone, charge) =>
    apiRequest(`/shipping/rates/${encodeURIComponent(zone)}/`, {
      method: "PATCH",
      body: { charge: String(charge) },
    }),
  fulfillments: (status = "") =>
    apiRequest(`/shipping/fulfillments/${status ? `?status=${encodeURIComponent(status)}` : ""}`),
  updateFulfillmentStatus: (sellerOrderId, data) =>
    apiRequest(`/shipping/fulfillments/${sellerOrderId}/status/`, {
      method: "PATCH",
      body: data,
    }),
  couriers: () => apiRequest("/shipping/couriers/?page_size=50", { auth: false }),
  createCourier: (data) => apiRequest("/shipping/couriers/", { method: "POST", body: data }),
  autoProviders: () => apiRequest("/shipping/auto/providers/"),
  pathaoStores: () => apiRequest("/shipping/auto/pathao/stores/"),
  pathaoCities: () => apiRequest("/shipping/auto/pathao/cities/"),
  pathaoZones: (cityId) =>
    apiRequest(`/shipping/auto/pathao/zones/?city_id=${encodeURIComponent(cityId)}`),
  pathaoAreas: (zoneId) =>
    apiRequest(`/shipping/auto/pathao/areas/?zone_id=${encodeURIComponent(zoneId)}`),
  redxStores: () => apiRequest("/shipping/auto/redx/stores/"),
  redxAreas: () => apiRequest("/shipping/auto/redx/areas/"),
  autoDispatch: (data) =>
    apiRequest("/shipping/auto/dispatch/", { method: "POST", body: data }),
  autoTrack: (providerKey, consignmentId) =>
    apiRequest(
      `/shipping/auto/${encodeURIComponent(providerKey)}/track/${encodeURIComponent(consignmentId)}/`
    ),
  shipments: () => apiRequest("/shipping/shipments/?page_size=200"),
  createShipment: (data) => apiRequest("/shipping/shipments/", { method: "POST", body: data }),
  bookShipment: (id) => apiRequest(`/shipping/shipments/${id}/book/`, { method: "POST" }),
  track: (trackingId) =>
    apiRequest(`/shipping/track/${encodeURIComponent(trackingId)}/`, { auth: false }),
};

// [12] Commissions
export const commissionsApi = {
  rates: () => apiRequest("/commissions/"),
  createRate: (data) => apiRequest("/commissions/", { method: "POST", body: data }),
  myEarnings: () => apiRequest("/commissions/my-earnings/?page_size=200"),
  history: () => apiRequest("/commissions/history/?page_size=200"),
  reports: () => apiRequest("/commissions/reports/"),
};

// [13] Wallets
export const walletsApi = {
  myWallet: () => apiRequest("/wallets/my-wallet/"),
  transactions: () => apiRequest("/wallets/transactions/?page_size=200"),
  paymentMethods: () => apiRequest("/wallets/payment-methods/"),
  savePaymentMethod: (data) => apiRequest("/wallets/payment-methods/", { method: "POST", body: data }),
  updatePaymentMethod: (id, data) =>
    apiRequest(`/wallets/payment-methods/${id}/`, { method: "PATCH", body: data }),
  deletePaymentMethod: (id) =>
    apiRequest(`/wallets/payment-methods/${id}/`, { method: "DELETE" }),
  sendPayoutOtp: (data) =>
    apiRequest("/wallets/payout-request/send-otp/", { method: "POST", body: data }),
  payoutRequest: (data) => apiRequest("/wallets/payout-request/", { method: "POST", body: data }),
  payoutHistory: () => apiRequest("/wallets/payout-history/?page_size=200"),
  payoutDetail: (id) => apiRequest(`/wallets/payouts/${id}/`),
  updatePayout: (id, data) => apiRequest(`/wallets/payouts/${id}/`, { method: "PATCH", body: data }),
  managePayouts: () => apiRequest("/wallets/manage/payouts/"),
  decidePayout: (id, payload) =>
    apiRequest(`/wallets/manage/payouts/${id}/`, {
      method: "PATCH",
      body: typeof payload === "string" ? { action: payload } : payload,
    }),
};

// [14] Reviews
export const reviewsApi = {
  list: () => apiRequest("/reviews/", { auth: false }),
  create: (order_item, rating, comment) =>
    apiRequest("/reviews/", { method: "POST", body: { order_item, rating, comment } }),
  byProduct: (productId) => apiRequest(`/reviews/product/${productId}/?page_size=200`, { auth: false }),
  bySeller: (sellerId) => apiRequest(`/reviews/seller/${sellerId}/`, { auth: false }),
};

// [15] Complaints
export const complaintsApi = {
  create: (data) => apiRequest("/complaints/", { method: "POST", body: data }),
  myComplaints: () => apiRequest("/complaints/my-complaints/?page_size=200"),
  manageList: () => apiRequest("/complaints/manage/?page_size=200"),
  resolve: (id, resolution) =>
    apiRequest(`/complaints/manage/${id}/resolve/`, { method: "POST", body: { resolution } }),
};

// [16] Notifications
export const notificationsApi = {
  list: () => apiRequest("/notifications/?page_size=200"),
  markRead: (id) => apiRequest(`/notifications/${id}/read/`, { method: "PATCH" }),
  readAll: () => apiRequest("/notifications/read-all/", { method: "POST" }),
  preferences: () => apiRequest("/notifications/preferences/"),
  updatePreferences: (data) =>
    apiRequest("/notifications/preferences/", { method: "PATCH", body: data }),
};

// [17] Audit Logs
export const auditLogsApi = {
  list: () => apiRequest("/audit-logs/?page_size=200"),
  detail: (id) => apiRequest(`/audit-logs/${id}/`),
};

// [18] Dashboard
export const dashboardApi = {
  overview: () => apiRequest("/dashboard/"),
  offers: () => apiRequest("/dashboard/offers/", { auth: false }),
  submitDonation: (data) =>
    apiRequest("/dashboard/donations/", { method: "POST", body: data }),
  initDonationSsl: (data) =>
    apiRequest("/dashboard/donations/sslcommerz/init/", { method: "POST", body: data }),
  donationAccounts: (method = "") =>
    apiRequest(`/dashboard/donation-accounts/${method ? `?method=${encodeURIComponent(method)}` : ""}`, { auth: false }),
  manageDonationAccounts: () => apiRequest("/dashboard/manage/donation-accounts/"),
  createDonationAccount: (data) =>
    apiRequest("/dashboard/manage/donation-accounts/", { method: "POST", body: data }),
  updateDonationAccount: (id, data) =>
    apiRequest(`/dashboard/manage/donation-accounts/${id}/`, { method: "PATCH", body: data }),
  deleteDonationAccount: (id) =>
    apiRequest(`/dashboard/manage/donation-accounts/${id}/`, { method: "DELETE" }),
  myDonations: () => apiRequest("/dashboard/donations/my/"),
  manageDonations: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== "" && v != null)
    ).toString();
    return apiRequest(`/dashboard/manage/donations/${qs ? `?${qs}` : ""}`);
  },
  updateDonation: (id, data) =>
    apiRequest(`/dashboard/manage/donations/${id}/`, { method: "PATCH", body: data }),
  manageOffers: () => apiRequest("/dashboard/manage/offers/"),
  createOffer: (data) => apiRequest("/dashboard/manage/offers/", { method: "POST", body: data }),
  updateOffer: (id, data) =>
    apiRequest(`/dashboard/manage/offers/${id}/`, { method: "PATCH", body: data }),
  deleteOffer: (id) =>
    apiRequest(`/dashboard/manage/offers/${id}/`, { method: "DELETE" }),
  users: (q = "", role = "") => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (role) params.set("role", role);
    const qs = params.toString();
    return apiRequest(`/dashboard/users/${qs ? `?${qs}` : ""}`);
  },
  userDetail: (id) => apiRequest(`/dashboard/users/${id}/`),
  deleteUser: (id) => apiRequest(`/dashboard/users/${id}/delete/`, { method: "DELETE" }),
  salesReport: () => apiRequest("/dashboard/reports/sales/"),
  sellerReport: () => apiRequest("/dashboard/reports/sellers/"),
};
