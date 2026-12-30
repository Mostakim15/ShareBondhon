// ম্যানেজারের জন্য অফার, নোটিশ ও বিজ্ঞাপন ব্যানার ব্যবস্থাপনা (Store এর ~1.5 ইঞ্চি ক্যারোসেলে দেখায়)

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Megaphone, Pencil, Trash2 } from "lucide-react";
import {
  SearchInput,
  SeeMoreBar,
  TimeSortSelect,
  matchSearch,
  sortByTime,
  useListLimits,
} from "../components/ListControls";
import { OfferBannerPreview } from "../components/OfferBannerStrip";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { dashboardApi, productsApi } from "../services/endpoints";

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  badge_text: "",
  banner_type: "OFFER",
  target_type: "CATEGORY",
  target_value: "BOOKS",
  bg_theme: "TEAL",
  display_order: 0,
  is_active: true,
};

export default function ManagerOffersTab({ onNotify }) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);
  const { getLimit, showMore, resetLimit } = useListLimits();

  const [banners, setBanners] = useState([]);
  const [liveProducts, setLiveProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("DESC");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [bRes, pRes] = await Promise.all([
      dashboardApi.manageOffers().catch(() => ({ results: [] })),
      productsApi.list({ page_size: 100 }).catch(() => ({ results: [] })),
    ]);
    setBanners(unwrapList(bRes));
    setLiveProducts(unwrapList(pRes));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setImageFile(null);
    setImagePreview("");
  };

  const handleEdit = (b) => {
    setEditingId(b.id);
    setForm({
      title: b.title || "",
      subtitle: b.subtitle || "",
      badge_text: b.badge_text || "",
      banner_type: b.banner_type || "OFFER",
      target_type: b.target_type || "CATEGORY",
      target_value: b.target_value || "",
      bg_theme: b.bg_theme || "TEAL",
      display_order: b.display_order ?? 0,
      is_active: Boolean(b.is_active),
    });
    setImageFile(null);
    setImagePreview(b.image_url || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onNotify(tr("শিরোনাম লিখুন।", "Please enter a title."), "info");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      fd.append("subtitle", form.subtitle.trim());
      fd.append("badge_text", form.badge_text.trim());
      fd.append("banner_type", form.banner_type);
      fd.append("target_type", form.target_type);
      fd.append(
        "target_value",
        form.target_type === "DONATION" || form.target_type === "HELP" ? "" : form.target_value.trim()
      );
      fd.append("bg_theme", form.bg_theme);
      fd.append("display_order", String(Number(form.display_order) || 0));
      fd.append("is_active", form.is_active ? "true" : "false");
      if (imageFile) fd.append("image", imageFile);

      if (editingId) {
        await dashboardApi.updateOffer(editingId, fd);
        onNotify(tr("অফার/নোটিশ আপডেট হয়েছে!", "Offer/notice updated!"), "success");
      } else {
        await dashboardApi.createOffer(fd);
        onNotify(tr("নতুন অফার/নোটিশ প্রকাশিত হয়েছে!", "New offer/notice created!"), "success");
      }
      resetForm();
      await loadData();
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (b) => {
    try {
      await dashboardApi.updateOffer(b.id, { is_active: !b.is_active });
      await loadData();
      onNotify(
        !b.is_active
          ? tr("ব্যানারটি চালু করা হয়েছে।", "Banner enabled.")
          : tr("ব্যানারটি লুকানো হয়েছে।", "Banner hidden."),
        "info"
      );
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(tr(`"${b.title}" মুছে ফেলবেন?`, `Delete "${b.title}"?`))) return;
    try {
      await dashboardApi.deleteOffer(b.id);
      if (editingId === b.id) resetForm();
      await loadData();
      onNotify(tr("অফার/নোটিশ মুছে ফেলা হয়েছে।", "Offer/notice deleted."), "info");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const filtered = sortByTime(
    banners.filter((b) =>
      matchSearch(search, [b.title, b.subtitle, b.badge_text, b.banner_type, b.target_type, b.target_value])
    ),
    sortOrder
  );
  const limit = getLimit("mgr_offers");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <form className="panel-card" onSubmit={handleSubmit}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <Megaphone size={17} />
            <span>
              {editingId
                ? tr("অফার / নোটিশ আপডেট করুন", "Edit Offer / Notice")
                : tr("নতুন অফার, নোটিশ বা বিজ্ঞাপন যোগ করুন", "Add New Offer, Notice, or Ad")}
            </span>
          </h3>
          {editingId && (
            <button type="button" className="btn-outline" style={{ height: 34 }} onClick={resetForm}>
              {tr("এডিট বাতিল", "Cancel Edit")}
            </button>
          )}
        </div>

        {/* লাইভ প্রিভিউ */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: "0.76rem", color: "var(--color-text-muted)", marginBottom: 6, fontWeight: 600 }}>
            {tr("লাইভ প্রিভিউ (All Products পেজে ঠিক এভাবে দেখাবে):", "Live Preview (shown on All Products):")}
          </div>
          <OfferBannerPreview
            compact
            banner={{ ...form, image_url: imagePreview || null }}
            tr={tr}
          />
        </div>

        <div className="form-grid-3">
          <div className="form-field">
            <label>{tr("ধরণ", "Type")}</label>
            <select value={form.banner_type} onChange={(e) => setForm({ ...form, banner_type: e.target.value })}>
              <option value="OFFER">{tr("অফার (Offer)", "Offer")}</option>
              <option value="NOTICE">{tr("নোটিশ (Notice)", "Notice")}</option>
              <option value="AD">{tr("বিজ্ঞাপন (Ad)", "Advertisement")}</option>
            </select>
          </div>
          <div className="form-field">
            <label>{tr("কালার থিম", "Color Theme")}</label>
            <select value={form.bg_theme} onChange={(e) => setForm({ ...form, bg_theme: e.target.value })}>
              <option value="TEAL">Deep Teal</option>
              <option value="ORANGE">Warm Orange</option>
              <option value="BLUE">Sky Blue</option>
              <option value="PURPLE">Lavender Purple</option>
              <option value="GREEN">Fresh Green</option>
            </select>
          </div>
          <div className="form-field">
            <label>{tr("ব্যাজ লেখা (ঐচ্ছিক)", "Badge Text (Optional)")}</label>
            <input
              value={form.badge_text}
              onChange={(e) => setForm({ ...form, badge_text: e.target.value })}
              placeholder={tr("যেমন: ২০% ছাড়", "e.g. 20% OFF")}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label>{tr("শিরোনাম *", "Title *")}</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={tr("যেমন: বই মেলা উপলক্ষে বিশেষ ছাড়!", "e.g. Special discount on Academic Books!")}
            />
          </div>
          <div className="form-field">
            <label>{tr("সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)", "Subtitle (Optional)")}</label>
            <input
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder={tr("এক লাইনে বিস্তারিত...", "One-line summary...")}
            />
          </div>
        </div>

        <div className="form-grid-3">
          <div className="form-field">
            <label>{tr("ক্লিক করলে কোথায় যাবে?", "Click Target")}</label>
            <select
              value={form.target_type}
              onChange={(e) => {
                const nextType = e.target.value;
                setForm({
                  ...form,
                  target_type: nextType,
                  target_value: nextType === "CATEGORY" ? "BOOKS" : "",
                });
              }}
            >
              <option value="CATEGORY">{tr("ক্যাটাগরি সেকশন", "Category Section")}</option>
              <option value="PRODUCT">{tr("নির্দিষ্ট পণ্য", "Specific Product")}</option>
              <option value="DONATION">{tr("অনুদান পেজ", "Donation Page")}</option>
              <option value="HELP">{tr("হেল্প পেজ", "Help Page")}</option>
              <option value="CUSTOM_URL">{tr("কাস্টম লিংক", "Custom URL")}</option>
            </select>
          </div>

          {form.target_type === "CATEGORY" && (
            <div className="form-field">
              <label>{tr("কোন ক্যাটাগরি?", "Select Category")}</label>
              <select value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })}>
                <option value="ALL">{tr("সব পণ্য (All)", "All Products")}</option>
                <option value="MEDICINE">{tr("ওষুধ (Medicine)", "Medicine")}</option>
                <option value="BOOKS">{tr("বই (Books)", "Books")}</option>
                <option value="CLOTHES">{tr("কাপড় (Clothes)", "Clothes")}</option>
                <option value="SECONDHAND">{tr("সেকেন্ড-হ্যান্ড", "Second-Hand")}</option>
              </select>
            </div>
          )}

          {form.target_type === "PRODUCT" && (
            <div className="form-field">
              <label>{tr("পণ্য নির্বাচন করুন", "Select Product")}</label>
              <select value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })}>
                <option value="">{tr("পণ্য বাছাই করুন...", "Choose a product...")}</option>
                {liveProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.title} (৳{p.price})</option>
                ))}
              </select>
            </div>
          )}

          {form.target_type === "CUSTOM_URL" && (
            <div className="form-field">
              <label>{tr("URL / পাথ", "URL / Path")}</label>
              <input
                value={form.target_value}
                onChange={(e) => setForm({ ...form, target_value: e.target.value })}
                placeholder="/donate বা https://..."
              />
            </div>
          )}

          <div className="form-field">
            <label>{tr("ক্রম (Order)", "Display Order")}</label>
            <input
              type="number"
              min="0"
              value={form.display_order}
              onChange={(e) => setForm({ ...form, display_order: e.target.value })}
            />
          </div>
        </div>

        <div className="form-grid" style={{ alignItems: "center" }}>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label>{tr("ব্যানার ছবি (ঐচ্ছিক, JPG/PNG/WEBP, সর্বোচ্চ ৪ MB)", "Banner Image (Optional, JPG/PNG/WEBP, max 4 MB)")}</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                if (file && file.size > 4 * 1024 * 1024) {
                  e.target.value = "";
                  onNotify(tr("ছবির সাইজ সর্বোচ্চ ৪ MB হতে হবে।", "Image must be 4 MB or smaller."), "info");
                  return;
                }
                setImageFile(file);
                if (file) {
                  setImagePreview(URL.createObjectURL(file));
                }
              }}
            />
          </div>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: "0.9rem" }}>
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            <span>{tr("স্টোরে এখনই দেখাও (Active)", "Show immediately on Store (Active)")}</span>
          </label>
        </div>

        <div style={{ marginTop: 14 }}>
          <button type="submit" className="btn-cta" disabled={saving}>
            {saving
              ? tr("সংরক্ষণ হচ্ছে...", "Saving...")
              : editingId
                ? tr("আপডেট সংরক্ষণ করুন", "Save Changes")
                : tr("অফার / নোটিশ প্রকাশ করুন", "Publish Offer / Notice")}
          </button>
        </div>
      </form>

      <div className="panel-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>
            {tr("সকল অফার ও নোটিশ তালিকা", "All Offers & Notices")} ({fmtDigits(banners.length)})
          </h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={tr("শিরোনাম, ধরণ বা টার্গেট খুঁজুন...", "Search title, type, or target...")}
            />
            <TimeSortSelect value={sortOrder} onChange={setSortOrder} isBn={isBn} />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p style={{ color: "var(--color-text-muted)" }}>
            {tr("কোনো অফার বা নোটিশ পাওয়া যায়নি।", "No offers or notices found.")}
          </p>
        ) : (
          <>
            <div className="list-stack">
              {filtered.slice(0, limit).map((b) => (
                <div key={b.id} className="list-row-card" style={{ background: "#fff", alignItems: "center", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span className="status-pill pending" style={{ fontSize: "0.7rem" }}>{b.banner_type}</span>
                      <strong>{b.title}</strong>
                      <span className={`status-pill ${b.is_active ? "approved" : "rejected"}`}>
                        {b.is_active ? tr("চালু", "Active") : tr("বন্ধ", "Hidden")}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", marginTop: 3 }}>
                      {tr("টার্গেট:", "Target:")} {b.target_type}
                      {b.target_value ? ` → ${b.target_value}` : ""} · {tr("ক্রম:", "Order:")} {fmtDigits(b.display_order)}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 32, fontSize: "0.78rem" }}
                      onClick={() => handleToggleActive(b)}
                    >
                      {b.is_active ? <EyeOff size={13} /> : <Eye size={13} />}
                      {b.is_active ? tr("লুকান", "Hide") : tr("চালু", "Show")}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 32, fontSize: "0.78rem" }}
                      onClick={() => handleEdit(b)}
                    >
                      <Pencil size={13} /> {tr("এডিট", "Edit")}
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      style={{ height: 32, padding: "0 10px" }}
                      onClick={() => handleDelete(b)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <SeeMoreBar
              total={filtered.length}
              visible={limit}
              onMore={() => showMore("mgr_offers")}
              onReset={() => resetLimit("mgr_offers")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </>
        )}
      </div>
    </div>
  );
}
