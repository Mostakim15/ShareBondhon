import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CreditCard,
  Eye,
  FolderTree,
  Package,
  Shield,
  Store,
  Truck,
} from "lucide-react";
import ManagerProductReviewPage from "./ManagerProductReviewPage";
import ManagerSellerReviewPage from "./ManagerSellerReviewPage";
import { unwrapList } from "../services/apiClient";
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
} from "../services/endpoints";
import { formatBDT } from "../utils/format";

export default function ManagerDashboard({
  initialProductId = null,
  initialSellerId = null,
  onProductRouteChange,
  onSellerRouteChange,
  onNotify,
  onNavigate,
}) {
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [sellers, setSellers] = useState([]);
  const [pendingProducts, setPendingProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [payments, setPayments] = useState([]);
  const [couriers, setCouriers] = useState([]);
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

  useEffect(() => {
    setReviewingSellerId(initialSellerId);
    if (initialSellerId) setTab("sellers");
  }, [initialSellerId]);

  const loadAll = useCallback(async () => {
    const [
      ov,
      sList,
      pProd,
      catList,
      payList,
      courList,
      shipList,
      compList,
      cRep,
      cRates,
      slRep,
      srRep,
      logs,
    ] = await Promise.all([
      dashboardApi.overview().catch(() => null),
      sellersApi.manageList("").catch(() => []),
      productsApi.pending().catch(() => []),
      categoriesApi.list().catch(() => []),
      paymentsApi.history().catch(() => []),
      shippingApi.couriers().catch(() => []),
      shippingApi.shipments().catch(() => []),
      complaintsApi.manageList().catch(() => []),
      commissionsApi.reports().catch(() => null),
      commissionsApi.rates().catch(() => []),
      dashboardApi.salesReport().catch(() => null),
      dashboardApi.sellerReport().catch(() => null),
      auditLogsApi.list().catch(() => []),
    ]);
    setOverview(ov);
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
    setShipments(unwrapList(shipList));
    setComplaints(unwrapList(compList));
    setCommReport(cRep);
    setCommRates(unwrapList(cRates));
    setSalesReport(slRep?.orders_by_status || []);
    setSellerReport(srRep?.sellers || []);
    setAuditLogs(unwrapList(logs));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (reviewingSellerId) {
    return (
      <ManagerSellerReviewPage
        sellerId={reviewingSellerId}
        onBack={() => {
          setReviewingSellerId(null);
          onSellerRouteChange?.(null);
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

  return (
    <section className="panel-page">
      <div className="container">
        <div className="panel-header">
          <div>
            <h1 className="panel-title">ম্যানেজার ও অ্যাডমিন ড্যাশবোর্ড</h1>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
              সেলার অনুমোদন, ওষুধ ও পণ্য যাচাই, পেমেন্ট, অভিযোগ সমাধান ও অডিট লগ
            </p>
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            ← মার্কেটে ফিরুন
          </button>
        </div>

        {overview && (
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">মোট ইউজার / সেলার</div>
              <div className="kpi-value">{overview.total_users} / {overview.total_sellers}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">পেন্ডিং সেলার / পণ্য</div>
              <div className="kpi-value accent">{overview.pending_sellers} / {overview.pending_products}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">মোট অর্ডার / শিপমেন্ট</div>
              <div className="kpi-value">{overview.total_orders} / {overview.active_shipments}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">প্ল্যাটফর্ম কমিশন (১০%)</div>
              <div className="kpi-value accent">{formatBDT(overview.platform_commission)}</div>
            </div>
          </div>
        )}

        <div className="panel-tabs">
          {[
            { id: "overview", label: "রিপোর্ট", icon: BarChart3 },
            { id: "sellers", label: `সেলার (${sellers.length})`, icon: Store },
            { id: "products", label: `পেন্ডিং পণ্য (${pendingProducts.length})`, icon: Package },
            { id: "categories", label: "ক্যাটাগরি", icon: FolderTree },
            { id: "payments", label: "পেমেন্ট", icon: CreditCard },
            { id: "shipping", label: "শিপিং ও কুরিয়ার", icon: Truck },
            { id: "complaints", label: `অভিযোগ (${complaints.length})`, icon: AlertCircle },
            { id: "audit", label: "অডিট লগ", icon: Shield },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={`panel-tab ${tab === item.id ? "active" : ""}`} onClick={() => setTab(item.id)}>
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === "overview" && (
          <>
            <div className="panel-card">
              <h3>কমিশন ও রাজস্ব সারসংক্ষেপ</h3>
              <div className="detail-grid">
                <div className="detail-box">
                  <div className="detail-label">মোট বিক্রয়</div>
                  <div className="detail-value numeric">{formatBDT(commReport?.total_sales || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">মোট প্ল্যাটফর্ম কমিশন</div>
                  <div className="detail-value numeric">{formatBDT(commReport?.total_commission || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">সেলারদের মোট আয়</div>
                  <div className="detail-value numeric">{formatBDT(commReport?.total_seller_earnings || 0)}</div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">খোলা অভিযোগ</div>
                  <div className="detail-value numeric">{overview?.open_complaints ?? 0}</div>
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="panel-card">
                <h3>কমিশন রেট (Global / Category)</h3>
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
                      onNotify("নতুন কমিশন রেট যোগ হয়েছে!", "success");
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
                  <button type="submit" className="btn-primary" style={{ height: 38 }}>রেট যোগ</button>
                </form>
                {commRates.map((r) => (
                  <div key={r.id} className="list-row-card" style={{ marginBottom: 6 }}>
                    <span>{r.category_name || "GLOBAL"}</span>
                    <strong className="numeric">{r.rate}%</strong>
                  </div>
                ))}
              </div>

              <div className="panel-card">
                <h3>সেলস ও সেলার পারফরম্যান্স রিপোর্ট</h3>
                {salesReport.map((s) => (
                  <div key={s.order_status} className="list-row-card" style={{ marginBottom: 6 }}>
                    <span>{s.order_status} ({s.count} অর্ডার)</span>
                    <strong className="numeric">{formatBDT(s.total || 0)}</strong>
                  </div>
                ))}
                <div style={{ marginTop: 10 }}>
                  {sellerReport.slice(0, 4).map((sr) => (
                    <div key={sr.id} className="list-row-card" style={{ marginBottom: 6, background: "#fff" }}>
                      <span><strong>{sr.shop_name}</strong> ({sr.product_count} পণ্য)</span>
                      <span className="numeric">{formatBDT(sr.gross_sales || 0)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "sellers" && (
          <div className="panel-card">
            <h3>সেলার আবেদন ও ব্যবস্থাপনা</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>দোকানের নাম</th>
                    <th>ইমেইল</th>
                    <th>ধরণ</th>
                    <th>ওয়ার্নিং / মন্তব্য</th>
                    <th>স্ট্যাটাস</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sellers.map((s) => (
                    <tr
                      key={s.id}
                      className="clickable-row"
                      onClick={() => {
                        setReviewingSellerId(s.id);
                        onSellerRouteChange?.(s.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <td><strong>{s.shop_name}</strong></td>
                      <td>{s.email}</td>
                      <td>{s.business_type}</td>
                      <td className="numeric">
                        {(s.warning_count || 0) > 0 && (
                          <span className="status-pill suspended" style={{ marginRight: 4 }}>
                            ⚠ {s.warning_count}
                          </span>
                        )}
                        {(s.remark_count || 0) > 0 && (
                          <span className="status-pill pending">
                            💬 {s.remark_count}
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
                          <Eye size={13} /> বিস্তারিত →
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "products" && (
          <div className="panel-card">
            <h3>অনুমোদনের অপেক্ষায় থাকা পণ্য</h3>
            {pendingProducts.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)" }}>কোনো পেন্ডিং পণ্য নেই।</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>পণ্যের নাম</th>
                      <th>মূল্য</th>
                      <th>বিক্রেতা</th>
                      <th>ক্যাটাগরি</th>
                      <th>ছবি</th>
                      <th>স্ট্যাটাস</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingProducts.map((p) => (
                      <tr
                        key={p.id}
                        className="clickable-row"
                        onClick={() => {
                          setReviewingProduct(p);
                          onProductRouteChange?.(p.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <td><strong>{p.title}</strong></td>
                        <td className="numeric">{formatBDT(p.price)}</td>
                        <td>{p.shop_name}</td>
                        <td>{p.category_name}</td>
                        <td className="numeric">{p.images?.length || 0}/4</td>
                        <td><span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span></td>
                        <td>
                          <span className="btn-outline" style={{ height: 32, fontSize: "0.8rem" }}>
                            <Eye size={13} /> বিস্তারিত →
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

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
                  onNotify("নতুন ক্যাটাগরি তৈরি হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>নতুন ক্যাটাগরি</h3>
              <div className="form-field">
                <label>নাম *</label>
                <input required value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>বিবরণ</label>
                <input value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">ক্যাটাগরি যোগ করুন</button>
            </form>

            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await categoriesApi.createSub(newSub);
                  setNewSub({ ...newSub, name: "" });
                  loadAll();
                  onNotify("সাব-ক্যাটাগরি তৈরি হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>নতুন সাব-ক্যাটাগরি</h3>
              <div className="form-field">
                <label>ক্যাটাগরি *</label>
                <select value={newSub.category} onChange={(e) => setNewSub({ ...newSub, category: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label>সাব-ক্যাটাগরির নাম *</label>
                <input required value={newSub.name} onChange={(e) => setNewSub({ ...newSub, name: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">যোগ করুন</button>
            </form>
          </div>
        )}

        {tab === "payments" && (
          <div className="panel-card">
            <h3>পেমেন্ট লেনদেন</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>মেথড</th><th>পরিমাণ</th><th>স্ট্যাটাস</th><th>অ্যাকশন</th></tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr key={pay.id}>
                      <td>{pay.payment_method}</td>
                      <td className="numeric">{formatBDT(pay.amount)}</td>
                      <td><span className={`status-pill ${pay.status.toLowerCase()}`}>{pay.status}</span></td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {pay.status === "PENDING" && (
                            <button
                              type="button"
                              className="btn-success"
                              onClick={async () => {
                                try {
                                  await paymentsApi.verify(pay.id, `TXN-${Date.now()}`);
                                  loadAll();
                                  onNotify("পেমেন্ট ভেরিফাই হয়েছে!", "success");
                                } catch (err) {
                                  onNotify(err.message, "info");
                                }
                              }}
                            >
                              ভেরিফাই
                            </button>
                          )}
                          {pay.status === "PAID" && (
                            <button
                              type="button"
                              className="btn-danger"
                              onClick={async () => {
                                try {
                                  await paymentsApi.refund(pay.id, "50.00", "Manager demo refund");
                                  loadAll();
                                  onNotify("রিফান্ড অনুরোধ অনুমোদিত হয়েছে!", "info");
                                } catch (err) {
                                  onNotify(err.message, "info");
                                }
                              }}
                            >
                              রিফান্ড
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "shipping" && (
          <div className="form-grid">
            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await shippingApi.createCourier(newCourier);
                  setNewCourier({ name: "", slug: "", website: "" });
                  loadAll();
                  onNotify("কুরিয়ার যোগ হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>কুরিয়ার সার্ভিস যোগ করুন</h3>
              <div className="form-field">
                <label>নাম *</label>
                <input required value={newCourier.name} onChange={(e) => setNewCourier({ ...newCourier, name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Slug *</label>
                <input required value={newCourier.slug} onChange={(e) => setNewCourier({ ...newCourier, slug: e.target.value })} placeholder="pathao-parcel" />
              </div>
              <button type="submit" className="btn-primary">কুরিয়ার যোগ</button>
            </form>

            <div className="panel-card">
              <h3>কুরিয়ার ও শিপমেন্ট</h3>
              {couriers.map((c) => (
                <div key={c.id} className="list-row-card" style={{ marginBottom: 8 }}>
                  <strong>{c.name}</strong>
                  <span className="status-pill approved">Active</span>
                </div>
              ))}
              {shipments.map((sh) => (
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
                            onNotify("শিপমেন্ট বুক হয়েছে!", "success");
                          } catch (err) {
                            onNotify(err.message, "info");
                          }
                        }}
                      >
                        বুক করুন
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "complaints" && (
          <div className="panel-card">
            <h3>অভিযোগ সমাধান</h3>
            <div className="list-stack">
              {complaints.map((c) => (
                <div key={c.id} className="list-row-card">
                  <div>
                    <strong>{c.complaint_type}</strong> · <span className={`status-pill ${c.status.toLowerCase()}`}>{c.status}</span>
                    <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)" }}>{c.description}</div>
                  </div>
                  {c.status !== "RESOLVED" && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        placeholder="সমাধান লিখুন"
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
                            onNotify("অভিযোগ সমাধান হয়েছে!", "success");
                          } catch (err) {
                            onNotify(err.message, "info");
                          }
                        }}
                      >
                        সমাধান
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "audit" && (
          <div className="panel-card">
            <h3>অডিট লগ (Read-Only)</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Action</th><th>Target</th><th>Actor</th><th>Time</th></tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td><strong>{log.action}</strong></td>
                      <td>{log.target_type}</td>
                      <td>{log.actor_email || "System"}</td>
                      <td className="numeric" style={{ fontSize: "0.8rem" }}>
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
