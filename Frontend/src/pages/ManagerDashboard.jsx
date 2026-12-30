import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CreditCard,
  Eye,
  FolderTree,
  Gift,
  Megaphone,
  Package,
  RotateCcw,
  Shield,
  Store,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import {
  SeeMoreBar,
  TimeSortSelect,
  sortByTime,
  useListLimits,
  useTimeSort,
} from "../components/ListControls";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { PayoutDetailsGrid } from "../components/PayoutFields";
import ManagerAutoShippingTab from "./ManagerAutoShippingTab";
import ManagerDonationsTab from "./ManagerDonationsTab";
import ManagerFulfillmentDetailPage from "./ManagerFulfillmentDetailPage";
import ManagerOffersTab from "./ManagerOffersTab";
import ManagerRefundsTab from "./ManagerRefundsTab";
import ManagerPaymentReviewPage from "./ManagerPaymentReviewPage";
import ManagerProductReviewPage from "./ManagerProductReviewPage";
import ManagerSellerReviewPage from "./ManagerSellerReviewPage";
import ManagerUserReviewPage from "./ManagerUserReviewPage";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { fmtDateTime } from "../utils/format";
import {
  auditLogsApi,
  categoriesApi,
  commissionsApi,
  complaintsApi,
  dashboardApi,
  paymentsApi,
  productsApi,
  sellersApi,
  shippingApi,
  walletsApi,
} from "../services/endpoints";

