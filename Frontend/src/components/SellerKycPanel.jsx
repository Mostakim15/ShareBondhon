import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Save,
  Send,
  ShieldCheck,
  Upload,
  UserRound,
} from "lucide-react";
import BdPhoneInput from "./BdPhoneInput";
import { SearchInput, SeeMoreBar, matchSearch, useListLimits } from "./ListControls";
import { useLang } from "../context/LanguageContext";
import { sellersApi } from "../services/endpoints";

function FileSlot({ label, accept, currentUrl, selectedFile, onSelect, required, tr, note }) {
  const isImageUrl = currentUrl && /\.(jpe?g|png|webp)(\?|$)/i.test(currentUrl);
  const localPreview =
    selectedFile && selectedFile.type?.startsWith("image/")
      ? URL.createObjectURL(selectedFile)
      : null;

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  return (
    <div
      style={{
        border: "1px solid var(--color-border)",
        borderRadius: 12,
        padding: 12,
        background: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <strong style={{ fontSize: "0.84rem" }}>
          {label} {required && <span style={{ color: "#dc2626" }}>*</span>}
        </strong>
        {(currentUrl || selectedFile) && (
          <span className="status-pill verified" style={{ fontSize: "0.68rem" }}>
            {selectedFile ? tr("নতুন নির্বাচিত", "Ready") : tr("আপলোডেড", "Uploaded")}
          </span>
        )}
      </div>

      {(localPreview || isImageUrl) && (
        <div
          style={{
            height: 112,
            borderRadius: 8,
            overflow: "hidden",
            border: "1px solid #e2e8f0",
            background: "#fff",
            display: "grid",
            placeItems: "center",
          }}
        >
          <img
            src={localPreview || currentUrl}
            alt={label}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>
      )}

      {selectedFile && !localPreview && (
        <div style={{ fontSize: "0.78rem", color: "var(--color-primary-dark)", fontWeight: 600 }}>
          📄 {selectedFile.name}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label
          className="btn-outline"
          style={{ height: 34, fontSize: "0.78rem", padding: "0 10px", cursor: "pointer" }}
        >
          <Upload size={13} />
          <span>
            {currentUrl || selectedFile ? tr("ফাইল পরিবর্তন", "Replace") : tr("ফাইল বেছে নিন", "Choose File")}
          </span>
          <input
            type="file"
            accept={accept}
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSelect(f);
            }}
          />
        </label>
        {currentUrl && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: "0.78rem",
              color: "var(--color-primary)",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <ExternalLink size={12} /> {tr("দেখুন", "View")}
          </a>
        )}
      </div>
      {note && <div style={{ fontSize: "0.72rem", color: "var(--color-text-subtle)" }}>{note}</div>}
    </div>
  );
}

/**
 * Clean 2-Step Seller KYC Panel:
 * - Step 1 ("select"): Shows ONLY the 2 tier selection cards (Primary / Business)
 * - Step 2 ("form"): Clicking either card opens ONLY that tier's required fields & uploads
 */
export default function SellerKycPanel({ seller, docs = [], onReload, onNotify }) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const savedTier = seller?.is_business_tier ? "BUSINESS" : "PRIMARY";
  const [step, setStep] = useState("select"); // "select" | "form"
  const [tier, setTier] = useState(savedTier);
  const [businessType, setBusinessType] = useState(seller?.business_type || "INDIVIDUAL");
  const [nidNumber, setNidNumber] = useState(seller?.nid_number || "");
  const [verifiedPhone, setVerifiedPhone] = useState(seller?.verified_phone || "");
  const [tradeLicenseNumber, setTradeLicenseNumber] = useState(seller?.trade_license_number || "");
  const [tinNumber, setTinNumber] = useState(seller?.tin_number || "");
  const [drugLicenseNumber, setDrugLicenseNumber] = useState(seller?.drug_license_number || "");
  const [accountName, setAccountName] = useState(seller?.bank_or_mfs_account_name || "");

  const [files, setFiles] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [docSearch, setDocSearch] = useState("");
  const { getLimit, showMore, resetLimit } = useListLimits();

  useEffect(() => {
    if (!seller) return;
    setTier(seller.is_business_tier ? "BUSINESS" : "PRIMARY");
    setBusinessType(seller.business_type || "INDIVIDUAL");
    setNidNumber(seller.nid_number || "");
    setVerifiedPhone(seller.verified_phone || "");
    setTradeLicenseNumber(seller.trade_license_number || "");
    setTinNumber(seller.tin_number || "");
    setDrugLicenseNumber(seller.drug_license_number || "");
    setAccountName(seller.bank_or_mfs_account_name || "");
  }, [seller]);

  const isBusiness = tier === "BUSINESS";
  const isPharmacy = isBusiness && businessType === "PHARMACY";
  const missingItems = seller?.kyc_missing || [];
  const kycComplete = missingItems.length === 0;

  const openTierForm = (nextTier) => {
    setTier(nextTier);
    if (nextTier === "PRIMARY") {
      setBusinessType("INDIVIDUAL");
    } else if (businessType === "INDIVIDUAL") {
      setBusinessType("SHOP");
    }
    setStep("form");
  };

  const setFileField = (key, file) => {
    if (file.size > 5 * 1024 * 1024) {
      onNotify(tr("ফাইলের সাইজ সর্বোচ্চ ৫ MB হতে পারবে।", "File size must be 5 MB or less."), "info");
      return;
    }
    setFiles((prev) => ({ ...prev, [key]: file }));
  };

  const persistKycDataAndFiles = async () => {
    await sellersApi.updateMe({
      seller_tier: tier,
      business_type: isBusiness ? businessType : "INDIVIDUAL",
      nid_number: nidNumber.trim(),
      verified_phone: verifiedPhone.trim(),
      trade_license_number: isBusiness ? tradeLicenseNumber.trim() : "",
      tin_number: isBusiness ? tinNumber.trim() : "",
      drug_license_number: isBusiness ? drugLicenseNumber.trim() : "",
      bank_or_mfs_account_name: isBusiness ? accountName.trim() : "",
    });
    const fileKeys = Object.keys(files).filter((k) => files[k]);
    if (fileKeys.length > 0) {
      const fd = new FormData();
      fileKeys.forEach((k) => fd.append(k, files[k]));
      await sellersApi.uploadKyc(fd);
      setFiles({});
    }
  };

  const handleSaveKyc = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await persistKycDataAndFiles();
      await onReload?.();
      onNotify(
        tr("KYC তথ্য ও ডকুমেন্ট সংরক্ষিত হয়েছে!", "KYC details & documents saved!"),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForReview = async () => {
    setSubmitting(true);
    try {
      await persistKycDataAndFiles();
      await sellersApi.submitKyc();
      await onReload?.();
      onNotify(
        tr(
          "KYC সফলভাবে যাচাইয়ের জন্য ম্যানেজারের কাছে জমা হয়েছে!",
          "KYC submitted for manager verification!"
        ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredDocs = docs.filter((d) =>
    matchSearch(docSearch, [d.document_type, d.document_number_masked, d.status, d.rejection_reason])
  );
  const docLimit = getLimit("docs");

  /* ===================== STEP 1: ONLY 2 CLEAN SELECTION CARDS ===================== */
  if (step === "select") {
    const cards = [
      {
        key: "PRIMARY",
        icon: UserRound,
        title: tr("প্রাইমারি / ব্যক্তিগত বিক্রেতা", "Primary / Personal Seller"),
        desc: tr(
          "মাঝে মাঝে বাসার বা ব্যক্তিগত পণ্য বিক্রির জন্য। শুধু NID নম্বর, ভেরিফায়েড ফোন ও NID সামনে-পেছনের ছবি লাগবে।",
          "For occasional personal or home item sales. Only NID number, verified phone, and NID front/back photos."
        ),
        active: savedTier === "PRIMARY",
      },
      {
        key: "BUSINESS",
        icon: Building2,
        title: tr("দোকান / ব্যবসায়িক বিক্রেতা", "Business / Shop Seller"),
        desc: tr(
          "দোকান, ফার্মেসি বা প্রতিষ্ঠানের জন্য। NID ছাড়াও ট্রেড লাইসেন্স, TIN অথবা ড্রাগ লাইসেন্স লাগবে।",
          "For shops, pharmacies, or organizations. Includes NID plus Trade License, TIN, or Drug License."
        ),
        active: savedTier === "BUSINESS",
      },
    ];

    return (
      <div className="panel-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 16,
          }}
        >
          <div>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldCheck size={18} color="var(--color-primary)" />
              {tr("বিক্রেতা KYC ও ভেরিফিকেশন", "Seller KYC & Verification")}
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
              {tr(
                "আপনার বিক্রেতার ধরন বেছে নিন এবং ভেতরে গিয়ে প্রয়োজনীয় তথ্য যোগ করুন।",
                "Select your seller type below to open and fill in the required verification details."
              )}
            </p>
          </div>
          <span
            className={`status-pill ${kycComplete ? "verified" : "pending"}`}
            style={{ fontSize: "0.72rem" }}
          >
            {kycComplete
              ? tr("KYC সম্পূর্ণ ✓", "KYC Complete ✓")
              : `${savedTier} · ${tr(`${fmtDigits(missingItems.length)}টি বাকি`, `${missingItems.length} left`)}`}
          </span>
        </div>

        <div className="form-grid" style={{ gap: 14, marginBottom: 0 }}>
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => openTierForm(card.key)}
                style={{
                  textAlign: "left",
                  padding: "20px 18px",
                  borderRadius: 14,
                  border: `2px solid ${card.active ? "var(--color-primary)" : "var(--color-border)"}`,
                  background: card.active ? "var(--color-primary-tint)" : "#fff",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 14,
                  transition: "border-color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
                  boxShadow: card.active
                    ? "0 8px 20px rgba(15, 118, 110, 0.12)"
                    : "0 2px 8px rgba(15, 23, 42, 0.04)",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 12,
                        display: "grid",
                        placeItems: "center",
                        background: card.active ? "var(--color-primary)" : "#f1f5f9",
                        color: card.active ? "#fff" : "var(--color-primary)",
                      }}
                    >
                      <Icon size={20} />
                    </span>
                    {card.active && (
                      <span className="status-pill approved" style={{ fontSize: "0.68rem" }}>
                        {tr("নির্বাচিত", "Current")}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: "1.02rem", fontWeight: 700, color: "var(--color-text)", marginBottom: 6 }}>
                    {card.title}
                  </div>
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--color-text-muted)", lineHeight: 1.55 }}>
                    {card.desc}
                  </p>
                </div>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    color: "var(--color-primary)",
                  }}
                >
                  <span>
                    {card.active
                      ? tr("তথ্য দেখুন ও আপডেট করুন", "Open & Update Details")
                      : tr("নির্বাচন করে এগিয়ে যান", "Select & Continue")}
                  </span>
                  <ArrowRight size={15} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ===================== STEP 2: SELECTED TIER'S DEDICATED FORM ===================== */
  return (
    <div className="panel-card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 14,
          paddingBottom: 12,
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-outline"
            style={{ height: 34, fontSize: "0.8rem", padding: "0 11px" }}
            onClick={() => setStep("select")}
          >
            <ArrowLeft size={14} />
            <span>{tr("ধরন বদলান", "Back")}</span>
          </button>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7, fontSize: "1.05rem" }}>
            {isBusiness ? <Building2 size={18} color="var(--color-primary)" /> : <UserRound size={18} color="var(--color-primary)" />}
            <span>
              {isBusiness
                ? tr("দোকান / ব্যবসায়িক KYC ফর্ম", "Business / Shop KYC Form")
                : tr("প্রাইমারি / ব্যক্তিগত KYC ফর্ম", "Primary / Personal KYC Form")}
            </span>
          </h3>
        </div>
        <span className={`status-pill ${isBusiness ? "approved" : "pending"}`} style={{ fontSize: "0.7rem" }}>
          {isBusiness ? "BUSINESS" : "PRIMARY"}
        </span>
      </div>

      {/* Compact status banner */}
      {tier === savedTier && missingItems.length > 0 ? (
        <div
          style={{
            background: "#fffbeb",
            border: "1px solid #fcd34d",
            borderRadius: 10,
            padding: "9px 12px",
            marginBottom: 14,
            fontSize: "0.79rem",
            color: "#92400e",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 4 }}>
            <AlertTriangle size={14} />
            <span>{tr("জমা দেওয়ার আগে বাকি আছে:", "Still required:")}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {missingItems.map((m) => (
              <span
                key={m.key}
                style={{
                  background: "#fef3c7",
                  border: "1px solid #fcd34d",
                  padding: "2px 8px",
                  borderRadius: 99,
                  fontSize: "0.73rem",
                  fontWeight: 600,
                }}
              >
                {isBn ? m.label_bn : m.label_en}
              </span>
            ))}
          </div>
        </div>
      ) : tier === savedTier && kycComplete ? (
        <div
          style={{
            background: "#ecfdf5",
            border: "1px solid #a7f3d0",
            borderRadius: 10,
            padding: "9px 12px",
            marginBottom: 14,
            fontSize: "0.82rem",
            color: "#065f46",
            display: "flex",
            alignItems: "center",
            gap: 7,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={16} />
          <span>
            {seller?.kyc_submitted_at
              ? tr("প্রয়োজনীয় সব KYC তথ্য সম্পূর্ণ ও জমা দেওয়া হয়েছে।", "All required KYC fields are complete and submitted.")
              : tr("সব তথ্য সম্পূর্ণ! এখন 'যাচাইয়ের জন্য জমা দিন' ক্লিক করুন।", "All required KYC fields complete! Click Submit for Verification.")}
          </span>
        </div>
      ) : null}

      <form onSubmit={handleSaveKyc}>
        <div style={{ marginBottom: 16 }}>
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", color: "var(--color-primary-dark)" }}>
            {tr("১. ব্যক্তিগত / NID তথ্য", "1. Identity / NID Information")}
          </h4>
          <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label>{tr("NID নম্বর * (১০/১৩/১৭ ডিজিট)", "NID Number * (10/13/17 digits)")}</label>
              <input
                value={nidNumber}
                onChange={(e) => setNidNumber(e.target.value)}
                placeholder="e.g. 1234567890"
              />
            </div>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label>{tr("NID ভেরিফায়েড ফোন নম্বর *", "NID-Verified Phone Number *")}</label>
              <BdPhoneInput value={verifiedPhone} onChange={setVerifiedPhone} />
            </div>
          </div>

          <div className="form-grid" style={{ gap: 10 }}>
            <FileSlot
              label={tr("NID সামনের ছবি", "NID Front Photo")}
              accept="image/jpeg,image/png,image/webp"
              currentUrl={seller?.nid_front_image_url}
              selectedFile={files.nid_front_image}
              onSelect={(f) => setFileField("nid_front_image", f)}
              required
              tr={tr}
              note={tr("JPG/PNG/WEBP · সর্বোচ্চ ৫ MB", "JPG/PNG/WEBP · Max 5 MB")}
            />
            <FileSlot
              label={tr("NID পেছনের ছবি", "NID Back Photo")}
              accept="image/jpeg,image/png,image/webp"
              currentUrl={seller?.nid_back_image_url}
              selectedFile={files.nid_back_image}
              onSelect={(f) => setFileField("nid_back_image", f)}
              required
              tr={tr}
              note={tr("JPG/PNG/WEBP · সর্বোচ্চ ৫ MB", "JPG/PNG/WEBP · Max 5 MB")}
            />
          </div>
        </div>

        {isBusiness && (
          <div style={{ marginBottom: 16, paddingTop: 14, borderTop: "1px solid var(--color-border)" }}>
            <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", color: "var(--color-primary-dark)" }}>
              {tr("২. দোকানের / ব্যবসায়িক কাগজপত্র", "2. Business & License Documents")}
            </h4>

            <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>{tr("ব্যবসার ধরণ", "Business Type")}</label>
                <select value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
                  <option value="SHOP">{tr("দোকান (Shop)", "Shop")}</option>
                  <option value="PHARMACY">{tr("ফার্মেসি (Pharmacy)", "Pharmacy")}</option>
                  <option value="ORGANIZATION">{tr("প্রতিষ্ঠান (Organization)", "Organization")}</option>
                </select>
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>{tr("ব্যাংক / MFS অ্যাকাউন্ট নাম (ঐচ্ছিক)", "Account Holder Name (Optional)")}</label>
                <input
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder={seller?.shop_name || ""}
                />
              </div>
            </div>

            <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>{tr("ট্রেড লাইসেন্স নম্বর *", "Trade License Number *")}</label>
                <input
                  value={tradeLicenseNumber}
                  onChange={(e) => setTradeLicenseNumber(e.target.value)}
                  placeholder="TRAD/DNCC/..."
                />
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label>{tr("TIN নম্বর (ঐচ্ছিক)", "TIN Number (Optional)")}</label>
                <input
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="12-digit e-TIN"
                />
              </div>
            </div>

            <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
              <FileSlot
                label={tr("ট্রেড লাইসেন্স ফাইল/ছবি", "Trade License File")}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                currentUrl={seller?.trade_license_file_url}
                selectedFile={files.trade_license_file}
                onSelect={(f) => setFileField("trade_license_file", f)}
                required
                tr={tr}
                note={tr("JPG/PNG/WEBP/PDF · সর্বোচ্চ ৫ MB", "JPG/PNG/WEBP/PDF · Max 5 MB")}
              />
              <FileSlot
                label={tr("TIN সার্টিফিকেট (ঐচ্ছিক)", "TIN Certificate (Optional)")}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                currentUrl={seller?.tin_certificate_file_url}
                selectedFile={files.tin_certificate_file}
                onSelect={(f) => setFileField("tin_certificate_file", f)}
                tr={tr}
                note={tr("JPG/PNG/WEBP/PDF · সর্বোচ্চ ৫ MB", "JPG/PNG/WEBP/PDF · Max 5 MB")}
              />
            </div>

            {isPharmacy && (
              <div
                style={{
                  background: "#f0f9ff",
                  border: "1px solid #bae6fd",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div className="form-field" style={{ marginBottom: 10 }}>
                  <label style={{ color: "#0369a1" }}>
                    {tr("ড্রাগ লাইসেন্স নম্বর * (ফার্মেসির জন্য বাধ্যতামূলক)", "Drug License Number * (Required for Pharmacy)")}
                  </label>
                  <input
                    value={drugLicenseNumber}
                    onChange={(e) => setDrugLicenseNumber(e.target.value)}
                    placeholder="DGDA/..."
                  />
                </div>
                <FileSlot
                  label={tr("ড্রাগ লাইসেন্স ফাইল/ছবি", "Drug License File")}
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  currentUrl={seller?.drug_license_file_url}
                  selectedFile={files.drug_license_file}
                  onSelect={(f) => setFileField("drug_license_file", f)}
                  required
                  tr={tr}
                  note={tr("JPG/PNG/WEBP/PDF · সর্বোচ্চ ৫ MB", "JPG/PNG/WEBP/PDF · Max 5 MB")}
                />
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="btn-primary" disabled={saving || submitting}>
            <Save size={15} />
            <span>{saving ? tr("সংরক্ষণ হচ্ছে...", "Saving...") : tr("সংরক্ষণ করুন", "Save Draft")}</span>
          </button>
          <button
            type="button"
            className="btn-success"
            disabled={saving || submitting}
            onClick={handleSubmitForReview}
          >
            <Send size={15} />
            <span>
              {submitting
                ? tr("জমা হচ্ছে...", "Submitting...")
                : tr("যাচাইয়ের জন্য জমা দিন", "Submit for Verification")}
            </span>
          </button>
        </div>
      </form>

      {docs.length > 0 && (
        <details style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
          <summary
            style={{
              cursor: "pointer",
              fontWeight: 700,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <FileText size={15} />
            <span>
              {tr("জমা দেওয়া ডকুমেন্ট ইতিহাস", "Submitted Document History")} ({fmtDigits(docs.length)})
            </span>
          </summary>

          <div style={{ marginTop: 10 }}>
            <div style={{ marginBottom: 8 }}>
              <SearchInput
                value={docSearch}
                onChange={setDocSearch}
                placeholder={tr("ডকুমেন্ট খুঁজুন...", "Search documents...")}
                style={{ maxWidth: 220 }}
              />
            </div>
            {filteredDocs.slice(0, docLimit).map((d) => (
              <div key={d.id} className="list-row-card" style={{ marginBottom: 6, background: "#fff" }}>
                <div>
                  <strong>{d.document_type}</strong>
                  {d.document_number_masked && (
                    <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", marginLeft: 6 }}>
                      ({d.document_number_masked})
                    </span>
                  )}
                  {d.rejection_reason && (
                    <div style={{ fontSize: "0.76rem", color: "#dc2626", marginTop: 2 }}>
                      {tr("বাতিলের কারণ:", "Reason:")} {d.rejection_reason}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {d.file_url && (
                    <a
                      href={d.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: "0.76rem", color: "var(--color-primary)", fontWeight: 600 }}
                    >
                      {tr("দেখুন", "View")}
                    </a>
                  )}
                  <span className={`status-pill ${d.status.toLowerCase()}`}>{d.status}</span>
                </div>
              </div>
            ))}
            <SeeMoreBar
              total={filteredDocs.length}
              visible={docLimit}
              onMore={() => showMore("docs")}
              onReset={() => resetLimit("docs")}
              tr={tr}
              fmtDigits={fmtDigits}
            />
          </div>
        </details>
      )}
    </div>
  );
}
