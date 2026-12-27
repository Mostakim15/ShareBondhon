import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  PlugZap,
  RefreshCw,
  Send,
  Truck,
  Zap,
} from "lucide-react";
import { SeeMoreBar, useListLimits } from "../components/ListControls";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useLang } from "../context/LanguageContext";
import { shippingApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

const STORAGE_KEY = "sb_pathao_defaults_v1";
const REDX_STORAGE_KEY = "sb_redx_defaults_v1";

function loadSavedDefaults(key = STORAGE_KEY) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export default function ManagerAutoShippingTab({
  fulfillments = [],
  onChanged,
  onOpenFulfillment,
  onNotify,
}) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [providers, setProviders] = useState([]);
  const [activeProvider, setActiveProvider] = useState("pathao");
  const [loadingProviders, setLoadingProviders] = useState(true);

  // Pathao live lookups
  const [stores, setStores] = useState([]);
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [areas, setAreas] = useState([]);
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState(null); // { ok: bool, message: string }
  const [loadingZones, setLoadingZones] = useState(false);
  const [loadingAreas, setLoadingAreas] = useState(false);

  // Dispatch defaults (persisted locally for fast 1-click flow)
  const saved = loadSavedDefaults();
  const [storeId, setStoreId] = useState(saved.storeId || "");
  const [cityId, setCityId] = useState(saved.cityId || "");
  const [zoneId, setZoneId] = useState(saved.zoneId || "");
  const [areaId, setAreaId] = useState(saved.areaId || "");
  const [weight, setWeight] = useState(saved.weight || "0.5");
  const [specialNote, setSpecialNote] = useState(saved.specialNote || "");

  // RedX live lookups & defaults
  const savedRedx = loadSavedDefaults(REDX_STORAGE_KEY);
  const [redxStores, setRedxStores] = useState([]);
  const [redxAreas, setRedxAreas] = useState([]);
  const [redxStoreId, setRedxStoreId] = useState(savedRedx.storeId || "");
  const [redxAreaId, setRedxAreaId] = useState(savedRedx.areaId || "");
  const [redxAreaName, setRedxAreaName] = useState(savedRedx.areaName || "");
  const [testingRedx, setTestingRedx] = useState(false);
  const [redxStatus, setRedxStatus] = useState(null);

  // Order list controls
  const [search, setSearch] = useState("");
  const [showFilter, setShowFilter] = useState("READY"); // READY | SHIPPED | ALL
  const [dispatchingId, setDispatchingId] = useState(null);
  const [trackingIdBusy, setTrackingIdBusy] = useState(null);
  const [lastError, setLastError] = useState("");
  const { getLimit, showMore, resetLimit } = useListLimits();

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ storeId, cityId, zoneId, areaId, weight, specialNote })
      );
    } catch {
      // ignore storage errors
    }
  }, [storeId, cityId, zoneId, areaId, weight, specialNote]);

  useEffect(() => {
    try {
      localStorage.setItem(
        REDX_STORAGE_KEY,
        JSON.stringify({ storeId: redxStoreId, areaId: redxAreaId, areaName: redxAreaName })
      );
    } catch {
      // ignore storage errors
    }
  }, [redxStoreId, redxAreaId, redxAreaName]);

  const loadProviders = useCallback(async () => {
    setLoadingProviders(true);
    try {
      const res = await shippingApi.autoProviders();
      setProviders(res?.providers || []);
    } catch (err) {
      setProviders([
        { key: "pathao", name: "Pathao Courier", status: "ACTIVE", environment: "sandbox", is_configured: true },
        { key: "redx", name: "RedX Logistics", status: "ACTIVE", environment: "sandbox", is_configured: true },
        { key: "steadfast", name: "Steadfast Courier", status: "COMING_SOON", is_configured: false },
      ]);
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const handleTestAndLoadPathao = async () => {
    setTestingConn(true);
    setConnStatus(null);
    setLastError("");
    const errors = [];
    let loadedStores = [];
    let loadedCities = [];

    const [storesRes, citiesRes] = await Promise.allSettled([
      shippingApi.pathaoStores(),
      shippingApi.pathaoCities(),
    ]);

    if (storesRes.status === "fulfilled") {
      loadedStores = storesRes.value?.stores || [];
      setStores(loadedStores);
      if (loadedStores.length && !storeId) {
        const defaultStore = loadedStores.find((s) => s.is_default_store) || loadedStores[0];
        if (defaultStore?.store_id) setStoreId(String(defaultStore.store_id));
      }
    } else {
      errors.push(`Stores: ${storesRes.reason?.message || "Failed"}`);
    }

    if (citiesRes.status === "fulfilled") {
      loadedCities = citiesRes.value?.cities || [];
      setCities(loadedCities);
    } else {
      errors.push(`Cities: ${citiesRes.reason?.message || "Failed"}`);
    }

    if (errors.length === 0) {
      setConnStatus({
        ok: true,
        message: tr(
          `Pathao Sandbox সংযুক্ত! (${fmtDigits(loadedStores.length)}টি স্টোর, ${fmtDigits(loadedCities.length)}টি শহর লোড হয়েছে)`,
          `Connected to Pathao Sandbox! (${loadedStores.length} stores, ${loadedCities.length} cities loaded)`
        ),
      });
      onNotify(tr("Pathao কানেকশন সফল!", "Pathao connection succeeded!"), "success");
    } else {
      const msg = errors.join(" | ");
      setConnStatus({ ok: false, message: msg });
      setLastError(msg);
      onNotify(tr("Pathao Sandbox থেকে উত্তর আসেনি।", "Pathao Sandbox did not respond."), "info");
    }
    setTestingConn(false);
  };

  const handleSelectCity = async (nextCityId) => {
    setCityId(nextCityId);
    setZoneId("");
    setAreaId("");
    setZones([]);
    setAreas([]);
    if (!nextCityId || !cities.length) return;
    setLoadingZones(true);
    try {
      const res = await shippingApi.pathaoZones(nextCityId);
      setZones(res?.zones || []);
    } catch (err) {
      setLastError(err.message);
      onNotify(err.message, "info");
    } finally {
      setLoadingZones(false);
    }
  };

  const handleSelectZone = async (nextZoneId) => {
    setZoneId(nextZoneId);
    setAreaId("");
    setAreas([]);
    if (!nextZoneId || !zones.length) return;
    setLoadingAreas(true);
    try {
      const res = await shippingApi.pathaoAreas(nextZoneId);
      setAreas(res?.areas || []);
    } catch {
      // areas are optional in Pathao
    } finally {
      setLoadingAreas(false);
    }
  };

  const handleTestAndLoadRedX = async () => {
    setTestingRedx(true);
    setRedxStatus(null);
    setLastError("");
    const errors = [];
    let loadedStores = [];
    let loadedAreas = [];

    const [storesRes, areasRes] = await Promise.allSettled([
      shippingApi.redxStores(),
      shippingApi.redxAreas(),
    ]);

    if (storesRes.status === "fulfilled") {
      loadedStores = storesRes.value?.stores || [];
      setRedxStores(loadedStores);
      if (loadedStores.length && !redxStoreId) {
        setRedxStoreId(String(loadedStores[0].id));
      }
    } else {
      errors.push(`Stores: ${storesRes.reason?.message || "Failed"}`);
    }

    if (areasRes.status === "fulfilled") {
      loadedAreas = areasRes.value?.areas || [];
      setRedxAreas(loadedAreas);
      if (loadedAreas.length && !redxAreaId) {
        setRedxAreaId(String(loadedAreas[0].id));
        setRedxAreaName(loadedAreas[0].name || "");
      }
    } else {
      errors.push(`Areas: ${areasRes.reason?.message || "Failed"}`);
    }

    if (errors.length === 0) {
      setRedxStatus({
        ok: true,
        message: tr(
          `RedX Sandbox সংযুক্ত! (${fmtDigits(loadedStores.length)}টি স্টোর, ${fmtDigits(loadedAreas.length)}টি এরিয়া লোড হয়েছে)`,
          `Connected to RedX Sandbox! (${loadedStores.length} pickup store(s), ${loadedAreas.length} area(s) loaded)`
        ),
      });
      onNotify(tr("RedX Sandbox কানেকশন সফল!", "RedX Sandbox connected!"), "success");
    } else {
      const msg = errors.join(" | ");
      setRedxStatus({ ok: false, message: msg });
      setLastError(msg);
      onNotify(msg, "info");
    }
    setTestingRedx(false);
  };

  const handleOneClickDispatch = async (f) => {
    const isRedX = activeProvider === "redx";
    if (isRedX) {
      if (!redxAreaId) {
        onNotify(
          tr(
            "বুক করার আগে RedX Delivery Area সিলেক্ট বা ID লিখুন।",
            "Please select or enter a RedX Delivery Area ID before dispatching."
          ),
          "info"
        );
        return;
      }
    } else if (!storeId || !cityId || !zoneId) {
      onNotify(
        tr(
          "বুক করার আগে উপরের Store ID, City ID এবং Zone ID পূরণ করুন।",
          "Please set Store ID, City ID, and Zone ID above before dispatching."
        ),
        "info"
      );
      return;
    }
    setDispatchingId(f.seller_order_id);
    setLastError("");
    try {
      const payload = isRedX
        ? {
            seller_order_id: f.seller_order_id,
            provider: "redx",
            pickup_store_id: redxStoreId ? Number(redxStoreId) : null,
            delivery_area_id: Number(redxAreaId),
            delivery_area: redxAreaName || f.drop_address?.area || f.drop_address?.district || "Dhaka",
            item_weight: Number(weight) || 0.5,
            special_instruction: specialNote.trim(),
          }
        : {
            seller_order_id: f.seller_order_id,
            provider: "pathao",
            store_id: Number(storeId),
            recipient_city: Number(cityId),
            recipient_zone: Number(zoneId),
            recipient_area: areaId ? Number(areaId) : null,
            item_weight: Number(weight) || 0.5,
            special_instruction: specialNote.trim(),
          };
      const res = await shippingApi.autoDispatch(payload);
      const cid = res?.dispatch?.consignment_id || "";
      const pName = res?.dispatch?.provider_name || (isRedX ? "RedX" : "Pathao");
      await onChanged?.();
      onNotify(
        tr(
          `${pName}-এ বুক সম্পন্ন! ট্র্যাকিং: ${cid}`,
          `Booked with ${pName}! Tracking: ${cid}`
        ),
        "success"
      );
    } catch (err) {
      setLastError(err.message);
      onNotify(err.message, "info");
    } finally {
      setDispatchingId(null);
    }
  };

  const handleLiveTrack = async (consignmentId, courierName = "") => {
    const providerKey = courierName.toLowerCase().includes("redx")
      ? "redx"
      : courierName.toLowerCase().includes("pathao")
        ? "pathao"
        : activeProvider;
    setTrackingIdBusy(consignmentId);
    setLastError("");
    try {
      const res = await shippingApi.autoTrack(providerKey, consignmentId);
      const st = res?.info?.order_status || res?.info?.status || "OK";
      onNotify(
        tr(
          `${providerKey.toUpperCase()} স্ট্যাটাস (${consignmentId}): ${st}`,
          `${providerKey.toUpperCase()} Status (${consignmentId}): ${st}`
        ),
        "success"
      );
    } catch (err) {
      setLastError(err.message);
      onNotify(err.message, "info");
    } finally {
      setTrackingIdBusy(null);
    }
  };

  const currentProvider = providers.find((p) => p.key === activeProvider) || {
    key: activeProvider,
    name: activeProvider,
    status: "COMING_SOON",
  };

  const matchQ = (q, fields) => {
    const needle = (q || "").trim().toLowerCase();
    if (!needle) return true;
    return fields.filter(Boolean).join(" ").toLowerCase().includes(needle);
  };

  const eligibleFulfillments = fulfillments.filter((f) => {
    const canShip = Boolean(f.can_ship || f.payment_status === "PAID" || f.is_cod);
    if (!canShip) return false;
    if (f.fulfillment_status === "CANCELLED" || f.fulfillment_status === "DELIVERED") return false;
    if (showFilter === "READY" && f.fulfillment_status === "SHIPPED") return false;
    if (showFilter === "SHIPPED" && f.fulfillment_status !== "SHIPPED") return false;
    return matchQ(search, [
      f.order_number,
      f.customer?.name,
      f.customer?.phone,
      f.drop_address?.district,
      f.drop_address?.area,
      f.seller?.shop_name,
      f.shipment?.tracking_number,
      ...(f.items || []).map((i) => i.product_title),
    ]);
  });

  const readyCount = fulfillments.filter(
    (f) =>
      (f.can_ship || f.payment_status === "PAID" || f.is_cod) &&
      !["SHIPPED", "DELIVERED", "CANCELLED"].includes(f.fulfillment_status)
  ).length;

  const limit = getLimit("mgr_auto_ship");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Option #2 Banner + Pluggable Courier Selector */}
      <div className="panel-card" style={{ borderColor: "#99f6e4", background: "#f0fdfa" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: 7,
                color: "var(--color-primary-dark)",
              }}
            >
              <Zap size={18} />
              {tr("অটো শিপিং (অপশন ২ — ঐচ্ছিক)", "Auto Shipping (Option 2 — Optional)")}
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
              {tr(
                "ম্যানুয়াল ‘শিপিং ও কুরিয়ার’ (অপশন ১) আগের মতোই আছে। এখান থেকে ১-ক্লিকে API কুরিয়ারে পার্সেল পাঠাতে পারবেন। ভবিষ্যতে আরও কুরিয়ার এখানে যুক্ত হবে।",
                "Manual 'Shipping & Couriers' (Option 1) stays unchanged. Use this optional hub for 1-click API dispatch — built to plug in more couriers later."
              )}
            </p>
          </div>
          <span className="status-pill pending" style={{ fontSize: "0.75rem" }}>
            {tr("প্রস্তুত অর্ডার:", "Ready Orders:")} <strong className="numeric">{fmtDigits(readyCount)}</strong>
          </span>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {loadingProviders ? (
            <ShareBondhonLoader
              size="sm"
              message={tr("কুরিয়ার লোড হচ্ছে...", "Loading providers...")}
            />
          ) : (
            providers.map((p) => {
              const isSelected = activeProvider === p.key;
              const isSoon = p.status === "COMING_SOON";
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setActiveProvider(p.key)}
                  className={`panel-tab ${isSelected ? "active" : ""}`}
                  style={{ height: 38, background: isSelected ? undefined : "#fff" }}
                >
                  <Truck size={15} />
                  <span>{p.name}</span>
                  {isSoon ? (
                    <span
                      style={{
                        fontSize: "0.66rem",
                        padding: "1px 6px",
                        borderRadius: 99,
                        background: "#f1f5f9",
                        color: "#64748b",
                        fontWeight: 700,
                      }}
                    >
                      {tr("শীঘ্রই", "Soon")}
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: "0.66rem",
                        padding: "1px 6px",
                        borderRadius: 99,
                        background: isSelected ? "rgba(255,255,255,0.2)" : "#dcfce7",
                        color: isSelected ? "#fff" : "#15803d",
                        fontWeight: 700,
                        textTransform: "uppercase",
                      }}
                    >
                      {p.environment || "ACTIVE"}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Sub-section: Planned / Future Couriers */}
      {currentProvider.status === "COMING_SOON" ? (
        <div className="panel-card" style={{ textAlign: "center", padding: "36px 20px" }}>
          <PlugZap size={32} style={{ color: "var(--color-text-subtle)", marginBottom: 8 }} />
          <h3 style={{ margin: "0 0 6px" }}>{currentProvider.name} — {tr("শীঘ্রই যুক্ত হবে", "Coming Soon")}</h3>
          <p style={{ margin: "0 auto", maxWidth: 520, fontSize: "0.88rem", color: "var(--color-text-muted)" }}>
            {tr(
              `আমাদের প্লাগেবল কুরিয়ার রেজিস্ট্রি প্রস্তুত। ${currentProvider.name} API কী ও হোস্ট দিলেই এটি ঠিক Pathao-এর মতো একই ১-ক্লিক অটো শিপিং স্লটে চালু হয়ে যাবে।`,
              `The pluggable courier registry is ready. Once you provide ${currentProvider.name} API credentials, it will drop right into this same 1-click Auto Shipping flow.`
            )}
          </p>
        </div>
      ) : (
        <>
          {activeProvider === "redx" ? (
            /* RedX Sub-Section: Config & Test Connection */
            <div className="panel-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <div>
                  <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                    <span>RedX Logistics</span>
                    <span className="status-pill pending" style={{ fontSize: "0.7rem" }}>
                      {(currentProvider.environment || "sandbox").toUpperCase()}
                    </span>
                    <span
                      className={`status-pill ${currentProvider.is_configured ? "approved" : "rejected"}`}
                      style={{ fontSize: "0.7rem" }}
                    >
                      {currentProvider.is_configured
                        ? tr("টোকেন কনফিগার্ড (.env)", "Token Configured (.env)")
                        : tr("টোকেন নেই", "Not Configured")}
                    </span>
                  </h3>
                  <div style={{ fontSize: "0.76rem", color: "var(--color-text-subtle)", marginTop: 3 }}>
                    Host: <code>{currentProvider.base_url || "https://sandbox.redx.com.bd/v1.0.0-beta"}</code>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ height: 38 }}
                  disabled={testingRedx}
                  onClick={handleTestAndLoadRedX}
                >
                  <RefreshCw size={15} />
                  <span>
                    {testingRedx
                      ? tr("পরীক্ষা হচ্ছে...", "Testing...")
                      : tr("কানেকশন পরীক্ষা ও স্টোর/এরিয়া লোড", "Test Connection & Load Stores/Areas")}
                  </span>
                </button>
              </div>

              {redxStatus && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 10,
                    marginBottom: 12,
                    fontSize: "0.83rem",
                    background: redxStatus.ok ? "#ecfdf5" : "#fffbeb",
                    border: `1px solid ${redxStatus.ok ? "#a7f3d0" : "#fcd34d"}`,
                    color: redxStatus.ok ? "#065f46" : "#92400e",
                  }}
                >
                  {redxStatus.ok ? (
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <div>
                    <strong>{redxStatus.ok ? tr("সংযুক্ত", "Connected") : tr("স্যান্ডবক্স সতর্কতা", "Sandbox Notice")}:</strong>{" "}
                    {redxStatus.message}
                  </div>
                </div>
              )}

              <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10 }}>
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("RedX Pickup Store", "RedX Pickup Store")}</label>
                  {redxStores.length > 0 ? (
                    <select value={redxStoreId} onChange={(e) => setRedxStoreId(e.target.value)}>
                      <option value="">{tr("ডিফল্ট স্টোর", "Default store")}</option>
                      {redxStores.map((s) => (
                        <option key={s.id} value={String(s.id)}>
                          {s.name} (#{s.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      placeholder="Pickup Store ID (e.g. 1)"
                      value={redxStoreId}
                      onChange={(e) => setRedxStoreId(e.target.value)}
                    />
                  )}
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("Delivery Area *", "Delivery Area *")}</label>
                  {redxAreas.length > 0 ? (
                    <select
                      value={redxAreaId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRedxAreaId(val);
                        const match = redxAreas.find((a) => String(a.id) === val);
                        setRedxAreaName(match?.name || "");
                      }}
                    >
                      <option value="">{tr("এরিয়া বেছে নিন", "Select area")}</option>
                      {redxAreas.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.name} ({a.district_name || ""} #{a.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      placeholder="Area ID (e.g. 1)"
                      value={redxAreaId}
                      onChange={(e) => setRedxAreaId(e.target.value)}
                    />
                  )}
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("ওজন (কেজি → গ্রাম)", "Weight (kg → g)")}</label>
                  <input
                    type="number"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.78rem" }}>{tr("নির্দেশনা (ঐচ্ছিক)", "Instruction (Optional)")}</label>
                  <input
                    placeholder={tr("কল করে ডেলিভারি", "Call before delivery")}
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Pathao Sub-Section: Config & Test Connection */
            <div className="panel-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <span>Pathao Courier</span>
                  <span className="status-pill pending" style={{ fontSize: "0.7rem" }}>
                    {(currentProvider.environment || "sandbox").toUpperCase()}
                  </span>
                  <span
                    className={`status-pill ${currentProvider.is_configured ? "approved" : "rejected"}`}
                    style={{ fontSize: "0.7rem" }}
                  >
                    {currentProvider.is_configured
                      ? tr("টোকেন কনফিগার্ড (.env)", "Token Configured (.env)")
                      : tr("টোকেন নেই", "Not Configured")}
                  </span>
                </h3>
                <div style={{ fontSize: "0.76rem", color: "var(--color-text-subtle)", marginTop: 3 }}>
                  Host: <code>{currentProvider.base_url || "https://courier-api-sandbox.pathao.com"}</code>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ height: 38 }}
                disabled={testingConn}
                onClick={handleTestAndLoadPathao}
              >
                <RefreshCw size={15} className={testingConn ? "spin" : ""} />
                <span>
                  {testingConn
                    ? tr("পরীক্ষা হচ্ছে...", "Testing...")
                    : tr("কানেকশন পরীক্ষা ও স্টোর/শহর লোড", "Test Connection & Load Stores/Cities")}
                </span>
              </button>
            </div>

            {connStatus && (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  marginBottom: 12,
                  fontSize: "0.83rem",
                  background: connStatus.ok ? "#ecfdf5" : "#fffbeb",
                  border: `1px solid ${connStatus.ok ? "#a7f3d0" : "#fcd34d"}`,
                  color: connStatus.ok ? "#065f46" : "#92400e",
                }}
              >
                {connStatus.ok ? <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} /> : <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />}
                <div>
                  <div><strong>{connStatus.ok ? tr("সংযুক্ত", "Connected") : tr("স্যান্ডবক্স সতর্কতা", "Sandbox Notice")}:</strong> {connStatus.message}</div>
                  {!connStatus.ok && (
                    <div style={{ marginTop: 4, fontSize: "0.78rem" }}>
                      {tr(
                        "Pathao Sandbox সার্ভার সাড়া না দিলে ম্যানুয়াল ‘শিপিং ও কুরিয়ার’ (অপশন ১) ব্যবহার করুন অথবা কিছুক্ষণ পর আবার চেষ্টা করুন।",
                        "If Pathao Sandbox does not respond, use Option 1 (manual Shipping & Couriers) or retry shortly."
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Default Dispatch Routing Controls */}
            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: 10 }}>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>{tr("Pathao Store *", "Pathao Store *")}</label>
                {stores.length > 0 ? (
                  <select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                    <option value="">{tr("স্টোর বেছে নিন", "Select store")}</option>
                    {stores.map((s) => (
                      <option key={s.store_id} value={String(s.store_id)}>
                        {s.store_name} (#{s.store_id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    placeholder="Store ID (e.g. 1234)"
                    value={storeId}
                    onChange={(e) => setStoreId(e.target.value)}
                  />
                )}
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>{tr("City *", "City *")}</label>
                {cities.length > 0 ? (
                  <select value={cityId} onChange={(e) => handleSelectCity(e.target.value)}>
                    <option value="">{tr("শহর বেছে নিন", "Select city")}</option>
                    {cities.map((c) => (
                      <option key={c.city_id} value={String(c.city_id)}>
                        {c.city_name} (#{c.city_id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    placeholder="City ID (e.g. 1 = Dhaka)"
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value)}
                  />
                )}
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>
                  {tr("Zone *", "Zone *")} {loadingZones && "..."}
                </label>
                {zones.length > 0 ? (
                  <select value={zoneId} onChange={(e) => handleSelectZone(e.target.value)}>
                    <option value="">{tr("জোন বেছে নিন", "Select zone")}</option>
                    {zones.map((z) => (
                      <option key={z.zone_id} value={String(z.zone_id)}>
                        {z.zone_name} (#{z.zone_id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    placeholder="Zone ID (e.g. 298)"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                  />
                )}
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>
                  {tr("Area (ঐচ্ছিক)", "Area (Optional)")} {loadingAreas && "..."}
                </label>
                {areas.length > 0 ? (
                  <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                    <option value="">{tr("ঐচ্ছিক", "Optional")}</option>
                    {areas.map((a) => (
                      <option key={a.area_id} value={String(a.area_id)}>
                        {a.area_name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    placeholder="Area ID (optional)"
                    value={areaId}
                    onChange={(e) => setAreaId(e.target.value)}
                  />
                )}
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>{tr("ওজন (কেজি)", "Weight (kg)")}</label>
                <input
                  type="number"
                  min="0.1"
                  max="10"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: "0.78rem" }}>{tr("নির্দেশনা (ঐচ্ছিক)", "Instruction (Optional)")}</label>
                <input
                  placeholder={tr("কল করে ডেলিভারি", "Call before delivery")}
                  value={specialNote}
                  onChange={(e) => setSpecialNote(e.target.value)}
                />
              </div>
            </div>
          </div>
          )}

          {/* 1-Click Dispatch Queue */}
          <div className="panel-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <h3 style={{ margin: 0 }}>
                {activeProvider === "redx"
                  ? tr("১-ক্লিকে RedX ডিসপ্যাচ তালিকা", "1-Click RedX Dispatch Queue")
                  : tr("১-ক্লিকে Pathao ডিসপ্যাচ তালিকা", "1-Click Pathao Dispatch Queue")}{" "}
                ({fmtDigits(eligibleFulfillments.length)})
              </h3>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("অর্ডার #, ক্রেতা, ফোন বা সেলার...", "Search order #, customer, phone, seller...")}
                style={{ height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 12px", minWidth: 230 }}
              />
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
              {[
                { key: "READY", label: tr("বুকিং বাকি (Ready)", "Ready to Book") },
                { key: "SHIPPED", label: tr("পাঠানো হয়েছে (Shipped)", "Dispatched / Shipped") },
                { key: "ALL", label: tr("সব যোগ্য অর্ডার", "All Eligible") },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`panel-tab ${showFilter === item.key ? "active" : ""}`}
                  style={{ height: 34, fontSize: "0.8rem" }}
                  onClick={() => setShowFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {lastError && (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  borderRadius: 10,
                  padding: "9px 12px",
                  fontSize: "0.82rem",
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>{lastError}</span>
              </div>
            )}

            {eligibleFulfillments.length === 0 ? (
              <p style={{ color: "var(--color-text-muted)", margin: "8px 0" }}>
                {tr(
                  "এই ফিল্টারে কোনো যোগ্য (PAID বা COD) অর্ডার নেই।",
                  "No eligible (PAID or COD) orders in this view."
                )}
              </p>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{tr("অর্ডার # ও তারিখ", "Order # & Date")}</th>
                        <th>{tr("ক্রেতা ও ঠিকানা", "Customer & Drop")}</th>
                        <th>{tr("সেলার ও পণ্য", "Seller & Items")}</th>
                        <th>{tr("COD সংগ্রহ", "COD Collect")}</th>
                        <th>{tr("স্ট্যাটাস / ট্র্যাকিং", "Status / Tracking")}</th>
                        <th>{tr("অ্যাকশন", "Action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {eligibleFulfillments.slice(0, limit).map((f) => {
                        const isPaid = f.payment_status === "PAID";
                        const codAmount = isPaid ? 0 : Math.round(Number(f.order_grand_total || 0));
                        const isBusy = dispatchingId === f.seller_order_id;
                        const tracking = f.shipment?.tracking_number;

                        return (
                          <tr key={f.seller_order_id}>
                            <td className="numeric">
                              <strong>{f.order_number}</strong>
                              <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>
                                {fmtDateTime(f.created_at, isBn)}
                              </div>
                            </td>
                            <td>
                              <div><strong>{f.customer?.name}</strong></div>
                              <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)" }}>
                                {f.customer?.phone || f.drop_address?.phone || "—"} · {f.drop_address?.district || "—"}
                              </div>
                            </td>
                            <td>
                              <div><strong>{f.seller?.shop_name}</strong></div>
                              <div style={{ fontSize: "0.74rem", color: "var(--color-text-muted)" }}>
                                {(f.items || []).map((i) => `${i.product_title} ×${fmtDigits(i.quantity)}`).join(", ")}
                              </div>
                            </td>
                            <td className="numeric">
                              <strong style={{ color: isPaid ? "#065f46" : "#92400e" }}>
                                {fmtMoney(codAmount)}
                              </strong>
                              <div style={{ fontSize: "0.7rem", color: "var(--color-text-subtle)" }}>
                                {isPaid ? tr("PAID অনলাইন", "PAID Online") : "COD"}
                              </div>
                            </td>
                            <td>
                              <span className={`status-pill ${f.fulfillment_status.toLowerCase()}`}>
                                {f.fulfillment_status}
                              </span>
                              {tracking && (
                                <div className="numeric" style={{ fontSize: "0.72rem", marginTop: 2 }}>
                                  {tracking}
                                </div>
                              )}
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {f.fulfillment_status !== "SHIPPED" ? (
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    style={{ height: 32, fontSize: "0.76rem", padding: "0 10px" }}
                                    disabled={isBusy}
                                    onClick={() => handleOneClickDispatch(f)}
                                  >
                                    <Send size={13} />
                                    <span>
                                      {isBusy
                                        ? tr("পাঠানো হচ্ছে...", "Sending...")
                                        : tr("⚡ ১-ক্লিকে বুক", "⚡ 1-Click Send")}
                                    </span>
                                  </button>
                                ) : tracking ? (
                                  <button
                                    type="button"
                                    className="btn-outline"
                                    style={{ height: 32, fontSize: "0.76rem", padding: "0 10px" }}
                                    disabled={trackingIdBusy === tracking}
                                    onClick={() => handleLiveTrack(tracking, f.shipment?.courier_name || "")}
                                  >
                                    <RefreshCw size={12} />
                                    <span>{tr("ট্র্যাক", "Track")}</span>
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="btn-outline"
                                  style={{ height: 32, fontSize: "0.76rem", padding: "0 9px" }}
                                  onClick={() => onOpenFulfillment?.(f)}
                                >
                                  <Eye size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <SeeMoreBar
                  total={eligibleFulfillments.length}
                  visible={limit}
                  onMore={() => showMore("mgr_auto_ship")}
                  onReset={() => resetLimit("mgr_auto_ship")}
                  tr={tr}
                  fmtDigits={fmtDigits}
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