export default function ManagerDashboard({
  initialProductId = null,
  initialSellerId = null,
  initialUserId = null,
  initialPaymentId = null,
  onProductRouteChange,
  onSellerRouteChange,
  onUserRouteChange,
  onPaymentRouteChange,
  onNotify,
  onNavigate,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [tab, setTab] = useState("overview");
  const [initialLoading, setInitialLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [sellerSearch, setSellerSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [shippingSearch, setShippingSearch] = useState("");
  const [complaintSearch, setComplaintSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [refundAppeals, setRefundAppeals] = useState([]);
  const [donations, setDonations] = useState([]);
  const [donationStats, setDonationStats] = useState({});
  const [payoutSearch, setPayoutSearch] = useState("");
  const [payoutFilter, setPayoutFilter] = useState("ALL");
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [decidingPayoutId, setDecidingPayoutId] = useState(null);
  const [reviewingPayout, setReviewingPayout] = useState(null);
  const [payoutTransferRef, setPayoutTransferRef] = useState("");
  const [payoutManagerNote, setPayoutManagerNote] = useState("");
  const { getLimit, showMore, resetLimit } = useListLimits();
  const { getSort, setSort } = useTimeSort("DESC");
  const matchQ = (q, fields) => {
    const needle = (q || "").trim().toLowerCase();
    if (!needle) return true;
    return fields.filter(Boolean).join(" ").toLowerCase().includes(needle);
  };
  const [sellers, setSellers] = useState([]);
  const [pendingProducts, setPendingProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [payments, setPayments] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [shippingRates, setShippingRates] = useState([]);
  const [rateDrafts, setRateDrafts] = useState({});
  const [fulfillments, setFulfillments] = useState([]);
  const [fulfillmentFilter, setFulfillmentFilter] = useState("ALL");
  const [fulfillmentSearch, setFulfillmentSearch] = useState("");
  const [reviewingFulfillment, setReviewingFulfillment] = useState(null);
  const [shipments, setShipments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [commReport, setCommReport] = useState(null);
  const [commRates, setCommRates] = useState([]);
  const [salesReport, setSalesReport] = useState([]);
  const [sellerReport, setSellerReport] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [newCat, setNewCat] = useState({ name: "", description: "" });
  const [newSub, setNewSub] = useState({ category: "", name: "" });
  const [newCourier, setNewCourier] = useState({ name: "", slug: "", website: "" });
  const [newRate, setNewRate] = useState({ category: "", rate: "10.00" });
  const [reasonMap, setReasonMap] = useState({});
  const [reviewingProduct, setReviewingProduct] = useState(null);
  const [reviewingSellerId, setReviewingSellerId] = useState(initialSellerId);
  const [reviewingUserId, setReviewingUserId] = useState(initialUserId);
  const [reviewingPaymentId, setReviewingPaymentId] = useState(initialPaymentId);

  useEffect(() => {
    setReviewingSellerId(initialSellerId);
    if (initialSellerId) setTab("sellers");
  }, [initialSellerId]);

  useEffect(() => {
    setReviewingUserId(initialUserId);
    if (initialUserId) setTab("users");
  }, [initialUserId]);

  useEffect(() => {
    setReviewingPaymentId(initialPaymentId);
    if (initialPaymentId) setTab("payments");
  }, [initialPaymentId]);

  const loadUsers = useCallback(async (q = "", role = "") => {
    const res = await dashboardApi.users(q, role).catch(() => ({ results: [] }));
    setUsers(unwrapList(res));
  }, []);

  const loadAll = useCallback(async () => {
    const [
      ov,
      uList,
      sList,
      pProd,
      catList,
      payList,
      courList,
      rateList,
      fulfillList,
      shipList,
      compList,
      cRep,
      cRates,
      slRep,
      srRep,
      logs,
      payoutList,
      refundList,
      donationList,
    ] = await Promise.all([
      dashboardApi.overview().catch(() => null),
      dashboardApi.users().catch(() => ({ results: [] })),
      sellersApi.manageList("").catch(() => []),
      productsApi.pending().catch(() => []),
      categoriesApi.list().catch(() => []),
      paymentsApi.history().catch(() => []),
      shippingApi.couriers().catch(() => []),
      shippingApi.rates().catch(() => []),
      shippingApi.fulfillments().catch(() => ({ results: [] })),
      shippingApi.shipments().catch(() => []),
      complaintsApi.manageList().catch(() => []),
      commissionsApi.reports().catch(() => null),
      commissionsApi.rates().catch(() => []),
      dashboardApi.salesReport().catch(() => null),
      dashboardApi.sellerReport().catch(() => null),
      auditLogsApi.list().catch(() => []),
      walletsApi.managePayouts().catch(() => ({ results: [] })),
      paymentsApi.manageRefundRequests().catch(() => ({ results: [] })),
      dashboardApi.manageDonations().catch(() => ({ results: [], stats: {} })),
    ]);
    setOverview(ov);
    setUsers(unwrapList(uList));
    setSellers(unwrapList(sList));
    const pendings = unwrapList(pProd);
    setPendingProducts(pendings);
    if (initialProductId) {
      const match = pendings.find((item) => String(item.id) === String(initialProductId));
      if (match) {
        setTab("products");
        setReviewingProduct(match);
      }
    }
    const cats = unwrapList(catList);
    setCategories(cats);
    if (cats.length) {
      setNewSub((prev) => (prev.category ? prev : { ...prev, category: cats[0].id }));
    }
    setPayments(unwrapList(payList));
    setCouriers(unwrapList(courList));
    const ratesArr = unwrapList(rateList);
    setShippingRates(ratesArr);
    setRateDrafts(
      Object.fromEntries(ratesArr.map((r) => [r.zone, String(Number(r.charge))]))
    );
    setFulfillments(unwrapList(fulfillList));
    setShipments(unwrapList(shipList));
    setComplaints(unwrapList(compList));
    setCommReport(cRep);
    setCommRates(unwrapList(cRates));
    setSalesReport(slRep?.orders_by_status || []);
    setSellerReport(srRep?.sellers || []);
    setAuditLogs(unwrapList(logs));
    setPayoutRequests(unwrapList(payoutList));
    setRefundAppeals(unwrapList(refundList));
    setDonations(unwrapList(donationList));
    setDonationStats(donationList?.stats || {});
    setInitialLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (reviewingFulfillment) {
    return (
      <ManagerFulfillmentDetailPage
        fulfillment={reviewingFulfillment}
        couriers={couriers}
        onBack={() => setReviewingFulfillment(null)}
        onUpdated={async (updated) => {
          setReviewingFulfillment(updated);
          await loadAll();
        }}
        onOpenSeller={(sellerId) => {
          setReviewingFulfillment(null);
          setReviewingSellerId(sellerId);
          onSellerRouteChange?.(sellerId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenUser={(userId) => {
          setReviewingFulfillment(null);
          setReviewingUserId(userId);
          onUserRouteChange?.(userId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onNotify={onNotify}
      />
    );
  }

  if (reviewingUserId) {
    return (
      <ManagerUserReviewPage
        userId={reviewingUserId}
        onBack={() => {
          setReviewingUserId(null);
          onUserRouteChange?.(null);
        }}
        onOpenSeller={(sellerId) => {
          setReviewingUserId(null);
          setReviewingSellerId(sellerId);
          onSellerRouteChange?.(sellerId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenPayment={(paymentId) => {
          setReviewingUserId(null);
          setReviewingPaymentId(paymentId);
          onPaymentRouteChange?.(paymentId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onDeleted={loadAll}
        onNotify={onNotify}
      />
    );
  }

  if (reviewingPaymentId) {
    return (
      <ManagerPaymentReviewPage
        paymentId={reviewingPaymentId}
        onBack={() => {
          setReviewingPaymentId(null);
          onPaymentRouteChange?.(null);
        }}
        onOpenUser={(userId) => {
          setReviewingPaymentId(null);
          setReviewingUserId(userId);
          onUserRouteChange?.(userId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenSeller={(sellerId) => {
          setReviewingPaymentId(null);
          setReviewingSellerId(sellerId);
          onSellerRouteChange?.(sellerId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onChanged={loadAll}
        onNotify={onNotify}
      />
    );
  }

  if (reviewingSellerId) {
    return (
      <ManagerSellerReviewPage
        sellerId={reviewingSellerId}
        onBack={() => {
          setReviewingSellerId(null);
          onSellerRouteChange?.(null);
        }}
        onOpenUser={(userId) => {
          setReviewingSellerId(null);
          setReviewingUserId(userId);
          onUserRouteChange?.(userId);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onChanged={loadAll}
        onNotify={onNotify}
      />
    );
  }

  if (reviewingProduct) {
    return (
      <ManagerProductReviewPage
        product={reviewingProduct}
        onBack={() => {
          setReviewingProduct(null);
          onProductRouteChange?.(null);
        }}
        onDone={async () => {
          setReviewingProduct(null);
          onProductRouteChange?.(null);
          await loadAll();
        }}
        onNotify={onNotify}
      />
    );
  }

  if (initialLoading && !overview) {
    return (
      <section className="panel-page">
        <div className="container">
          <div className="panel-card">
            <ShareBondhonLoader
              message={tr("ম্যানেজার ড্যাশবোর্ড লোড হচ্ছে...", "Loading Manager Dashboard...")}
              subtitle={tr(
                "অর্ডার, সেলার, পেমেন্ট ও শিপিং ডেটা সংগ্রহ করা হচ্ছে",
                "Collecting orders, sellers, payments, and shipping data"
              )}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="panel-page">
      <div className="container">
        <div className="panel-header">
          <div>
            <h1 className="panel-title">
              {tr("ম্যানেজার ও অ্যাডমিন ড্যাশবোর্ড", "Manager & Admin Dashboard")}
            </h1>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
              {tr(
                "সেলার অনুমোদন, ওষুধ ও পণ্য যাচাই, পেমেন্ট, অভিযোগ সমাধান ও অডিট লগ",
                "Seller approvals, medicine & product reviews, payments, complaints, and audit logs"
              )}
            </p>
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            {tr("← মার্কেটে ফিরুন", "← Back to Store")}
          </button>
        </div>

        {overview && (
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">{tr("মোট ইউজার / সেলার", "Total Users / Sellers")}</div>
              <div className="kpi-value">{fmtDigits(overview.total_users)} / {fmtDigits(overview.total_sellers)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("পেন্ডিং সেলার / পণ্য", "Pending Sellers / Products")}</div>
              <div className="kpi-value accent">{fmtDigits(overview.pending_sellers)} / {fmtDigits(overview.pending_products)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("মোট অর্ডার / শিপমেন্ট", "Total Orders / Shipments")}</div>
              <div className="kpi-value">{fmtDigits(overview.total_orders)} / {fmtDigits(overview.active_shipments)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{tr("প্ল্যাটফর্ম কমিশন (১০%)", "Platform Commission (10%)")}</div>
              <div className="kpi-value accent">{fmtMoney(overview.platform_commission)}</div>
              {Number(overview.pending_commission || 0) > 0 && (
                <div style={{ fontSize: "0.72rem", color: "var(--color-text-muted)", marginTop: 2 }}>
                  {tr("COD / পেন্ডিং:", "COD / Pending:")}{" "}
                  <span className="numeric">{fmtMoney(overview.pending_commission)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="panel-tabs">
          {[
            { id: "overview", label: tr("রিপোর্ট", "Reports"), icon: BarChart3, badge: 0 },
            { id: "users", label: tr("ইউজার", "Users"), icon: Users, badge: 0 },
            {
              id: "sellers",
              label: tr("সেলার", "Sellers"),
              icon: Store,
              badge: sellers.filter((s) => s.seller_status === "PENDING").length,
            },
            {
              id: "products",
              label: tr("পেন্ডিং পণ্য", "Pending Products"),
              icon: Package,
              badge: pendingProducts.length,
            },
            { id: "categories", label: tr("ক্যাটাগরি", "Categories"), icon: FolderTree, badge: 0 },
            {
              id: "payments",
              label: tr("পেমেন্ট", "Payments"),
              icon: CreditCard,
              badge: payments.filter((p) => p.status === "PENDING").length,
            },
            {
              id: "refunds",
              label: tr("রিফান্ড আবেদন", "Refund Appeals"),
              icon: RotateCcw,
              badge: refundAppeals.filter((r) => r.status === "PENDING").length,
            },
            {
              id: "payouts",
              label: tr("টাকা উত্তোলন", "Withdraws"),
              icon: Wallet,
              badge: payoutRequests.filter((p) => p.status === "PENDING" || p.status === "APPROVED").length,
            },
            {
              id: "shipping",
              label: tr("শিপিং ও কুরিয়ার", "Shipping & Couriers"),
              icon: Truck,
              badge: fulfillments.filter(
                (f) =>
                  (f.can_ship || f.payment_status === "PAID" || f.is_cod) &&
                  !["SHIPPED", "DELIVERED", "CANCELLED"].includes(f.fulfillment_status)
              ).length,
            },
            {
              id: "auto-shipping",
              label: tr("অটো শিপিং", "Auto Shipping"),
              icon: Zap,
              badge: 0,
            },
            {
              id: "complaints",
              label: tr("অভিযোগ", "Complaints"),
              icon: AlertCircle,
              badge: complaints.filter((c) => c.status === "OPEN").length,
            },
            { id: "offers", label: tr("অফার ও নোটিশ", "Offers & Ads"), icon: Megaphone, badge: 0 },
            {
              id: "donations",
              label: tr("অনুদান", "Donations"),
              icon: Gift,
              badge: donations.filter((d) => d.status === "PENDING").length,
            },
            { id: "audit", label: tr("অডিট লগ", "Audit Logs"), icon: Shield, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`panel-tab ${tab === item.id ? "active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="tab-notif-badge numeric">
                    {fmtDigits(item.badge)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {tab === "overview" && (
          <>
            <div className="panel-card">
              <h3>{tr("কমিশন ও রাজস্ব সারসংক্ষেপ (বাতিল অর্ডার বাদে)", "Commission & Revenue Breakdown (Excl. Cancelled)")}</h3>
              <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
                <div className="detail-box">
                  <div className="detail-label">{tr("সক্রিয় মোট বিক্রয়", "Active Total Sales")}</div>
                  <div className="detail-value numeric">{fmtMoney(commReport?.total_sales || 0)}</div>
                </div>
                <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                  <div className="detail-label" style={{ color: "#065f46" }}>{tr("নিষ্পত্তি কমিশন (ডেলিভার্ড)", "Settled Commission")}</div>
                  <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(commReport?.settled_commission ?? overview?.settled_commission ?? 0)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <div className="detail-label" style={{ color: "#92400e" }}>{tr("পেন্ডিং কমিশন (চলমান)", "Pending Commission")}</div>
                  <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(commReport?.pending_commission ?? overview?.pending_commission ?? 0)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
                  <div className="detail-label" style={{ color: "#991b1b" }}>{tr("বাতিল / রিভার্সড বিক্রয়", "Reversed Sales (Cancelled)")}</div>
                  <div className="detail-value numeric" style={{ color: "#991b1b" }}>{fmtMoney(commReport?.reversed_sales || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("সেলার নিষ্পত্তি আয় (ডেলিভার্ড)", "Settled Seller Earnings")}</div>
                  <div className="detail-value numeric">{fmtMoney(commReport?.settled_seller_earnings ?? overview?.settled_seller_earnings ?? 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("সেলার পেন্ডিং আয় (চলমান)", "Pending Seller Earnings")}</div>
                  <div className="detail-value numeric">{fmtMoney(commReport?.pending_seller_earnings ?? overview?.pending_seller_earnings ?? 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("মোট প্ল্যাটফর্ম কমিশন", "Total Active Commission")}</div>
                  <div className="detail-value numeric">{fmtMoney(commReport?.total_commission || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("খোলা অভিযোগ", "Open Complaints")}</div>
                  <div className="detail-value numeric">{fmtDigits(overview?.open_complaints ?? 0)}</div>
                </div>
              </div>
            </div>

            <div className="panel-card">
              <h3>{tr("ক্রেতা পেমেন্ট ও সেলার ওয়ালেট মিলান (Reconciliation)", "Customer Payments & Seller Wallets")}</h3>
              <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))" }}>
                <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                  <div className="detail-label" style={{ color: "#065f46" }}>{tr("পরিশোধিত পেমেন্ট (PAID)", "Customer Paid")}</div>
                  <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(overview?.total_paid_payments || 0)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <div className="detail-label" style={{ color: "#92400e" }}>{tr("অপেক্ষমাণ পেমেন্ট (PENDING)", "Customer Pending")}</div>
                  <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(overview?.total_pending_payments || 0)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
                  <div className="detail-label" style={{ color: "#991b1b" }}>{tr("মোট রিফান্ড", "Total Refunded")}</div>
                  <div className="detail-value numeric" style={{ color: "#991b1b" }}>{fmtMoney(overview?.total_refunded || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("সেলার ওয়ালেট (উত্তোলনযোগ্য)", "Wallet Available")}</div>
                  <div className="detail-value numeric" style={{ color: "var(--color-primary)" }}>{fmtMoney(overview?.total_wallet_available || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("সেলার ওয়ালেট (পেন্ডিং)", "Wallet Pending")}</div>
                  <div className="detail-value numeric">{fmtMoney(overview?.total_wallet_pending || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("পেআউট অপেক্ষমাণ", "Payouts Pending")}</div>
                  <div className="detail-value numeric">{fmtMoney(overview?.total_payouts_pending || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("পেআউট পরিশোধিত", "Payouts Paid")}</div>
                  <div className="detail-value numeric">{fmtMoney(overview?.total_payouts_paid || 0)}</div>
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="panel-card">
                <h3>{tr("কমিশন রেট (Global / Category)", "Commission Rates (Global / Category)")}</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await commissionsApi.createRate({
                        category: newRate.category || null,
                        rate: newRate.rate,
                        effective_from: new Date().toISOString(),
                        is_active: true,
                      });
                      loadAll();
                      onNotify(tr("নতুন কমিশন রেট যোগ হয়েছে!", "New commission rate added!"), "success");
                    } catch (err) {
                      onNotify(err.message, "info");
                    }
                  }}
                  style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}
                >
                  <select
                    style={{ height: 38, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 8px" }}
                    value={newRate.category}
                    onChange={(e) => setNewRate({ ...newRate, category: e.target.value })}
                  >
                    <option value="">GLOBAL</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    style={{ width: 90, height: 38, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 8px" }}
                    value={newRate.rate}
                    onChange={(e) => setNewRate({ ...newRate, rate: e.target.value })}
                  />
                  <button type="submit" className="btn-primary" style={{ height: 38 }}>
                    {tr("রেট যোগ", "Add Rate")}
                  </button>
                </form>
                {commRates.slice(0, getLimit("commRates")).map((r) => (
                  <div key={r.id} className="list-row-card" style={{ marginBottom: 6 }}>
                    <span>{r.category_name || "GLOBAL"}</span>
                    <strong className="numeric">{fmtDigits(r.rate)}%</strong>
                  </div>
                ))}
                <SeeMoreBar
                  total={commRates.length}
                  visible={getLimit("commRates")}
                  onMore={() => showMore("commRates")}
                  onReset={() => resetLimit("commRates")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
              </div>

              <div className="panel-card">
                <h3>{tr("সেলস ও সেলার পারফরম্যান্স রিপোর্ট", "Sales & Seller Performance")}</h3>
                {salesReport.map((s) => (
                  <div key={s.order_status} className="list-row-card" style={{ marginBottom: 6 }}>
                    <span>
                      {s.order_status} ({fmtDigits(s.count)} {tr("অর্ডার", "order(s)")})
                    </span>
                    <strong className="numeric">{fmtMoney(s.total || 0)}</strong>
                  </div>
                ))}
                <div style={{ marginTop: 10 }}>
                  {sellerReport.slice(0, getLimit("sellerReport")).map((sr) => (
                    <div key={sr.id} className="list-row-card" style={{ marginBottom: 6, background: "#fff" }}>
                      <span>
                        <strong>{sr.shop_name}</strong> ({fmtDigits(sr.order_count || 0)} {tr("অর্ডার", "order(s)")} · {fmtDigits(sr.product_count)} {tr("পণ্য", "item(s)")})
                      </span>
                      <span className="numeric" style={{ textAlign: "right" }}>
                        <strong>{fmtMoney(sr.gross_sales || 0)}</strong>
                        <span style={{ display: "block", fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                          {tr("নিট:", "Net:")} {fmtMoney(sr.net_earning || 0)}
                        </span>
                      </span>
                    </div>
                  ))}
                  <SeeMoreBar
                    total={sellerReport.length}
                    visible={getLimit("sellerReport")}
                    onMore={() => showMore("sellerReport")}
                    onReset={() => resetLimit("sellerReport")}
                    tr={tr}
                    fmtDigits={fmtDigits}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "users" && (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("সকল ইউজার ও বিস্তারিত বিবরণ", "All Users & Individual Details")}</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadUsers(userSearch.trim(), userRoleFilter);
                }}
                style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
              >
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={tr("নাম, ইমেইল বা ফোন খুঁজুন...", "Search name, email, phone...")}
                  style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px", minWidth: 210 }}
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setUserRoleFilter(nextRole);
                    loadUsers(userSearch.trim(), nextRole);
                  }}
                  style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 8px" }}
                >
                  <option value="">{tr("সব রোল", "All Roles")}</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                  <option value="SELLER">SELLER</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <TimeSortSelect
                  value={getSort("mgr_users")}
                  onChange={(v) => setSort("mgr_users", v)}
                  isBn={isBn}
                />
                <button type="submit" className="btn-primary" style={{ height: 36 }}>
                  {tr("খুঁজুন", "Search")}
                </button>
              </form>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("নাম / ইউজারনেম", "Name / Username")}</th>
                    <th>{tr("ইমেইল", "Email")}</th>
                    <th>{tr("রোল", "Roles")}</th>
                    <th>{tr("অর্ডার", "Orders")}</th>
                    <th>{tr("মোট খরচ", "Total Spent")}</th>
                    <th>{tr("ভেরিফায়েড", "Verified")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sortByTime(users, getSort("mgr_users")).slice(0, getLimit("mgr_users")).map((u) => (
                    <tr
                      key={u.id}
                      className="clickable-row"
                      onClick={() => {
                        setReviewingUserId(u.id);
                        onUserRouteChange?.(u.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <td>
                        <strong>{u.full_name}</strong>
                        <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>
                          @{u.username}{u.seller_shop_name ? ` · ${u.seller_shop_name}` : ""}
                          {u.created_at && <> · <span className="numeric">{fmtDateTime(u.created_at, isBn)}</span></>}
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {(u.roles || []).map((r) => (
                            <span key={r} className="role-badge-header" style={{ fontSize: "0.68rem" }}>{r}</span>
                          ))}
                        </div>
                      </td>
                      <td className="numeric">{fmtDigits(u.order_count || 0)}</td>
                      <td className="numeric">{fmtMoney(u.total_spent || 0)}</td>
                      <td>
                        <span className={`status-pill ${u.is_verified ? "verified" : "pending"}`}>
                          {u.is_verified ? tr("হ্যাঁ", "Yes") : tr("না", "No")}
                        </span>
                      </td>
                      <td>
                        <span className="btn-outline" style={{ height: 32, fontSize: "0.8rem" }}>
                          <Eye size={13} /> {tr("বিস্তারিত →", "Details →")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={users.length}
              visible={getLimit("mgr_users")}
              onMore={() => showMore("mgr_users")}
              onReset={() => resetLimit("mgr_users")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
        )}

        {tab === "sellers" && (() => {
          const filteredSellers = sortByTime(
            sellers.filter((s) =>
              matchQ(sellerSearch, [s.shop_name, s.email, s.business_type, s.seller_status])
            ),
            getSort("mgr_sellers")
          );
          const sellerLimit = getLimit("mgr_sellers");
          return (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("সেলার আবেদন ও ব্যবস্থাপনা", "Seller Applications & Management")}</h3>
              <input
                type="search"
                value={sellerSearch}
                onChange={(e) => setSellerSearch(e.target.value)}
                placeholder={tr("দোকান, ইমেইল বা স্ট্যাটাস খুঁজুন...", "Search shop, email, status...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
              <TimeSortSelect value={getSort("mgr_sellers")} onChange={(v) => setSort("mgr_sellers", v)} isBn={isBn} />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("দোকানের নাম", "Shop Name")}</th>
                    <th>{tr("ইমেইল", "Email")}</th>
                    <th>{tr("ধরণ", "Type")}</th>
                    <th>{tr("ওয়ার্নিং / মন্তব্য", "Warnings / Remarks")}</th>
                    <th>{tr("স্ট্যাটাস", "Status")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSellers.slice(0, sellerLimit).map((s) => (
                    <tr
                      key={s.id}
                      className="clickable-row"
                      onClick={() => {
                        setReviewingSellerId(s.id);
                        onSellerRouteChange?.(s.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <td>
                        <strong>{s.shop_name}</strong>
                        {s.applied_at && (
                          <div className="numeric" style={{ fontSize: "0.73rem", color: "var(--color-text-subtle)" }}>
                            {fmtDateTime(s.applied_at, isBn)}
                          </div>
                        )}
                      </td>
                      <td>{s.email}</td>
                      <td>
                        <div>{s.business_type}</div>
                        <span
                          className={`status-pill ${s.is_business_tier ? "approved" : "pending"}`}
                          style={{ fontSize: "0.66rem", marginTop: 2 }}
                        >
                          {s.is_business_tier ? tr("BUSINESS", "BUSINESS") : tr("PRIMARY", "PRIMARY")}
                        </span>
                      </td>
                      <td className="numeric">
                        {(s.warning_count || 0) > 0 && (
                          <span className="status-pill suspended" style={{ marginRight: 4 }}>
                            ⚠ {fmtDigits(s.warning_count)}
                          </span>
                        )}
                        {(s.remark_count || 0) > 0 && (
                          <span className="status-pill pending">
                            💬 {fmtDigits(s.remark_count)}
                          </span>
                        )}
                        {!(s.warning_count || 0) && !(s.remark_count || 0) && "—"}
                      </td>
                      <td>
                        <span className={`status-pill ${s.seller_status.toLowerCase()}`}>
                          {s.seller_status}
                        </span>
                      </td>
                      <td>
                        <span className="btn-outline" style={{ height: 32, fontSize: "0.8rem" }}>
                          <Eye size={13} /> {tr("বিস্তারিত →", "Details →")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={filteredSellers.length}
              visible={sellerLimit}
              onMore={() => showMore("mgr_sellers")}
              onReset={() => resetLimit("mgr_sellers")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
          );
        })()}

        {tab === "products" && (() => {
          const filteredPending = sortByTime(
            pendingProducts.filter((p) =>
              matchQ(productSearch, [p.title, p.shop_name, p.category_name, p.status])
            ),
            getSort("mgr_products")
          );
          const pendingLimit = getLimit("mgr_products");
          return (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("অনুমোদনের অপেক্ষায় থাকা পণ্য", "Products Pending Approval")}</h3>
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={tr("পণ্য, বিক্রেতা বা ক্যাটাগরি খুঁজুন...", "Search product, seller, category...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
              <TimeSortSelect value={getSort("mgr_products")} onChange={(v) => setSort("mgr_products", v)} isBn={isBn} />
            </div>
            {pendingProducts.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)" }}>
                {tr("কোনো পেন্ডিং পণ্য নেই।", "No pending products right now.")}
              </p>
            ) : (
              <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{tr("পণ্যের নাম", "Product Name")}</th>
                      <th>{tr("মূল্য", "Price")}</th>
                      <th>{tr("বিক্রেতা", "Seller")}</th>
                      <th>{tr("ক্যাটাগরি", "Category")}</th>
                      <th>{tr("ছবি", "Photos")}</th>
                      <th>{tr("স্ট্যাটাস", "Status")}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPending.slice(0, pendingLimit).map((p) => (
                      <tr
                        key={p.id}
                        className="clickable-row"
                        onClick={() => {
                          setReviewingProduct(p);
                          onProductRouteChange?.(p.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <td>
                          <strong>{p.title}</strong>
                          {p.created_at && (
                            <div className="numeric" style={{ fontSize: "0.73rem", color: "var(--color-text-subtle)" }}>
                              {fmtDateTime(p.created_at, isBn)}
                            </div>
                          )}
                        </td>
                        <td className="numeric">{fmtMoney(p.price)}</td>
                        <td>{p.shop_name}</td>
                        <td>{p.category_name}</td>
                        <td className="numeric">{fmtDigits(p.images?.length || 0)}/{fmtDigits(4)}</td>
                        <td><span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span></td>
                        <td>
                          <span className="btn-outline" style={{ height: 32, fontSize: "0.8rem" }}>
                            <Eye size={13} /> {tr("বিস্তারিত →", "Details →")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SeeMoreBar
                total={filteredPending.length}
                visible={pendingLimit}
                onMore={() => showMore("mgr_products")}
                onReset={() => resetLimit("mgr_products")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
              </>
            )}
          </div>
          );
        })()}

        {tab === "categories" && (
          <div className="form-grid">
            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await categoriesApi.create(newCat);
                  setNewCat({ name: "", description: "" });
                  loadAll();
                  onNotify(tr("নতুন ক্যাটাগরি তৈরি হয়েছে!", "New category created!"), "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>{tr("নতুন ক্যাটাগরি", "New Category")}</h3>
              <div className="form-field">
                <label>{tr("নাম *", "Name *")}</label>
                <input required value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>{tr("বিবরণ", "Description")}</label>
                <input value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">{tr("ক্যাটাগরি যোগ করুন", "Add Category")}</button>
            </form>

            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await categoriesApi.createSub(newSub);
                  setNewSub({ ...newSub, name: "" });
                  loadAll();
                  onNotify(tr("সাব-ক্যাটাগরি তৈরি হয়েছে!", "Subcategory created!"), "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>{tr("নতুন সাব-ক্যাটাগরি", "New Subcategory")}</h3>
              <div className="form-field">
                <label>{tr("ক্যাটাগরি *", "Category *")}</label>
                <select value={newSub.category} onChange={(e) => setNewSub({ ...newSub, category: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label>{tr("সাব-ক্যাটাগরির নাম *", "Subcategory Name *")}</label>
                <input required value={newSub.name} onChange={(e) => setNewSub({ ...newSub, name: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">{tr("যোগ করুন", "Add Subcategory")}</button>
            </form>
          </div>
        )}

        {tab === "payments" && (() => {
          const filteredPayments = sortByTime(
            payments.filter((pay) =>
              matchQ(paymentSearch, [pay.order_number, pay.customer_name, pay.customer_email, pay.payment_method, pay.status])
            ),
            getSort("mgr_payments")
          );
          const payLimit = getLimit("mgr_payments");
          return (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("পেমেন্ট লেনদেন (বিস্তারিত দেখতে রো-তে ক্লিক করুন)", "Payment Transactions (click a row for full details)")}</h3>
              <input
                type="search"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder={tr("অর্ডার #, ক্রেতা, মেথড বা স্ট্যাটাস...", "Search order #, customer, method...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
              <TimeSortSelect value={getSort("mgr_payments")} onChange={(v) => setSort("mgr_payments", v)} isBn={isBn} />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("অর্ডার #", "Order #")}</th>
                    <th>{tr("ক্রেতা", "Customer")}</th>
                    <th>{tr("মেথড", "Method")}</th>
                    <th>{tr("পরিমাণ", "Amount")}</th>
                    <th>{tr("স্ট্যাটাস", "Status")}</th>
                    <th>{tr("অ্যাকশন", "Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.slice(0, payLimit).map((pay) => (
                    <tr
                      key={pay.id}
                      className="clickable-row"
                      onClick={() => {
                        setReviewingPaymentId(pay.id);
                        onPaymentRouteChange?.(pay.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <td className="numeric">
                        <strong>{pay.order_number || "—"}</strong>
                        {(pay.paid_at || pay.created_at) && (
                          <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>
                            {fmtDateTime(pay.paid_at || pay.created_at, isBn)}
                          </div>
                        )}
                      </td>
                      <td>
                        <div>{pay.customer_name || "—"}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>{pay.customer_email || ""}</div>
                      </td>
                      <td>{pay.payment_method}</td>
                      <td className="numeric">{fmtMoney(pay.amount)}</td>
                      <td><span className={`status-pill ${pay.status.toLowerCase()}`}>{pay.status}</span></td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ height: 32, fontSize: "0.8rem" }}
                          onClick={() => {
                            setReviewingPaymentId(pay.id);
                            onPaymentRouteChange?.(pay.id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          <Eye size={13} /> {tr("বিস্তারিত →", "Details →")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={filteredPayments.length}
              visible={payLimit}
              onMore={() => showMore("mgr_payments")}
              onReset={() => resetLimit("mgr_payments")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
          );
        })()}

        {tab === "payouts" && (() => {
          const sumStatus = (st) =>
            payoutRequests
              .filter((p) => p.status === st)
              .reduce((acc, p) => acc + Number(p.amount || 0), 0);
          const countStatus = (st) => payoutRequests.filter((p) => p.status === st).length;
          const filteredPayouts = sortByTime(
            payoutRequests.filter((po) => {
              if (payoutFilter !== "ALL" && po.status !== payoutFilter) return false;
              return matchQ(payoutSearch, [
                po.payout_number,
                po.shop_name,
                po.seller_email,
                po.payment_method,
                po.account_reference,
                po.transfer_reference,
                po.status,
              ]);
            }),
            getSort("mgr_payouts")
          );
          const openPayoutReview = (po) => {
            setReviewingPayout(po);
            setPayoutTransferRef(po.transfer_reference || "");
            setPayoutManagerNote(po.manager_note || "");
          };

          return (
            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{tr("সেলার টাকা উত্তোলন (Verify & Money Transfer)", "Seller Money Withdraw Requests")}</h3>
                  <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
                    {tr(
                      "অ্যাকাউন্ট তথ্য যাচাই করে টাকা ট্রান্সফার সম্পন্ন (Mark Paid) করুন। বাতিল করলে টাকা স্বয়ংক্রিয়ভাবে সেলারের ওয়ালেটে ফেরত যাবে।",
                      "Verify account details, complete transfer (Mark Paid), or reject to refund automatically to the seller's wallet."
                    )}
                  </p>
                </div>
                <input
                  type="search"
                  value={payoutSearch}
                  onChange={(e) => setPayoutSearch(e.target.value)}
                  placeholder={tr("পেআউট #, দোকান, মেথড বা TrxID...", "Search payout #, shop, method, TrxID...")}
                  style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
                />
                <TimeSortSelect value={getSort("mgr_payouts")} onChange={(v) => setSort("mgr_payouts", v)} isBn={isBn} />
              </div>

              <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}>
                <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <div className="detail-label" style={{ color: "#92400e" }}>{tr(`অপেক্ষমাণ (${fmtDigits(countStatus("PENDING"))})`, `Pending (${countStatus("PENDING")})`)}</div>
                  <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(sumStatus("PENDING"))}</div>
                </div>
                <div className="detail-box" style={{ background: "#eff6ff", borderColor: "#bfdbfe" }}>
                  <div className="detail-label" style={{ color: "#1e40af" }}>{tr(`অনুমোদিত (${fmtDigits(countStatus("APPROVED"))})`, `Approved (${countStatus("APPROVED")})`)}</div>
                  <div className="detail-value numeric" style={{ color: "#1e40af" }}>{fmtMoney(sumStatus("APPROVED"))}</div>
                </div>
                <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                  <div className="detail-label" style={{ color: "#065f46" }}>{tr(`পরিশোধিত (${fmtDigits(countStatus("PAID"))})`, `Paid (${countStatus("PAID")})`)}</div>
                  <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(sumStatus("PAID"))}</div>
                </div>
                <div className="detail-box" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
                  <div className="detail-label" style={{ color: "#991b1b" }}>{tr(`বাতিল (${fmtDigits(countStatus("REJECTED"))})`, `Rejected (${countStatus("REJECTED")})`)}</div>
                  <div className="detail-value numeric" style={{ color: "#991b1b" }}>{fmtMoney(sumStatus("REJECTED"))}</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                {[
                  { key: "ALL", label: tr("সব", "All") },
                  { key: "PENDING", label: tr("পেন্ডিং (যাচাই বাকি)", "Pending") },
                  { key: "APPROVED", label: tr("অনুমোদিত (ট্রান্সফার বাকি)", "Approved") },
                  { key: "PAID", label: tr("সম্পন্ন (Paid)", "Paid") },
                  { key: "REJECTED", label: tr("বাতিল (Rejected)", "Rejected") },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`panel-tab ${payoutFilter === f.key ? "active" : ""}`}
                    style={{ height: 34, fontSize: "0.8rem" }}
                    onClick={() => setPayoutFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredPayouts.length === 0 ? (
                <p style={{ color: "var(--color-text-muted)" }}>
                  {tr("কোনো উত্তোলনের অনুরোধ পাওয়া যায়নি।", "No matching seller withdrawal requests.")}
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{tr("পেআউট #", "Payout #")}</th>
                        <th>{tr("দোকান", "Shop")}</th>
                        <th>{tr("মেথড ও অ্যাকাউন্ট", "Method & Account")}</th>
                        <th>{tr("পরিমাণ", "Amount")}</th>
                        <th>{tr("স্ট্যাটাস", "Status")}</th>
                        <th>{tr("অ্যাকশন", "Actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayouts.slice(0, getLimit("mgr_payouts")).map((po) => (
                        <tr
                          key={po.id}
                          className="clickable-row"
                          onClick={() => openPayoutReview(po)}
                        >
                          <td className="numeric">
                            <strong>{po.payout_number}</strong>
                            <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>
                              {new Date(po.created_at).toLocaleDateString(isBn ? "bn-BD" : "en-US")}
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              style={{ border: "none", background: "none", padding: 0, color: "var(--color-primary)", fontWeight: 700, cursor: "pointer", textAlign: "left" }}
                              onClick={() => {
                                setReviewingSellerId(po.seller_id);
                                onSellerRouteChange?.(po.seller_id);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              {po.shop_name}
                            </button>
                            <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>{po.seller_email}</div>
                          </td>
                          <td>
                            <div><strong>{po.payment_method}</strong></div>
                            <div className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                              {po.account_reference || "—"}
                            </div>
                            {po.supporting_document_url && (
                              <span style={{ fontSize: "0.72rem", color: "var(--color-primary)", fontWeight: 600 }}>
                                📎 {tr("ডকুমেন্ট সংযুক্ত", "Document attached")}
                              </span>
                            )}
                          </td>
                          <td className="numeric"><strong>{fmtMoney(po.amount)}</strong></td>
                          <td><span className={`status-pill ${po.status.toLowerCase()}`}>{po.status}</span></td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className={po.status === "PENDING" || po.status === "APPROVED" ? "btn-primary" : "btn-outline"}
                              style={{ height: 32, fontSize: "0.78rem" }}
                              onClick={() => openPayoutReview(po)}
                            >
                              <Eye size={13} />{" "}
                              {po.status === "PENDING" || po.status === "APPROVED"
                                ? tr("যাচাই ও পেমেন্ট →", "Verify & Pay →")
                                : tr("বিবরণ দেখুন", "View Details")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <SeeMoreBar
                total={filteredPayouts.length}
                visible={getLimit("mgr_payouts")}
                onMore={() => showMore("mgr_payouts")}
                onReset={() => resetLimit("mgr_payouts")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </div>
          );
        })()}

        {tab === "shipping" && (
          <>
            <div className="panel-card" style={{ borderColor: "var(--color-primary)", background: "var(--color-primary-tint)" }}>
              <h3 style={{ color: "var(--color-primary-dark)", display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <Truck size={17} /> {tr("ডেলিভারি চার্জ (ঢাকার ভেতরে / বাইরে)", "Delivery Charge Settings")}
              </h3>
              <div className="form-grid">
                {shippingRates.map((rate) => (
                  <form
                    key={rate.zone}
                    className="list-row-card"
                    style={{ background: "#fff", alignItems: "flex-end", flexWrap: "wrap" }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const val = Number(rateDrafts[rate.zone]);
                      if (Number.isNaN(val) || val < 0) {
                        onNotify(tr("সঠিক টাকা লিখুন।", "Please enter a valid amount."), "info");
                        return;
                      }
                      try {
                        await shippingApi.updateRate(rate.zone, val.toFixed(2));
                        await loadAll();
                        onNotify(
                          tr(
                            `${rate.label_bn} ডেলিভারি চার্জ ৳${fmtDigits(val)} আপডেট হয়েছে!`,
                            `${rate.label_en} shipping updated to ৳${val}!`
                          ),
                          "success"
                        );
                      } catch (err) {
                        onNotify(err.message, "info");
                      }
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <strong>{isBn ? rate.label_bn : rate.label_en}</strong>
                      <div style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                        {rate.zone} · {tr("বর্তমান:", "Current:")} <span className="numeric">{fmtMoney(rate.charge)}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        style={{ width: 100, height: 38, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px" }}
                        value={rateDrafts[rate.zone] ?? ""}
                        onChange={(e) => setRateDrafts({ ...rateDrafts, [rate.zone]: e.target.value })}
                      />
                      <button type="submit" className="btn-primary" style={{ height: 38 }}>
                        {tr("সেভ করুন", "Save")}
                      </button>
                    </div>
                  </form>
                ))}
              </div>
            </div>

            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>
                  {tr("অর্ডার শিপিং তালিকা", "Order Fulfillments")} ({fmtDigits(fulfillments.length)})
                </h3>
                <input
                  type="search"
                  value={fulfillmentSearch}
                  onChange={(e) => setFulfillmentSearch(e.target.value)}
                  placeholder={tr("অর্ডার #, ক্রেতা, সেলার বা পণ্য...", "Search order #, customer, seller, item...")}
                  style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
                />
                <TimeSortSelect value={getSort("mgr_fulfill")} onChange={(v) => setSort("mgr_fulfill", v)} isBn={isBn} />
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                {[
                  { key: "ALL", label: tr("সব", "All") },
                  { key: "PLACED", label: tr("বুকিং বাকি (Pending)", "Pending Pickup") },
                  { key: "SHIPPED", label: tr("শিপিং চলছে (Ongoing)", "Shipping Ongoing") },
                  { key: "DELIVERED", label: tr("সম্পন্ন (Completed)", "Completed") },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`panel-tab ${fulfillmentFilter === f.key ? "active" : ""}`}
                    style={{ height: 34, fontSize: "0.8rem" }}
                    onClick={() => setFulfillmentFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {fulfillments.length === 0 ? (
                <p style={{ color: "var(--color-text-muted)" }}>
                  {tr("এখনো কোনো অর্ডার নেই।", "No orders to fulfill yet.")}
                </p>
              ) : (() => {
                const filteredFulfill = sortByTime(
                  fulfillments.filter((f) => {
                    if (fulfillmentFilter === "PLACED" && ["SHIPPED", "DELIVERED", "CANCELLED"].includes(f.fulfillment_status)) return false;
                    if (fulfillmentFilter === "SHIPPED" && f.fulfillment_status !== "SHIPPED") return false;
                    if (fulfillmentFilter === "DELIVERED" && f.fulfillment_status !== "DELIVERED") return false;
                    return matchQ(fulfillmentSearch, [
                      f.order_number,
                      f.customer?.name,
                      f.customer?.email,
                      f.customer?.phone,
                      f.drop_address?.district,
                      f.drop_address?.area,
                      f.seller?.shop_name,
                      f.seller?.pickup_address?.district,
                      f.shipment?.tracking_number,
                      ...(f.items || []).map((i) => i.product_title),
                    ]);
                  }),
                  getSort("mgr_fulfill")
                );
                const fulfillLimit = getLimit("mgr_fulfill");
                return (
                <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{tr("অর্ডার # ও তারিখ", "Order # & Date")}</th>
                        <th>{tr("ক্রেতা ও ড্রপ", "Customer / Drop")}</th>
                        <th>{tr("সেলার ও পিকআপ", "Seller / Pickup")}</th>
                        <th>{tr("পণ্য", "Items")}</th>
                        <th>{tr("পেমেন্ট", "Payment")}</th>
                        <th>{tr("স্ট্যাটাস", "Fulfillment")}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFulfill.slice(0, fulfillLimit).map((f) => (
                          <tr
                            key={f.seller_order_id}
                            className="clickable-row"
                            onClick={() => {
                              setReviewingFulfillment(f);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            <td className="numeric">
                              <strong>{f.order_number}</strong>
                              <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)", whiteSpace: "nowrap" }}>
                                {fmtDateTime(f.created_at, isBn)}
                              </div>
                            </td>
                            <td>
                              <div><strong>{f.customer?.name}</strong></div>
                              <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)" }}>
                                {f.drop_address?.district || "—"} {f.drop_address?.area ? `· ${f.drop_address.area}` : ""}
                              </div>
                            </td>
                            <td>
                              <div><strong>{f.seller?.shop_name}</strong></div>
                              <div style={{ fontSize: "0.75rem", color: f.seller?.pickup_address ? "var(--color-text-subtle)" : "#b45309" }}>
                                {f.seller?.pickup_address
                                  ? `${f.seller.pickup_address.district}${f.seller.pickup_address.area ? ` · ${f.seller.pickup_address.area}` : ""}`
                                  : tr("⚠ পিকআপ ঠিকানা নেই", "⚠ No pickup address")}
                              </div>
                            </td>
                            <td>
                              <span style={{ fontSize: "0.82rem" }}>
                                {(f.items || []).map((i) => `${i.product_title} ×${fmtDigits(i.quantity)}`).join(", ")}
                              </span>
                            </td>
                            <td>
                              <span className={`status-pill ${f.payment_status.toLowerCase()}`}>{f.payment_status}</span>
                              {f.is_cod ? (
                                <div style={{ fontSize: "0.7rem", color: "#92400e", fontWeight: 700, marginTop: 2 }}>
                                  💵 COD
                                </div>
                              ) : (
                                f.payment_status !== "PAID" && (
                                  <div style={{ fontSize: "0.7rem", color: "#991b1b", fontWeight: 700, marginTop: 2 }}>
                                    🔒 {tr("লকড", "Locked")}
                                  </div>
                                )
                              )}
                            </td>
                            <td>
                              <span className={`status-pill ${f.fulfillment_status.toLowerCase()}`}>
                                {f.fulfillment_status === "SHIPPED"
                                  ? tr("শিপিং চলছে", "Ongoing")
                                  : f.fulfillment_status === "DELIVERED"
                                    ? tr("সম্পন্ন", "Completed")
                                    : f.fulfillment_status}
                              </span>
                            </td>
                            <td>
                              <span className="btn-outline" style={{ height: 32, fontSize: "0.8rem" }}>
                                <Eye size={13} /> {tr("বিস্তারিত →", "Open →")}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                <SeeMoreBar
                  total={filteredFulfill.length}
                  visible={fulfillLimit}
                  onMore={() => showMore("mgr_fulfill")}
                  onReset={() => resetLimit("mgr_fulfill")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
                </>
                );
              })()}
            </div>

            <div className="form-grid">
            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await shippingApi.createCourier(newCourier);
                  setNewCourier({ name: "", slug: "", website: "" });
                  loadAll();
                  onNotify(tr("কুরিয়ার যোগ হয়েছে!", "Courier added!"), "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>{tr("কুরিয়ার সার্ভিস যোগ করুন", "Add Courier Service")}</h3>
              <div className="form-field">
                <label>{tr("নাম *", "Name *")}</label>
                <input required value={newCourier.name} onChange={(e) => setNewCourier({ ...newCourier, name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Slug *</label>
                <input required value={newCourier.slug} onChange={(e) => setNewCourier({ ...newCourier, slug: e.target.value })} placeholder="pathao-parcel" />
              </div>
              <button type="submit" className="btn-primary">{tr("কুরিয়ার যোগ", "Add Courier")}</button>
            </form>

            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <h3 style={{ margin: 0 }}>{tr("কুরিয়ার ও শিপমেন্ট", "Couriers & Shipments")}</h3>
                <input
                  type="search"
                  value={shippingSearch}
                  onChange={(e) => setShippingSearch(e.target.value)}
                  placeholder={tr("ট্র্যাকিং # বা কুরিয়ার খুঁজুন...", "Search tracking # or courier...")}
                  style={{ height: 34, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px", minWidth: 190 }}
                />
                <TimeSortSelect value={getSort("mgr_shipments")} onChange={(v) => setSort("mgr_shipments", v)} isBn={isBn} style={{ height: 34 }} />
              </div>
              {(() => {
                const filteredCouriers = couriers.filter((c) => matchQ(shippingSearch, [c.name, c.slug]));
                const filteredShipments = sortByTime(
                  shipments.filter((sh) => matchQ(shippingSearch, [sh.tracking_number, sh.courier_name, sh.shipment_status])),
                  getSort("mgr_shipments")
                );
                const courLimit = getLimit("mgr_couriers");
                const shipLimit = getLimit("mgr_shipments");
                return (
                  <>
                    {filteredCouriers.slice(0, courLimit).map((c) => (
                      <div key={c.id} className="list-row-card" style={{ marginBottom: 8 }}>
                        <strong>{c.name}</strong>
                        <span className="status-pill approved">{tr("সক্রিয়", "Active")}</span>
                      </div>
                    ))}
                    <SeeMoreBar
                      total={filteredCouriers.length}
                      visible={courLimit}
                      onMore={() => showMore("mgr_couriers")}
                      onReset={() => resetLimit("mgr_couriers")}
                      tr={tr}
                      fmtDigits={fmtDigits}
                    />
                    <div style={{ marginTop: 10 }}>
                      {filteredShipments.slice(0, shipLimit).map((sh) => (
                        <div key={sh.id} className="list-row-card" style={{ marginBottom: 8, background: "#fff" }}>
                          <span><strong className="numeric">{sh.tracking_number}</strong> · {sh.courier_name}</span>
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <span className={`status-pill ${sh.shipment_status.toLowerCase()}`}>{sh.shipment_status}</span>
                            {sh.shipment_status === "PENDING" && (
                              <button
                                type="button"
                                className="btn-success"
                                onClick={async () => {
                                  try {
                                    await shippingApi.bookShipment(sh.id);
                                    loadAll();
                                    onNotify(tr("শিপমেন্ট বুক হয়েছে!", "Shipment booked!"), "success");
                                  } catch (err) {
                                    onNotify(err.message, "info");
                                  }
                                }}
                              >
                                {tr("বুক করুন", "Book")}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      <SeeMoreBar
                        total={filteredShipments.length}
                        visible={shipLimit}
                        onMore={() => showMore("mgr_shipments")}
                        onReset={() => resetLimit("mgr_shipments")}
                        tr={tr}
                        fmtDigits={fmtDigits}
                      />
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
          </>
        )}

        {tab === "complaints" && (() => {
          const filteredComplaints = sortByTime(
            complaints.filter((c) =>
              matchQ(complaintSearch, [c.complaint_type, c.description, c.status])
            ),
            getSort("mgr_complaints")
          );
          const compLimit = getLimit("mgr_complaints");
          return (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("অভিযোগ সমাধান", "Complaint Resolution")}</h3>
              <input
                type="search"
                value={complaintSearch}
                onChange={(e) => setComplaintSearch(e.target.value)}
                placeholder={tr("ধরণ, বিবরণ বা স্ট্যাটাস খুঁজুন...", "Search type, description, status...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
              <TimeSortSelect value={getSort("mgr_complaints")} onChange={(v) => setSort("mgr_complaints", v)} isBn={isBn} />
            </div>
            <div className="list-stack">
              {filteredComplaints.slice(0, compLimit).map((c) => (
                <div key={c.id} className="list-row-card">
                  <div>
                    <strong>{c.complaint_type}</strong> · <span className={`status-pill ${c.status.toLowerCase()}`}>{c.status}</span>
                    {c.created_at && (
                      <span className="numeric" style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)", marginLeft: 8 }}>
                        {fmtDateTime(c.created_at, isBn)}
                      </span>
                    )}
                    <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{c.description}</div>
                  </div>
                  {c.status !== "RESOLVED" && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        placeholder={tr("সমাধান লিখুন", "Write resolution")}
                        style={{ height: 34, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px" }}
                        value={reasonMap[c.id] || ""}
                        onChange={(e) => setReasonMap({ ...reasonMap, [c.id]: e.target.value })}
                      />
                      <button
                        type="button"
                        className="btn-success"
                        onClick={async () => {
                          try {
                            await complaintsApi.resolve(c.id, reasonMap[c.id] || "Resolved by manager.");
                            loadAll();
                            onNotify(tr("অভিযোগ সমাধান হয়েছে!", "Complaint resolved!"), "success");
                          } catch (err) {
                            onNotify(err.message, "info");
                          }
                        }}
                      >
                        {tr("সমাধান", "Resolve")}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <SeeMoreBar
              total={filteredComplaints.length}
              visible={compLimit}
              onMore={() => showMore("mgr_complaints")}
              onReset={() => resetLimit("mgr_complaints")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
          );
        })()}

        {tab === "offers" && <ManagerOffersTab onNotify={onNotify} />}

        {tab === "donations" && (
          <ManagerDonationsTab
            donations={donations}
            stats={donationStats}
            onChanged={loadAll}
            onNotify={onNotify}
          />
        )}

        {tab === "auto-shipping" && (
          <ManagerAutoShippingTab
            fulfillments={fulfillments}
            onChanged={loadAll}
            onOpenFulfillment={(f) => {
              setReviewingFulfillment(f);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onNotify={onNotify}
          />
        )}

        {tab === "refunds" && (
          <ManagerRefundsTab appeals={refundAppeals} onChanged={loadAll} onNotify={onNotify} />
        )}

        {tab === "audit" && (() => {
          const filteredAudit = sortByTime(
            auditLogs.filter((log) =>
              matchQ(auditSearch, [log.action, log.target_type, log.actor_email])
            ),
            getSort("mgr_audit")
          );
          const auditLimit = getLimit("mgr_audit");
          return (
          <div className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{tr("অডিট লগ (Read-Only)", "Audit Logs (Read-Only)")}</h3>
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder={tr("অ্যাকশন, টার্গেট বা ইমেইল খুঁজুন...", "Search action, target, actor...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
              <TimeSortSelect value={getSort("mgr_audit")} onChange={(v) => setSort("mgr_audit", v)} isBn={isBn} />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{tr("অ্যাকশন", "Action")}</th>
                    <th>{tr("টার্গেট", "Target")}</th>
                    <th>{tr("পরিচালক", "Actor")}</th>
                    <th>{tr("সময়", "Time")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAudit.slice(0, auditLimit).map((log) => (
                    <tr key={log.id}>
                      <td><strong>{log.action}</strong></td>
                      <td>{log.target_type}</td>
                      <td>{log.actor_email || tr("সিস্টেম", "System")}</td>
                      <td className="numeric" style={{ fontSize: "0.8rem" }}>
                        {new Date(log.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SeeMoreBar
              total={filteredAudit.length}
              visible={auditLimit}
              onMore={() => showMore("mgr_audit")}
              onReset={() => resetLimit("mgr_audit")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
          );
        })()}
      </div>

      {/* ম্যানেজার: সেলার টাকা উত্তোলন যাচাই ও ট্রান্সফার মোডাল */}
      {reviewingPayout && (() => {
        const busy = decidingPayoutId === reviewingPayout.id;
        const canProcess = reviewingPayout.status === "PENDING" || reviewingPayout.status === "APPROVED";
        const handleDecide = async (action) => {
          setDecidingPayoutId(reviewingPayout.id);
          try {
            const updated = await walletsApi.decidePayout(reviewingPayout.id, {
              action,
              transfer_reference: payoutTransferRef.trim(),
              manager_note: payoutManagerNote.trim(),
            });
            setReviewingPayout(updated);
            await loadAll();
            onNotify(
              tr(
                `পেআউট ${reviewingPayout.payout_number} (${action}) আপডেট হয়েছে!`,
                `Payout ${reviewingPayout.payout_number} updated (${action})!`
              ),
              "success"
            );
            if (action === "PAID" || action === "REJECT") {
              setReviewingPayout(null);
            }
          } catch (err) {
            onNotify(err.message, "info");
          } finally {
            setDecidingPayoutId(null);
          }
        };

        return (
          <div
            style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}
            onClick={() => setReviewingPayout(null)}
          >
            <div
              className="panel-card"
              style={{ width: "100%", maxWidth: 620, maxHeight: "90vh", overflowY: "auto", margin: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{tr("সেলার উত্তোলন যাচাই ও ট্রান্সফার", "Verify Seller Withdrawal & Transfer")}</h3>
                  <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 4 }}>
                    <strong className="numeric">{reviewingPayout.payout_number}</strong> · {reviewingPayout.shop_name} ·{" "}
                    <span className={`status-pill ${reviewingPayout.status.toLowerCase()}`}>{reviewingPayout.status}</span>
                  </div>
                </div>
                <button type="button" className="btn-outline" style={{ height: 34, padding: "0 10px" }} onClick={() => setReviewingPayout(null)}>
                  <X size={16} />
                </button>
              </div>

              <div className="detail-grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 12 }}>
                <div className="detail-box">
                  <div className="detail-label">{tr("ট্রান্সফারের পরিমাণ", "Transfer Amount")}</div>
                  <div className="detail-value numeric" style={{ color: "var(--color-primary)" }}>{fmtMoney(reviewingPayout.amount)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">{tr("পেমেন্ট মেথড", "Payment Method")}</div>
                  <div className="detail-value">{reviewingPayout.payment_method}</div>
                </div>
              </div>

              <PayoutDetailsGrid
                payout={reviewingPayout}
                tr={tr}
                onCopy={async (val, label) => {
                  try {
                    await navigator.clipboard.writeText(String(val));
                    onNotify(tr(`${label} কপি হয়েছে!`, `${label} copied!`), "success");
                  } catch {
                    onNotify(tr("কপি করা যায়নি।", "Could not copy."), "info");
                  }
                }}
              />

              {canProcess && (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--color-border)" }}>
                  <div className="form-field" style={{ marginBottom: 10 }}>
                    <label>{tr("ট্রান্সফার রেফারেন্স / Transaction ID (ঐচ্ছিক)", "Transfer Reference / Transaction ID (Optional)")}</label>
                    <input
                      value={payoutTransferRef}
                      onChange={(e) => setPayoutTransferRef(e.target.value)}
                      placeholder={tr("যেমন: bKash TrxID বা ব্যাংক NPSB/BEFTN রেফ", "e.g. bKash TrxID or Bank NPSB/BEFTN Ref")}
                    />
                  </div>
                  <div className="form-field" style={{ marginBottom: 12 }}>
                    <label>{tr("ম্যানেজারের মন্তব্য / বাতিলের কারণ (ঐচ্ছিক)", "Manager Note / Rejection Reason (Optional)")}</label>
                    <textarea
                      rows={2}
                      value={payoutManagerNote}
                      onChange={(e) => setPayoutManagerNote(e.target.value)}
                      placeholder={tr("সেলারের জন্য নোট লিখুন...", "Write note for seller...")}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={busy}
                      onClick={() => handleDecide("REJECT")}
                    >
                      {tr("বাতিল ও রিফান্ড", "Reject & Refund")}
                    </button>
                    {reviewingPayout.status === "PENDING" && (
                      <button
                        type="button"
                        className="btn-outline"
                        disabled={busy}
                        onClick={() => handleDecide("APPROVE")}
                      >
                        {tr("যাচাই ও অনুমোদন", "Approve & Lock")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-success"
                      disabled={busy}
                      onClick={() => handleDecide("PAID")}
                    >
                      {tr("ট্রান্সফার সম্পন্ন (Mark Paid)", "Mark Transfer Completed")}
                    </button>
                  </div>
                </div>
              )}

              <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)", marginTop: 12 }}>
                {tr("অনুরোধের সময়:", "Requested:")} {new Date(reviewingPayout.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                {reviewingPayout.processed_at && (
                  <>
                    {" · "}
                    {tr("প্রসেসড:", "Processed:")} {new Date(reviewingPayout.processed_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
