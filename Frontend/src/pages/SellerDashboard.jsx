import { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  FileText,
  Package,
  Percent,
  ShoppingBag,
  Store,
  Wallet,
} from "lucide-react";
import ProductImageSlots from "../components/ProductImageSlots";
import { unwrapList } from "../services/apiClient";
import {
  categoriesApi,
  commissionsApi,
  inventoryApi,
  ordersApi,
  productsApi,
  sellersApi,
  walletsApi,
} from "../services/endpoints";
import { formatBDT } from "../utils/format";

export default function SellerDashboard({ onNotify, onNavigate }) {
  const [tab, setTab] = useState("overview");
  const [seller, setSeller] = useState(null);
  const [products, setProducts] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [walletTxs, setWalletTxs] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [docs, setDocs] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  // Forms
  const [shopForm, setShopForm] = useState({ shop_name: "", shop_description: "" });
  const [docForm, setDocForm] = useState({
    document_type: "TRADE_LICENSE",
    private_file_key: "",
    document_number_masked: "",
  });
  const [prodType, setProdType] = useState("BOOK"); // BOOK | MEDICINE | CLOTHING
  const [prodForm, setProdForm] = useState({
    subcategory: "",
    title: "",
    description: "",
    brand: "",
    condition: "GOOD",
    price: "",
    initial_stock: 5,
    author: "",
    generic_name: "",
    manufacturer: "",
    batch_number: "",
    expiry_date: "2028-06-01",
    prescription_required: false,
    size: "L",
    color: "",
    material: "",
  });
  const [payoutForm, setPayoutForm] = useState({
    amount: "",
    payment_method: "BKASH",
    account_reference: "",
  });
  const [adjustDelta, setAdjustDelta] = useState({});
  const [slotFiles, setSlotFiles] = useState({});
  const [uploadingForId, setUploadingForId] = useState(null);
  const [existingSlotFiles, setExistingSlotFiles] = useState({});

  const loadData = useCallback(async () => {
    try {
      const [me, myProds, inv, sOrders, earn, w, wTx, pHist, dList, warnList, subList] = await Promise.all([
        sellersApi.me().catch(() => null),
        productsApi.myProducts().catch(() => []),
        inventoryApi.list().catch(() => []),
        ordersApi.sellerOrders().catch(() => []),
        commissionsApi.myEarnings().catch(() => []),
        walletsApi.myWallet().catch(() => null),
        walletsApi.transactions().catch(() => []),
        walletsApi.payoutHistory().catch(() => []),
        sellersApi.documents().catch(() => []),
        sellersApi.myWarnings().catch(() => []),
        categoriesApi.listSubs().catch(() => []),
      ]);
      setSeller(me);
      if (me) setShopForm({ shop_name: me.shop_name, shop_description: me.shop_description || "" });
      setProducts(unwrapList(myProds));
      setInventory(unwrapList(inv));
      setOrders(unwrapList(sOrders));
      setEarnings(unwrapList(earn));
      setWallet(w);
      setWalletTxs(unwrapList(wTx));
      setPayouts(unwrapList(pHist));
      setDocs(unwrapList(dList));
      setWarnings(unwrapList(warnList));
      const subs = unwrapList(subList);
      setSubcategories(subs);
      if (subs.length) {
        setProdForm((prev) => (prev.subcategory ? prev : { ...prev, subcategory: subs[0].id }));
      }
    } catch (err) {
      onNotify(err.message, "info");
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    const payload = {
      subcategory: prodForm.subcategory,
      title: prodForm.title,
      description: prodForm.description,
      brand: prodForm.brand,
      condition: prodForm.condition,
      price: prodForm.price,
      initial_stock: Number(prodForm.initial_stock || 0),
    };
    if (prodType === "BOOK") {
      payload.book_details = { author: prodForm.author || "Unknown" };
    } else if (prodType === "MEDICINE") {
      payload.medicine_details = {
        generic_name: prodForm.generic_name,
        manufacturer: prodForm.manufacturer,
        batch_number: prodForm.batch_number,
        expiry_date: prodForm.expiry_date,
        prescription_required: prodForm.prescription_required,
      };
    } else if (prodType === "CLOTHING") {
      payload.clothing_details = {
        size: prodForm.size,
        color: prodForm.color,
        material: prodForm.material,
      };
    }

    try {
      const created = await productsApi.create(payload);
      const entries = Object.entries(slotFiles);
      let uploadedCount = 0;
      for (const [angle, info] of entries) {
        const fd = new FormData();
        fd.append("image_file", info.file);
        fd.append("angle_type", angle);
        fd.append("alt_text", `${created.title} - ${angle}`);
        try {
          await productsApi.uploadImage(created.id, fd);
          uploadedCount += 1;
        } catch (imgErr) {
          onNotify(`${angle} ছবি আপলোড ব্যর্থ: ${imgErr.message}`, "info");
        }
      }
      Object.values(slotFiles).forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setSlotFiles({});
      setProdForm((prev) => ({ ...prev, title: "", description: "", price: "", brand: "" }));
      await loadData();
      onNotify(
        uploadedCount > 0
          ? `পণ্য ও ${uploadedCount}টি ছবি তৈরি হয়েছে! এখন 'রিভিউতে পাঠান' ক্লিক করুন।`
          : "পণ্য ড্রাফট হিসেবে তৈরি হয়েছে! চাইলে নিচ থেকে ছবি যোগ করে 'রিভিউতে পাঠান' ক্লিক করুন।",
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleUploadExistingImages = async (product) => {
    const entries = Object.entries(existingSlotFiles);
    if (!entries.length) {
      onNotify("প্রথমে অন্তত ১টি ছবি নির্বাচন করুন।", "info");
      return;
    }
    let ok = 0;
    for (const [angle, info] of entries) {
      const fd = new FormData();
      fd.append("image_file", info.file);
      fd.append("angle_type", angle);
      fd.append("alt_text", `${product.title} - ${angle}`);
      try {
        await productsApi.uploadImage(product.id, fd);
        ok += 1;
      } catch (err) {
        onNotify(`${angle}: ${err.message}`, "info");
      }
    }
    Object.values(existingSlotFiles).forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setExistingSlotFiles({});
    setUploadingForId(null);
    await loadData();
    onNotify(`${ok}টি ছবি সফলভাবে আপলোড হয়েছে!`, "success");
  };

  return (
    <section className="panel-page">
      <div className="container">
        <div className="panel-header">
          <div>
            <h1 className="panel-title">বিক্রেতা ড্যাশবোর্ড</h1>
            {seller && (
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.92rem" }}>
                <strong>{seller.shop_name}</strong> ({seller.business_type}) · স্ট্যাটাস:{" "}
                <span className={`status-pill ${seller.seller_status.toLowerCase()}`}>
                  {seller.seller_status}
                </span>
              </p>
            )}
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            ← মার্কেটে ফিরুন
          </button>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">মোট পণ্য</div>
            <div className="kpi-value">{products.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">প্রাপ্ত অর্ডার</div>
            <div className="kpi-value">{orders.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">উত্তোলনযোগ্য ব্যালেন্স</div>
            <div className="kpi-value accent">{formatBDT(wallet?.available_balance || 0)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">পেন্ডিং ব্যালেন্স</div>
            <div className="kpi-value">{formatBDT(wallet?.pending_balance || 0)}</div>
          </div>
        </div>

        <div className="panel-tabs">
          {[
            { id: "overview", label: `শপ প্রোফাইল ও KYC${warnings.length ? ` (${warnings.length})` : ""}`, icon: Store },
            { id: "products", label: `পণ্যসমূহ (${products.length})`, icon: Package },
            { id: "inventory", label: "স্টক ম্যানেজমেন্ট", icon: Boxes },
            { id: "orders", label: `সেলার অর্ডার (${orders.length})`, icon: ShoppingBag },
            { id: "earnings", label: "কমিশন ও আয়", icon: Percent },
            { id: "wallet", label: "ওয়ালেট ও পেআউট", icon: Wallet },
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
            {warnings.length > 0 && (
              <div className="panel-card" style={{ borderColor: "#fdba74", background: "#fff7ed" }}>
                <h3 style={{ color: "#9a3412" }}>
                  ম্যানেজারের মন্তব্য ও সতর্কবার্তা ({warnings.length})
                </h3>
                <div className="list-stack">
                  {warnings.map((w) => (
                    <div key={w.id} className="list-row-card" style={{ background: "#fff" }}>
                      <div>
                        <span className={`status-pill ${w.warning_type === "WARNING" ? "suspended" : "pending"}`}>
                          {w.warning_type}
                        </span>
                        <div style={{ marginTop: 4, fontSize: "0.9rem" }}>{w.message}</div>
                      </div>
                      <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                        {new Date(w.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="form-grid">
            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await sellersApi.updateMe(shopForm);
                  loadData();
                  onNotify("দোকানের তথ্য আপডেট হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>শপ তথ্য আপডেট</h3>
              <div className="form-field">
                <label>দোকানের নাম</label>
                <input required value={shopForm.shop_name} onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>বিবরণ</label>
                <textarea rows={3} value={shopForm.shop_description} onChange={(e) => setShopForm({ ...shopForm, shop_description: e.target.value })} />
              </div>
              <button type="submit" className="btn-primary">সংরক্ষণ করুন</button>
            </form>

            <div className="panel-card">
              <h3><FileText size={16} /> ভেরিফিকেশন ডকুমেন্ট</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await sellersApi.addDocument(docForm);
                    setDocForm({ ...docForm, private_file_key: "", document_number_masked: "" });
                    loadData();
                    onNotify("ডকুমেন্ট রেফারেন্স যোগ হয়েছে!", "success");
                  } catch (err) {
                    onNotify(err.message, "info");
                  }
                }}
                style={{ marginBottom: 14 }}
              >
                <div className="form-field">
                  <label>ধরণ</label>
                  <select value={docForm.document_type} onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value })}>
                    <option value="TRADE_LICENSE">Trade License</option>
                    <option value="DRUG_LICENSE">Drug License</option>
                    <option value="NID">NID</option>
                    <option value="TIN">TIN</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>ফাইল কী (e.g. kyc/shop/license.pdf)</label>
                  <input required value={docForm.private_file_key} onChange={(e) => setDocForm({ ...docForm, private_file_key: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>মাস্কড নম্বর</label>
                  <input value={docForm.document_number_masked} onChange={(e) => setDocForm({ ...docForm, document_number_masked: e.target.value })} placeholder="TL-****-1234" />
                </div>
                <button type="submit" className="btn-primary">জমা দিন</button>
              </form>
              {docs.map((d) => (
                <div key={d.id} className="list-row-card" style={{ marginBottom: 8 }}>
                  <span>{d.document_type} ({d.document_number_masked || "—"})</span>
                  <span className={`status-pill ${d.status.toLowerCase()}`}>{d.status}</span>
                </div>
              ))}
            </div>
          </div>
          </>
        )}

        {tab === "products" && (
          <>
            <form onSubmit={handleCreateProduct} className="panel-card">
              <h3>নতুন পণ্য যোগ করুন</h3>
              {seller?.seller_status !== "APPROVED" && (
                <div className="form-error">
                  পণ্য তৈরি করতে ম্যানেজার কর্তৃক সেলার অ্যাকাউন্ট APPROVED হতে হবে।
                </div>
              )}
              <div className="form-grid-3">
                <div className="form-field">
                  <label>পণ্যের ধরণ</label>
                  <select value={prodType} onChange={(e) => setProdType(e.target.value)}>
                    <option value="GENERAL">সাধারণ / সেকেন্ড-হ্যান্ড</option>
                    <option value="BOOK">বই (Book Details)</option>
                    <option value="MEDICINE">ওষুধ (Medicine Safety)</option>
                    <option value="CLOTHING">কাপড় (Clothing Details)</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>সাব-ক্যাটাগরি *</label>
                  <select required value={prodForm.subcategory} onChange={(e) => setProdForm({ ...prodForm, subcategory: e.target.value })}>
                    {subcategories.map((s) => (
                      <option key={s.id} value={s.id}>{s.category_name} / {s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>কন্ডিশন</label>
                  <select value={prodForm.condition} onChange={(e) => setProdForm({ ...prodForm, condition: e.target.value })}>
                    <option value="NEW">NEW</option>
                    <option value="LIKE_NEW">LIKE_NEW</option>
                    <option value="GOOD">GOOD</option>
                    <option value="FAIR">FAIR</option>
                    <option value="USED">USED</option>
                  </select>
                </div>
              </div>
              <div className="form-grid-3">
                <div className="form-field">
                  <label>পণ্যের নাম *</label>
                  <input required value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>মূল্য (৳) *</label>
                  <input type="number" min="0" step="0.01" required value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>প্রাথমিক স্টক</label>
                  <input type="number" min="0" value={prodForm.initial_stock} onChange={(e) => setProdForm({ ...prodForm, initial_stock: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>বিবরণ *</label>
                <textarea rows={2} required value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} />
              </div>

              {prodType === "BOOK" && (
                <div className="form-field" style={{ maxWidth: 320 }}>
                  <label>লেখকের নাম *</label>
                  <input required value={prodForm.author} onChange={(e) => setProdForm({ ...prodForm, author: e.target.value })} />
                </div>
              )}
              {prodType === "MEDICINE" && (
                <div className="form-grid-3">
                  <div className="form-field">
                    <label>জেনেরিক নাম *</label>
                    <input required value={prodForm.generic_name} onChange={(e) => setProdForm({ ...prodForm, generic_name: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>প্রস্তুতকারক *</label>
                    <input required value={prodForm.manufacturer} onChange={(e) => setProdForm({ ...prodForm, manufacturer: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>ব্যাচ নম্বর *</label>
                    <input required value={prodForm.batch_number} onChange={(e) => setProdForm({ ...prodForm, batch_number: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>মেয়াদোত্তীর্ণের তারিখ *</label>
                    <input type="date" required value={prodForm.expiry_date} onChange={(e) => setProdForm({ ...prodForm, expiry_date: e.target.value })} />
                  </div>
                  <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input type="checkbox" checked={prodForm.prescription_required} onChange={(e) => setProdForm({ ...prodForm, prescription_required: e.target.checked })} />
                    <span>প্রেসক্রিপশন আবশ্যক</span>
                  </label>
                </div>
              )}
              {prodType === "CLOTHING" && (
                <div className="form-grid-3">
                  <div className="form-field">
                    <label>সাইজ</label>
                    <input value={prodForm.size} onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>রঙ</label>
                    <input value={prodForm.color} onChange={(e) => setProdForm({ ...prodForm, color: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>উপাদান</label>
                    <input value={prodForm.material} onChange={(e) => setProdForm({ ...prodForm, material: e.target.value })} />
                  </div>
                </div>
              )}
              <ProductImageSlots
                productType={prodType}
                selectedFiles={slotFiles}
                onSelectFile={(angle, info) =>
                  setSlotFiles((prev) => {
                    if (prev[angle]?.previewUrl) URL.revokeObjectURL(prev[angle].previewUrl);
                    return { ...prev, [angle]: info };
                  })
                }
                onRemoveFile={(angle) =>
                  setSlotFiles((prev) => {
                    if (prev[angle]?.previewUrl) URL.revokeObjectURL(prev[angle].previewUrl);
                    const next = { ...prev };
                    delete next[angle];
                    return next;
                  })
                }
                onError={(msg) => onNotify(msg, "info")}
              />

              <button type="submit" className="btn-cta">পণ্য তৈরি করুন (Draft)</button>
            </form>

            <div className="panel-card">
              <h3>আমার পণ্য তালিকা</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>পণ্য</th>
                      <th>মূল্য</th>
                      <th>স্টক</th>
                      <th>স্ট্যাটাস</th>
                      <th>অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td><strong>{p.title}</strong><div style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>ছবি: {p.images?.length || 0}/4</div></td>
                        <td className="numeric">{formatBDT(p.price)}</td>
                        <td className="numeric">{p.available_quantity}</td>
                        <td><span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span></td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn-outline"
                              style={{ height: 32, fontSize: "0.8rem" }}
                              onClick={() => {
                                setExistingSlotFiles({});
                                setUploadingForId(uploadingForId === p.id ? null : p.id);
                              }}
                            >
                              ছবি যোগ
                            </button>
                            {p.status === "DRAFT" && (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: 32, fontSize: "0.8rem" }}
                                onClick={async () => {
                                  await productsApi.submit(p.id);
                                  loadData();
                                  onNotify("রিভিউয়ের জন্য জমা দেওয়া হয়েছে!", "success");
                                }}
                              >
                                রিভিউতে পাঠান
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {uploadingForId && (() => {
                const target = products.find((item) => item.id === uploadingForId);
                if (!target) return null;
                const guessedType = target.medicine_details
                  ? "MEDICINE"
                  : target.book_details
                    ? "BOOK"
                    : target.clothing_details
                      ? "CLOTHING"
                      : "GENERAL";
                return (
                  <div className="panel-card" style={{ marginTop: 14, background: "var(--color-bg)" }}>
                    <h4>"{target.title}" — ছবি আপলোড / পরিবর্তন করুন</h4>
                    <ProductImageSlots
                      productType={guessedType}
                      selectedFiles={existingSlotFiles}
                      onSelectFile={(angle, info) =>
                        setExistingSlotFiles((prev) => ({ ...prev, [angle]: info }))
                      }
                      onRemoveFile={(angle) =>
                        setExistingSlotFiles((prev) => {
                          const next = { ...prev };
                          delete next[angle];
                          return next;
                        })
                      }
                      onError={(msg) => onNotify(msg, "info")}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => handleUploadExistingImages(target)}
                      >
                        আপলোড সম্পন্ন করুন
                      </button>
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => setUploadingForId(null)}
                      >
                        বন্ধ করুন
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </>
        )}

        {tab === "inventory" && (
          <div className="panel-card">
            <h3>স্টক ম্যানেজমেন্ট</h3>
            <div className="list-stack">
              {inventory.map((inv) => (
                <div key={inv.id} className="list-row-card">
                  <div>
                    <strong>{inv.product_title}</strong>
                    <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                      Available: <strong>{inv.available_quantity}</strong> · Reserved: {inv.reserved_quantity} · Sold: {inv.sold_quantity}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      type="number"
                      style={{ width: 90, height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px" }}
                      placeholder="+5 বা -2"
                      value={adjustDelta[inv.product_id] || ""}
                      onChange={(e) => setAdjustDelta({ ...adjustDelta, [inv.product_id]: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={async () => {
                        try {
                          await inventoryApi.adjust({
                            product_id: inv.product_id,
                            quantity_delta: Number(adjustDelta[inv.product_id] || 0),
                            note: "Manual seller adjustment",
                          });
                          setAdjustDelta({ ...adjustDelta, [inv.product_id]: "" });
                          loadData();
                          onNotify("স্টক আপডেট হয়েছে!", "success");
                        } catch (err) {
                          onNotify(err.message, "info");
                        }
                      }}
                    >
                      আপডেট
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="panel-card">
            <h3>প্রাপ্ত সাব-অর্ডার</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>অর্ডার #</th><th>সাব-মোট</th><th>কমিশন (১০%)</th><th>আপনার আয়</th><th>স্ট্যাটাস</th></tr>
                </thead>
                <tbody>
                  {orders.map((so) => (
                    <tr key={so.id}>
                      <td className="numeric">{so.order_number}</td>
                      <td className="numeric">{formatBDT(so.subtotal)}</td>
                      <td className="numeric">{formatBDT(so.commission_amount)}</td>
                      <td className="numeric"><strong>{formatBDT(so.seller_earning)}</strong></td>
                      <td><span className={`status-pill ${so.status.toLowerCase()}`}>{so.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "earnings" && (
          <div className="panel-card">
            <h3>কমিশন ও আয় ইতিহাস</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>বিক্রয় মূল্য</th><th>রেট</th><th>কমিশন</th><th>নিট আয়</th><th>স্ট্যাটাস</th></tr>
                </thead>
                <tbody>
                  {earnings.map((e) => (
                    <tr key={e.id}>
                      <td className="numeric">{formatBDT(e.sale_amount)}</td>
                      <td className="numeric">{e.rate_snapshot}%</td>
                      <td className="numeric">{formatBDT(e.commission_amount)}</td>
                      <td className="numeric"><strong>{formatBDT(e.seller_earning)}</strong></td>
                      <td><span className={`status-pill ${e.status.toLowerCase()}`}>{e.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "wallet" && (
          <div className="form-grid">
            <form
              className="panel-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await walletsApi.payoutRequest(payoutForm);
                  setPayoutForm({ amount: "", payment_method: "BKASH", account_reference: "" });
                  loadData();
                  onNotify("পেআউট অনুরোধ জমা হয়েছে!", "success");
                } catch (err) {
                  onNotify(err.message, "info");
                }
              }}
            >
              <h3>টাকা উত্তোলনের অনুরোধ</h3>
              <div className="form-field">
                <label>পরিমাণ (৳)</label>
                <input type="number" min="1" required value={payoutForm.amount} onChange={(e) => setPayoutForm({ ...payoutForm, amount: e.target.value })} />
              </div>
              <div className="form-field">
                <label>পেমেন্ট মেথড</label>
                <select value={payoutForm.payment_method} onChange={(e) => setPayoutForm({ ...payoutForm, payment_method: e.target.value })}>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>
              <div className="form-field">
                <label>অ্যাকাউন্ট নম্বর</label>
                <input required value={payoutForm.account_reference} onChange={(e) => setPayoutForm({ ...payoutForm, account_reference: e.target.value })} placeholder="017XXXXXXXX" />
              </div>
              <button type="submit" className="btn-cta">পেআউট রিকোয়েস্ট পাঠান</button>
            </form>

            <div className="panel-card">
              <h3>ওয়ালেট লেজার ও পেআউট ইতিহাস</h3>
              {payouts.map((p) => (
                <div key={p.id} className="list-row-card" style={{ marginBottom: 8 }}>
                  <span><strong className="numeric">{p.payout_number}</strong> · {formatBDT(p.amount)} ({p.payment_method})</span>
                  <span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span>
                </div>
              ))}
              {walletTxs.slice(0, 6).map((tx) => (
                <div key={tx.id} className="list-row-card" style={{ marginBottom: 8, background: "#fff" }}>
                  <span style={{ fontSize: "0.84rem" }}>{tx.transaction_type}</span>
                  <strong className="numeric">{formatBDT(tx.amount)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
